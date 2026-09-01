-- Fantasy & Friends
-- Store prediction points separately from squad points.
--
-- Semantics:
--   user_squads.total_points       = football squad points for one gameweek
--   user_squads.prediction_points  = correct predictions for one gameweek (0..3)
--   user_teams.squad_points        = sum of football squad points
--   user_teams.prediction_points   = sum of prediction points
--   user_teams.total_points        = squad_points + prediction_points

ALTER TABLE public.user_squads
  ADD COLUMN IF NOT EXISTS prediction_points integer NOT NULL DEFAULT 0;

ALTER TABLE public.user_teams
  ADD COLUMN IF NOT EXISTS squad_points numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS prediction_points integer NOT NULL DEFAULT 0;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'user_squads_prediction_points_range'
      AND conrelid = 'public.user_squads'::regclass
  ) THEN
    ALTER TABLE public.user_squads
      ADD CONSTRAINT user_squads_prediction_points_range
      CHECK (prediction_points BETWEEN 0 AND 3);
  END IF;
END;
$$;

COMMENT ON COLUMN public.user_squads.total_points IS
  'Football squad points for this gameweek. Prediction points are stored separately.';

COMMENT ON COLUMN public.user_squads.prediction_points IS
  'Correct prediction points for this gameweek, from 0 to 3.';

COMMENT ON COLUMN public.user_teams.squad_points IS
  'Season total from football squad snapshots only.';

COMMENT ON COLUMN public.user_teams.prediction_points IS
  'Season total from correct predictions.';

COMMENT ON COLUMN public.user_teams.total_points IS
  'Overall rating total: squad_points + prediction_points.';
