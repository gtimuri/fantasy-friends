ALTER TABLE public.user_squads
  ADD COLUMN IF NOT EXISTS secret_event_player_1_success boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS secret_event_player_2_success boolean NOT NULL DEFAULT false;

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
  FOR gw IN
    SELECT DISTINCT ON (g.league)
      g.id, g.deadline_time, g.season_id, g.league
    FROM public.gameweeks g
    WHERE g.deadline_time IS NOT NULL
      AND g.deadline_time <= p_now
      AND g.league IN ('epl', 'ucl')
    ORDER BY g.league, g.deadline_time DESC
  LOOP
    INSERT INTO public.user_squads (
      user_id, name, budget, total_points, gameweek_id, starters, bench,
      captain_id, vice_captain_id, season_id, league,
      secret_event_player_id, secret_event_player_id_2
    )
    SELECT
      ut.user_id, ut.team_name, ut.budget_spent, 0, gw.id,
      ARRAY(SELECT jsonb_array_elements_text(ut.starters)::bigint),
      ARRAY(SELECT jsonb_array_elements_text(ut.bench)::bigint),
      ut.captain_id::bigint, ut.vice_captain_id::bigint,
      gw.season_id, ut.league,
      ut.secret_event_player_id, ut.secret_event_player_id_2
    FROM public.user_teams ut
    WHERE ut.league = gw.league
      AND ut.created_at <= gw.deadline_time
      AND jsonb_typeof(ut.starters) = 'array'
      AND jsonb_typeof(ut.bench) = 'array'
      AND jsonb_array_length(ut.starters) = 11
      AND jsonb_array_length(ut.bench) = 4
    ON CONFLICT (user_id, gameweek_id, league) DO NOTHING;

    GET DIAGNOSTICS inserted_count = ROW_COUNT;
    gameweek_id := gw.id;
    snapshots_created := inserted_count;
    RETURN NEXT;
  END LOOP;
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
     OR jsonb_array_length(OLD.bench) <> 4 THEN
    RETURN NEW;
  END IF;

  SELECT g.id, g.deadline_time, g.season_id
  INTO gw
  FROM public.gameweeks g
  WHERE g.league = OLD.league
    AND g.deadline_time IS NOT NULL
    AND g.deadline_time <= now()
  ORDER BY g.deadline_time DESC
  LIMIT 1;

  IF NOT FOUND OR OLD.created_at > gw.deadline_time THEN RETURN NEW; END IF;

  INSERT INTO public.user_squads (
    user_id, name, budget, total_points, gameweek_id, starters, bench,
    captain_id, vice_captain_id, season_id, league,
    secret_event_player_id, secret_event_player_id_2
  )
  VALUES (
    OLD.user_id, OLD.team_name, OLD.budget_spent, 0, gw.id,
    ARRAY(SELECT jsonb_array_elements_text(OLD.starters)::bigint),
    ARRAY(SELECT jsonb_array_elements_text(OLD.bench)::bigint),
    OLD.captain_id::bigint, OLD.vice_captain_id::bigint,
    gw.season_id, OLD.league,
    OLD.secret_event_player_id, OLD.secret_event_player_id_2
  )
  ON CONFLICT (user_id, gameweek_id, league) DO NOTHING;

  RETURN NEW;
END;
$$;

INSERT INTO public.secret_events (
  gameweek_id, mechanic, title, description, config, is_active
)
VALUES (
  11,
  'CLEAN_SHEET_LINK',
  'Сухая связка',
  'Выбери одного вратаря и одного защитника. Если оба из одного клуба — каждый сухой матч приносит +1. Если из разных клубов — каждый сухой матч приносит +2.',
  '{"selected_players":2,"selected_positions":["G","D"],"clean_sheet_minutes":60,"clean_sheet_goals_conceded":0,"same_team_reward_points":1,"different_team_reward_points":2,"success_fields":["secret_event_player_1_success","secret_event_player_2_success"]}'::jsonb,
  true
)
ON CONFLICT (gameweek_id) DO UPDATE SET
  mechanic = EXCLUDED.mechanic,
  title = EXCLUDED.title,
  description = EXCLUDED.description,
  config = EXCLUDED.config,
  is_active = EXCLUDED.is_active,
  updated_at = now();
