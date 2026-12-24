'use client';

import { supabase } from '@/lib/supabase';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Loader from '@/components/ui/loader';
import { getRussianTeamName, getTeamLogoUrl } from '@/lib/team-names';
import { getLeagueConfig } from '@/lib/league-config';
import type { ResultsEvent } from '@/components/results/types';
import ResultsV2 from '@/components/ResultsV2';


interface Player {
  id: number;
  name: string;
  position: string;
  jersey_number: number;
  team_id: number;
  price?: number;
  total_points?: number;
  teams?: {
    id: number;
    name: string;
    logo_url?: string;
  };
}

export default function RoundsPage() {
  const params = useParams();
  const leagueConfig = getLeagueConfig(params.league as string);
  const [gameweeks, setGameweeks] = useState<any[]>([]);
  const [selectedGwId, setSelectedGwId] = useState<number | null>(null);
  
  const [roundData, setRoundData] = useState<any>(null);
  const [gameweekPoints, setGameweekPoints] = useState<Record<number, number>>({});
  const [loading, setLoading] = useState(true);

  // 1. Загрузка туров
  useEffect(() => {
    async function fetchGameweeks() {
      let gameweeksQuery = supabase
        .from('gameweeks')
        .select('*')
        .order('id', { ascending: true });

      if (leagueConfig.slug === 'ucl') {
        gameweeksQuery = gameweeksQuery.eq('league', 'ucl').limit(12);
      } else {
        gameweeksQuery = gameweeksQuery.or(`season_id.eq.${leagueConfig.seasonId},season_id.is.null`);
      }

      let { data } = await gameweeksQuery;

      if (!data || data.length === 0) {
        let fallbackQuery = supabase
          .from('gameweeks')
          .select('*')
          .eq('league', leagueConfig.slug)
          .order('id', { ascending: true });
        if (leagueConfig.slug === 'ucl') {
          fallbackQuery = fallbackQuery.limit(12);
        }
        const fallbackResult = await fallbackQuery;
        data = fallbackResult.data;
      }

      if (data && data.length > 0) {
        setGameweeks(data);
        const currentGw = data.find(gw => gw.is_current) || data[0];
        setSelectedGwId(currentGw.id);
      }
    }
    fetchGameweeks();
  }, [leagueConfig.slug, leagueConfig.seasonId]);

  // 2. Безопасный сбор данных
  useEffect(() => {
    async function fetchSquadSnapshot() {
      if (!selectedGwId) return;
      setLoading(true);

      const currentGwObj = gameweeks.find(gw => gw.id === selectedGwId);
      const gwNum = currentGwObj?.round || selectedGwId;
      const now = new Date();
      const deadlineTime = currentGwObj?.deadline_time ? new Date(currentGwObj.deadline_time) : null;
      const isLiveOrFinished = deadlineTime ? now >= deadlineTime : false;

      // БЕЗОПАСНЫЙ ЗАПРОС МАТЧЕЙ (без сложных джоинов)
      const { data: fixturesData, error: fixturesErr } = await supabase
        .from('fixtures')
        .select('*')
        .eq('season_id', leagueConfig.seasonId)
        .eq('round', gwNum);

      if (fixturesErr) {
        console.error('Ошибка загрузки матчей:', fixturesErr);
      }

      const fixtureIds = (fixturesData || []).map(f => f.id);
      
      // Собираем ID команд из матчей для названий
      const matchTeamIds = new Set<number>();
      (fixturesData || []).forEach(f => {
        if (f.home_team_id) matchTeamIds.add(f.home_team_id);
        if (f.away_team_id) matchTeamIds.add(f.away_team_id);
      });

      const matchTeamsMap = new Map<number, string>();
      if (matchTeamIds.size > 0) {
        const { data: tData } = await supabase.from('teams').select('id, name').in('id', Array.from(matchTeamIds));
        if (tData) {
          tData.forEach(t => matchTeamsMap.set(t.id, t.name));
        }
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setLoading(false);
        return;
      }

      const { data: snapshotData } = await supabase
        .from('user_squads')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('league', leagueConfig.slug)
        .eq('gameweek_id', selectedGwId)
        .maybeSingle();

      let sourceData = snapshotData;
      if (!sourceData) {
        const { data: teamData } = await supabase
          .from('user_teams')
          .select('*')
          .eq('user_id', session.user.id)
          .maybeSingle();
        sourceData = teamData;
      }

      let allSquadsData: any[] = [];
      let profilesMap = new Map<string, string>();

      if (currentGwObj?.is_finished || isLiveOrFinished) {
        const { data: squadsList } = await supabase
          .from('user_squads')
          .select('*')
          .eq('league', leagueConfig.slug)
          .eq('gameweek_id', selectedGwId);
          
        if (squadsList && squadsList.length > 0) {
          allSquadsData = squadsList;
          const userIds = Array.from(new Set(squadsList.map(s => s.user_id)));
          
          const { data: profData } = await supabase
            .from('public_profiles')
            .select('id, nickname')
            .in('id', userIds);
            
          if (profData) {
            profData.forEach(p => profilesMap.set(p.id, p.nickname));
          }
        }
      } 
      
      if (sourceData && !allSquadsData.find(sq => sq.user_id === session.user.id)) {
        allSquadsData.push(sourceData);
      }

      const normalizePlayerIds = (ids: any): number[] => {
        if (typeof ids === 'string') {
          try { ids = JSON.parse(ids); } catch(e) { return []; }
        }
        if (!Array.isArray(ids)) return [];
        return ids.map(id => Number(id)).filter(id => !isNaN(id));
      };

      const allPlayerIds = new Set<number>();
      allSquadsData.forEach(sq => {
        normalizePlayerIds(sq.starters).forEach(id => allPlayerIds.add(id));
        normalizePlayerIds(sq.bench).forEach(id => allPlayerIds.add(id));
      });

      const playersMap = new Map<number, Player>();
      const pointsByPlayer: Record<number, number> = {};

      if (allPlayerIds.size > 0) {
        const [playersRes, statsRes] = await Promise.all([
          supabase
            .from('players')
            .select('*, teams(id, name, logo_url)')
            .in('id', Array.from(allPlayerIds)),
          fixtureIds.length > 0 
            ? supabase
                .from('player_match_stats')
                .select('player_id, points_earned')
                .in('fixture_id', fixtureIds)
                .in('player_id', Array.from(allPlayerIds))
            : Promise.resolve({ data: [] })
        ]);

        if (playersRes.data) {
          playersRes.data.forEach(p => playersMap.set(p.id, {
            ...p,
            teams: p.teams ? {
              ...p.teams,
              name: getRussianTeamName(p.teams.id, p.teams.name),
              logo_url: getTeamLogoUrl(p.teams.id),
            } : undefined
          }));
        }

        if (statsRes.data) {
          statsRes.data.forEach(stat => {
            const pid = Number(stat.player_id);
            pointsByPlayer[pid] = (pointsByPlayer[pid] || 0) + (Number(stat.points_earned) || 0);
          });
        }
      }

      // Секретное событие тура: описание и (после дедлайна) выборы/результаты. Если события нет, вернётся null.
      let eventInfo: any = null;
      try {
        const { data: eventData } = await supabase.rpc('round_event_info', { p_gameweek_id: selectedGwId, p_league: leagueConfig.slug });
        eventInfo = eventData || null;
      } catch {
        eventInfo = null;
      }

      setGameweekPoints(pointsByPlayer);

      if (sourceData) {
        setRoundData({
          sourceData,
          allSquads: allSquadsData,
          matches: fixturesData || [],
          playersMap,
          profilesMap,
          matchTeamsMap,
          eventInfo,
          currentUser: session.user
        });
      } else {
        setRoundData(null);
      }
      
      setLoading(false);
    }
    fetchSquadSnapshot();
  }, [selectedGwId, gameweeks, leagueConfig]);

  const handlePrevGw = () => {
    if (!gameweeks.length || !selectedGwId) return;
    const currentIndex = gameweeks.findIndex(gw => gw.id === selectedGwId);
    if (currentIndex > 0) setSelectedGwId(gameweeks[currentIndex - 1].id);
  };

  const handleNextGw = () => {
    if (!gameweeks.length || !selectedGwId) return;
    const currentIndex = gameweeks.findIndex(gw => gw.id === selectedGwId);
    if (currentIndex < gameweeks.length - 1) setSelectedGwId(gameweeks[currentIndex + 1].id);
  };

  const currentGwObj = gameweeks.find(gw => gw.id === selectedGwId);
  const now = new Date();
  const deadlineTime = currentGwObj?.deadline_time ? new Date(currentGwObj.deadline_time) : null;
  const isFinished = currentGwObj?.is_finished || false;
  const isLiveOrFinished = deadlineTime ? now >= deadlineTime : false;
  const status = isFinished ? 'finished' : (isLiveOrFinished ? 'live' : 'live');

  // 3. ADAPTER
  let fixtureData: any = null;

  if (roundData && roundData.sourceData) {
    const { sourceData, allSquads, matches, playersMap, profilesMap, matchTeamsMap, currentUser, eventInfo } = roundData;
    
    const normalizePlayerIds = (ids: any): number[] => {
      if (typeof ids === 'string') {
        try { ids = JSON.parse(ids); } catch(e) { return []; }
      }
      if (!Array.isArray(ids)) return [];
      return ids.map(id => Number(id)).filter(id => !isNaN(id));
    };

    const mapPlayer = (id: any, isCaptain: boolean, isVice: boolean) => {
      const p = playersMap.get(Number(id));
      if (!p) return null;
      const pts = isLiveOrFinished && gameweekPoints[p.id] !== undefined ? gameweekPoints[p.id] : null;
      return {
        id: p.id,
        name: p.name,
        position: p.position,
        teamId: p.team_id,
        team: p.teams?.name,
        points: pts,
        captain: isCaptain,
        viceCaptain: isVice,
        photoUrl: (p as any).photo_url || (p as any).photo,
        price: p.price,
        injuryStatus: (p as any).injury_status // <-- запятая на месте, синтаксической ошибки не будет
      };
    };

    const myStartersIds = normalizePlayerIds(sourceData.starters);
    const myBenchIds = normalizePlayerIds(sourceData.bench);

    const myStarters = myStartersIds.map(id => mapPlayer(id, sourceData.captain_id === Number(id), sourceData.vice_captain_id === Number(id))).filter(Boolean);
    
    const myBench = myBenchIds.map(id => {
      const p = playersMap.get(Number(id));
      if (!p) return null;
      const raw = isLiveOrFinished && gameweekPoints[p.id] !== undefined ? gameweekPoints[p.id] : null;
      return {
        id: p.id,
        name: p.name,
        position: p.position,
        teamId: p.team_id,
        team: p.teams?.name,
        rawPoints: raw,
        countedPoints: raw !== null ? raw * 0.5 : null,
        photoUrl: (p as any).photo_url || (p as any).photo,
        price: p.price,
        injuryStatus: (p as any).injury_status // <-- Добавлено
      };
    }).filter(Boolean);

    const startersRawPoints = myStarters.reduce((acc: number, p: any) => acc + (p.points || 0), 0);
    const captain = myStarters.find((p: any) => p.captain);
    const captainBonus = captain ? (captain.points || 0) : 0;
    const benchContribution = myBench.reduce((acc: number, p: any) => acc + (p.countedPoints || 0), 0);

    const getEventPoints = (sq: any) => {
      if (leagueConfig.slug === 'epl' && Number(selectedGwId) === 11) {
        const goalkeeper = playersMap.get(Number(sq.clean_sheet_goalkeeper_id));
        const defender = playersMap.get(Number(sq.clean_sheet_defender_id));
        const sameClub = Boolean(
          goalkeeper?.team_id &&
          defender?.team_id &&
          goalkeeper.team_id === defender.team_id
        );
        const pointsPerSuccess = sameClub ? 1 : 2;
        return (sq.secret_event_player_1_success ? pointsPerSuccess : 0) +
          (sq.secret_event_player_2_success ? pointsPerSuccess : 0);
      }
      return sq.secret_event_success ? 2 : 0;
    };

    const ranking = allSquads.map((sq: any) => {
      const isCurrent = sq.user_id === currentUser.id;
      const eventPts = getEventPoints(sq);
      // Скрипт расчёта очков кладёт бонус любого секретного события в total_points, поэтому второй раз его не прибавляем
      const eventAlreadyIncludedInSquadPoints = true;
      const total = (sq.total_points || 0) + (sq.prediction_points || 0) + (eventAlreadyIncludedInSquadPoints ? 0 : eventPts);
      const nick = profilesMap.get(sq.user_id) || (isCurrent ? 'Вы' : `Менеджер ${String(sq.user_id).substring(0, 4)}`);
      
      return {
        nickname: nick,
        // In EPL GW11 total_points already includes the secret-event bonus; show the base squad score separately in the breakdown.
        squad: eventAlreadyIncludedInSquadPoints ? (sq.total_points || 0) - eventPts : (sq.total_points || 0),
        predictions: sq.prediction_points || 0,
        event: eventPts,
        total: total,
        currentUser: isCurrent,
        _raw: sq
      };
    }).sort((a: any, b: any) => b.total - a.total).map((r: any, i: number) => ({ ...r, rank: i + 1 }));

    const myRow = ranking.find((r: any) => r.currentUser);
    const myRank = myRow?.rank || 1;
    const myNickname = ranking.find((r: any) => r.currentUser)?.nickname || 'Вы';
    const myEventPts = getEventPoints(sourceData);

    const participantSquads: Record<string, any> = {};
    ranking.forEach((r: any) => {
      const sq = r._raw;
      const pStarters = normalizePlayerIds(sq.starters).map(id => mapPlayer(id, sq.captain_id === Number(id), sq.vice_captain_id === Number(id))).filter(Boolean);
      const pBench = normalizePlayerIds(sq.bench).map(id => {
        const p = playersMap.get(Number(id));
        if (!p) return null;
        const raw = isLiveOrFinished && gameweekPoints[p.id] !== undefined ? gameweekPoints[p.id] : null;
        return { 
          id: p.id, 
          name: p.name, 
          position: p.position,
          teamId: p.team_id,
          team: p.teams?.name,
          rawPoints: raw, 
          countedPoints: raw !== null ? raw * 0.5 : null,
          photoUrl: (p as any).photo_url || (p as any).photo,
          price: p.price,
          injuryStatus: (p as any).injury_status
        };
      }).filter(Boolean);

      participantSquads[r.nickname] = {
        nickname: r.nickname,
        rank: r.rank,
        totalPoints: r.total,
        squadPoints: r.squad,
        predictionPoints: r.predictions,
        eventPoints: r.event,
        starters: pStarters,
        bench: pBench
      };
    });

    const allMyPlayers = [...myStarters, ...myBench];
    const bestPlayer = allMyPlayers.length > 0 ? allMyPlayers.reduce((best: any, current: any) => {
      const currentPoints = current.points ?? current.rawPoints ?? -Infinity;
      const bestPoints = best.points ?? best.rawPoints ?? -Infinity;
      return currentPoints > bestPoints ? current : best;
    }) : null;

    // Секретное событие тура: дуэли (из базы) или выборы менеджеров (из их составов)
    let eventSummary: ResultsEvent | null = null;
    if (eventInfo) {
      const reward = Number(eventInfo.reward) || 2;
      eventSummary = {
        mechanic: eventInfo.mechanic,
        title: eventInfo.title,
        description: eventInfo.description || '',
        reward,
        revealed: Boolean(eventInfo.revealed),
        final: Boolean(eventInfo.final),
      };
      if (eventInfo.mechanic === 'FRIEND_DUEL') {
        eventSummary.duels = (eventInfo.duels || []).map((d: any) => ({
          challenger: { nickname: d.challenger?.nickname || 'Менеджер', currentUser: d.challenger?.user_id === currentUser.id },
          opponent: { nickname: d.opponent?.nickname || 'Менеджер', currentUser: d.opponent?.user_id === currentUser.id },
          challengerPlayer: d.c_player || null,
          opponentPlayer: d.o_player || null,
          challengerPoints: Number(d.c_points) || 0,
          opponentPoints: Number(d.o_points) || 0,
          outcome: d.outcome,
        }));
      } else if (eventSummary.revealed) {
        const pickOf = (id: any, success: boolean | undefined) => {
          const pid = Number(id);
          if (!pid) return null;
          const p = playersMap.get(pid);
          return { id: pid, name: p?.name || `Игрок #${pid}`, team: p?.teams?.name ?? null, points: gameweekPoints[pid] ?? null, success };
        };
        eventSummary.entries = ranking.map((r: any) => {
          const sq = r._raw;
          const picks = (eventInfo.mechanic === 'CLEAN_SHEET_LINK'
            ? [pickOf(sq.clean_sheet_goalkeeper_id, sq.secret_event_player_1_success), pickOf(sq.clean_sheet_defender_id, sq.secret_event_player_2_success)]
            : [pickOf(sq.secret_event_player_id, sq.secret_event_success), pickOf(sq.secret_event_player_id_2, sq.secret_event_success)]
          ).filter(Boolean);
          return { nickname: r.nickname, currentUser: r.currentUser, picks, bonus: r.event };
        }).filter((e: any) => e.picks.length > 0);
      }
    }

    fixtureData = {
      _meta: { purpose: 'production', source: 'supabase' },
      league: params?.league === 'ucl' ? 'ucl' : 'epl',
      round: {
        id: currentGwObj?.id || 1,
        name: currentGwObj?.name || 'Тур',
        status: status,
        dateLabel: currentGwObj?.deadline_time ? new Date(currentGwObj.deadline_time).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' }) : '',
        matchesFinished: matches.filter((m: any) => m.status === 'FT' || m.status === 'finished').length,
        matchesTotal: matches.length || 10
      },
      manager: {
        nickname: myNickname,
        rank: myRank,
        participants: Math.max(ranking.length, 1),
        totalPoints: myRow ? myRow.total : (sourceData.total_points || 0) + (sourceData.prediction_points || 0),
        squadPoints: myRow ? myRow.squad : (sourceData.total_points || 0),
        predictionPoints: myRow ? myRow.predictions : (sourceData.prediction_points || 0),
        eventPoints: myEventPts,
        averageDelta: null,
        squadBreakdown: {
          startersRawPoints,
          captainBonus,
          benchContribution
        }
      },
      starters: myStarters,
      bench: myBench,
      keyPlayers: {
        bestPlayerId: bestPlayer?.id || 0,
        captainId: captain?.id || 0,
        captainRaw: captain?.points ?? null,
        captainContribution: captain?.points !== null && captain?.points !== undefined ? captain.points * 2 : null,
        benchContribution
      },
      ranking: ranking.map((r: any) => ({
        rank: r.rank,
        nickname: r.nickname,
        squad: r.squad,
        predictions: r.predictions,
        event: r.event,
        total: r.total,
        currentUser: r.currentUser
      })),
      playedMatches: matches.map((m: any) => {
        const timeStr = m.start_time ? new Date(m.start_time).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '';
        return {
          home: matchTeamsMap.get(m.home_team_id) || 'Home',
          away: matchTeamsMap.get(m.away_team_id) || 'Away',
          homeLogo: m.home_team_id ? getTeamLogoUrl(m.home_team_id) : undefined, // <-- Добавлено
          awayLogo: m.away_team_id ? getTeamLogoUrl(m.away_team_id) : undefined, // <-- Добавлено
          score: (m.home_score !== null && m.away_score !== null) ? `${m.home_score}–${m.away_score}` : timeStr,
          date: m.start_time ? new Date(m.start_time).toLocaleDateString('ru-RU', { month: 'short', day: 'numeric' }) : ''
        };
      }),
      participantSquads,
      event: eventSummary
    };
  }

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 flex flex-col items-center overflow-x-hidden relative">
      <div 
        className="fixed inset-0 bg-cover pointer-events-none z-0"
        style={{ 
          backgroundImage: params?.league === 'ucl' ? "url('/ucl-bg-squad.png')" : "url('/wallpaper-team-epl.png')",
          backgroundPosition: 'center 15%' 
        }}
      />
      <div className="fixed inset-0 bg-black/75 pointer-events-none z-0" />

      <div className="w-full relative z-10">
        <div className="flex justify-center pt-6 px-4">
          <div className="bg-[#12141a]/80 backdrop-blur-xl px-6 py-3.5 rounded-2xl flex items-center gap-6 shadow-2xl border border-white/[0.06] w-full max-w-xl justify-between">
            <button onClick={handlePrevGw} className="p-2 hover:bg-white/[0.05] rounded-xl transition text-zinc-400 hover:text-white cursor-pointer">
              <ChevronLeft className="w-5 h-5" />
            </button>
            
            <div className="text-center">
              <h2 className="text-xl font-black uppercase tracking-wider text-white">
                {currentGwObj?.name || `${selectedGwId || ''} тур`}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 font-bold">
                {isFinished ? 'Завершен' : (isLiveOrFinished ? 'Идет' : 'Доступны замены')}
              </p>
            </div>

            <button onClick={handleNextGw} className="p-2 hover:bg-white/[0.05] rounded-xl transition text-zinc-400 hover:text-white cursor-pointer">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {loading ? (
          <div className="py-24">
            <Loader title="Загрузка итогов" subtitle="Сводим данные тура..." size="lg" />
          </div>
        ) : fixtureData ? (
          <div className="mt-4">
            <ResultsV2 fixture={fixtureData} />
          </div>
        ) : (
          <div className="text-center py-24 mx-4 mt-6 bg-[#12141a]/80 backdrop-blur-xl rounded-2xl border border-white/[0.06] max-w-xl sm:mx-auto">
            <p className="text-zinc-400 font-bold text-sm">В этом туре у вас не было зафиксированного состава.</p>
          </div>
        )}

      </div>
    </div>
  );
}