-- Секретное событие «Дуэль друзей» (АПЛ, 16 тур).
-- Каждый менеджер бросает вызов следующему по кругу (жеребьёвка хранится в secret_events.config.pairs).
-- Игрок с большим числом очков за тур побеждает: победа = +2, ничья/поражение = 0.
-- Выборы лежат в user_secret_event_choices (RLS включён, политик нет): читать их можно только через
-- функции ниже, и выбор соперника открывается лишь после дедлайна.

-- 1. Жеребьёвка и превращение события 16 тура в FRIEND_DUEL (идемпотентно)
with participants as (
  select ut.user_id, row_number() over (order by random()) as rn, count(*) over () as n
  from public.user_teams ut where ut.league = 'epl'
),
ring as (
  select a.user_id as challenger, b.user_id as opponent
  from participants a join participants b on b.rn = (a.rn % a.n) + 1
  where a.n >= 2
)
update public.secret_events se set
  mechanic = 'FRIEND_DUEL',
  title = 'Дуэль друзей',
  description = 'Выбери игрока из состава (кроме капитана). Если он наберёт больше очков, чем игрок твоего соперника, получишь +2. Выборы откроются после дедлайна.',
  config = jsonb_build_object(
    'reward_points', 2,
    'tie_points', 0,
    'exclude_captain', true,
    'selected_players', 1,
    'pairs', (select coalesce(jsonb_agg(jsonb_build_object('challenger', challenger, 'opponent', opponent)), '[]'::jsonb) from ring)
  ),
  is_active = true,
  updated_at = now()
where se.gameweek_id = 16
  and se.competition_id = (select id from public.competitions where slug = 'epl')
  and se.mechanic <> 'FRIEND_DUEL';

