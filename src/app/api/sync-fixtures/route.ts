export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getRussianTeamName } from '@/lib/team-names';
import { isCronAuthorized } from '@/lib/cron-auth';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! 
);

const TOURNAMENT_ID = 17;
const SEASON_ID = 96668;
const apiOptions = {
  headers: {
    'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
    'x-rapidapi-key': process.env.RAPIDAPI_KEY!,
  },
};

export async function GET(request: Request) {
   if (!isCronAuthorized(request)) {
     return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
   }
   try {
     const events: any[] = [];
     for (let round = 1; round <= 38; round++) {
       const response = await fetch(
         `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/${TOURNAMENT_ID}/season/${SEASON_ID}/events/round/${round}`,
         { ...apiOptions, cache: 'no-store' }
       );
       if (!response.ok) throw new Error(`SportAPI7 round ${round}: HTTP ${response.status}`);
       const data = await response.json();
       events.push(...(data.events || []));
     }
     if (events.length === 0) throw new Error('SportAPI7 не вернул матчи сезона');
 
     const teams = new Map<number, any>();
     const fixtures = events.map((event: any) => {
       for (const team of [event.homeTeam, event.awayTeam]) {
         teams.set(team.id, {
           id: team.id,
          name: getRussianTeamName(team.id, team.name),
          short_name: getRussianTeamName(team.id, team.shortName || team.name),
           slug: team.slug || null,
         });
       }
       return {
         id: event.id,
         season_id: SEASON_ID,
         round: event.roundInfo?.round || event.round || 1,
         home_team_id: event.homeTeam.id,
         away_team_id: event.awayTeam.id,
         start_time: new Date(event.startTimestamp * 1000).toISOString(),
         status: event.status?.type || 'notstarted',
         home_score: event.homeScore?.current ?? null,
         away_score: event.awayScore?.current ?? null,
       };
     });
 
     const { error: teamsError } = await supabase.from('teams').upsert(Array.from(teams.values()), { onConflict: 'id' });
     if (teamsError) throw teamsError;
     const { error: fixturesError } = await supabase.from('fixtures').upsert(fixtures, { onConflict: 'id' });
     if (fixturesError) throw fixturesError;
 
    const gameweeks = Array.from(new Set(fixtures.map((fixture) => fixture.round))).map((round) => {
       const firstMatch = fixtures
         .filter((fixture) => fixture.round === round)
         .sort((a, b) => a.start_time.localeCompare(b.start_time))[0];
       return {
         id: round,
         name: `Тур ${round}`,
         deadline_time: new Date(new Date(firstMatch.start_time).getTime() - 90 * 60000).toISOString(),
         is_current: false,
       };
     });
     const currentGameweek = gameweeks.find((gameweek) => new Date(gameweek.deadline_time).getTime() > Date.now()) || gameweeks[0];
     if (currentGameweek) currentGameweek.is_current = true;
     const { error: gameweeksError } = await supabase.from('gameweeks').upsert(gameweeks, { onConflict: 'id' });
     if (gameweeksError) throw gameweeksError;
 
     return NextResponse.json({ success: true, message: `SportAPI7: синхронизировано матчей: ${fixtures.length}` });
   } catch (error: any) {
     console.error('Ошибка синхронизации SportAPI7:', error);
     return NextResponse.json({ success: false, error: error.message }, { status: 500 });
   }
}