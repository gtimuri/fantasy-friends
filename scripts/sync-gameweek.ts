import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { ScoringEngine, type Position } from '../src/lib/scoring';
import { getLeagueConfig } from '../src/lib/league-config';

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
config({ path: '.env.local' });

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const rapidApiKey = process.env.RAPIDAPI_KEY;

if (!supabaseUrl || !serviceRoleKey || !rapidApiKey) {
  throw new Error(
    'NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and RAPIDAPI_KEY are required',
  );
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const argumentsList = process.argv.slice(2);
const leagueArgumentIndex = argumentsList.indexOf('--league');
const league = leagueArgumentIndex >= 0 ? argumentsList[leagueArgumentIndex + 1] || 'epl' : 'epl';
const leagueConfig = getLeagueConfig(league);
const SEASON_ID = leagueConfig.seasonId;
const TOURNAMENT_ID = leagueConfig.slug === 'ucl' ? 7 : 17;
const API_OPTIONS = {
  headers: {
    'x-rapidapi-key': rapidApiKey,
    'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
  },
};

async function syncFantasyPoints(roundNumber: number) {
  try {
    console.log(
      `\n🏆 Запускаем расчет фэнтези-очков для ${roundNumber}-го тура (SCORING 1.0)...`,
    );

    const { data: fixtures, error } = await supabase
      .from('fixtures')
      .select('id, round, home_team_id, away_team_id')
      .eq('season_id', SEASON_ID);

    if (error || !fixtures) {
      throw error || new Error('Не удалось загрузить матчи');
    }

    const roundFixtures = fixtures.filter(
      (fixture) =>
        fixture.round == roundNumber || fixture.round === `Round ${roundNumber}`,
    );
    console.log(`Найдено матчей тура в базе: ${roundFixtures.length}`);

    const eventsRes = await fetch(
      `https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/${TOURNAMENT_ID}/season/${SEASON_ID}/events/round/${roundNumber}`,
      API_OPTIONS,
    );
    if (!eventsRes.ok) {
      throw new Error(`SportAPI7 events: HTTP ${eventsRes.status}`);
    }

    const eventsData = await eventsRes.json();
    const events = eventsData.events || [];
    console.log(`Найдено событий SportAPI7: ${events.length}`);

    const processedPlayerIds = new Set<number>();

    for (const dbMatch of roundFixtures) {
      const event = events.find(
        (item: any) =>
          item.homeTeam?.id === dbMatch.home_team_id &&
          item.awayTeam?.id === dbMatch.away_team_id,
      );
      const sportApiId = event?.id?.toString();

      if (!sportApiId) {
        console.warn(`⚠️ Не найдено событие SportAPI7 для матча ${dbMatch.id}`);
        continue;
      }

      console.log(
        `\n📥 Скачиваем статистику SportAPI7 (ID: ${sportApiId}) для матча ${dbMatch.id}...`,
      );

      const [eventRes, lineupsRes, incidentsRes, statisticsRes] =
        await Promise.all([
          fetch(
            `https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}`,
            API_OPTIONS,
          ),
          fetch(
            `https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/lineups`,
            API_OPTIONS,
          ),
          fetch(
            `https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/incidents`,
            API_OPTIONS,
          ),
          fetch(
            `https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/statistics`,
            API_OPTIONS,
          ),
        ]);

      if (
        !eventRes.ok ||
        !lineupsRes.ok ||
        !incidentsRes.ok ||
        !statisticsRes.ok
      ) {
        console.warn(`⚠️ Не удалось загрузить статистику матча ${sportApiId}`);
        continue;
      }

      const eventData = await eventRes.json();
      const lineupsData = await lineupsRes.json();
      const incidentsData = await incidentsRes.json();
      const statisticsData = await statisticsRes.json();

      const eventStatus = eventData.event?.status?.type || 'notstarted';
      const { error: fixtureUpdateError } = await supabase
        .from('fixtures')
        .update({
          home_score: eventData.event?.homeScore?.current ?? null,
          away_score: eventData.event?.awayScore?.current ?? null,
          status: eventStatus,
          finished: eventStatus === 'finished',
          lineup: lineupsData,
          summary: incidentsData,
          stats: statisticsData,
        })
        .eq('id', dbMatch.id);

      if (fixtureUpdateError) throw fixtureUpdateError;

      const allPlayers = [
        ...(lineupsData.home?.players || []),
        ...(lineupsData.away?.players || []),
      ];

      if (allPlayers.length === 0) {
        console.log('⚠️ SportAPI7 вернул пустые составы. Матч еще не начался.');
        continue;
      }

      const statsToInsert = [];

      for (const playerLineup of allPlayers) {
        const playerId = playerLineup.player.id;
        const { data: dbPlayer } = await supabase
          .from('players')
          .select('id, position')
          .eq('id', playerId)
          .single();

        if (!dbPlayer) continue;
        processedPlayerIds.add(dbPlayer.id);

        const playerIncidents = (incidentsData.incidents || []).filter(
          (incident: any) => incident.player?.id === playerId,
        );
const goals = playerIncidents.filter(
  (incident: any) =>
    incident.incidentType === 'goal' &&
    incident.incidentClass !== 'ownGoal',
).length;

const ownGoals = playerIncidents.filter(
  (incident: any) =>
    incident.incidentType === 'goal' &&
    incident.incidentClass === 'ownGoal',
).length;
        const assists = (incidentsData.incidents || []).filter(
          (incident: any) => incident.assist1?.id === playerId,
        ).length;
        const yellowCards = playerIncidents.filter(
          (incident: any) =>
            incident.incidentType === 'card' &&
            incident.incidentClass === 'yellow',
        ).length;
        const redCards = playerIncidents.filter(
          (incident: any) =>
            incident.incidentType === 'card' &&
            incident.incidentClass === 'red',
        ).length;

        const rawStats = {
          minutesPlayed: playerLineup.statistics?.minutesPlayed || 0,
          goals,
          assists,
          ownGoals,
          yellowCards,
          redCards,
          goalsConcededWhilePlaying:
  playerLineup.teamId === eventData.event.homeTeam.id
    ? eventData.event.awayScore?.current || 0
    : eventData.event.homeScore?.current || 0,
          saves: playerLineup.statistics?.saves || 0,
          penaltiesSaved: playerLineup.statistics?.penaltiesSaved || 0,
          missedPenalties: playerLineup.statistics?.missedPenalties || 0,
          errorLeadToAGoal:
            playerLineup.statistics?.errorLeadToAGoal || 0,
          wonTackle: playerLineup.statistics?.wonTackle || 0,
          interceptionWon:
            playerLineup.statistics?.interceptionWon || 0,
          totalClearance: playerLineup.statistics?.totalClearance || 0,
          outfielderBlock:
            playerLineup.statistics?.outfielderBlock || 0,
          keyPass: playerLineup.statistics?.keyPass || 0,
          bigChanceCreated:
            playerLineup.statistics?.bigChanceCreated || 0,
        };

        const points = ScoringEngine.calculatePlayerPoints(
          dbPlayer.position as Position,
          rawStats,
        );

        statsToInsert.push({
          player_id: dbPlayer.id,
          gameweek_id: roundNumber,
          fixture_id: dbMatch.id,
          minutes_played: rawStats.minutesPlayed,
          goals,
          assists,
          goals_conceded: rawStats.goalsConcededWhilePlaying,
          saves: rawStats.saves,
          penalties_saved: rawStats.penaltiesSaved,
          yellow_cards: yellowCards,
          red_cards: redCards,
          own_goals: rawStats.ownGoals,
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

      if (statsToInsert.length > 0) {
        const { error: statsError } = await supabase
          .from('player_match_stats')
          .upsert(statsToInsert, { onConflict: 'player_id,fixture_id' });

        if (statsError) throw statsError;
        console.log(
          `✅ Обновлен матч и сохранены очки для ${statsToInsert.length} игроков.`,
        );
      }
    }

    if (processedPlayerIds.size > 0) {
      // Rebuild season totals from the source rows instead of incrementing them.
      // This keeps reruns and corrected match statistics idempotent.
      const { data: allPlayerStats, error: allStatsError } = await supabase
        .from('player_match_stats')
        .select('player_id, points_earned, fixture_id')
        .in('fixture_id', fixtures.map(fixture => fixture.id));

      if (allStatsError) throw allStatsError;

      const totals = new Map<number, number>();
      for (const stat of allPlayerStats || []) {
        totals.set(
          stat.player_id,
          (totals.get(stat.player_id) || 0) +
            Number(stat.points_earned || 0),
        );
      }

      const leaguePoints = Array.from(totals, ([player_id, total_points]) => ({
        player_id,
        league: leagueConfig.slug,
        total_points: total_points,
        updated_at: new Date().toISOString(),
      }));
      if (leaguePoints.length > 0) {
        const { error: leaguePointsError } = await supabase
          .from('player_league_data')
          .upsert(leaguePoints, { onConflict: 'player_id,league' });
        if (leaguePointsError) throw leaguePointsError;
      }

      console.log(`📈 Пересчитаны накопительные очки игроков: ${totals.size}`);
    }

    console.log(`\n🎉 Расчет очков за ${roundNumber}-й тур завершен!`);
  } catch (error) {
    console.error('Ошибка:', error);
    process.exitCode = 1;
  }
}

const roundArgument = argumentsList.find(
  (argument, index) => !argument.startsWith('--') && index !== leagueArgumentIndex + 1,
);
const roundNumber = Number(roundArgument);

if (!Number.isInteger(roundNumber) || roundNumber < 1) {
  console.error('Использование: npx tsx scripts/sync-gameweek.ts <номер тура> [--league epl|ucl]');
  process.exitCode = 1;
} else {
  void syncFantasyPoints(roundNumber);
}
