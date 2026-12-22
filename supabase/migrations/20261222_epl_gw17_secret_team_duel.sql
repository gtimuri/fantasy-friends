-- EPL GW17: secret 2v2 team duel ("Тайный союз").
-- Four fixed participants are shuffled into two teams once; team assignments stay server-side until deadline.

do $$
declare
  v_count integer;
begin
  select count(*) into v_count
  from public.user_teams
  where league = 'epl'
    and user_id in (
      '2bb774e6-6e90-45a9-849f-e38cf040fb0a'::uuid, -- gtimuri
      '9d83f7ff-31d4-4f34-8521-bb59e557e995'::uuid, -- Yasqa
      '53359a08-e642-4f3d-a997-55d1944c2c71'::uuid, -- Anita Max Wynn
      '04164169-934c-41c2-b8bd-6259a87a88b5'::uuid  -- СЫн Сисек
    );

  if v_count <> 4 then
    raise exception 'GW17 Тайный союз: expected exactly 4 eligible EPL teams, found %', v_count;
  end if;
end;
$$;

insert into public.secret_events (
  gameweek_id, competition_id, mechanic, title, description, config, deadline_at, is_active
)
select
  gw.id,
  c.id,
  'SECRET_TEAM_DUEL',
  'Тайный союз',
  'Соберитесь в тайную команду 2 на 2. Каждый выбирает одного игрока из своего состава, кроме капитана. Напарники и соперники откроются после дедлайна. Победа команды — +3 очка каждому участнику.',
  jsonb_build_object(
    'reward_points', 3,
    'exclude_captain', true,
    'selected_players', 1,
    'participants', jsonb_build_array(
      '2bb774e6-6e90-45a9-849f-e38cf040fb0a',
      '9d83f7ff-31d4-4f34-8521-bb59e557e995',
      '53359a08-e642-4f3d-a997-55d1944c2c71',
      '04164169-934c-41c2-b8bd-6259a87a88b5'
    ),
    'teams', (
      select jsonb_agg(
        jsonb_build_object('team_id', team_id, 'members', members)
        order by team_id
      )
      from (
        select
          case when rn <= 2 then 'A' else 'B' end as team_id,
          jsonb_agg(user_id order by rn) as members
        from (
          select participant.user_id, row_number() over (order by random()) as rn
          from (
            values
              ('2bb774e6-6e90-45a9-849f-e38cf040fb0a'::uuid),
              ('9d83f7ff-31d4-4f34-8521-bb59e557e995'::uuid),
              ('53359a08-e642-4f3d-a997-55d1944c2c71'::uuid),
              ('04164169-934c-41c2-b8bd-6259a87a88b5'::uuid)
          ) as participant(user_id)
        ) shuffled
        group by case when rn <= 2 then 'A' else 'B' end
      ) grouped_teams
    )
  ),
  gw.deadline_time,
  true
from public.gameweeks gw
join public.competitions c on c.slug = 'epl'
where gw.id = 17 and gw.league = 'epl'
on conflict (gameweek_id) do nothing;

