-- Итоги тура: составы других менеджеров видны после дедлайна (а не только после завершения тура),
-- плюс функция с описанием секретного события тура и результатами дуэлей (выборы раскрываются после дедлайна).
drop policy if exists "Users can view completed squad snapshots" on public.user_squads;
create policy "Users can view squads after deadline" on public.user_squads
  for select to authenticated
  using (exists (
    select 1 from public.gameweeks gw
    where gw.id = user_squads.gameweek_id and gw.deadline_time is not null and gw.deadline_time <= now()
  ));

create or replace function public.round_event_info(p_gameweek_id integer, p_league text)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $f$
declare
  ev record;
  v_uid uuid := auth.uid();
  v_revealed boolean;
  v_final boolean;
  v_duels jsonb;
begin
  if v_uid is null then raise exception 'Нужно войти в аккаунт' using errcode = '28000'; end if;
  select se.* into ev from public.secret_events se
    join public.competitions c on c.id = se.competition_id
    where se.gameweek_id = p_gameweek_id and c.slug = p_league and se.is_active limit 1;
  if not found then return null; end if;
  v_revealed := now() >= ev.deadline_at;
  select coalesce(g.is_completed, false) into v_final from public.gameweeks g where g.id = p_gameweek_id;
  if ev.mechanic = 'FRIEND_DUEL' and v_revealed then
    select coalesce(jsonb_agg(jsonb_build_object(
      'challenger', jsonb_build_object('user_id', d->>'challenger', 'nickname', pc.nickname),
      'opponent',   jsonb_build_object('user_id', d->>'opponent',   'nickname', po.nickname),
      'c_player', (select jsonb_build_object('id', pl.id, 'name', pl.name, 'team', t.name, 'position', pl.position) from public.players pl left join public.teams t on t.id=pl.team_id where pl.id = (d->>'c_player')::bigint),
      'o_player', (select jsonb_build_object('id', pl.id, 'name', pl.name, 'team', t.name, 'position', pl.position) from public.players pl left join public.teams t on t.id=pl.team_id where pl.id = (d->>'o_player')::bigint),
      'c_points', (d->>'c_pts')::numeric, 'o_points', (d->>'o_pts')::numeric,
      'outcome', d->>'outcome'
    ) order by pc.nickname), '[]'::jsonb) into v_duels
    from jsonb_array_elements(public._duel_compute(ev.id)) d
    left join public.profiles pc on pc.id = (d->>'challenger')::uuid
    left join public.profiles po on po.id = (d->>'opponent')::uuid;
  end if;
  return jsonb_build_object(
    'mechanic', ev.mechanic, 'title', ev.title, 'description', ev.description,
    'reward', coalesce((ev.config->>'reward_points')::numeric, 2),
    'deadline_at', ev.deadline_at, 'revealed', v_revealed, 'final', coalesce(v_final, false),
    'duels', v_duels);
end
$f$;

revoke all on function public.round_event_info(integer, text) from public, anon;
grant execute on function public.round_event_info(integer, text) to authenticated;
