-- Restore Nick Woltemade as an archived EPL player.
-- He remains visible in historical snapshots but is not available in the current market.

INSERT INTO public.players (
  id, team_id, name, slug, short_name, position, jersey_number, price, total_points
)
VALUES (
  980623, NULL, 'Ник Вольтемаде', 'nick-woltemade', 'Н. Вольтемаде', 'F', 27, 5.0, 0
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  slug = EXCLUDED.slug,
  short_name = EXCLUDED.short_name,
  position = EXCLUDED.position,
  jersey_number = EXCLUDED.jersey_number;

INSERT INTO public.player_league_data (player_id, league, price, total_points, price_locked)
VALUES (980623, 'epl', 5.0, 0, true)
ON CONFLICT (player_id, league) DO NOTHING;

-- Tour 1: unused substitute, 0 points.
INSERT INTO public.player_match_stats (
  player_id, gameweek_id, fixture_id, minutes_played, points_earned
)
VALUES (980623, 1, 16363246, 0, 0)
ON CONFLICT (player_id, fixture_id) DO NOTHING;

-- Tour 2: 19 minutes and one assist: 1 appearance point + 3 assist points.
INSERT INTO public.player_match_stats (
  player_id, gameweek_id, fixture_id, minutes_played, assists, points_earned
)
VALUES (980623, 2, 16363256, 19, 1, 4)
ON CONFLICT (player_id, fixture_id) DO NOTHING;