-- Internal scorer. Returns both team rows only to trusted server functions.
create or replace function public._team_duel_compute(p_event_id uuid)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with ev as (
    select id, gameweek_id, config
    from public.secret_events
    where id = p_event_id and mechanic = 'SECRET_TEAM_DUEL'
  ),
  team_members as (
    select
      t->>'team_id' as team_id,
      (m #>> '{}')::uuid as user_id,
      (select gameweek_id from ev) as gameweek_id
    from ev,
      jsonb_array_elements(ev.config->'teams') t,
      jsonb_array_elements(t->'members') m
  ),
  picks as (
    select
      ch.user_id,
      nullif(ch.choice->>'player_id', '')::bigint as player_id
    from public.user_secret_event_choices ch
    where ch.secret_event_id = p_event_id
  ),
  validated as (
    select
      tm.team_id,
      tm.user_id,
      case
        when us.id is not null
         and pk.player_id = any(coalesce(us.starters, '{}'::bigint[]) || coalesce(us.bench, '{}'::bigint[]))
         and pk.player_id <> coalesce(us.captain_id, -1)
        then pk.player_id
        when us.id is null
         and exists (
           select 1
           from jsonb_array_elements_text(
             coalesce(ut.starters, '[]'::jsonb) || coalesce(ut.bench, '[]'::jsonb)
           ) squad_player
           where squad_player = pk.player_id::text
         )
         and pk.player_id <> coalesce(ut.captain_id, -1)
        then pk.player_id
        else null
      end as player_id
    from team_members tm
    left join picks pk on pk.user_id = tm.user_id
    left join public.user_squads us
      on us.user_id = tm.user_id
     and us.league = 'epl'
     and us.gameweek_id = tm.gameweek_id
    left join public.user_teams ut
      on ut.user_id = tm.user_id
     and ut.league = 'epl'
  ),
  points as (
    select player_id, sum(points_earned)::numeric as player_points
    from public.player_match_stats
    where gameweek_id = (select gameweek_id from ev)
    group by player_id
  ),
  member_rows as (
    select
      v.team_id,
      v.user_id,
      v.player_id,
      pr.nickname,
      pl.name as player_name,
      club.name as club,
      pl.position,
      coalesce(pts.player_points, 0)::numeric as player_points
    from validated v
    left join public.profiles pr on pr.id = v.user_id
    left join public.players pl on pl.id = v.player_id
    left join public.teams club on club.id = pl.team_id
    left join points pts on pts.player_id = v.player_id
  ),
  team_totals as (
    select
      team_id,
      count(*) = 2 as has_two_members,
      count(player_id) = 2 as complete,
      coalesce(sum(player_points) filter (where player_id is not null), 0)::numeric as team_points,
      jsonb_agg(
        jsonb_build_object(
          'user_id', user_id,
          'nickname', nickname,
          'player_id', player_id,
          'player_name', player_name,
          'club', club,
          'position', position,
          'player_points', player_points,
          'has_valid_pick', player_id is not null
        ) order by nickname
      ) as members
    from member_rows
    group by team_id
  ),
  paired as (
    select a.*, b.team_id as opponent_team_id, b.complete as opponent_complete,
           b.team_points as opponent_points, b.members as opponent_members
    from team_totals a
    cross join team_totals b
    where a.team_id < b.team_id
  ),
  results as (
    select
      team_id, opponent_team_id, members, team_points, opponent_points, complete,
      case
        when complete and opponent_complete and team_points > opponent_points then 'win'
        when complete and opponent_complete and team_points < opponent_points then 'loss'
        when complete and opponent_complete then 'draw'
        when complete and not opponent_complete then 'win'
        when not complete and opponent_complete then 'loss'
        else 'draw'
      end as outcome
    from paired
    union all
    select
      opponent_team_id, team_id, opponent_members, opponent_points, team_points, opponent_complete,
      case
        when complete and opponent_complete and opponent_points > team_points then 'win'
        when complete and opponent_complete and opponent_points < team_points then 'loss'
        when complete and opponent_complete then 'draw'
        when opponent_complete and not complete then 'win'
        when not opponent_complete and complete then 'loss'
        else 'draw'
      end
    from paired
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'team_id', team_id,
        'opponent_team_id', opponent_team_id,
        'members', members,
        'team_points', team_points,
        'opponent_points', opponent_points,
        'complete', complete,
        'outcome', outcome
      ) order by team_id
    ),
    '[]'::jsonb
  )
  from results;
$$;

create or replace function public.team_duel_compute_for_gameweek(p_gameweek_id integer)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(public._team_duel_compute(se.id), '[]'::jsonb)
  from public.secret_events se
  where se.mechanic = 'SECRET_TEAM_DUEL'
    and se.gameweek_id = p_gameweek_id
    and se.is_active
  limit 1;
$$;

create or replace function public.team_duel_state()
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
  r_opponent jsonb;
  v_revealed boolean;
  v_my_pick bigint;
  v_my jsonb;
