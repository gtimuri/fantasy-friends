import { config } from 'dotenv';
config({ path: '.env.local' });
import { createClient } from '@supabase/supabase-js';
import { getRussianTeamName } from '../src/lib/team-names';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string
);

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

const SEASON_ID = 96668;
const TOTAL_ROUNDS = 38;

async function importFixturesWithTeams() {
  console.log('🚀 Начинаем сбор команд и импорт календаря для сезона 26/27...');

  const teamsMap = new Map<number, any>();
  const allFixtures: any[] = [];

  for (let round = 1; round <= TOTAL_ROUNDS; round++) {
    const url = `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/17/season/${SEASON_ID}/events/round/${round}`;
    
    try {
      const res = await fetch(url, { headers });
      if (!res.ok) {
          const errorBody = await res.text();
          throw new Error(`SportAPI7 round ${round}: HTTP ${res.status} ${errorBody}`);
      }

      const data = await res.json();
      const events = data.events || [];

      for (const event of events) {
        if (event.homeTeam) {
          teamsMap.set(event.homeTeam.id, {
            id: event.homeTeam.id,
            name: getRussianTeamName(event.homeTeam.id, event.homeTeam.name),
            slug: event.homeTeam.slug,
            short_name: getRussianTeamName(event.homeTeam.id, event.homeTeam.shortName),
          });
        }
        if (event.awayTeam) {
          teamsMap.set(event.awayTeam.id, {
            id: event.awayTeam.id,
            name: getRussianTeamName(event.awayTeam.id, event.awayTeam.name),
            slug: event.awayTeam.slug,
            short_name: getRussianTeamName(event.awayTeam.id, event.awayTeam.shortName),
          });
        }

        allFixtures.push({
          id: event.id,
          season_id: SEASON_ID,
          round: round,
          home_team_id: event.homeTeam.id,
          away_team_id: event.awayTeam.id,
          start_time: new Date(event.startTimestamp * 1000).toISOString(),
          status: event.status?.type || 'notstarted',
          home_score: event.homeScore?.current ?? null,
          away_score: event.awayScore?.current ?? null,
        });
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    } catch (err) {
        throw err;
    }
  }

  console.log(`📦 Найдено уникальных команд для сезона: ${teamsMap.size}`);
  console.log(`📅 Всего собрано матчей: ${allFixtures.length}`);

  // 1. Сохраняем/обновляем команды в базе
  const teamsArray = Array.from(teamsMap.values());
  const { error: teamsError } = await supabase
    .from('teams')
    .upsert(teamsArray, { onConflict: 'id' });

  if (teamsError) {
    console.error('❌ Ошибка сохранения команд в БД:', teamsError.message);
    process.exitCode = 1;
    return;
  }
  console.log('✅ Все команды сезона успешно синхронизированы в таблице `teams`!');

  // 2. Сохраняем матчи в таблицу fixtures
  const { error: fixturesError } = await supabase
    .from('fixtures')
    .upsert(allFixtures, { onConflict: 'id' });

  if (fixturesError) {
    console.error('❌ Ошибка сохранения матчей в БД:', fixturesError.message);
    process.exitCode = 1;
  } else {
    console.log('✅ Календарь матчей сезона 26/27 полностью и успешно импортирован!');
  }
}

importFixturesWithTeams();