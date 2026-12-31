import { SECRET_EVENT_ENABLED } from '../src/lib/secret-event';
import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';

config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string
);

async function createSquadSnapshots(gameweekId: number) {
  console.log(`📸 Создаем снимки составов для тура ${gameweekId}...`);

  // 1. Получаем все текущие команды пользователей
  const league = process.argv[3] === 'ucl' ? 'ucl' : 'epl';
  const seasonId = league === 'ucl' ? 96518 : 96668;
  const { data: userTeams, error: teamsError } = await supabase
    .from('user_teams')
    .select('*')
    .eq('league', league);

  if (teamsError || !userTeams) {
    return console.error('❌ Ошибка загрузки команд:', teamsError);
  }

  const snapshotsToInsert = userTeams.map(team => ({
    user_id: team.user_id,
    gameweek_id: gameweekId,
    season_id: seasonId,
    league,
    name: team.team_name,
    budget: team.budget_spent, // Или remaining_budget, смотря что ты хранишь
    starters: team.starters || [],
    bench: team.bench || [],
    captain_id: team.captain_id,
    vice_captain_id: team.vice_captain_id,
    ...(SECRET_EVENT_ENABLED ? {
      secret_event_player_id: team.secret_event_player_id ?? null,
      secret_event_player_id_2: team.secret_event_player_id_2 ?? null,
      clean_sheet_goalkeeper_id: team.clean_sheet_goalkeeper_id ?? null,
      clean_sheet_defender_id: team.clean_sheet_defender_id ?? null,
    } : {}),
    total_points: 0 // Очки пока 0, они посчитаются после матчей
  }));

  // 2. Массово сохраняем снимки в user_squads
  if (snapshotsToInsert.length > 0) {
    const { error: insertError } = await supabase
      .from('user_squads')
      .upsert(snapshotsToInsert, {
        onConflict: 'user_id,gameweek_id,league',
        ignoreDuplicates: !SECRET_EVENT_ENABLED,
      });

    if (insertError) {
      console.error('❌ Ошибка при создании снимков:', insertError.message);
    } else {
      console.log(`✅ Успешно зафиксировано составов: ${snapshotsToInsert.length}`);
    }
  }
}

// Пример вызова для фиксации составов 1-го тура
// В идеале этот скрипт должен запускаться по Cron ровно за минуту до первого матча тура
createSquadSnapshots(104);