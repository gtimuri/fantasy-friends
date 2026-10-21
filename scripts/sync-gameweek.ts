import { config } from 'dotenv';
import { createClient } from '@supabase/supabase-js';
import { ScoringEngine, type Position } from '../src/lib/scoring';
import { getLeagueConfig } from '../src/lib/league-config';
import { syncStandings } from './sync-standings';

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';
config({ path: '.env.local' });

// Утилита для паузы, чтобы не получить бан от защиты Cloudflare/SportAPI7
const delay = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const rapidApiKey = process.env.RAPIDAPI_KEY;

if (!supabaseUrl || !serviceRoleKey || !rapidApiKey) {
  throw new Error('NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY and RAPIDAPI_KEY are required');
}

const supabase = createClient(supabaseUrl, serviceRoleKey);
const argumentsList = process.argv.slice(2);
const leagueArgumentIndex = argumentsList.indexOf('--league');
const league = leagueArgumentIndex >= 0 ? argumentsList[leagueArgumentIndex + 1] || 'epl' : 'epl';
const leagueConfig = getLeagueConfig(league);
const SEASON_ID = leagueConfig.seasonId;
const API_OPTIONS = {
  headers: {
    'x-rapidapi-key': rapidApiKey,
    'x-rapidapi-host': 'sportapi7.p.rapidapi.com',
  },
};

