import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';

// Обходим SSL-ошибки SportAPI7
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY as string;
const API_OPTIONS = {
  method: 'GET',
  headers: {
    'x-rapidapi-key': RAPIDAPI_KEY,
    'x-rapidapi-host': 'sportapi7.p.rapidapi.com'
  }
};

const LEAGUE_MAP: Record<string, number> = {
  'epl': 17, // АПЛ
  'ucl': 7,  // Лига Чемпионов
};

export async function syncStandings(leagueSlug: string) {
  try {
    const tournamentId = LEAGUE_MAP[leagueSlug];
    if (!tournamentId) return console.error(`❌ Неизвестная лига: ${leagueSlug}`);

    console.log(`\n📊 Обновляем турнирную таблицу для ${leagueSlug.toUpperCase()}...`);

    // 1. Получаем список всех сезонов
    const seasonsRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/${tournamentId}/seasons`, API_OPTIONS);
    const seasonsData = await seasonsRes.json();

    if (!seasonsData.seasons || seasonsData.seasons.length === 0) {
      return console.log('⚠️ API не вернуло список сезонов.');
    }

    let standingsData = null;
    let foundSeason = null;

    // 2. Умный поиск: проверяем сезоны по очереди, пока не найдем тот, где есть таблица
    for (const season of seasonsData.seasons) {
      console.log(`🔍 Проверяем сезон: ${season.id} (${season.year})...`);
      const tableRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/${tournamentId}/season/${season.id}/standings/total`, API_OPTIONS);
      
      if (tableRes.ok) {
        const tableJson = await tableRes.json();
        // Если API вернул таблицу и в ней есть команды — берем её!
        if (tableJson.standings && tableJson.standings.length > 0) {
          standingsData = tableJson;
          foundSeason = season;
          break;
        }
      } else {
         console.log(`  ➖ Сезон ${season.id} пуст (Ошибка ${tableRes.status}), ищем дальше...`);
      }
    }

    if (!standingsData) {
      return console.log('⚠️ Не удалось найти готовую турнирную таблицу ни для одного из последних сезонов.');
    }

    console.log(`✅ Найдена таблица для сезона ${foundSeason.year}! Сохраняем...`);
    const rows = standingsData.standings[0]?.rows || [];

    const upsertData = rows.map((row: any) => ({
      league: leagueSlug,
      position: row.position,
      team_id: row.team?.id,
      team_name: row.team?.name,
      played: row.matches,
      won: row.wins,
      draw: row.draws,
      lost: row.losses,
      goals_for: row.scoresFor,
      goals_against: row.scoresAgainst,
      points: row.points
    }));

    // 3. Сохраняем в БД
    const { error } = await supabase
      .from('league_standings')
      .upsert(upsertData, { onConflict: 'league,team_id' });

    if (error) throw error;

    console.log(`🎉 Таблица ${leagueSlug.toUpperCase()} успешно сохранена! (${upsertData.length} команд)`);
  } catch (e) {
    console.error('❌ Ошибка синхронизации таблицы:', e);
  }
}

if (require.main === module) {
  const leagueArg = process.argv[2]?.replace('--league=', '') || 'epl';
  syncStandings(leagueArg);
}