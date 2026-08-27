-- Schema required by the SportAPI7 fixture and fantasy scoring pipeline.
-- Run in Supabase SQL Editor. This migration is additive and preserves existing data.

ALTER TABLE public.fixtures
  ADD COLUMN IF NOT EXISTS season_id bigint,
  ADD COLUMN IF NOT EXISTS round integer,
  ADD COLUMN IF NOT EXISTS home_team_id bigint,
  ADD COLUMN IF NOT EXISTS away_team_id bigint,
  ADD COLUMN IF NOT EXISTS start_time timestamptz,
  ADD COLUMN IF NOT EXISTS status text,
  ADD COLUMN IF NOT EXISTS home_score integer,
  ADD COLUMN IF NOT EXISTS away_score integer,
  ADD COLUMN IF NOT EXISTS finished boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS stats jsonb,
  ADD COLUMN IF NOT EXISTS is_top_match boolean DEFAULT false,
  ADD COLUMN IF NOT EXISTS lineup jsonb,
  ADD COLUMN IF NOT EXISTS summary jsonb;

CREATE TABLE IF NOT EXISTS public.player_match_stats (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id bigint NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  gameweek_id integer NOT NULL REFERENCES public.gameweeks(id) ON DELETE CASCADE,
  fixture_id bigint NOT NULL REFERENCES public.fixtures(id) ON DELETE CASCADE,
  minutes_played integer NOT NULL DEFAULT 0,
  goals integer NOT NULL DEFAULT 0,
  assists integer NOT NULL DEFAULT 0,
  goals_conceded integer NOT NULL DEFAULT 0,
  saves integer NOT NULL DEFAULT 0,
  penalties_saved integer NOT NULL DEFAULT 0,
  yellow_cards integer NOT NULL DEFAULT 0,
  red_cards integer NOT NULL DEFAULT 0,
  own_goals integer NOT NULL DEFAULT 0,
  missed_penalties integer NOT NULL DEFAULT 0,
  error_lead_to_goal integer NOT NULL DEFAULT 0,
  won_tackle integer NOT NULL DEFAULT 0,
  interception_won integer NOT NULL DEFAULT 0,
  total_clearance integer NOT NULL DEFAULT 0,
  outfielder_block integer NOT NULL DEFAULT 0,
  key_pass integer NOT NULL DEFAULT 0,
  big_chance_created integer NOT NULL DEFAULT 0,
  points_earned numeric NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (player_id, fixture_id)
);

ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS total_points numeric NOT NULL DEFAULT 0;

ALTER TABLE public.gameweeks
  ADD COLUMN IF NOT EXISTS season_id bigint;

ALTER TABLE public.user_squads
  ADD COLUMN IF NOT EXISTS season_id bigint;

UPDATE public.gameweeks
SET season_id = 96668
WHERE season_id IS NULL;

UPDATE public.user_squads
SET season_id = 96668
WHERE season_id IS NULL;

CREATE INDEX IF NOT EXISTS player_match_stats_gameweek_idx
  ON public.player_match_stats (gameweek_id);
CREATE INDEX IF NOT EXISTS player_match_stats_player_idx
  ON public.player_match_stats (player_id);
CREATE INDEX IF NOT EXISTS fixtures_round_idx
  ON public.fixtures (round);