async function syncFantasyPoints(roundNumber: number) {
  try {
    console.log(`\n🏆 Запускаем расчет фэнтези-очков для ${roundNumber}-го тура (SCORING 1.0)...`);

    const { data: fixtures, error } = await supabase
      .from('fixtures')
      .select('id, round, home_team_id, away_team_id')
      .eq('season_id', SEASON_ID);

    if (error || !fixtures) throw error || new Error('Не удалось загрузить матчи');

    const roundFixtures = fixtures.filter(
      (fixture) => fixture.round == roundNumber || fixture.round === `Round ${roundNumber}`
    );
    console.log(`Найдено матчей тура в базе: ${roundFixtures.length}`);

    if (roundFixtures.length === 0) {
      console.log('⚠️ Матчи для этого тура не найдены в базе.');
      return;
    }

    const processedPlayerIds = new Set<number>();
    const dbGameweekId = leagueConfig.slug === 'ucl' ? roundNumber + 100 : roundNumber;

    for (const dbMatch of roundFixtures) {
      const sportApiId = dbMatch.id.toString();
      console.log(`\n📥 Скачиваем статистику SportAPI7 (ID: ${sportApiId}) для матча...`);

      const [eventRes, lineupsRes, incidentsRes, statisticsRes] = await Promise.all([
          fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}`, API_OPTIONS),
          fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/lineups`, API_OPTIONS),
          fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/incidents`, API_OPTIONS),
          fetch(`https://sportapi7.p.rapidapi.com/api/v1/event/${sportApiId}/statistics`, API_OPTIONS),
      ]);

      if (!eventRes.ok || !lineupsRes.ok || !incidentsRes.ok || !statisticsRes.ok) {
        console.warn(`⚠️ Не удалось загрузить статистику матча ${sportApiId}. Статус: ${eventRes.status}`);
        await delay(1500); // Ждем даже если была ошибка
        continue;
      }

      const eventData = await eventRes.json();
      const lineupsData = await lineupsRes.json();
      const incidentsData = await incidentsRes.json();
      const statisticsData = await statisticsRes.json();

      const eventStatus = eventData.event?.status?.type || 'notstarted';
      const homeTeamId = eventData.event?.homeTeam?.id;
      const awayTeamId = eventData.event?.awayTeam?.id;

      await supabase.from('fixtures').update({
          home_score: eventData.event?.homeScore?.current ?? null,
          away_score: eventData.event?.awayScore?.current ?? null,
          status: eventStatus,
          finished: eventStatus === 'finished',
          lineup: lineupsData,
          summary: incidentsData,
          stats: statisticsData,
        }).eq('id', dbMatch.id);

      // 🔥 ИСПРАВЛЕНИЕ: Гарантированно привязываем teamId к каждому игроку
      const allPlayers = [
        ...(lineupsData.home?.players || []).map((p: any) => ({ ...p, teamId: homeTeamId })),
        ...(lineupsData.away?.players || []).map((p: any) => ({ ...p, teamId: awayTeamId }))
      ];

      if (allPlayers.length > 0) {
        const statsToInsert = [];
        for (const playerLineup of allPlayers) {
          const playerId = playerLineup.player.id;
          const { data: dbPlayer } = await supabase.from('players').select('id, position').eq('id', playerId).single();

          if (!dbPlayer) continue;
          processedPlayerIds.add(dbPlayer.id);

          const playerIncidents = (incidentsData.incidents || []).filter((inc: any) => inc.player?.id === playerId);
          const goals = playerIncidents.filter((inc: any) => inc.incidentType === 'goal' && inc.incidentClass !== 'ownGoal').length;
          const ownGoals = playerIncidents.filter((inc: any) => inc.incidentType === 'goal' && inc.incidentClass === 'ownGoal').length;
          const assists = (incidentsData.incidents || []).filter((inc: any) => inc.assist1?.id === playerId).length;
          const yellowCards = playerIncidents.filter((inc: any) => inc.incidentType === 'card' && inc.incidentClass === 'yellow').length;
          const redCards = playerIncidents.filter((inc: any) => inc.incidentType === 'card' && (inc.incidentClass === 'red' || inc.incidentClass === 'yellowRed' || inc.incidentClass === 'redCard')).length;

          // Расчет пропущенных голов: берем из статы игрока, иначе считаем по счету команды
          const teamConcededFallback = playerLineup.teamId === homeTeamId 
            ? (eventData.event?.awayScore?.current || 0) 
            : (eventData.event?.homeScore?.current || 0);

          const rawStats = {
            minutesPlayed: playerLineup.statistics?.minutesPlayed || 0,
            goals, assists, ownGoals, yellowCards, redCards,
            goalsConcededWhilePlaying: playerLineup.statistics?.goalsConceded ?? teamConcededFallback,
            saves: playerLineup.statistics?.saves || 0,
            penaltiesSaved: Number(
              playerLineup.statistics?.penaltySave ??
              playerLineup.statistics?.penaltiesSaved ??
              0
            ),
            missedPenalties: playerLineup.statistics?.missedPenalties || 0,
            errorLeadToAGoal: playerLineup.statistics?.errorLeadToAGoal || 0,
            wonTackle: playerLineup.statistics?.wonTackle || 0,
            interceptionWon: playerLineup.statistics?.interceptionWon || 0,
            totalClearance: playerLineup.statistics?.totalClearance || 0,
            outfielderBlock: playerLineup.statistics?.outfielderBlock || 0,
            keyPass: playerLineup.statistics?.keyPass || 0,
            bigChanceCreated: playerLineup.statistics?.bigChanceCreated || 0,
          };

          const points = ScoringEngine.calculatePlayerPoints(dbPlayer.position as Position, rawStats);

          statsToInsert.push({
            player_id: dbPlayer.id, gameweek_id: dbGameweekId, fixture_id: dbMatch.id,
            minutes_played: rawStats.minutesPlayed, goals, assists, goals_conceded: rawStats.goalsConcededWhilePlaying,
            saves: rawStats.saves, penalties_saved: rawStats.penaltiesSaved,
            yellow_cards: yellowCards, red_cards: redCards, own_goals: rawStats.ownGoals,
            missed_penalties: rawStats.missedPenalties, error_lead_to_goal: rawStats.errorLeadToAGoal,
            won_tackle: rawStats.wonTackle, interception_won: rawStats.interceptionWon,
            total_clearance: rawStats.totalClearance, outfielder_block: rawStats.outfielderBlock,
            key_pass: rawStats.keyPass, big_chance_created: rawStats.bigChanceCreated,
            points_earned: points,
          });
        }
        if (statsToInsert.length > 0) {
          await supabase.from('player_match_stats').upsert(statsToInsert, { onConflict: 'player_id,fixture_id' });
          console.log(`✅ Сохранены очки для ${statsToInsert.length} игроков.`);
        }
      }

      // 🔥 Искусственная пауза в 1.5 секунды, чтобы Cloudflare не забанил нас за скорость!
      await delay(1500);
    }

    if (processedPlayerIds.size > 0) {
      const fixtureIds = fixtures.map(f => f.id);
      const totals = new Map<number, number>();
      
      const PAGE_SIZE = 1000;
      let from = 0;
      let hasMore = true;

      while (hasMore) {
        const { data: batch, error: batchError } = await supabase
          .from('player_match_stats')
          .select('player_id, points_earned')
          .in('fixture_id', fixtureIds)
          .range(from, from + PAGE_SIZE - 1);

        if (batchError || !batch || batch.length === 0) {
          hasMore = false;
          break;
        }

        for (const stat of batch) {
          const pid = Number(stat.player_id);
          totals.set(pid, (totals.get(pid) || 0) + Number(stat.points_earned || 0));
        }

        if (batch.length < PAGE_SIZE) {
          hasMore = false;
        } else {
          from += PAGE_SIZE;
        }
      }

      const leaguePoints = Array.from(totals, ([player_id, total_points]) => ({
        player_id,
        league: leagueConfig.slug,
        total_points,
        updated_at: new Date().toISOString(),
      }));

      // Сохраняем пакетами по 500 записей
      for (let i = 0; i < leaguePoints.length; i += 500) {
        await supabase
          .from('player_league_data')
          .upsert(leaguePoints.slice(i, i + 500), { onConflict: 'player_id,league' });
      }
      console.log(`📈 Пересчитаны накопительные очки игроков: ${totals.size}`);
    }

    console.log(`\n🔄 Пересчитываем статистику для виджета Топ-игроков по лигам...`);
    
    const { data: allStats, error: allStatsError } = await supabase
      .from('player_match_stats')
      .select('player_id, gameweek_id, goals, assists, yellow_cards, red_cards, goals_conceded, minutes_played');

    if (!allStatsError && allStats) {
      const statsMap = new Map();

      for (const stat of allStats) {
        const pId = Number(stat.player_id);
        const league = (Number(stat.gameweek_id) > 100) ? 'ucl' : 'epl';
        const key = `${pId}_${league}`;

        if (!statsMap.has(key)) {
          statsMap.set(key, { player_id: pId, league, goals: 0, assists: 0, clean_sheets: 0, yellow_cards: 0, red_cards: 0 });
        }
        
        const pStat = statsMap.get(key);
        pStat.goals += (Number(stat.goals) || 0);
        pStat.assists += (Number(stat.assists) || 0);
        pStat.yellow_cards += (Number(stat.yellow_cards) || 0);
        pStat.red_cards += (Number(stat.red_cards) || 0);

        if ((Number(stat.minutes_played) || 0) >= 60 && (Number(stat.goals_conceded) || 0) === 0) {
          pStat.clean_sheets += 1;
        }
      }

      const updatePromises = Array.from(statsMap.values()).map((stats) => 
        supabase
          .from('player_league_data')
          .update({
             goals: stats.goals,
             assists: stats.assists,
             clean_sheets: stats.clean_sheets,
             yellow_cards: stats.yellow_cards,
             red_cards: stats.red_cards
          })
          .eq('player_id', stats.player_id)
          .eq('league', stats.league)
      );

      for (let i = 0; i < updatePromises.length; i += 50) {
        await Promise.all(updatePromises.slice(i, i + 50));
      }
      console.log(`✅ Раздельная статистика обновлена у ${statsMap.size} записей (АПЛ + ЛЧ)!`);
    }

    await syncStandings(leagueConfig.slug);

    console.log(`\n🎉 Расчет очков за ${roundNumber}-й тур завершен!`);
  } catch (error) {
    console.error('Ошибка:', error);
    process.exitCode = 1;
  }
}

const roundArgument = argumentsList.find((argument, index) => {
  if (argument.startsWith('--')) return false;
  if (leagueArgumentIndex !== -1 && index === leagueArgumentIndex + 1) return false;
  return true;
});
const roundNumber = Number(roundArgument);

if (!Number.isInteger(roundNumber) || roundNumber < 1) {
  console.error('Использование: npx tsx scripts/sync-gameweek.ts <номер тура> [--league epl|ucl]');
  process.exitCode = 1;
} else {
  void syncFantasyPoints(roundNumber);
}