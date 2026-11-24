import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { ScoringEngine, type Position } from '../src/lib/scoring';
import { getLeagueConfig } from '../src/lib/league-config';

config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const rapidApiKey = process.env.RAPIDAPI_KEY;

if (!supabaseUrl || !serviceRoleKey || !rapidApiKey) {
  throw new Error('В .env.local должны быть NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY и RAPIDAPI_KEY');
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const args = process.argv.slice(2);
const leagueIndex = args.indexOf('--league');
const league = leagueIndex >= 0 ? args[leagueIndex + 1] || 'epl' : 'epl';
const roundArg = args.find((arg, index) =>
  !arg.startsWith('--') && !(leagueIndex >= 0 && index === leagueIndex + 1)
);
const roundNumber = Number(roundArg);

if (!Number.isInteger(roundNumber) || roundNumber < 1) {
  throw new Error('Использование: npx tsx scripts/sync-gameweek-economy.ts 11 --league epl');
}

const leagueConfig = getLeagueConfig(league);
const gameweekId = leagueConfig.slug === 'ucl' ? roundNumber + 100 : roundNumber;
const API_BASE = 'https://sportapi7.p.rapidapi.com/api/v1';
const API_HEADERS = {
  'x-rapidapi-key': rapidApiKey,
  'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
};

async function apiGet(path: string): Promise<any> {
  const response = await fetch(`${API_BASE}${path}`, { headers: API_HEADERS });
  const remaining = response.headers.get('x-ratelimit-requests-remaining');
  console.log(`   RapidAPI HTTP ${response.status}${remaining ? ` | осталось запросов: ${remaining}` : ''} | ${path}`);

  if (!response.ok) {
    const body = await response.text();
    throw new Error(`SportAPI7 ${response.status} для ${path}: ${body.slice(0, 400)}`);
  }
  return response.json();
}

const num = (value: unknown): number => {
  const result = Number(value ?? 0);
  return Number.isFinite(result) ? result : 0;
};

async function run() {
  console.log(`\n⚽ Экономный расчёт ${league.toUpperCase()}, тур ${roundNumber}`);
  console.log('Режим: без отдельного /statistics и без обновления турнирной таблицы.');

  const { data: seasonFixtures, error: fixturesError } = await supabase
    .from('fixtures')
    .select('id, round, home_team_id, away_team_id, home_score, away_score, status, finished')
    .eq('season_id', leagueConfig.seasonId);

  if (fixturesError) throw fixturesError;

  const roundFixtures = (seasonFixtures || []).filter((fixture: any) =>
    String(fixture.round) === String(roundNumber) ||
    String(fixture.round) === `Round ${roundNumber}`
  );

  if (roundFixtures.length === 0) {
    throw new Error(`В fixtures не найдены матчи тура ${roundNumber} для сезона ${leagueConfig.seasonId}. Проверь значение round в базе.`);
  }

  console.log(`Найдено матчей: ${roundFixtures.length}`);
  let savedRows = 0;
  let skippedMatches = 0;

  for (const fixture of roundFixtures as any[]) {
    const eventId = String(fixture.id);
    console.log(`\nМатч ID ${eventId}`);

    let homeScore = fixture.home_score;
    let awayScore = fixture.away_score;
    let finished = fixture.finished === true || fixture.status === 'finished' || fixture.status === 'FT';

    // Для уже завершённых матчей используем сохранённый статус и счёт:
    // это экономит один API-запрос на каждый матч.
    if (!finished || homeScore === null || awayScore === null) {
      const eventData = await apiGet(`/event/${eventId}`);
      const event = eventData.event ?? eventData;
      const eventStatus = event.status?.type ?? event.status?.description ?? '';
      finished = eventStatus === 'finished' || eventStatus === 'FT';
      homeScore = event.homeScore?.current ?? homeScore;
      awayScore = event.awayScore?.current ?? awayScore;

      await supabase.from('fixtures').update({
        home_score: homeScore,
        away_score: awayScore,
        status: finished ? 'finished' : eventStatus,
        finished,
      }).eq('id', fixture.id);
    }

    if (!finished) {
      console.log('   Матч ещё не завершён — пропускаю, очки не записываю.');
      skippedMatches++;
      continue;
    }

    // В lineups уже находятся индивидуальные статистические показатели игроков.
    // Отдельный /statistics не нужен для расчёта очков Fantasy.
    const lineupsData = await apiGet(`/event/${eventId}/lineups`);
    const incidentsData = await apiGet(`/event/${eventId}/incidents`);

    await supabase.from('fixtures').update({
      lineup: lineupsData,
      summary: incidentsData,
      home_score: homeScore,
      away_score: awayScore,
      status: 'finished',
      finished: true,
    }).eq('id', fixture.id);

    const homeTeamId = lineupsData.home?.team?.id ?? fixture.home_team_id;
    const awayTeamId = lineupsData.away?.team?.id ?? fixture.away_team_id;
    const players = [
      ...(lineupsData.home?.players || []).map((p: any) => ({ ...p, teamId: homeTeamId })),
      ...(lineupsData.away?.players || []).map((p: any) => ({ ...p, teamId: awayTeamId })),
    ];

    if (players.length === 0) {
      throw new Error(`API вернул пустые составы для завершённого матча ${eventId}. Останавливаю расчёт, чтобы не сохранить неполный тур.`);
    }

    const playerIds = [...new Set(players.map((p: any) => Number(p.player?.id)).filter(Number.isFinite))];
    const { data: dbPlayers, error: playersError } = await supabase
      .from('players')
      .select('id, position')
      .in('id', playerIds);

    if (playersError) throw playersError;
    const playersMap = new Map((dbPlayers || []).map((p: any) => [Number(p.id), p]));
    const incidents = incidentsData.incidents || [];
    const rows: any[] = [];

    for (const lineupPlayer of players) {
      const playerId = Number(lineupPlayer.player?.id);
      const dbPlayer = playersMap.get(playerId);
      if (!dbPlayer) continue;

      const playerIncidents = incidents.filter((inc: any) => Number(inc.player?.id) === playerId);
      const goals = playerIncidents.filter((inc: any) =>
        inc.incidentType === 'goal' && inc.incidentClass !== 'ownGoal'
      ).length;
      const ownGoals = playerIncidents.filter((inc: any) =>
        inc.incidentType === 'goal' && inc.incidentClass === 'ownGoal'
      ).length;
      const assists = incidents.filter((inc: any) => Number(inc.assist1?.id) === playerId).length;
      const yellowCards = playerIncidents.filter((inc: any) =>
        inc.incidentType === 'card' && inc.incidentClass === 'yellow'
      ).length;
      const redCards = playerIncidents.filter((inc: any) =>
        inc.incidentType === 'card' &&
        ['red', 'yellowRed', 'redCard'].includes(inc.incidentClass)
      ).length;

      const teamConceded = Number(lineupPlayer.teamId) === Number(homeTeamId)
        ? num(awayScore)
        : num(homeScore);
      const stats = lineupPlayer.statistics || {};
      const rawStats = {
        minutesPlayed: num(stats.minutesPlayed),
        goals,
        assists,
        ownGoals,
        yellowCards,
        redCards,
        goalsConcededWhilePlaying: num(stats.goalsConceded ?? teamConceded),
        saves: num(stats.saves),
        penaltiesSaved: num(stats.penaltySave ?? stats.penaltiesSaved),
        missedPenalties: num(stats.missedPenalties),
        errorLeadToAGoal: num(stats.errorLeadToAGoal),
        wonTackle: num(stats.wonTackle),
        interceptionWon: num(stats.interceptionWon),
        totalClearance: num(stats.totalClearance),
        outfielderBlock: num(stats.outfielderBlock),
        keyPass: num(stats.keyPass),
        bigChanceCreated: num(stats.bigChanceCreated),
      };

      const points = ScoringEngine.calculatePlayerPoints(dbPlayer.position as Position, rawStats);
      rows.push({
        player_id: dbPlayer.id,
        gameweek_id: gameweekId,
        fixture_id: fixture.id,
        minutes_played: rawStats.minutesPlayed,
        goals,
        assists,
        goals_conceded: rawStats.goalsConcededWhilePlaying,
        saves: rawStats.saves,
        penalties_saved: rawStats.penaltiesSaved,
        yellow_cards: yellowCards,
        red_cards: redCards,
        own_goals: ownGoals,
        missed_penalties: rawStats.missedPenalties,
        error_lead_to_goal: rawStats.errorLeadToAGoal,
        won_tackle: rawStats.wonTackle,
        interception_won: rawStats.interceptionWon,
        total_clearance: rawStats.totalClearance,
        outfielder_block: rawStats.outfielderBlock,
        key_pass: rawStats.keyPass,
        big_chance_created: rawStats.bigChanceCreated,
        points_earned: points,
      });
    }

    if (rows.length === 0) {
      throw new Error(`Не удалось сопоставить игроков матча ${eventId} с таблицей players.`);
    }

    const { error: upsertError } = await supabase
      .from('player_match_stats')
      .upsert(rows, { onConflict: 'player_id,fixture_id' });

    if (upsertError) throw upsertError;
    savedRows += rows.length;
    console.log(`   Сохранено игроков: ${rows.length}`);
  }

  console.log('\n────────────────────────────────────');
  console.log(`Готово. Записано строк статистики: ${savedRows}`);
  console.log(`Пропущено незавершённых матчей: ${skippedMatches}`);
  console.log(`Обработано матчей тура: ${roundFixtures.length}`);
  console.log('Таблица лиги не обновлялась — это отдельная операция.');
  console.log('────────────────────────────────────\n');
}

run().catch((error) => {
  console.error('\n❌ Расчёт остановлен:', error);
  process.exitCode = 1;
});
