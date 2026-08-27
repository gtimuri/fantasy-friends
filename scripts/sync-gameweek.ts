import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { ScoringEngine, Position } from '../src/lib/scoring';

// Обязательно для обхода блокировки сертификата SportAPI7
process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY as string;
const SEASON_ID = 96668;
const API_OPTIONS = { headers: { 'x-rapidapi-key': RAPIDAPI_KEY, 'x-rapidapi-host': 'sportapi7.p.rapidapi.com' } };

async function syncFantasyPoints(roundNumber: number) {
  try {
    console.log(`\n🏆 Запускаем расчет фэнтези-очков для ${roundNumber}-го тура (SCORING 1.0)...`);
    
    const { data: fixtures, error } = await supabase.from('fixtures').select('id, round, home_team_id, away_team_id');
    if (error || !fixtures) {
      console.error('❌ Ошибка БД:', error);
      process.exitCode = 1;
      return;
    }

    // Поддержка форматов записи туров: "1" или "Round 1"
    const roundFixtures = fixtures.filter(f => f.round == roundNumber || f.round === `Round ${roundNumber}`);
    console.log(`Найдено матчей тура в базе: ${roundFixtures.length}`);

    const eventsRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/unique-tournament/17/season/${SEASON_ID}/events/round/${roundNumber}`, API_OPTIONS);
    if (!eventsRes.ok) throw new Error(`SportAPI7 events: HTTP ${eventsRes.status}`);
    const eventsData = await eventsRes.json();
    const events = eventsData.events || [];
    console.log(`Найдено событий SportAPI7: ${events.length}`);
    const processedPlayerIds = new Set<number>();

    for (const dbMatch of roundFixtures) {
      const event = events.find((item: any) =>
        item.homeTeam?.id === dbMatch.home_team_id && item.awayTeam?.id === dbMatch.away_team_id
      );
      const matchIdPL = dbMatch.id.toString();
      const sportApiId = event?.id?.toString();

      if (!sportApiId) {
         console.warn(`⚠️ Не найдено событие SportAPI7 для матча ${matchIdPL}`);
         continue;
      }

      console.log(`\n📥 Скачиваем статистику игроков из SportAPI7 (ID: ${sportApiId}) для матча ${matchIdPL}...`);
      
      const [eventRes, lineupsRes, incidentsRes, statisticsRes] = await Promise.all([
        fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}`, API_OPTIONS),
        fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/lineups`, API_OPTIONS),
        fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/incidents`, API_OPTIONS),
        fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/statistics`, API_OPTIONS)
      ]);
      if (!eventRes.ok || !lineupsRes.ok || !incidentsRes.ok || !statisticsRes.ok) {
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

      const allPlayers = [...(lineupsData.home?.players || []), ...(lineupsData.away?.players || [])];
      
      if (allPlayers.length === 0) {
         console.log(`⚠️ SportAPI7 вернул пустые составы. Матч еще не начался.`);
         continue;
      }

      const statsToInsert = [];
      
      for (const p of allPlayers) {
         const playerId = p.player.id;
         const { data: dbPlayer } = await supabase.from('players').select('id, position').eq('id', playerId).single();
         if (!dbPlayer) continue;
         processedPlayerIds.add(dbPlayer.id);

         const playerIncidents = (incidentsData.incidents || []).filter((inc: any) => inc.player?.id === playerId);
         const goals = playerIncidents.filter((inc: any) => inc.incidentType === 'goal' && !inc.isOwnGoal).length;
         const ownGoals = playerIncidents.filter((inc: any) => inc.incidentType === 'goal' && inc.isOwnGoal).length;
         const assists = (incidentsData.incidents || []).filter((inc: any) => inc.assist1?.id === playerId).length;
         const yellowCards = playerIncidents.filter((inc: any) => inc.incidentType === 'card' && inc.incidentClass === 'yellow').length;
         const redCards = playerIncidents.filter((inc: any) => inc.incidentType === 'card' && inc.incidentClass === 'red').length;

         const rawStats = {
           minutesPlayed: p.statistics?.minutesPlayed || 0, goals, assists, ownGoals, yellowCards, redCards,
           goalsConcededWhilePlaying: p.statistics?.goalsConceded || 0, saves: p.statistics?.saves || 0,
           penaltiesSaved: p.statistics?.penaltiesSaved || 0, missedPenalties: p.statistics?.missedPenalties || 0,
           errorLeadToAGoal: p.statistics?.errorLeadToAGoal || 0, wonTackle: p.statistics?.wonTackle || 0,
           interceptionWon: p.statistics?.interceptionWon || 0, totalClearance: p.statistics?.totalClearance || 0,
           outfielderBlock: p.statistics?.outfielderBlock || 0, keyPass: p.statistics?.keyPass || 0, bigChanceCreated: p.statistics?.bigChanceCreated || 0,
         };

         // Строгое применение правил из документа SCORING 1.0
         const points = ScoringEngine.calculatePlayerPoints(dbPlayer.position as Position, rawStats);
         
         statsToInsert.push({
           player_id: dbPlayer.id, 
           gameweek_id: roundNumber, 
           fixture_id: matchIdPL, // Используем тот же SportAPI7 event ID, что и в fixtures.
           minutes_played: rawStats.minutesPlayed, 
           goals, assists, goals_conceded: rawStats.goalsConcededWhilePlaying,
           saves: rawStats.saves, yellow_cards: yellowCards, red_cards: redCards, won_tackle: rawStats.wonTackle, key_pass: rawStats.keyPass,
           points_earned: points 
         });
      }

      if (statsToInsert.length > 0) {
        const { error: statsError } = await supabase.from('player_match_stats').upsert(statsToInsert, { onConflict: 'player_id,fixture_id' });
        if (statsError) throw statsError;
        console.log(`✅ Обновлен матч и сохранены очки для ${statsToInsert.length} игроков.`);
      }
    }

    if (processedPlayerIds.size > 0) {
      const { data: allPlayerStats, error: allStatsError } = await supabase
        .from('player_match_stats')
        .select('player_id, points_earned')
        .in('player_id', Array.from(processedPlayerIds));
      if (allStatsError) throw allStatsError;

      const totals = new Map<number, number>();
      for (const stat of allPlayerStats || []) {
        totals.set(stat.player_id, (totals.get(stat.player_id) || 0) + Number(stat.points_earned || 0));
      }
      for (const [playerId, totalPoints] of totals) {
        const { error: playerUpdateError } = await supabase
          .from('players')
          .update({ total_points: totalPoints })
          .eq('id', playerId);
        if (playerUpdateError) throw playerUpdateError;
      }
      console.log(`📈 Обновлены накопительные очки игроков: ${totals.size}`);
    }

    console.log(`\n🎉 Расчет очков за ${roundNumber}-й тур завершен!`);
  } catch (e) {
    console.error('Ошибка:', e);
    process.exitCode = 1;
  }
}

syncFantasyPoints(1);