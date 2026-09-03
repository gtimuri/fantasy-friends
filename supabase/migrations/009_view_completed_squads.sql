-- Allow authenticated users to inspect historical squads after a gameweek is complete.
-- Current user squad policies can remain in place; this adds a separate read policy.

DROP POLICY IF EXISTS "Users can view completed squad snapshots" ON public.user_squads;

CREATE POLICY "Users can view completed squad snapshots"
  ON public.user_squads
  FOR SELECT
  TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.gameweeks gw
      WHERE gw.id = user_squads.gameweek_id
        AND (
          gw.is_finished = true
          OR (
            EXISTS (
              SELECT 1
              FROM public.fixtures f
              WHERE f.season_id = gw.season_id
                AND f.round = COALESCE(gw.round, gw.id)
            )
            AND NOT EXISTS (
              SELECT 1
              FROM public.fixtures f
              WHERE f.season_id = gw.season_id
                AND f.round = COALESCE(gw.round, gw.id)
                AND COALESCE(f.status, '') NOT IN ('finished', 'FT', 'ended')
            )
          )
        )
    )
  );
