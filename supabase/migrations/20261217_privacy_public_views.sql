-- Шаг 1 закрытия утечек: безопасные «окна» для чужих данных (применять до выкладки кода).
create or replace view public.public_profiles
  with (security_invoker = false) as
  select id, nickname, avatar_url from public.profiles;

create or replace view public.public_user_teams
  with (security_invoker = false) as
  select id, user_id, team_name, league, competition_id, total_points, squad_points, created_at
  from public.user_teams;

revoke all on public.public_profiles from public, anon, authenticated;
revoke all on public.public_user_teams from public, anon, authenticated;
grant select on public.public_profiles to anon, authenticated;
grant select on public.public_user_teams to anon, authenticated;
