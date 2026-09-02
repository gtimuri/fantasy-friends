-- Competition-specific player prices and points.
-- The shared players table remains the catalog; this table stores fantasy state.

CREATE TABLE IF NOT EXISTS public.player_league_data (
  player_id bigint NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  league text NOT NULL CHECK (league IN ('epl', 'ucl')),
  price numeric NOT NULL DEFAULT 5.0 CHECK (price >= 0),
  total_points numeric NOT NULL DEFAULT 0,
  price_locked boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (player_id, league)
);

ALTER TABLE public.player_league_data ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can read player league data" ON public.player_league_data;
CREATE POLICY "Public can read player league data"
  ON public.player_league_data
  FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE INDEX IF NOT EXISTS player_league_data_league_idx
  ON public.player_league_data (league);

-- Preserve existing EPL prices and points when migrating from players.
INSERT INTO public.player_league_data (player_id, league, price, total_points)
SELECT id, 'epl', COALESCE(price, 5.0), COALESCE(total_points, 0)
FROM public.players
ON CONFLICT (player_id, league) DO NOTHING;

-- UCL starts with its own locked baseline. It can be replaced by the UCL price list.
INSERT INTO public.player_league_data (player_id, league, price, total_points)
SELECT p.id, 'ucl', 5.0, 0
FROM public.players p
WHERE p.team_id IN (
  3250,42,2702,40,2836,2672,656,2673,2888,2704,2817,3002,
  3313,3052,2959,3061,2697,2058,1643,44,17,35,1644,2952,
  36360,1648,2816,2829,267828,2404,2218,3001,2714,2677,1164,2819
)
ON CONFLICT (player_id, league) DO NOTHING;
