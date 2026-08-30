-- Fantasy & Friends
-- Automatic gameweek squad snapshots.
--
-- Creates:
-- 1. A function that snapshots the latest gameweek whose deadline has passed.
-- 2. A safety trigger that preserves the OLD team if a user edits it
--    after the deadline but before Cron has created the snapshot.
--
-- Cron itself is NOT enabled in this migration.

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
  SELECT
    g.id,
    g.deadline_time,
    COALESCE(g.season_id, 96668) AS season_id
  INTO gw
  FROM public.gameweeks g
  WHERE g.deadline_time IS NOT NULL
    AND g.deadline_time <= p_now
    AND COALESCE(g.season_id, 96668) = 96668
  ORDER BY g.deadline_time DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN;
  END IF;

  INSERT INTO public.user_squads (
    user_id,
    name,
    budget,
    total_points,
    gameweek_id,
    starters,
    bench,
    captain_id,
    vice_captain_id,
    season_id
  )
  SELECT
    ut.user_id,
    ut.team_name,
    ut.budget_spent,
    0,
    gw.id,
    ARRAY(
      SELECT jsonb_array_elements_text(ut.starters)::bigint
    ),
    ARRAY(
      SELECT jsonb_array_elements_text(ut.bench)::bigint
    ),
    ut.captain_id::bigint,
    ut.vice_captain_id::bigint,
    gw.season_id
  FROM public.user_teams ut
  WHERE ut.created_at <= gw.deadline_time
    AND jsonb_typeof(ut.starters) = 'array'
    AND jsonb_typeof(ut.bench) = 'array'
    AND jsonb_array_length(ut.starters) = 11
    AND jsonb_array_length(ut.bench) = 4
  ON CONFLICT ON CONSTRAINT unique_user_gameweek DO NOTHING;

  GET DIAGNOSTICS inserted_count = ROW_COUNT;

  gameweek_id := gw.id;
  snapshots_created := inserted_count;
  RETURN NEXT;
END;
$$;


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
     OR jsonb_array_length(OLD.bench) <> 4
  THEN
    RETURN NEW;
  END IF;

  /*
    Find ONLY the latest gameweek whose deadline has already passed.

    If Cron has not yet snapshotted this user, preserve the OLD team
    before the update is allowed to continue.
  */
  SELECT
    g.id,
    g.deadline_time,
    COALESCE(g.season_id, 96668) AS season_id
  INTO gw
  FROM public.gameweeks g
  WHERE g.deadline_time IS NOT NULL
    AND g.deadline_time <= now()
    AND COALESCE(g.season_id, 96668) = 96668
  ORDER BY g.deadline_time DESC
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NEW;
  END IF;

  -- A user created after this deadline did not participate in that GW.
  IF OLD.created_at > gw.deadline_time THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.user_squads (
    user_id,
    name,
    budget,
    total_points,
    gameweek_id,
    starters,
    bench,
    captain_id,
    vice_captain_id,
    season_id
  )
  VALUES (
    OLD.user_id,
    OLD.team_name,
    OLD.budget_spent,
    0,
    gw.id,
    ARRAY(
      SELECT jsonb_array_elements_text(OLD.starters)::bigint
    ),
    ARRAY(
      SELECT jsonb_array_elements_text(OLD.bench)::bigint
    ),
    OLD.captain_id::bigint,
    OLD.vice_captain_id::bigint,
    gw.season_id
  )
  ON CONFLICT ON CONSTRAINT unique_user_gameweek DO NOTHING;

  RETURN NEW;
END;
$$;


DROP TRIGGER IF EXISTS snapshot_user_team_before_change
ON public.user_teams;

CREATE TRIGGER snapshot_user_team_before_change
BEFORE UPDATE OF
  team_name,
  budget_spent,
  starters,
  bench,
  captain_id,
  vice_captain_id
ON public.user_teams
FOR EACH ROW
EXECUTE FUNCTION public.snapshot_user_team_before_change();


-- Snapshot functions modify protected fantasy history.
-- Browser users must not be able to invoke them through Supabase RPC.
REVOKE ALL ON FUNCTION public.snapshot_due_gameweek(timestamptz) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.snapshot_user_team_before_change() FROM PUBLIC;