-- 2. Внутренний расчёт дуэлей (результат по каждой паре). Клиентам недоступен.
create or replace function public._duel_compute(p_event_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with ev as (select id, gameweek_id, config from public.secret_events where id = p_event_id),
  pairs as (
    select (p->>'challenger')::uuid as challenger, (p->>'opponent')::uuid as opponent
    from ev, jsonb_array_elements(ev.config->'pairs') p
  ),
  picks as (
    select ch.user_id, (ch.choice->>'player_id')::bigint as player_id
    from public.user_secret_event_choices ch where ch.secret_event_id = p_event_id
  ),
  -- Выбор действителен, если игрок есть в составе на дедлайне (снапшот) и это не капитан.
  -- Пока снапшота нет, проверка откладывается.
  valid as (
    select pk.user_id, pk.player_id
    from picks pk
    left join public.user_squads us
      on us.user_id = pk.user_id and us.league = 'epl' and us.gameweek_id = (select gameweek_id from ev)
    where us.id is null
       or (pk.player_id = any(coalesce(us.starters, '{}'::bigint[]) || coalesce(us.bench, '{}'::bigint[]))
           and pk.player_id <> coalesce(us.captain_id, -1))
  ),
  pts as (
    select s.player_id, sum(s.points_earned)::numeric as pts
    from public.player_match_stats s where s.gameweek_id = (select gameweek_id from ev) group by 1
  ),
  duel as (
    select pr.challenger, pr.opponent, vc.player_id as c_player, vo.player_id as o_player,
           coalesce(pc.pts, 0) as c_pts, coalesce(po.pts, 0) as o_pts
    from pairs pr
    left join valid vc on vc.user_id = pr.challenger
    left join valid vo on vo.user_id = pr.opponent
    left join pts pc on pc.player_id = vc.player_id
    left join pts po on po.player_id = vo.player_id
  )
  select coalesce(jsonb_agg(jsonb_build_object(
    'challenger', challenger, 'opponent', opponent,
    'c_player', c_player, 'o_player', o_player, 'c_pts', c_pts, 'o_pts', o_pts,
    'outcome', case
      when c_player is null then 'forfeit'
      when o_player is null then 'win'
      when c_pts > o_pts then 'win'
      when c_pts = o_pts then 'draw'
      else 'loss' end
  )), '[]'::jsonb)
  from duel;
$$;

-- 3. Для скрипта расчёта очков (только service_role)
create or replace function public.duel_compute_for_gameweek(p_gameweek_id integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public._duel_compute(se.id), '[]'::jsonb)
  from public.secret_events se
  where se.mechanic = 'FRIEND_DUEL' and se.gameweek_id = p_gameweek_id and se.is_active
  limit 1;
$$;

-- 4. Состояние дуэли для текущего пользователя
create or replace function public.duel_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  ev record;
  rows jsonb;
  r_my jsonb;
  r_inc jsonb;
  v_revealed boolean;
  v_final boolean;
  v_my_pick bigint;
  v_my jsonb;
begin
  if v_uid is null then
    raise exception 'Нужно войти в аккаунт' using errcode = '28000';
  end if;

  select * into ev from public.secret_events
  where mechanic = 'FRIEND_DUEL' and is_active order by gameweek_id desc limit 1;
  if not found then
    return jsonb_build_object('active', false);
  end if;

  v_revealed := now() >= ev.deadline_at;
  select coalesce(g.is_completed, false) into v_final from public.gameweeks g where g.id = ev.gameweek_id;
  rows := public._duel_compute(ev.id);
  select x into r_my  from jsonb_array_elements(rows) x where (x->>'challenger')::uuid = v_uid limit 1;
  select x into r_inc from jsonb_array_elements(rows) x where (x->>'opponent')::uuid = v_uid limit 1;
  select (choice->>'player_id')::bigint into v_my_pick
  from public.user_secret_event_choices where secret_event_id = ev.id and user_id = v_uid;

  v_my := case when v_my_pick is null then null else (
    select jsonb_build_object('id', pl.id, 'name', pl.name, 'team', t.name, 'position', pl.position)
    from public.players pl left join public.teams t on t.id = pl.team_id where pl.id = v_my_pick) end;

  return jsonb_build_object(
    'active', true,
    'event', jsonb_build_object('id', ev.id, 'gameweek_id', ev.gameweek_id, 'title', ev.title,
                                'deadline_at', ev.deadline_at, 'reward', coalesce((ev.config->>'reward_points')::numeric, 2)),
    'revealed', v_revealed,
    'final', coalesce(v_final, false),
    'participant', r_my is not null,
    'opponent', (select jsonb_build_object('nickname', p.nickname) from public.profiles p where p.id = (r_my->>'opponent')::uuid),
    'challenger', (select jsonb_build_object('nickname', p.nickname) from public.profiles p where p.id = (r_inc->>'challenger')::uuid),
    'my_pick', v_my,
    'duel', case when v_revealed and r_my is not null then jsonb_build_object(
        'outcome', r_my->>'outcome',
        'my_points', (r_my->>'c_pts')::numeric,
        'opponent_points', (r_my->>'o_pts')::numeric,
        'my_player', (select jsonb_build_object('id', pl.id, 'name', pl.name, 'team', t.name, 'position', pl.position)
                      from public.players pl left join public.teams t on t.id = pl.team_id where pl.id = (r_my->>'c_player')::bigint),
        'opponent_player', (select jsonb_build_object('id', pl.id, 'name', pl.name, 'team', t.name, 'position', pl.position)
                      from public.players pl left join public.teams t on t.id = pl.team_id where pl.id = (r_my->>'o_player')::bigint)
      ) else null end,
    'incoming', case when v_revealed and r_inc is not null then jsonb_build_object(
        'outcome', r_inc->>'outcome',
        'challenger_points', (r_inc->>'c_pts')::numeric,
        'my_points', (r_inc->>'o_pts')::numeric,
        'challenger_player', (select jsonb_build_object('id', pl.id, 'name', pl.name, 'team', t.name, 'position', pl.position)
                      from public.players pl left join public.teams t on t.id = pl.team_id where pl.id = (r_inc->>'c_player')::bigint)
      ) else null end
  );
end;
$$;

-- 5. Выбор игрока (до дедлайна, только из сохранённого состава, не капитан)
create or replace function public.duel_submit_pick(p_player_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  ev record;
  team record;
begin
  if v_uid is null then raise exception 'Нужно войти в аккаунт' using errcode = '28000'; end if;

  select * into ev from public.secret_events
  where mechanic = 'FRIEND_DUEL' and is_active order by gameweek_id desc limit 1;
  if not found then raise exception 'Сейчас нет активной дуэли'; end if;
  if now() >= ev.deadline_at then raise exception 'Приём выборов закрыт: дедлайн уже прошёл'; end if;
  if not exists (select 1 from jsonb_array_elements(ev.config->'pairs') p where (p->>'challenger')::uuid = v_uid) then
    raise exception 'Тебя нет в дуэльном круге этого тура';
  end if;

  select ut.starters, ut.bench, ut.captain_id into team
  from public.user_teams ut where ut.user_id = v_uid and ut.league = 'epl';
  -- В user_teams составы хранятся как jsonb-массивы id игроков
  if not found or not exists (
    select 1 from jsonb_array_elements_text(coalesce(team.starters, '[]'::jsonb) || coalesce(team.bench, '[]'::jsonb)) e
    where e = p_player_id::text
  ) then
    raise exception 'Этот игрок должен быть в сохранённом составе. Сначала сохрани состав.';
  end if;
  if p_player_id = team.captain_id then raise exception 'Капитана выбирать нельзя'; end if;

  insert into public.user_secret_event_choices (secret_event_id, user_id, choice, submitted_at, updated_at)
  values (ev.id, v_uid, jsonb_build_object('player_id', p_player_id), now(), now())
  on conflict (secret_event_id, user_id)
  do update set choice = excluded.choice, updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.duel_clear_pick()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  ev record;
begin
  if v_uid is null then raise exception 'Нужно войти в аккаунт' using errcode = '28000'; end if;
  select * into ev from public.secret_events
  where mechanic = 'FRIEND_DUEL' and is_active order by gameweek_id desc limit 1;
  if not found then return jsonb_build_object('ok', true); end if;
  if now() >= ev.deadline_at then raise exception 'Дедлайн прошёл: выбор изменить нельзя'; end if;
  delete from public.user_secret_event_choices where secret_event_id = ev.id and user_id = v_uid;
  return jsonb_build_object('ok', true);
end;
$$;

-- 6. Права: клиентам только публичные функции, расчёт — только скрипту
revoke all on function public._duel_compute(uuid) from public, anon, authenticated;
revoke all on function public.duel_compute_for_gameweek(integer) from public, anon, authenticated;
grant execute on function public.duel_compute_for_gameweek(integer) to service_role;
revoke all on function public.duel_state() from public, anon;
revoke all on function public.duel_submit_pick(bigint) from public, anon;
revoke all on function public.duel_clear_pick() from public, anon;
grant execute on function public.duel_state() to authenticated;
grant execute on function public.duel_submit_pick(bigint) to authenticated;
grant execute on function public.duel_clear_pick() to authenticated;
