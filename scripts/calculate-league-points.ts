import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { ScoringEngine, type ScoredPlayer } from '../src/lib/scoring';
import { getLeagueConfig } from '../src/lib/league-config';

config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceRoleKey) {
  throw new Error(
    'NEXT_PUBLIC_SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are required',
  );
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const argumentsList = process.argv.slice(2);
const leagueArgumentIndex = argumentsList.indexOf('--league');
const LEAGUE = leagueArgumentIndex >= 0 ? argumentsList[leagueArgumentIndex + 1] || 'epl' : 'epl';
const leagueConfig = getLeagueConfig(LEAGUE);
const SEASON_ID = leagueConfig.seasonId;

// Константы ивента АПЛ (Серверный источник правды)
const SECRET_EVENT_GW = 4;
// «Дуэль друзей» (АПЛ, 16 тур): победа в дуэли даёт +2, результат считает функция duel_compute_for_gameweek
const DUEL_GW = 16;
const DUEL_REWARD = 2;
// «Тайный союз» (АПЛ, 17 тур): победа команды 2 на 2 даёт +3 каждому участнику.
const TEAM_DUEL_GW = 17;
const TEAM_DUEL_REWARD = 3;
const CAPS: Record<string, number> = { G: 4.5, D: 5.5, M: 6.0, F: 6.5 };

interface SquadRow {
  id: string;
  user_id: string;
  starters: number[];
  bench: number[];
  captain_id: number;
  vice_captain_id: number;
  total_points: number | string | null;
  gameweek_id: number;
  secret_event_player_id: number | null;
  secret_event_player_id_2: number | null; // Второй игрок секретного ивента
  secret_event_success: boolean | null;
  secret_event_player_1_success: boolean | null;
  secret_event_player_2_success: boolean | null;
  clean_sheet_goalkeeper_id: number | null;
  clean_sheet_defender_id: number | null;
}

interface PredictionQuestion {
  gameweek: number;
  correctAnswer: boolean;
}

interface UserSeasonTotal {
  squadPoints: number;
  predictionPoints: number;
}

const roundToHalfPointPrecision = (points: number) =>
  Math.round(points * 10) / 10;

function toScoredPlayer(
  playerId: number,
  pointsMap: Map<number, number>,
  minutesMap: Map<number, number>,
): ScoredPlayer {
  return {
    id: Number(playerId),
    points: pointsMap.get(Number(playerId)) || 0,
    minutesPlayed: minutesMap.get(Number(playerId)) || 0,
  };
}

async function loadPredictionPoints(
  squads: SquadRow[],
): Promise<Map<string, number>> {
  const gameweekIds = Array.from(
    new Set(squads.map((squad) => Number(squad.gameweek_id))),
  );

  if (gameweekIds.length === 0) return new Map();

  const [{ data: questions, error: questionsError }, { data: predictions, error: predictionsError }] =
    await Promise.all([
      supabase
        .from('prediction_questions')
        .select('id, gameweek, correct_answer')
        .eq('league', LEAGUE)
        .in('gameweek', gameweekIds)
        .not('correct_answer', 'is', null),
      supabase
        .from('user_predictions')
        .select('user_id, gameweek, question_id, predicted_answer')
        .eq('league', LEAGUE)
        .in('gameweek', gameweekIds),
    ]);

  if (questionsError) throw questionsError;
  if (predictionsError) throw predictionsError;

  const questionMap = new Map<string, PredictionQuestion>();
  for (const question of questions || []) {
    questionMap.set(String(question.id), {
      gameweek: Number(question.gameweek),
      correctAnswer: question.correct_answer,
    });
  }

  const correctCounts = new Map<string, number>();
  for (const prediction of predictions || []) {
    const question = questionMap.get(String(prediction.question_id));
    if (!question) continue;
    if (question.gameweek !== Number(prediction.gameweek)) continue;
    if (prediction.predicted_answer !== question.correctAnswer) continue;

    const key = `${prediction.user_id}:${prediction.gameweek}`;
    correctCounts.set(key, Math.min((correctCounts.get(key) || 0) + 1, 3));
  }

  return correctCounts;
}

async function calculateLeaguePoints(gameweekId: number, dryRun: boolean) {
  const isUcl = LEAGUE === 'ucl';
  const fixtureRound = isUcl && gameweekId > 100 ? gameweekId - 100 : gameweekId;
  const dbGameweekId = isUcl && gameweekId < 100 ? gameweekId + 100 : gameweekId;

  console.log(
    `📊 Расчет тура: матчи (${fixtureRound}), составы (${dbGameweekId})${dryRun ? ' (DRY RUN)' : ''}...`,
  );

  const { data: fixtures, error: fixturesError } = await supabase
    .from('fixtures')
    .select('id')
    .eq('season_id', SEASON_ID)
    .eq('round', fixtureRound);

  if (fixturesError) throw fixturesError;
  const fixtureIds = (fixtures || []).map((fixture) => fixture.id);

  const { data: playerStats, error: statsError } = await supabase
    .from('player_match_stats')
    .select('player_id, points_earned, minutes_played')
    .in('fixture_id', fixtureIds);

  if (statsError || !playerStats) {
    throw statsError || new Error('Не удалось загрузить статистику игроков');
  }

  const pointsMap = new Map<number, number>();
  const minutesMap = new Map<number, number>();

  for (const stat of playerStats) {
    const playerId = Number(stat.player_id);
    pointsMap.set(
      playerId,
      (pointsMap.get(playerId) || 0) + Number(stat.points_earned || 0),
    );
    minutesMap.set(
      playerId,
      (minutesMap.get(playerId) || 0) + Number(stat.minutes_played || 0),
    );
  }

  // Загружаем игроков и их цены, если это ивентовый тур АПЛ
  let allPlayers: any[] = [];
  let leagueDataMap = new Map<number, number>();

  if (LEAGUE === 'epl' && (dbGameweekId === SECRET_EVENT_GW || dbGameweekId === 11)) {
    const { data: pData } = await supabase.from('players').select('id, name, position, price, team_id');
    allPlayers = pData || [];

    const { data: ldData } = await supabase.from('player_league_data').select('player_id, price').eq('league', 'epl');
    (ldData || []).forEach(d => leagueDataMap.set(d.player_id, d.price));
  }

  const { data: allSquadsData, error: squadsError } = await supabase
    .from('user_squads')
    .select(
      'id, user_id, starters, bench, captain_id, vice_captain_id, total_points, gameweek_id, secret_event_player_id, secret_event_player_id_2, secret_event_success, secret_event_player_1_success, secret_event_player_2_success, clean_sheet_goalkeeper_id, clean_sheet_defender_id',
    )
    .eq('season_id', SEASON_ID)
    .eq('league', LEAGUE);

  if (squadsError || !allSquadsData) {
    throw squadsError || new Error('Не удалось загрузить snapshots составов');
  }

  const allSquads = allSquadsData as SquadRow[];
  
  const targetSquads = allSquads.filter(
    (squad) => Number(squad.gameweek_id) === dbGameweekId,
  );

  if (targetSquads.length === 0) {
    throw new Error(
      `Для тура ${dbGameweekId} нет snapshots в user_squads. Расчет остановлен.`,
    );
  }

  // Результаты дуэлей: считаются в базе одной функцией (единственный источник правды)
  const duelOutcomeByUser = new Map<string, string>();
  if (LEAGUE === 'epl' && dbGameweekId === DUEL_GW) {
    const { data: duelRows, error: duelError } = await supabase.rpc('duel_compute_for_gameweek', { p_gameweek_id: DUEL_GW });
    if (duelError) throw duelError;
    for (const row of (duelRows || []) as Array<{ challenger: string; outcome: string }>) {
      duelOutcomeByUser.set(row.challenger, row.outcome);
    }
  }

  // Результат командного ивента 2 на 2: каждому участнику команды присваивается общий исход.
  const teamDuelOutcomeByUser = new Map<string, string>();
  if (LEAGUE === 'epl' && dbGameweekId === TEAM_DUEL_GW) {
    const { data: teamRows, error: teamDuelError } = await supabase.rpc(
      'team_duel_compute_for_gameweek',
      { p_gameweek_id: TEAM_DUEL_GW },
    );
    if (teamDuelError) throw teamDuelError;
    for (const teamRow of (teamRows || []) as Array<{
      outcome: string;
      members: Array<{ user_id: string }>;
    }>) {
      for (const member of teamRow.members || []) {
        teamDuelOutcomeByUser.set(member.user_id, teamRow.outcome);
      }
    }
  }

  const recalculatedSquadPoints = new Map<string, number>();
  for (const squad of targetSquads) {
    const starters = (squad.starters || []).map((playerId) =>
      toScoredPlayer(playerId, pointsMap, minutesMap),
    );
    const bench = (squad.bench || []).map((playerId) =>
      toScoredPlayer(playerId, pointsMap, minutesMap),
    );

    const points = ScoringEngine.calculateUserTeamScore(
      starters,
      bench,
      Number(squad.captain_id),
      Number(squad.vice_captain_id),
    );
    recalculatedSquadPoints.set(squad.id, points);
  }

  const predictionPoints = await loadPredictionPoints(allSquads);
  const userTotals = new Map<string, UserSeasonTotal>();
  const auditRows = [];

  for (const squad of allSquads) {
    const squadBasePoints = recalculatedSquadPoints.has(squad.id)
      ? recalculatedSquadPoints.get(squad.id)!
      : Number(squad.total_points || 0);

    const predictions =
      predictionPoints.get(`${squad.user_id}:${squad.gameweek_id}`) || 0;

    let eventBonus = 0;
    let isNewlySuccessful = false;

    // 3. Серверная логика ивентов
    if (LEAGUE === 'epl' && Number(squad.gameweek_id) === 11) {
      if (dbGameweekId === 11 && squad.clean_sheet_goalkeeper_id && squad.clean_sheet_defender_id) {
        const goalkeeper = allPlayers.find(p => Number(p.id) === Number(squad.clean_sheet_goalkeeper_id));
        const defender = allPlayers.find(p => Number(p.id) === Number(squad.clean_sheet_defender_id));

        if ((squad.secret_event_player_1_success || squad.secret_event_player_2_success) && (!goalkeeper || !defender)) {
          throw new Error(`Не удалось определить клубы игроков секретного ивента для состава ${squad.id}`);
        }

        if (goalkeeper && defender) {
          const sameClub = Boolean(goalkeeper.team_id && defender.team_id && Number(goalkeeper.team_id) === Number(defender.team_id));
          const pointsPerSuccess = sameClub ? 1 : 2;
          if (squad.secret_event_player_1_success) eventBonus += pointsPerSuccess;
          if (squad.secret_event_player_2_success) eventBonus += pointsPerSuccess;
        }
      }
    } else if (LEAGUE === 'epl' && Number(squad.gameweek_id) === SECRET_EVENT_GW) {
      if (dbGameweekId === SECRET_EVENT_GW) {
        if (squad.secret_event_player_id) {
          const eventPlayerId = squad.secret_event_player_id;
          const earnedPoints = pointsMap.get(eventPlayerId) || 0;
          const dbPlayer = allPlayers.find(p => p.id === eventPlayerId);

          if (dbPlayer) {
            const price = leagueDataMap.has(eventPlayerId) ? leagueDataMap.get(eventPlayerId) : (dbPlayer.price || 0);
            const priceCap = CAPS[dbPlayer.position];

            if (priceCap !== undefined && price <= priceCap && earnedPoints >= 7) {
              eventBonus = 2;
              if (!squad.secret_event_success) {
                isNewlySuccessful = true;
                console.log(`✅ Ивент "Без звёзд" выполнен! Пользователь ${squad.user_id.slice(0, 8)}... получает +2 очка (Игрок ${dbPlayer.name} набрал ${earnedPoints})`);
              }
            }
          }
        }
      }
      // Для других туров бонус уже входит в сохранённый total_points (иначе он считался бы дважды)
    } else if (LEAGUE === 'epl' && Number(squad.gameweek_id) === DUEL_GW) {
      // Для остальных туров бонус уже входит в сохранённый total_points: второй раз его не добавляем
      if (dbGameweekId === DUEL_GW && duelOutcomeByUser.get(squad.user_id) === 'win') {
        eventBonus = DUEL_REWARD;
        if (!squad.secret_event_success) {
          isNewlySuccessful = true;
          console.log(`✅ Дуэль друзей выиграна! Пользователь ${squad.user_id.slice(0, 8)}... получает +${DUEL_REWARD} очка`);
        }
      }
    } else if (LEAGUE === 'epl' && Number(squad.gameweek_id) === TEAM_DUEL_GW) {
      // Для GW17 +3 получают оба участника победившей команды; ничья и поражение дают 0.
      if (dbGameweekId === TEAM_DUEL_GW && teamDuelOutcomeByUser.get(squad.user_id) === 'win') {
        eventBonus = TEAM_DUEL_REWARD;
        if (!squad.secret_event_success) {
          isNewlySuccessful = true;
          console.log(`✅ «Тайный союз» выигран! Пользователь ${squad.user_id.slice(0, 8)}... получает +${TEAM_DUEL_REWARD} очка`);
        }
      }
    } else if (LEAGUE === 'ucl' && Number(squad.gameweek_id) === 103) {
      // Ивент ЛЧ: Двойной удар (103 тур)
      if (dbGameweekId === 103) {
        if (squad.secret_event_player_id && squad.secret_event_player_id_2) {
          const p1Id = squad.secret_event_player_id;
          const p2Id = squad.secret_event_player_id_2;

          // Исключаем капитана из выбора
          if (p1Id !== Number(squad.captain_id) && p2Id !== Number(squad.captain_id)) {
            const p1Points = pointsMap.get(p1Id) || 0;
            const p2Points = pointsMap.get(p2Id) || 0;

            if (p1Points + p2Points >= 14) {
              eventBonus = 2;
              if (!squad.secret_event_success) {
                isNewlySuccessful = true;
                console.log(`✅ Ивент "Двойной удар" выполнен! Пользователь ${squad.user_id.slice(0, 8)}... получает +2 очка (Сумма очков: ${p1Points + p2Points})`);
              }
            }
          }
        }
      }
      // Для других туров бонус уже входит в сохранённый total_points (иначе он считался бы дважды)
    }

    const finalSquadPoints = squadBasePoints + eventBonus;

    if (!dryRun) {
      const isTargetGw = Number(squad.gameweek_id) === dbGameweekId;
      const update: any = isTargetGw
          ? {
              total_points: roundToHalfPointPrecision(finalSquadPoints),
              prediction_points: predictions,
            }
          : { prediction_points: predictions };

      if (isTargetGw && isNewlySuccessful) {
        update.secret_event_success = true;
      }
      if (isTargetGw && LEAGUE === 'epl' && dbGameweekId === DUEL_GW) {
        update.secret_event_success = eventBonus > 0;
      }
      if (isTargetGw && LEAGUE === 'epl' && dbGameweekId === TEAM_DUEL_GW) {
        update.secret_event_success = eventBonus > 0;
      }

      const { error: updateError } = await supabase
        .from('user_squads')
        .update(update)
        .eq('id', squad.id);

      if (updateError) throw updateError;
    }

    const currentTotal = userTotals.get(squad.user_id) || {
      squadPoints: 0,
      predictionPoints: 0,
    };
    currentTotal.squadPoints += finalSquadPoints;
    currentTotal.predictionPoints += predictions;
    userTotals.set(squad.user_id, currentTotal);

    if (Number(squad.gameweek_id) === dbGameweekId) {
      auditRows.push({
        user: `${squad.user_id.slice(0, 8)}...`,
        gameweek: dbGameweekId,
        squad_points: roundToHalfPointPrecision(finalSquadPoints),
        event_bonus: eventBonus > 0 ? `+${eventBonus}` : '0',
        prediction_points: predictions,
        gameweek_total: roundToHalfPointPrecision(finalSquadPoints + predictions),
      });
    }
  }

  for (const [userId, totals] of userTotals) {
    const squadPoints = roundToHalfPointPrecision(totals.squadPoints);
    const overallPoints = roundToHalfPointPrecision(
      totals.squadPoints + totals.predictionPoints,
    );

    if (!dryRun) {
      const { error: teamUpdateError } = await supabase
        .from('user_teams')
        .update({
          squad_points: squadPoints,
          prediction_points: totals.predictionPoints,
          total_points: overallPoints,
        })
        .eq('user_id', userId)
        .eq('league', LEAGUE);

      if (teamUpdateError) throw teamUpdateError;
    }
  }

  console.table(auditRows);
  console.log(
    `✅ Игроков со статистикой в туре: ${pointsMap.size}; snapshots: ${targetSquads.length}; команд в рейтинге: ${userTotals.size}.`,
  );
  console.log(
    dryRun
      ? 'ℹ️ DRY RUN завершен: база не изменена.'
      : '🎉 Очки составов, предикты и общий рейтинг обновлены идемпотентно.',
  );
}

const gameweekArgument = argumentsList.find((argument, index) => {
  if (argument.startsWith('--')) return false;
  if (leagueArgumentIndex !== -1 && index === leagueArgumentIndex + 1) return false;
  return true;
});

const gameweekId = Number(gameweekArgument);
const dryRun = argumentsList.includes('--dry-run');

if (!Number.isInteger(gameweekId) || gameweekId < 1) {
  console.error(
    'Использование: npx tsx scripts/calculate-league-points.ts <номер тура> [--league epl|ucl] [--dry-run]',
  );
  process.exitCode = 1;
} else {
  void calculateLeaguePoints(gameweekId, dryRun).catch((error) => {
    console.error('❌ Ошибка расчета:', error);
    process.exitCode = 1;
  });
}