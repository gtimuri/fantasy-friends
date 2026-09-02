import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { getRussianTeamName } from '../src/lib/team-names';

config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string,
);
const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};
const TOURNAMENT_ID = 7;
const SEASON_ID = 96518;
const TOTAL_ROUNDS = 8;

async function main() {
  const fixtures: any[] = [];
  const teams = new Map<number, any>();
  const gameweeks: any[] = [];

  for (let round = 1; round <= TOTAL_ROUNDS; round++) {
    const response = await fetch(
      `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/${TOURNAMENT_ID}/season/${SEASON_ID}/events/round/${round}`,
      { headers },
    );
    if (!response.ok) throw new Error(`UCL round ${round}: HTTP ${response.status}`);
    const data = await response.json();
    const events = data.events || [];
    const firstEvent = events[0];

    gameweeks.push({
      league: 'ucl',
      season_id: SEASON_ID,
      round,
      name: `Тур ${round}`,
      deadline_time: firstEvent?.startTimestamp
        ? new Date(firstEvent.startTimestamp * 1000).toISOString()
        : null,
      is_current: round === 1,
      is_finished: events.length > 0 && events.every((event: any) => event.status?.type === 'finished'),
    });

    for (const event of events) {
      if (!event.homeTeam || !event.awayTeam) continue;
      for (const team of [event.homeTeam, event.awayTeam]) {
        teams.set(team.id, {
          id: team.id,
          name: getRussianTeamName(team.id, team.name),
          short_name: getRussianTeamName(team.id, team.shortName || team.name),
          slug: team.slug || null,
          logo_url: `https://img.sofascore.com/api/v1/team/${team.id}/image`,
        });
      }
      fixtures.push({
        id: event.id,
        season_id: SEASON_ID,
        round,
        home_team_id: event.homeTeam.id,
        away_team_id: event.awayTeam.id,
        start_time: new Date(event.startTimestamp * 1000).toISOString(),
        status: event.status?.type || 'notstarted',
        home_score: event.homeScore?.current ?? null,
        away_score: event.awayScore?.current ?? null,
      });
    }
  }

  const { error: teamsError } = await supabase.from('teams').upsert([...teams.values()], { onConflict: 'id' });
  if (teamsError) throw teamsError;
  const { error: fixturesError } = await supabase.from('fixtures').upsert(fixtures, { onConflict: 'id' });
  if (fixturesError) throw fixturesError;
  const { error: gameweeksError } = await supabase
    .from('gameweeks')
    .upsert(gameweeks, { onConflict: 'league,round' });
  if (gameweeksError) throw gameweeksError;
  console.log(`UCL: импортировано матчей ${fixtures.length}, туров ${gameweeks.length}, команд ${teams.size}`);
}

main().catch(error => {
  console.error('Ошибка импорта UCL:', error);
  process.exitCode = 1;
});