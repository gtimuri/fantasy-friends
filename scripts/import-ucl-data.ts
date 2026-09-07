import { config } from 'dotenv';
config({ path: '.env.local' });

import { createClient } from '@supabase/supabase-js';
import { getRussianTeamName } from '../src/lib/team-names';
import { UCL_TEAM_IDS } from '../src/lib/league-config';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL as string;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || (process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string);
const apiKey = process.env.RAPIDAPI_KEY as string;

const supabase = createClient(supabaseUrl, supabaseKey);

const headers = {
  'x-rapidapi-key': apiKey,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

const TOURNAMENT_ID = 7;
const SEASON_ID = 96518;

// === ДОБАВЛЯЕМ СЛОВАРЬ ТРАВМ ДЛЯ ЛЧ ===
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

async function fetchJson<T>(url: string): Promise<T> {
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status} for ${url}`);
  }
  return res.json() as Promise<T>;
}

async function importUclTeams() {
  const data = await fetchJson<{ teams?: any[] }>(
    `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/${TOURNAMENT_ID}/season/${SEASON_ID}/teams`
  );

  const teams = (data.teams ?? []).filter((team: any) => UCL_TEAM_IDS.includes(team.id));
  const teamsToUpsert = teams.map((team: any) => ({
    id: team.id,
    name: getRussianTeamName(team.id, team.name),
    short_name: getRussianTeamName(team.id, team.shortName || team.name),
    slug: team.slug || null,
    colors: team.teamColors || team.colors || null,
    logo_url: `https://img.sofascore.com/api/v1/team/${team.id}/image`,
  }));

  const { error } = await supabase.from('teams').upsert(teamsToUpsert, { onConflict: 'id' });

  if (error) {
    throw error;
  }

  console.log(`✅ Imported UCL teams: ${teamsToUpsert.length}`);
  return teamsToUpsert;
}

async function importUclPlayers() {
  const teamsData = await fetchJson<{ teams?: any[] }>(
    `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/${TOURNAMENT_ID}/season/${SEASON_ID}/teams`
  );

  const teams = (teamsData.teams ?? []).filter((team: any) => UCL_TEAM_IDS.includes(team.id));

  for (const team of teams) {
    if (!team?.id) {
      continue;
    }

    let playersResponse: { players?: any[] } | null = null;
    try {
      playersResponse = await fetchJson<{ players?: any[] }>(
        `https://sportapi7.p.rapidapi.com/api/v1/team/${team.id}/players`
      );
    } catch (error: any) {
      console.warn(`⚠️ Skipping team ${team.name ?? team.id}: players endpoint unavailable (${error.message})`);
      continue;
    }

    const list = playersResponse?.players ?? [];
    if (list.length === 0) continue;

    // === 1. ДОСТАЕМ СУЩЕСТВУЮЩИХ ИГРОКОВ ===
    const apiPlayerIds = list.map((item: any) => item.player.id);
    const { data: existingPlayers } = await supabase
      .from('players')
      .select('id, name, name_locked')
      .in('id', apiPlayerIds);

    const existingMap = new Map(existingPlayers?.map(p => [p.id, p]));
    // ==========================================

    const playersToUpsert = list.map((item: any) => {
      const p = item.player;
      
      // === 2. ПРОВЕРЯЕМ ФЛАГ ===
      const existing = existingMap.get(p.id);
      const isLocked = existing?.name_locked === true;

      return {
        id: p.id,
        team_id: team.id,
        // === 3. ФИКСИРУЕМ ТОЛЬКО КОЛОНКУ NAME ===
        name: isLocked ? existing.name : (p.fieldTranslations?.nameTranslation?.ru || p.name),
        slug: p.slug || null,
        short_name: p.fieldTranslations?.shortNameTranslation?.ru || p.shortName || null,
        position: p.position || 'M',
        jersey_number: p.jerseyNumber ? Number.parseInt(String(p.jerseyNumber), 10) : (p.shirtNumber ?? null),
        price: 5.0,
        injury_status: p.injury?.status || null,
        // === 4. ПЕРЕВОДИМ ТРАВМЫ НА ЛЕТУ ===
        injury_reason: translateInjuryReason(p.injury?.reason),
        injury_return_date: p.injury?.endDateTimestamp ? new Date(p.injury.endDateTimestamp * 1000).toISOString() : null,
        injury_updated_at: p.injury?.updateDateTimestamp ? new Date(p.injury.updateDateTimestamp * 1000).toISOString() : null,
      };
    });

    if (playersToUpsert.length > 0) {
      const { error } = await supabase.from('players').upsert(playersToUpsert, { onConflict: 'id' });
      if (error) {
        throw error;
      }
      const { error: leagueDataError } = await supabase
        .from('player_league_data')
        .upsert(playersToUpsert.map(player => ({
          player_id: player.id,
          league: 'ucl',
          price: 5.0,
          total_points: 0,
          price_locked: true,
        })), { onConflict: 'player_id,league', ignoreDuplicates: true });
      if (leagueDataError) throw leagueDataError;
      console.log(`✅ Team ${team.name}: imported ${playersToUpsert.length} players`);
    }

    await new Promise((resolve) => setTimeout(resolve, 300));
  }

  const allPlayers = await supabase.from('players').select('id', { count: 'exact' });
  console.log(`✅ Total players in DB after import: ${allPlayers.count ?? 'unknown'}`);
}

async function main() {
  console.log(`Importing UCL teams for tournament ${TOURNAMENT_ID}, season ${SEASON_ID}`);
  await importUclTeams();
  await importUclPlayers();
  console.log('🎉 UCL import complete');
}

main().catch((error) => {
  console.error('❌ UCL import failed:', error);
  process.exit(1);
});