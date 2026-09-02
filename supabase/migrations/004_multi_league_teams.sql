-- Separate a user's fantasy team and snapshots by competition.

ALTER TABLE public.user_teams
  ADD COLUMN IF NOT EXISTS league text NOT NULL DEFAULT 'epl';

ALTER TABLE public.user_squads
  ADD COLUMN IF NOT EXISTS league text NOT NULL DEFAULT 'epl';

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'user_teams_user_id_key'
      AND conrelid = 'public.user_teams'::regclass
  ) THEN
    ALTER TABLE public.user_teams DROP CONSTRAINT user_teams_user_id_key;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'unique_user_gameweek'
      AND conrelid = 'public.user_squads'::regclass
  ) THEN
    ALTER TABLE public.user_squads DROP CONSTRAINT unique_user_gameweek;
  END IF;
END;
$$;

CREATE UNIQUE INDEX IF NOT EXISTS user_teams_user_id_league_key
  ON public.user_teams (user_id, league);

CREATE UNIQUE INDEX IF NOT EXISTS unique_user_gameweek_league
  ON public.user_squads (user_id, gameweek_id, league);

CREATE OR REPLACE FUNCTION public.snapshot_due_gameweek(
  p_now timestamptz DEFAULT now()
)
RETURNS TABLE (
  gameweek_id bigint,
  snapshots_created integer
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  gw RECORD;
  inserted_count integer;
BEGIN
  SELECT g.id, g.deadline_time, COALESCE(g.season_id, 96668) AS season_id
  INTO gw
  FROM public.gameweeks g
  WHERE g.deadline_time IS NOT NULL
    AND g.deadline_time <= p_now
    AND COALESCE(g.season_id, 96668) IN (96668, 96518)
  ORDER BY g.deadline_time DESC
  LIMIT 1;

  IF NOT FOUND THEN RETURN; END IF;

  INSERT INTO public.user_squads (
    user_id, name, budget, total_points, gameweek_id, starters, bench,
    captain_id, vice_captain_id, season_id, league
  )
  SELECT
    ut.user_id, ut.team_name, ut.budget_spent, 0, gw.id, 
    ARRAY(SELECT jsonb_array_elements_text(ut.starters)::bigint),
    ARRAY(SELECT jsonb_array_elements_text(ut.bench)::bigint),
    ut.captain_id::bigint, ut.vice_captain_id::bigint, gw.season_id, ut.league
  FROM public.user_teams ut
  WHERE ut.created_at <= gw.deadline_time
    AND jsonb_typeof(ut.starters) = 'array'
    AND jsonb_typeof(ut.bench) = 'array'
    AND jsonb_array_length(ut.starters) = 11
    AND jsonb_array_length(ut.bench) = 4
  ON CONFLICT (user_id, gameweek_id, league) DO NOTHING;

  GET DIAGNOSTICS inserted_count = ROW_COUNT;
  gameweek_id := gw.id;
  snapshots_created := inserted_count;
  RETURN NEXT;
END;
$$;

REVOKE ALL ON FUNCTION public.snapshot_due_gameweek(timestamptz) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.snapshot_user_team_before_change()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  gw RECORD;
BEGIN
  IF jsonb_typeof(OLD.starters) <> 'array'
     OR jsonb_typeof(OLD.bench) <> 'array'
     OR jsonb_array_length(OLD.starters) <> 11
     OR jsonb_array_length(OLD.bench) <> 4 THEN
    RETURN NEW;
  END IF;

  SELECT g.id, g.deadline_time, COALESCE(g.season_id, 96668) AS season_id
  INTO gw
  FROM public.gameweeks g
  WHERE g.deadline_time IS NOT NULL
    AND g.deadline_time <= now()
    AND COALESCE(g.season_id, 96668) IN (96668, 96518)
  ORDER BY g.deadline_time DESC
  LIMIT 1;

  IF NOT FOUND OR OLD.created_at > gw.deadline_time THEN RETURN NEW; END IF;

  INSERT INTO public.user_squads (
    user_id, name, budget, total_points, gameweek_id, starters, bench,
    captain_id, vice_captain_id, season_id, league
  )
  VALUES (
    OLD.user_id, OLD.team_name, OLD.budget_spent, 0, gw.id,
    ARRAY(SELECT jsonb_array_elements_text(OLD.starters)::bigint),
    ARRAY(SELECT jsonb_array_elements_text(OLD.bench)::bigint),
    OLD.captain_id::bigint, OLD.vice_captain_id::bigint, gw.season_id, OLD.league
  )
  ON CONFLICT (user_id, gameweek_id, league) DO NOTHING;

  RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.snapshot_user_team_before_change() FROM PUBLIC;
