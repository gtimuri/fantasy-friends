import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';

config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY as string
);

const SEASON_ID = 96668;

async function calculateUserSquadPoints(gameweekId: number) {
  console.log(`📊 Запускаем подсчет очков пользователей для тура ${gameweekId}...`);

  // 1. Получаем очки всех игроков за этот тур из таблицы player_match_stats
  const { data: playerStats, error: statsError } = await supabase
    .from('player_match_stats')
    .select('player_id, points_earned')
    .eq('gameweek_id', gameweekId);

  if (statsError || !playerStats) {
    console.error('❌ Ошибка загрузки статистики игроков:', statsError?.message);
    process.exitCode = 1;
    return;
  }

  // Создаем удобную карту (словарь) { player_id: points_earned }
  const pointsMap = new Map<number, number>();
  for (const stat of playerStats) {
    pointsMap.set(stat.player_id, (pointsMap.get(stat.player_id) || 0) + Number(stat.points_earned || 0));
  }
  console.log(`✅ Загружено очков игроков из матчей: ${pointsMap.size}`);

  // 2. Получаем зафиксированные составы пользователей (снимки) для этого тура
  const { data: userSquads, error: squadsError } = await supabase
    .from('user_squads')
    .select('*')
    .eq('gameweek_id', gameweekId)
    .eq('season_id', SEASON_ID);

  if (squadsError || !userSquads) {
    console.error('❌ Ошибка загрузки составов пользователей:', squadsError?.message);
    process.exitCode = 1;
    return;
  }

  if (userSquads.length === 0) {
    console.log(`⚠️ Для тура ${gameweekId} не найдено зафиксированных составов в user_squads.`);
    return;
  }

  for (const squad of userSquads) {
    let totalPoints = 0;
    const captainPoints = pointsMap.get(squad.captain_id) || 0;
    const activeCaptainId = captainPoints !== 0 ? squad.captain_id : squad.vice_captain_id;

    // Считаем основу (100% очков)
    const starters = squad.starters || [];
    for (const playerId of starters) {
      const pts = pointsMap.get(playerId) || 0;
      let scoredPoints = pts;
      
      // Если игрок — капитан, удваиваем его очки (х2)
      if (playerId === activeCaptainId) {
        scoredPoints *= 2;
      }
      
      totalPoints += scoredPoints;
    }

    // Считаем скамейку (50% очков)
    const bench = squad.bench || [];
    for (const playerId of bench) {
      const pts = pointsMap.get(playerId) || 0;
      totalPoints += (pts * 0.5);
    }

    // Округляем до 1 знака после запятой (чтобы избежать длинных хвостов типа 12.50000001)
    totalPoints = Math.round(totalPoints * 10) / 10;

    // 3. Сохраняем итоговый счет в user_squads
    const { error: updateError } = await supabase
      .from('user_squads')
      .update({ total_points: totalPoints })
      .eq('id', squad.id);

    if (updateError) {
      console.error(`❌ Ошибка обновления очков для состава ${squad.id}:`, updateError.message);
    } else {
      console.log(`👤 Пользователь (${squad.user_id.slice(0, 6)}...): набрал ${totalPoints} очков в туре ${gameweekId}`);
    }
  }

  const { data: allSquads, error: allSquadsError } = await supabase
    .from('user_squads')
    .select('user_id, total_points')
    .eq('season_id', SEASON_ID);
  if (allSquadsError) {
    console.error('❌ Ошибка загрузки итогов команд:', allSquadsError.message);
    process.exitCode = 1;
    return;
  }

  const userTotals = new Map<string, number>();
  for (const squad of allSquads || []) {
    userTotals.set(squad.user_id, (userTotals.get(squad.user_id) || 0) + Number(squad.total_points || 0));
  }
  for (const [userId, totalPoints] of userTotals) {
    const { error: teamUpdateError } = await supabase
      .from('user_teams')
      .update({ total_points: totalPoints })
      .eq('user_id', userId);
    if (teamUpdateError) {
      console.error(`❌ Ошибка обновления рейтинга пользователя ${userId}:`, teamUpdateError.message);
    }
  }

  console.log(`🎉 Подсчет очков для тура ${gameweekId} успешно завершен!`);
}

// Запускаем расчет для 1-го тура
calculateUserSquadPoints(1);