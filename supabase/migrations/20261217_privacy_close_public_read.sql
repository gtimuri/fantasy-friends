-- Шаг 2: закрыть публичное чтение таблиц. Применять ПОСЛЕ выкладки кода, который читает чужие данные через
-- public_profiles / public_user_teams. Свою строку пользователь по-прежнему читает (политики «own»).
drop policy if exists "Enable read access for all" on public.profiles;
drop policy if exists "Enable read access for all" on public.user_teams;
