import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { ScoringEngine, Position } from '../src/lib/scoring';

config({ path: '.env.local' });

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL as string,
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY as string
);

const API_OPTIONS = {
  method: 'GET',
  headers: {
    'x-rapidapi-key': process.env.RAPIDAPI_KEY as string,
    'x-rapidapi-host': 'sportapi7.p.rapidapi.com'
  }
};

async function syncMatchStats(eventId: string, gameweekId: number) {
  try {
    console.log(`Начинаем загрузку статистики матча ${eventId}...`);
    
    const eventRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${eventId}`, API_OPTIONS);
    const eventData = await eventRes.json();

    const lineupsRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${eventId}/lineups`, API_OPTIONS);
    const lineupsData = await lineupsRes.json();
console.log('LINEUPS KEYS:', Object.keys(lineupsData));

console.log(
  JSON.stringify(lineupsData, null, 2).slice(0, 2000)
);    
    const incidentsRes = await fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${eventId}/incidents`, API_OPTIONS);
    const incidentsData = await incidentsRes.json();

    const { error: fixtureError } = await supabase
      .from('fixtures')
      .update({
        home_score: eventData.event?.homeScore?.current || 0,
        away_score: eventData.event?.awayScore?.current || 0,
        status: eventData.event?.status?.type === 'finished' ? 'FT' : 'ended',
        lineup: lineupsData,
        summary: incidentsData
      })
      .eq('id', eventId);

    if (fixtureError) {
      console.error('❌ Ошибка обновления данных матча в fixtures:', fixtureError);
    } else {
      console.log(`✅ Счет и составы для матча ${eventId} успешно сохранены в БД!`);
    }

    const allPlayers = [...(lineupsData.home?.players || []), ...(lineupsData.away?.players || [])];

    if (allPlayers.length === 0) {
      console.log('Данные об игроках не найдены.');
      return;
    }

    const statsToInsert = [];

    for (const p of allPlayers) {
      const playerId = p.player.id;

      const { data: dbPlayer } = await supabase
        .from('players')
        .select('id, position')
        .eq('id', playerId)
        .single();

      if (!dbPlayer) continue;

      const incidents = incidentsData.incidents || [];
      const playerIncidents = incidents.filter((inc: any) => inc.player?.id === playerId);
      
      const goals = playerIncidents.filter((inc: any) => inc.incidentType === 'goal' && inc.isOwnGoal !== true).length;
      const ownGoals = playerIncidents.filter((inc: any) => inc.incidentType === 'goal' && inc.isOwnGoal === true).length;
      const assists = incidents.filter((inc: any) => inc.assist1?.id === playerId).length;
      const yellowCards = playerIncidents.filter((inc: any) => inc.incidentType === 'card' && inc.incidentClass === 'yellow').length;
      const redCards = playerIncidents.filter((inc: any) => inc.incidentType === 'card' && inc.incidentClass === 'red').length;

console.log(
  'DEBUG:',
  p.player.name,
  'position:',
  p.player.position,
  'minutes:',
  p.statistics?.minutesPlayed,
  'goalsConceded:',
  p.statistics?.goalsConceded,
  'all stats keys:',
  Object.keys(p.statistics || {})
);
      const rawStats = {
        minutesPlayed: p.statistics?.minutesPlayed || 0,
        goals: goals,
        assists: assists,
        goalsConcededWhilePlaying: p.statistics?.goalsConceded || 0,
        saves: p.statistics?.saves || 0,
        yellowCards: yellowCards,
        redCards: redCards,
        ownGoals: ownGoals,
        missedPenalties: p.statistics?.missedPenalties || 0,
        errorLeadToAGoal: p.statistics?.errorLeadToAGoal || 0,
        wonTackle: p.statistics?.wonTackle || 0,
        interceptionWon: p.statistics?.interceptionWon || 0,
        totalClearance: p.statistics?.totalClearance || 0,
        outfielderBlock: p.statistics?.outfielderBlock || 0,
        keyPass: p.statistics?.keyPass || 0,
        bigChanceCreated: p.statistics?.bigChanceCreated || 0,
      };

      const calculatedPoints = ScoringEngine.calculatePlayerPoints(dbPlayer.position as Position, rawStats);

      statsToInsert.push({
        player_id: dbPlayer.id,
        gameweek_id: gameweekId,
        fixture_id: eventId,
        minutes_played: rawStats.minutesPlayed,
        goals: rawStats.goals,
        assists: rawStats.assists,
        goals_conceded: rawStats.goalsConcededWhilePlaying,
        saves: rawStats.saves,
        yellow_cards: rawStats.yellowCards,
        red_cards: rawStats.redCards,
        won_tackle: rawStats.wonTackle,
        key_pass: rawStats.keyPass,
        points_earned: calculatedPoints
      });
    }

    if (statsToInsert.length > 0) {
      const { error } = await supabase
        .from('player_match_stats')
        .upsert(statsToInsert, { onConflict: 'player_id,fixture_id' }); 

      if (error) {
        console.error('Ошибка записи очков игроков в Supabase:', error);
      } else {
        console.log(`✅ Успешно сохранена статистика для ${statsToInsert.length} игроков в матче ${eventId}!`);
      }
    }

  } catch (error) {
    console.error('Критическая ошибка при синхронизации матча:', error);
  }
}

syncMatchStats('43451638', 1);
