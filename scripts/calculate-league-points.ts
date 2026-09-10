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

interface SquadRow {
  id: string;
  user_id: string;
  starters: number[];
  bench: number[];
  captain_id: number;
  vice_captain_id: number;
  total_points: number | string | null;
  gameweek_id: number;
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
  // 1. Умная конвертация туров для ЛЧ
  const isUcl = LEAGUE === 'ucl';
  // Для поиска матчей (fixtures) берем реальный номер: 1, 2, 3
  const fixtureRound = isUcl && gameweekId > 100 ? gameweekId - 100 : gameweekId;
  // Для составов и предиктов берем системный ID: 101, 102, 103
  const dbGameweekId = isUcl && gameweekId < 100 ? gameweekId + 100 : gameweekId;

  console.log(
    `📊 Расчет тура: матчи (${fixtureRound}), составы (${dbGameweekId})${dryRun ? ' (DRY RUN)' : ''}...`,
  );

  // 2. Ищем матчи по логическому номеру тура (fixtureRound)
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

  const { data: allSquadsData, error: squadsError } = await supabase
    .from('user_squads')
    .select(
      'id, user_id, starters, bench, captain_id, vice_captain_id, total_points, gameweek_id',
    )
    .eq('season_id', SEASON_ID)
    .eq('league', LEAGUE);

  if (squadsError || !allSquadsData) {
    throw squadsError || new Error('Не удалось загрузить snapshots составов');
  }

  const allSquads = allSquadsData as SquadRow[];
  
  // 3. Фильтруем зафиксированные составы по системному ID (dbGameweekId)
  const targetSquads = allSquads.filter(
    (squad) => Number(squad.gameweek_id) === dbGameweekId,
  );

  if (targetSquads.length === 0) {
    throw new Error(
      `Для тура ${dbGameweekId} нет snapshots в user_squads. Расчет остановлен.`,
    );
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
    const squadPoints = recalculatedSquadPoints.has(squad.id)
      ? recalculatedSquadPoints.get(squad.id)!
      : Number(squad.total_points || 0);
    const predictions =
      predictionPoints.get(`${squad.user_id}:${squad.gameweek_id}`) || 0;

    if (!dryRun) {
      // 4. Обновляем данные только для целевого dbGameweekId
      const update =
        Number(squad.gameweek_id) === dbGameweekId
          ? {
              total_points: roundToHalfPointPrecision(squadPoints),
              prediction_points: predictions,
            }
          : { prediction_points: predictions };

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
    currentTotal.squadPoints += squadPoints;
    currentTotal.predictionPoints += predictions;
    userTotals.set(squad.user_id, currentTotal);

    if (Number(squad.gameweek_id) === dbGameweekId) {
      auditRows.push({
        user: `${squad.user_id.slice(0, 8)}...`,
        gameweek: dbGameweekId,
        squad_points: roundToHalfPointPrecision(squadPoints),
        prediction_points: predictions,
        gameweek_total: roundToHalfPointPrecision(
          squadPoints + predictions,
        ),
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

const gameweekArgument = argumentsList.find(
  (argument, index) => !argument.startsWith('--') && index !== leagueArgumentIndex + 1,
);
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
