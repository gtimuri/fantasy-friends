-- Итоги Лиги чемпионов («Wrapped»).
-- Возвращает статистику ТОЛЬКО по завершённым турам ЛЧ (gameweeks.league = 'ucl').
-- Туры ЛЧ имеют id 101+, туры АПЛ 1..38: фильтруем по gameweeks.league, а не по диапазону.
-- Очки тура = total_points + prediction_points (как в рейтинге приложения).
-- Очки игроков: капитан x2, скамья x0.5 (правила scoring).
create or replace function public.ucl_wrapped()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_result jsonb;
begin
  if v_uid is null then
    raise exception 'Authentication required' using errcode = '28000';
  end if;

  with tours as (
    select g.id as gw, row_number() over (order by g.id)::int as n
    from public.gameweeks g
    where g.league = 'ucl' and g.is_completed
  ),
  squads as (
    select us.user_id, t.gw, t.n,
           coalesce(us.total_points, 0)::numeric + coalesce(us.prediction_points, 0)::numeric as pts,
           coalesce(us.prediction_points, 0)::numeric as pred_pts,
           us.captain_id, us.starters, us.bench,
           us.secret_event_player_id, us.secret_event_success
    from public.user_squads us
    join tours t on t.gw = us.gameweek_id
    where us.league = 'ucl'
  ),
  pstats as (
    select p.gameweek_id as gw, p.player_id,
           sum(p.points_earned)::numeric as raw, sum(p.minutes_played) as mins
    from public.player_match_stats p
    where p.gameweek_id in (select gw from tours)
    group by 1, 2
  ),
  slots as (
    select s.user_id, s.gw, s.n, x.player_id, 'S'::text as role, (x.player_id = s.captain_id) as is_cap
    from squads s, unnest(s.starters) as x(player_id)
    union all
    select s.user_id, s.gw, s.n, x.player_id, 'B'::text, false
    from squads s, unnest(s.bench) as x(player_id)
  ),
  contrib as (
    select sl.user_id, sl.gw, sl.n, sl.player_id, sl.role, sl.is_cap,
           coalesce(ps.raw, 0) as raw, coalesce(ps.mins, 0) as mins,
           case when sl.role = 'S'
                then coalesce(ps.raw, 0) * (case when sl.is_cap then 2 else 1 end)
                else coalesce(ps.raw, 0) * 0.5 end as counted
    from slots sl
    left join pstats ps on ps.gw = sl.gw and ps.player_id = sl.player_id
  ),
  users as (select distinct user_id from squads),
  prof as (
    select u.user_id, p.nickname, p.avatar_url
    from users u left join public.profiles p on p.id = u.user_id
  ),
  pinfo as (
    select pl.id, pl.name, pl.photo_url, t.name as team
    from public.players pl left join public.teams t on t.id = pl.team_id
    where pl.id in (select player_id from contrib)
  ),
  cum as (
    select user_id, gw, n, pts, sum(pts) over (partition by user_id order by n) as cum_pts
    from squads
  ),
  ranked as (
    select c.*, rank() over (partition by c.n order by c.cum_pts desc)::int as rk from cum c
  ),
  agg as (
    select user_id, sum(pts) as total, max(pts) as best, min(pts) as worst,
           coalesce(stddev_pop(pts), 0) as sd, sum(pred_pts) as pred_pts
    from squads group by 1
  ),
  capagg as (select user_id, sum(raw) as cap_bonus from contrib where is_cap group by 1),
  benchagg as (
    select user_id, sum(raw) as bench_raw, sum(counted) as bench_counted
    from contrib where role = 'B' group by 1
  ),
  predagg as (
    select up.user_id, count(*) as answered,
           count(*) filter (where up.predicted_answer = pq.correct_answer) as correct
    from public.user_predictions up
    join public.prediction_questions pq on pq.id = up.question_id
    where up.league = 'ucl' and pq.correct_answer is not null
      and up.user_id in (select user_id from users)
    group by 1
  ),
  evagg as (
    select user_id,
           count(*) filter (where secret_event_player_id is not null) as picked,
           count(*) filter (where secret_event_success) as success
    from squads group by 1
  ),
  holders as (select gw, player_id, count(distinct user_id) as holders from contrib group by 1, 2),
  myplayers as (
    select player_id, sum(counted) as total,
           count(*) filter (where role = 'S') as starts,
           count(*) filter (where role = 'S' and mins > 0) as played_starts
    from contrib where user_id = v_uid group by 1
  )
  select jsonb_build_object(
    'me', (select jsonb_build_object('user_id', p.user_id, 'nickname', p.nickname, 'avatar_url', p.avatar_url)
           from prof p where p.user_id = v_uid),
    'tours', (select coalesce(jsonb_agg(jsonb_build_object('gw', t.gw, 'n', t.n) order by t.n), '[]'::jsonb) from tours t),
    'total_tours', (select count(*) from public.gameweeks g where g.league = 'ucl'),
    'users', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'user_id', a.user_id, 'nickname', pr.nickname, 'avatar_url', pr.avatar_url,
        'total', a.total, 'best', a.best, 'worst', a.worst, 'stddev', round(a.sd, 2),
        'pred_pts', a.pred_pts,
        'cap_bonus', coalesce(ca.cap_bonus, 0),
        'bench_raw', coalesce(ba.bench_raw, 0), 'bench_counted', coalesce(ba.bench_counted, 0),
        'pred_answered', coalesce(pa.answered, 0), 'pred_correct', coalesce(pa.correct, 0),
        'event_picked', coalesce(ea.picked, 0), 'event_success', coalesce(ea.success, 0),
        'per_tour', (select jsonb_agg(jsonb_build_object('n', r.n, 'gw', r.gw, 'pts', r.pts, 'cum', r.cum_pts, 'rank', r.rk) order by r.n)
                     from ranked r where r.user_id = a.user_id)
      ) order by a.total desc), '[]'::jsonb)
      from agg a
      join prof pr on pr.user_id = a.user_id
      left join capagg ca on ca.user_id = a.user_id
      left join benchagg ba on ba.user_id = a.user_id
      left join predagg pa on pa.user_id = a.user_id
      left join evagg ea on ea.user_id = a.user_id
    ),
    'my', jsonb_build_object(
      'captains', (
        select coalesce(jsonb_agg(jsonb_build_object(
          'n', c.n, 'gw', c.gw, 'raw', c.raw,
          'player', (select jsonb_build_object('id', pi.id, 'name', pi.name, 'photo', pi.photo_url, 'team', pi.team) from pinfo pi where pi.id = c.player_id),
          'best', (select jsonb_build_object('raw', b.raw,
                     'player', (select jsonb_build_object('id', pi.id, 'name', pi.name, 'photo', pi.photo_url, 'team', pi.team) from pinfo pi where pi.id = b.player_id))
                   from contrib b where b.user_id = v_uid and b.gw = c.gw and b.role = 'S'
                   order by b.raw desc, b.player_id limit 1)
        ) order by c.n), '[]'::jsonb)
        from contrib c where c.user_id = v_uid and c.is_cap
      ),
      'favorite', (
        select jsonb_build_object('total', m.total, 'starts', m.starts,
                 'player', (select jsonb_build_object('id', pi.id, 'name', pi.name, 'photo', pi.photo_url, 'team', pi.team) from pinfo pi where pi.id = m.player_id))
        from myplayers m order by m.total desc, m.player_id limit 1
      ),
      'traitor', (
        select jsonb_build_object('total', m.total, 'starts', m.starts,
                 'player', (select jsonb_build_object('id', pi.id, 'name', pi.name, 'photo', pi.photo_url, 'team', pi.team) from pinfo pi where pi.id = m.player_id))
        from myplayers m where m.played_starts >= 1 order by (m.played_starts >= 2) desc, (m.total / m.played_starts) asc, m.player_id limit 1
      ),
      'best_bench', (
        select jsonb_build_object('gw', c.gw, 'n', c.n, 'raw', c.raw,
                 'player', (select jsonb_build_object('id', pi.id, 'name', pi.name, 'photo', pi.photo_url, 'team', pi.team) from pinfo pi where pi.id = c.player_id))
        from contrib c where c.user_id = v_uid and c.role = 'B' and c.mins > 0
        order by c.raw desc, c.player_id limit 1
      ),
      'unique_picks', (
        select jsonb_build_object('count', count(*),
          'best', (select jsonb_build_object('n', c2.n, 'counted', c2.counted,
                     'player', (select jsonb_build_object('id', pi.id, 'name', pi.name, 'photo', pi.photo_url, 'team', pi.team) from pinfo pi where pi.id = c2.player_id))
                   from contrib c2 join holders h2 on h2.gw = c2.gw and h2.player_id = c2.player_id
                   where c2.user_id = v_uid and c2.role = 'S' and h2.holders = 1
                   order by c2.counted desc, c2.player_id limit 1))
        from contrib c join holders h on h.gw = c.gw and h.player_id = c.player_id
        where c.user_id = v_uid and c.role = 'S' and h.holders = 1
      )
    )
  ) into v_result;

  return v_result;
end;
$$;

revoke all on function public.ucl_wrapped() from public, anon;
grant execute on function public.ucl_wrapped() to authenticated;