begin
  if v_uid is null then
    raise exception 'Нужно войти в аккаунт' using errcode = '28000';
  end if;

  select * into ev
  from public.secret_events
  where mechanic = 'SECRET_TEAM_DUEL' and is_active
  order by gameweek_id desc
  limit 1;

  if not found then
    return jsonb_build_object('active', false);
  end if;

  v_revealed := now() >= ev.deadline_at;
  rows := public._team_duel_compute(ev.id);

  select x into r_my
  from jsonb_array_elements(rows) x
  where exists (
    select 1
    from jsonb_array_elements(x->'members') m
    where (m->>'user_id')::uuid = v_uid
  )
  limit 1;

  if r_my is null then
    return jsonb_build_object(
      'active', true,
      'participant', false,
      'revealed', v_revealed,
      'event', jsonb_build_object(
        'id', ev.id,
        'gameweek_id', ev.gameweek_id,
        'title', ev.title,
        'deadline_at', ev.deadline_at,
        'reward', coalesce((ev.config->>'reward_points')::numeric, 3)
      )
    );
  end if;

  select x into r_opponent
  from jsonb_array_elements(rows) x
  where x->>'team_id' = r_my->>'opponent_team_id'
  limit 1;

  select (choice->>'player_id')::bigint into v_my_pick
  from public.user_secret_event_choices
  where secret_event_id = ev.id and user_id = v_uid;

  v_my := case
    when v_my_pick is null then null
    else (
      select jsonb_build_object(
        'id', pl.id,
        'name', pl.name,
        'club', club.name,
        'position', pl.position
      )
      from public.players pl
      left join public.teams club on club.id = pl.team_id
      where pl.id = v_my_pick
    )
  end;

  return jsonb_build_object(
    'active', true,
    'participant', true,
    'revealed', v_revealed,
    'event', jsonb_build_object(
      'id', ev.id,
      'gameweek_id', ev.gameweek_id,
      'title', ev.title,
      'deadline_at', ev.deadline_at,
      'reward', coalesce((ev.config->>'reward_points')::numeric, 3)
    ),
    'my_pick', v_my,
    'my_team', case when v_revealed then r_my else null end,
    'opponent_team', case when v_revealed then r_opponent else null end
  );
end;
$$;

create or replace function public.team_duel_submit_pick(p_player_id bigint)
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
  if v_uid is null then
    raise exception 'Нужно войти в аккаунт' using errcode = '28000';
  end if;

  select * into ev
  from public.secret_events
  where mechanic = 'SECRET_TEAM_DUEL' and is_active
  order by gameweek_id desc
  limit 1;

  if not found then raise exception 'Сейчас нет активного события'; end if;
  if now() >= ev.deadline_at then raise exception 'Приём выборов закрыт: дедлайн уже прошёл'; end if;

  if not exists (
    select 1
    from jsonb_array_elements(ev.config->'teams') t,
         jsonb_array_elements_text(t->'members') m
    where m::uuid = v_uid
  ) then
    raise exception 'Ты не участвуешь в событии этого тура';
  end if;

  select ut.starters, ut.bench, ut.captain_id into team
  from public.user_teams ut
  where ut.user_id = v_uid and ut.league = 'epl';

  if not found or not exists (
    select 1
    from jsonb_array_elements_text(coalesce(team.starters, '[]'::jsonb) || coalesce(team.bench, '[]'::jsonb)) e
    where e = p_player_id::text
  ) then
    raise exception 'Игрок должен быть в сохранённом составе. Сначала сохрани состав.';
  end if;

  if p_player_id = team.captain_id then
    raise exception 'Капитана выбирать нельзя';
  end if;

  insert into public.user_secret_event_choices (
    secret_event_id, user_id, choice, submitted_at, updated_at
  )
  values (
    ev.id, v_uid, jsonb_build_object('player_id', p_player_id), now(), now()
  )
  on conflict (secret_event_id, user_id)
  do update set choice = excluded.choice, updated_at = now();

  return jsonb_build_object('ok', true);
end;
$$;

create or replace function public.team_duel_clear_pick()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  ev record;
begin
  if v_uid is null then
    raise exception 'Нужно войти в аккаунт' using errcode = '28000';
  end if;

  select * into ev
  from public.secret_events
  where mechanic = 'SECRET_TEAM_DUEL' and is_active
  order by gameweek_id desc
  limit 1;

  if not found then return jsonb_build_object('ok', true); end if;
  if now() >= ev.deadline_at then raise exception 'Дедлайн прошёл: выбор изменить нельзя'; end if;

  delete from public.user_secret_event_choices
  where secret_event_id = ev.id and user_id = v_uid;

  return jsonb_build_object('ok', true);
end;
$$;

revoke all on function public._team_duel_compute(uuid) from public, anon, authenticated;
revoke all on function public.team_duel_compute_for_gameweek(integer) from public, anon, authenticated;
grant execute on function public.team_duel_compute_for_gameweek(integer) to service_role;
revoke all on function public.team_duel_state() from public, anon;
revoke all on function public.team_duel_submit_pick(bigint) from public, anon;
revoke all on function public.team_duel_clear_pick() from public, anon;
grant execute on function public.team_duel_state() to authenticated;
grant execute on function public.team_duel_submit_pick(bigint) to authenticated;
grant execute on function public.team_duel_clear_pick() to authenticated;
