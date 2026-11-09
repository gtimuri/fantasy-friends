-- Fantasy Friends achievements v1
-- Additive migration: creates achievement-only objects and reads existing fantasy data; does not modify existing squads, scores, predictions, or users.

create table if not exists public.achievements (
  id text primary key,
  scope text not null check (scope in ('epl','ucl','global')),
  category text not null,
  title text not null,
  description text not null,
  rarity text not null check (rarity in ('common','rare','epic','legendary')),
  icon text not null,
  target_value numeric not null default 1 check (target_value > 0),
  sort_order integer not null default 0,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.user_achievement_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  achievement_id text not null references public.achievements(id) on delete cascade,
  current_value numeric not null default 0,
  target_value numeric not null,
  earned_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create index if not exists idx_user_achievement_progress_user
  on public.user_achievement_progress(user_id, earned_at desc);

alter table public.achievements enable row level security;
alter table public.user_achievement_progress enable row level security;

drop policy if exists "Achievements are publicly readable" on public.achievements;
create policy "Achievements are publicly readable"
  on public.achievements for select to anon, authenticated using (is_active = true);

drop policy if exists "Achievement progress is publicly readable" on public.user_achievement_progress;
create policy "Achievement progress is publicly readable"
  on public.user_achievement_progress for select to anon, authenticated using (true);

revoke insert, update, delete on public.achievements from anon, authenticated;
revoke insert, update, delete on public.user_achievement_progress from anon, authenticated;
grant select on public.achievements to anon, authenticated;
grant select on public.user_achievement_progress to anon, authenticated;

insert into public.achievements
(id, scope, category, title, description, rarity, icon, target_value, sort_order)
values
('epl_first_squad','epl','Старт','Первый состав','Сохранить первый состав в фэнтези АПЛ.','common','shield',1,1),
('epl_first_win','epl','Результаты','Первый успех','Впервые занять первое место в завершённом туре АПЛ.','common','trophy',1,2),
('epl_podium_3','epl','Результаты','На пьедестале','Трижды попасть в тройку лучших тура АПЛ.','rare','medal',3,3),
('epl_wins_5','epl','Результаты','Король тура','Пять раз занять первое место в туре АПЛ.','epic','crown',5,4),
('epl_haul_100','epl','Мастерство','Большой улов','Набрать 100 или больше очков за один тур АПЛ.','rare','flame',100,5),
('epl_captain_20','epl','Мастерство','Капитанский выбор','Активный капитан принёс не менее 20 очков с учётом удвоения.','rare','star',20,6),
('epl_streak_10','epl','Постоянство','Железная дисциплина','Сохранить состав в десяти последовательных турах АПЛ.','epic','calendar-check',10,7),
('epl_champion','epl','Результаты','Чемпион АПЛ','Завершить сезон на первом месте общего рейтинга АПЛ.','legendary','award',1,8),

('ucl_first_squad','ucl','Старт','Европейский дебют','Сохранить первый состав в фэнтези Лиги чемпионов.','common','shield',1,1),
('ucl_first_win','ucl','Результаты','Первый триумф','Впервые занять первое место в завершённом туре UCL.','common','trophy',1,2),
('ucl_podium_3','ucl','Результаты','На европейской вершине','Трижды попасть в тройку лучших тура UCL.','rare','medal',3,3),
('ucl_wins_5','ucl','Результаты','Король Европы','Пять раз занять первое место в туре UCL.','epic','crown',5,4),
('ucl_haul_100','ucl','Мастерство','Звёздный тур','Набрать 100 или больше очков за один тур UCL.','rare','flame',100,5),
('ucl_captain_20','ucl','Мастерство','Капитан Лиги чемпионов','Активный капитан принёс не менее 20 очков с учётом удвоения.','rare','star',20,6),
('ucl_no_misses','ucl','Постоянство','Без пропусков','Сохранить состав в семи последовательных турах UCL.','legendary','calendar-check',7,7),
('ucl_champion','ucl','Результаты','Чемпион Европы','Завершить сезон на первом месте общего рейтинга UCL.','legendary','award',1,8),

('global_both_leagues','global','Fantasy Friends','Универсальный менеджер','Сохранить хотя бы один состав и в АПЛ, и в UCL.','rare','layers',2,2),
('global_30_rounds','global','Постоянство','Долгая дистанция','Принять участие в 30 разных игровых турах суммарно.','epic','route',30,3),
('global_two_fronts','global','Мастерство','Два фронта','Набрать 80 или больше очков за один тур и в АПЛ, и в UCL.','epic','swords',2,4),
('global_collector','global','Коллекция','Коллекционер','Получить десять других достижений.','epic','gem',10,5),
('global_first_prediction','global','Прогнозы','Первый прогноз','Сделать первый прогноз на матч или событие.','common','telescope',1,6),
('global_oracle_10','global','Прогнозы','Провидец','Правильно угадать десять результатов.','rare','eye',10,7),
('global_secret_agent','global','Особенные','Секретный агент','Успешно выполнить хотя бы одно секретное событие.','epic','key-round',1,8),
('global_top_10','global','Результаты','В топ-10','Войти в первую десятку общего рейтинга Fantasy Friends.','legendary','chart-no-axes-combined',10,9)
on conflict (id) do update set
  scope = excluded.scope,
  category = excluded.category,
  title = excluded.title,
  description = excluded.description,
  rarity = excluded.rarity,
  icon = excluded.icon,
  target_value = excluded.target_value,
  sort_order = excluded.sort_order,
  is_active = true;

create or replace function public.refresh_my_achievement_progress()
returns void
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_user uuid := auth.uid();
  v_values jsonb;
  a record;
  v_current numeric;
begin
  if v_user is null then
    raise exception 'Authentication required';
  end if;

  with ranked as (
    select
      s.user_id, s.league, s.gameweek_id, s.season_id,
      coalesce(s.total_points,0) + coalesce(s.prediction_points,0) as points,
      dense_rank() over (
        partition by s.league, s.gameweek_id
        order by coalesce(s.total_points,0) + coalesce(s.prediction_points,0) desc
      ) as place
    from public.user_squads s
    join public.gameweeks g on g.id = s.gameweek_id
    where s.league in ('epl','ucl')
      and g.is_completed = true
      and g.is_finished = true
  ),
  season_totals as (
    select s.user_id, s.league, s.season_id,
      sum(coalesce(s.total_points,0) + coalesce(s.prediction_points,0)) as points
    from public.user_squads s
    join public.gameweeks g on g.id = s.gameweek_id
    where s.league in ('epl','ucl')
      and s.season_id is not null
      and g.is_completed = true
      and g.is_finished = true
    group by s.user_id, s.league, s.season_id
  ),
  season_leaders as (
    select league, season_id, max(points) as top_points
    from season_totals
    group by league, season_id
  ),
  streak_rows as (
    select s.league, s.season_id, g.round,
      g.round - row_number() over (
        partition by s.league, s.season_id order by g.round
      ) as streak_group
    from public.user_squads s
    join public.gameweeks g on g.id = s.gameweek_id
    where s.user_id = v_user and s.league in ('epl','ucl')
  ),
  streak_counts as (
    select league, season_id, streak_group, count(*) as streak
    from streak_rows group by league, season_id, streak_group
  ),
  captain_rounds as (
    select s.league, s.gameweek_id,
      case
        when coalesce(sum(case when p.player_id = s.captain_id then p.minutes_played else 0 end),0) > 0
          then coalesce(sum(case when p.player_id = s.captain_id then p.points_earned else 0 end),0) * 2
        else coalesce(sum(case when p.player_id = s.vice_captain_id then p.points_earned else 0 end),0) * 2
      end as captain_points
    from public.user_squads s
    left join public.player_match_stats p
      on p.gameweek_id = s.gameweek_id
      and p.player_id in (s.captain_id, s.vice_captain_id)
    where s.user_id = v_user
    group by s.league, s.gameweek_id, s.captain_id, s.vice_captain_id
  ),
  all_team_totals as (
    select user_id, sum(coalesce(total_points,0)) as points
    from public.user_teams group by user_id
  ),
  global_rank as (
    select user_id, dense_rank() over(order by points desc) as place
    from all_team_totals
  ),
  correct_predictions as (
    select count(*) as n
    from public.user_predictions up
    join public.prediction_questions pq on pq.id = up.question_id
    where up.user_id = v_user
      and pq.correct_answer is not null
      and up.predicted_answer = pq.correct_answer
  )
  select jsonb_build_object(
    'epl_first_squad', (select count(*) from public.user_teams where user_id=v_user and league='epl'),
    'epl_first_win', (select count(*) from ranked where user_id=v_user and league='epl' and place=1),
    'epl_podium_3', (select count(*) from ranked where user_id=v_user and league='epl' and place<=3),
    'epl_wins_5', (select count(*) from ranked where user_id=v_user and league='epl' and place=1),
    'epl_haul_100', coalesce((select max(points) from ranked where user_id=v_user and league='epl'),0),
    'epl_captain_20', coalesce((select max(captain_points) from captain_rounds where league='epl'),0),
    'epl_streak_10', coalesce((select max(streak) from streak_counts where league='epl'),0),
    'epl_champion', coalesce((select max(case when st.points=sl.top_points and done.season_complete then 1 else 0 end) from season_totals st join season_leaders sl using(league,season_id) join (select league,season_id,bool_and(is_completed and is_finished) as season_complete from public.gameweeks group by league,season_id) done using(league,season_id) where st.user_id=v_user and st.league='epl'),0),

    'ucl_first_squad', (select count(*) from public.user_teams where user_id=v_user and league='ucl'),
    'ucl_first_win', (select count(*) from ranked where user_id=v_user and league='ucl' and place=1),
    'ucl_podium_3', (select count(*) from ranked where user_id=v_user and league='ucl' and place<=3),
    'ucl_wins_5', (select count(*) from ranked where user_id=v_user and league='ucl' and place=1),
    'ucl_haul_100', coalesce((select max(points) from ranked where user_id=v_user and league='ucl'),0),
    'ucl_captain_20', coalesce((select max(captain_points) from captain_rounds where league='ucl'),0),
    'ucl_no_misses', coalesce((select max(streak) from streak_counts where league='ucl'),0),
    'ucl_champion', coalesce((select max(case when st.points=sl.top_points and done.season_complete then 1 else 0 end) from season_totals st join season_leaders sl using(league,season_id) join (select league,season_id,bool_and(is_completed and is_finished) as season_complete from public.gameweeks group by league,season_id) done using(league,season_id) where st.user_id=v_user and st.league='ucl'),0),

    'global_both_leagues', (select count(distinct league) from public.user_teams where user_id=v_user and league in ('epl','ucl')),
    'global_30_rounds', (select count(distinct (league,gameweek_id)) from public.user_squads where user_id=v_user),
    'global_two_fronts', (select count(distinct league) from public.user_squads where user_id=v_user and coalesce(total_points,0)+coalesce(prediction_points,0)>=80),
    'global_collector', (select count(*) from public.user_achievement_progress where user_id=v_user and earned_at is not null and achievement_id <> 'global_collector'),
    'global_first_prediction', (select count(*) from public.user_predictions where user_id=v_user),
    'global_oracle_10', (select n from correct_predictions),
    'global_secret_agent', (select count(*) from public.user_squads where user_id=v_user and (secret_event_success is true or secret_event_player_1_success is true or secret_event_player_2_success is true)),
    'global_top_10', coalesce((select case when place<=10 then 10 else 0 end from global_rank where user_id=v_user),0)
  ) into v_values;

  for a in select id, target_value from public.achievements where is_active loop
    v_current := coalesce((v_values ->> a.id)::numeric, 0);
    insert into public.user_achievement_progress
      (user_id, achievement_id, current_value, target_value, earned_at, updated_at)
    values (
      v_user, a.id, least(v_current, a.target_value), a.target_value,
      case when v_current >= a.target_value then now() else null end, now()
    )
    on conflict (user_id, achievement_id) do update set
      current_value = excluded.current_value,
      target_value = excluded.target_value,
      earned_at = coalesce(public.user_achievement_progress.earned_at, excluded.earned_at),
      updated_at = now();
  end loop;

  update public.user_achievement_progress p
  set current_value = least(
        (select count(*) from public.user_achievement_progress earned
         where earned.user_id = v_user and earned.earned_at is not null
           and earned.achievement_id <> 'global_collector'),
        p.target_value
      ),
      earned_at = coalesce(
        p.earned_at,
        case when (select count(*) from public.user_achievement_progress earned
                   where earned.user_id = v_user and earned.earned_at is not null
                     and earned.achievement_id <> 'global_collector') >= p.target_value
             then now() else null end
      ),
      updated_at = now()
  where p.user_id = v_user and p.achievement_id = 'global_collector';
end;
$$;

revoke all on function public.refresh_my_achievement_progress() from public, anon;
grant execute on function public.refresh_my_achievement_progress() to authenticated;
