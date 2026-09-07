import { config } from 'dotenv';
config({ path: '.env.local' });
import { createClient } from '@supabase/supabase-js';
import { getLeagueConfig } from '../src/lib/league-config';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string;
const supabase = createClient(supabaseUrl, supabaseKey);

const argumentsList = process.argv.slice(2);
const leagueArgumentIndex = argumentsList.indexOf('--league');
const league = leagueArgumentIndex >= 0 ? argumentsList[leagueArgumentIndex + 1] || 'epl' : 'epl';
const leagueConfig = getLeagueConfig(league);

const headers = {
  'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

// === 1. ДОБАВЛЯЕМ СЛОВАРЬ ТРАВМ ===
const translateInjuryReason = (reason: string | null): string | null => {
  if (!reason) return null;
  
  const dict: Record<string, string> = {
    'muscle injury': 'Мышечная травма',
    'knee injury': 'Травма колена',
    'cruciate ligament injury': 'Разрыв крестообразных связок',
    'knock injury': 'Микротравма',
    'thigh injury': 'Травма бедра',
    'hamstring injury': 'Травма задней поверхности бедра',
    'ankle injury': 'Травма голеностопа',
    'physical discomfort': 'Физический дискомфорт',
    'groin injury': 'Травма паха',
    'calf injury': 'Травма икроножной мышцы',
    'meniscus injury': 'Травма мениска',
    'shoulder injury': 'Травма плеча',
    'back injury': 'Травма спины',
    'achilles tendon injury': 'Травма ахилла',
    'foot injury': 'Травма стопы',
    'unknown': 'Причина неизвестна',
    'leg injury': 'Травма ноги',
    'ligament injury': 'Травма связок',
    'shin injury': 'Травма голени',
    'hip injury': 'Травма тазобедренного сустава',
    'strain injury': 'Растяжение',
    'rib injury': 'Травма ребер',
    'wrist injury': 'Травма запястья',
    'broken foot': 'Перелом стопы',
    'elbow injury': 'Травма локтя',
    'illness': 'Болезнь',
    'heart problems': 'Проблемы с сердцем',
    'contusion': 'Ушиб',
    'concussion': 'Сотрясение',
    'virus': 'Вирус'
  };

  const lower = reason.toLowerCase().trim();
  return dict[lower] || reason; 
};

async function importPlayers() {
  console.log(`📥 Получаем команды турнира ${leagueConfig.label} из сезона ${leagueConfig.seasonId}...`);
  const { data: seasonFixtures, error: fixturesError } = await supabase
    .from('fixtures')
    .select('home_team_id, away_team_id')
    .eq('season_id', leagueConfig.seasonId);

  if (fixturesError) {
    console.error('❌ Ошибка при получении матчей сезона:', fixturesError);
    return;
  }

  const fixtureTeamIds = Array.from(new Set(
    (seasonFixtures || []).flatMap(fixture => [fixture.home_team_id, fixture.away_team_id]),
  ));
  const allowedTeamIds = leagueConfig.teamIds
    ? fixtureTeamIds.filter(teamId => leagueConfig.teamIds!.includes(teamId))
    : fixtureTeamIds;

  const { data: teams, error: teamsError } = allowedTeamIds.length > 0
    ? await supabase.from('teams').select('id, name').in('id', allowedTeamIds)
    : { data: [], error: null };

  if (teamsError || !teams) {
    console.error('❌ Ошибка при получении команд:', teamsError);
    return;
  }

  console.log(`✅ Найдено команд в турнире: ${teams.length}\n`);

  for (const team of teams) {
    console.log(`🔄 Загружаем игроков для команды: ${team.name} (ID: ${team.id})...`);
    const url = `https://sportapi7.p.rapidapi.com/api/v1/team/${team.id}/players`;

    try {
      const res = await fetch(url, { headers });
      if (!res.ok) {
        console.error(`  ❌ Ошибка HTTP для команды ${team.name}: ${res.status}`);
        continue;
      }

      const data = await res.json();
      const list = data.players || [];

      if (list.length === 0) {
        console.log(`  ⚠️ Игроки не найдены для ${team.name}`);
        continue;
      }

      // === 2. ДОСТАЕМ СУЩЕСТВУЮЩИХ ИГРОКОВ (ДЛЯ ЗАЩИТЫ ИМЕН) ===
      const apiPlayerIds = list.map((item: any) => item.player.id);
      const { data: existingPlayers } = await supabase
        .from('players')
        .select('id, name, name_locked')
        .in('id', apiPlayerIds);

      const existingMap = new Map(existingPlayers?.map(p => [p.id, p]));
      // ========================================================

      const playersToUpsert = list.map((item: any) => {
        const p = item.player;
        
        // === 3. ПРОВЕРЯЕМ ФЛАГ БЛОКИРОВКИ ===
        const existing = existingMap.get(p.id);
        const isLocked = existing?.name_locked === true;

        return {
          id: p.id,
          team_id: team.id,
          // Сохраняем имя, если оно заблокировано
          name: isLocked ? existing.name : (p.fieldTranslations?.nameTranslation?.ru || p.name),
          slug: p.slug || null,
          short_name: p.fieldTranslations?.shortNameTranslation?.ru || p.shortName || null,
          position: p.position || 'M', // G, D, M, F
          jersey_number: p.jerseyNumber ? parseInt(p.jerseyNumber, 10) : (p.shirtNumber || null),
          injury_status: p.injury?.status || null,
          // === 4. ПЕРЕВОДИМ ТРАВМЫ ===
          injury_reason: translateInjuryReason(p.injury?.reason),
          injury_return_date: p.injury?.endDateTimestamp ? new Date(p.injury.endDateTimestamp * 1000).toISOString() : null,
          injury_updated_at: p.injury?.updateDateTimestamp ? new Date(p.injury.updateDateTimestamp * 1000).toISOString() : null,
        };
      });

      const { error: upsertError } = await supabase
        .from('players')
        .upsert(playersToUpsert, { onConflict: 'id' });

      if (upsertError) {
        console.error(`  ❌ Ошибка сохранения игроков команды ${team.name}:`, upsertError.message);
      } else {
        console.log(`  ✅ Успешно сохранено игроков: ${playersToUpsert.length}`);
      }

      // Небольшая задержка, чтобы не превысить лимиты API
      await new Promise((resolve) => setTimeout(resolve, 500));

    } catch (err) {
      console.error(`  ❌ Ошибка при обработке ${team.name}:`, err);
    }
  }

  console.log('\n🎉 Импорт всех игроков завершен!');
}
importPlayers();