'use client';

import { useEffect, useState, useId } from 'react';
import { useParams } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import Loader from '@/components/ui/loader';
import { getRussianTeamName, getTeamLogoUrl } from '@/lib/team-names';
import { getLeagueConfig } from '@/lib/league-config';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Team {
  id: number;
  name: string;
  logo_url?: string;
}

interface Player {
  id: number;
  name: string;
  position: string;
  jersey_number: number;
  team_id: number;
  price?: number;
  total_points?: number;
  teams?: Team;
}

interface OtherSquad {
  id: string;
  userId: string;
  nickname: string;
  starters: Player[];
  bench: Player[];
  captainId: number | null;
  viceCaptainId: number | null;
  playerPoints: Record<number, number>;
  points: number;
  predictionPoints: number;
}

const JerseyIcon = ({
  primary = "#3b82f6",
  secondary = "#ffffff",
  pattern = "plain",
  isBench = false,
  className = "w-14 h-14"
}) => {
  const clipId = useId();
  const fill1 = isBench ? "#52525b" : primary;
  const fill2 = isBench ? "#3f3f46" : secondary;
  const actualPattern = isBench ? "plain" : pattern;

  const jerseyPath = "M 32,18 C 38,22 62,22 68,18 C 77,22 88,28 92,42 C 88,50 82,48 82,48 L 74,38 L 74,90 C 74,94 70,96 66,96 L 34,96 C 30,96 26,94 26,90 L 26,38 L 18,48 C 18,48 12,50 8,42 C 12,28 23,22 32,18 Z";
  const leftSleevePath = "M 26,38 L 18,48 C 12,50 8,42 12,28 C 21,24 28,30 26,38 Z";
  const rightSleevePath = "M 74,38 L 82,48 C 88,50 92,42 88,28 C 79,24 72,30 74,38 Z";

  return (
    <svg viewBox="0 0 100 100" className={`${className} drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)]`}>
      <defs>
        <clipPath id={clipId}>
          <path d={jerseyPath} />
        </clipPath>
      </defs>
      <rect x="0" y="0" width="100" height="100" fill={fill1} clipPath={`url(#${clipId})`} />
      <rect x="50" y="0" width="50" height="100" fill="rgba(0,0,0,0.1)" clipPath={`url(#${clipId})`} />
      <g clipPath={`url(#${clipId})`}>
        {actualPattern === 'stripes' && [20, 36, 52, 68].map(x => <rect key={x} x={x} y="0" width="10" height="100" fill={fill2} />)}
        {actualPattern === 'halves' && <rect x="50" y="0" width="50" height="100" fill={fill2} />}
        {actualPattern === 'sleeves' && (
          <>
            <path d={leftSleevePath} fill={fill2} />
            <path d={rightSleevePath} fill={fill2} />
          </>
        )}
      </g>
      <path d={jerseyPath} fill="none" stroke="rgba(0,0,0,0.3)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M 36,19 C 43,26 57,26 64,19 C 57,23 43,23 36,19 Z" fill="#1a1a1a" opacity="0.85" />
      <path d="M 36,19 C 43,24 57,24 64,19" fill="none" stroke={fill2} strokeWidth="2" />
    </svg>
  );
};

const TEAM_STYLES: Record<number, { primary: string; secondary: string; pattern: string }> = {
  42: { primary: '#ef0107', secondary: '#ffffff', pattern: 'sleeves' },
  40: { primary: '#670e36', secondary: '#94bee5', pattern: 'sleeves' },
  60: { primary: '#b91c1c', secondary: '#1a1a1a', pattern: 'stripes' },
  50: { primary: '#e31b23', secondary: '#ffffff', pattern: 'stripes' },
  30: { primary: '#0057b8', secondary: '#ffffff', pattern: 'stripes' },
  38: { primary: '#034694', secondary: '#034694', pattern: 'plain' },
  11: { primary: '#002b49', secondary: '#002b49', pattern: 'plain' },
  7:  { primary: '#1b458f', secondary: '#eb172b', pattern: 'halves' },
  48: { primary: '#003399', secondary: '#003399', pattern: 'plain' },
  43: { primary: '#ffffff', secondary: '#1a1a1a', pattern: 'sleeves' },
  96: { primary: '#de8f38', secondary: '#1a1a1a', pattern: 'stripes' },
  32: { primary: '#0000ff', secondary: '#ffffff', pattern: 'sleeves' },
  34: { primary: '#ffffff', secondary: '#1d4189', pattern: 'plain' },
  44: { primary: '#c8102e', secondary: '#c8102e', pattern: 'plain' },
  17: { primary: '#6cabdd', secondary: '#6cabdd', pattern: 'plain' },
  35: { primary: '#da291c', secondary: '#da291c', pattern: 'plain' },
  39: { primary: '#ffffff', secondary: '#1a1a1a', pattern: 'stripes' },
  14: { primary: '#dd1021', secondary: '#dd1021', pattern: 'plain' },
  41: { primary: '#eb172b', secondary: '#ffffff', pattern: 'stripes' },
  33: { primary: '#ffffff', secondary: '#132257', pattern: 'plain' },
  656:    { primary: '#ffcc33', secondary: '#1a1a1a', pattern: 'plain' },   // Буде-Глимт
  1164:   { primary: '#002b49', secondary: '#ffffff', pattern: 'stripes' }, // Викинг
  1643:   { primary: '#24216a', secondary: '#e31b23', pattern: 'plain' },   // Лилль
  1644:   { primary: '#004170', secondary: '#da291c', pattern: 'plain' },   // Пари Сен-Жермен
  1648:   { primary: '#a71a1b', secondary: '#ffce00', pattern: 'stripes' }, // Ланс
  2058:   { primary: '#000000', secondary: '#ffffff', pattern: 'stripes' }, // ЛАСК
  2216:   { primary: '#e31b23', secondary: '#ffffff', pattern: 'halves' },  // Славия Прага
  2404:   { primary: '#1d4189', secondary: '#ffffff', pattern: 'stripes' }, // Слован Братислава
  2672:   { primary: '#dc052d', secondary: '#ffffff', pattern: 'plain' },   // Бавария
  2673:   { primary: '#fde100', secondary: '#000000', pattern: 'stripes' }, // Боруссия Дортмунд
  2677:   { primary: '#ffffff', secondary: '#e31b23', pattern: 'sleeves' }, // Штутгарт
  2697:   { primary: '#006699', secondary: '#000000', pattern: 'stripes' }, // Интер
  2702:   { primary: '#8e1f2f', secondary: '#f4a900', pattern: 'plain' },   // Рома
  2704:   { primary: '#094368', secondary: '#ffffff', pattern: 'plain' },   // Комо
  2714:   { primary: '#08ceea', secondary: '#ffffff', pattern: 'plain' },   // Наполи
  2816:   { primary: '#009543', secondary: '#ffffff', pattern: 'stripes' }, // Бетис
  2817:   { primary: '#a50044', secondary: '#004d98', pattern: 'stripes' }, // Барселона
  2819:   { primary: '#f7e103', secondary: '#00539f', pattern: 'plain' },   // Вильярреал
  2829:   { primary: '#ffffff', secondary: '#1a1a1a', pattern: 'plain' },   // Реал Мадрид
  2836:   { primary: '#cb3524', secondary: '#ffffff', pattern: 'stripes' }, // Атлетико Мадрид
  2888:   { primary: '#000000', secondary: '#2164f4', pattern: 'stripes' }, // Брюгге
  2952:   { primary: '#ee2737', secondary: '#ffffff', pattern: 'stripes' }, // ПСВ
  2959:   { primary: '#ed1c24', secondary: '#ffffff', pattern: 'halves' },  // Фейеноорд
  3001:   { primary: '#008000', secondary: '#ffffff', pattern: 'stripes' }, // Спортинг
  3002:   { primary: '#004080', secondary: '#ffffff', pattern: 'stripes' }, // Порту
  3052:   { primary: '#ffed00', secondary: '#002b49', pattern: 'stripes' }, // Фенербахче
  3061:   { primary: '#a31d24', secondary: '#f7b500', pattern: 'halves' },  // Галатасарай
  3250:   { primary: '#ffcc00', secondary: '#000000', pattern: 'stripes' }, // АЕК
  3313:   { primary: '#f94e10', secondary: '#000000', pattern: 'stripes' }, // Шахтёр
  36360:  { primary: '#da291c', secondary: '#ffffff', pattern: 'plain' },   // РБ Лейпциг
  267828: { primary: '#034ea2', secondary: '#ffffff', pattern: 'plain' }    // Сабах
};

const getJerseyStyle = (player: Player) => {
  if (player.position === 'G') return { primary: '#eab308', secondary: '#ca8a04', pattern: 'plain' };
  if (player.team_id && TEAM_STYLES[player.team_id]) return TEAM_STYLES[player.team_id];
  switch (player.position) {
    case 'D': return { primary: '#3b82f6', secondary: '#2563eb', pattern: 'plain' };
    case 'M': return { primary: '#059669', secondary: '#047857', pattern: 'plain' };
    case 'F': return { primary: '#dc2626', secondary: '#b91c1c', pattern: 'plain' };
    default: return { primary: '#ffffff', secondary: '#e5e5e5', pattern: 'plain' };
  }
};

const getRuPosition = (pos: string) => {
  switch(pos) {
    case 'G': return 'ВР'; case 'D': return 'ЗЩ'; case 'M': return 'ПЗ'; case 'F': return 'НП'; default: return pos;
  }
};

export default function RoundsPage() {
  const params = useParams();
  const leagueConfig = getLeagueConfig(params.league);
  const [gameweeks, setGameweeks] = useState<any[]>([]);
  const [selectedGwId, setSelectedGwId] = useState<number | null>(null);
  const [historicalSquad, setHistoricalSquad] = useState<any>(null);
  const [gameweekPoints, setGameweekPoints] = useState<Record<number, number>>({});
  const [gameweekFixtures, setGameweekFixtures] = useState<Array<{ status: string | null }>>([]);
  const [otherSquads, setOtherSquads] = useState<OtherSquad[]>([]);
  const [showOtherSquads, setShowOtherSquads] = useState(false);
  const [selectedOtherSquad, setSelectedOtherSquad] = useState<OtherSquad | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchGameweeks() {
      let gameweeksQuery = supabase
        .from('gameweeks')
        .select('*')
        .order('id', { ascending: true })
        .limit(12);

      if (leagueConfig.slug === 'ucl') {
        gameweeksQuery = gameweeksQuery.eq('league', 'ucl');
      } else {
        gameweeksQuery = gameweeksQuery.or(`season_id.eq.${leagueConfig.seasonId},season_id.is.null`);
      }

      let { data } = await gameweeksQuery;

      if (!data || data.length === 0) {
        const fallbackQuery = await supabase
          .from('gameweeks')
          .select('*')
          .eq('league', leagueConfig.slug)
          .order('id', { ascending: true })
          .limit(12);
        data = fallbackQuery.data;
      }

      if (data && data.length > 0) {
        setGameweeks(data);
        const currentGw = data.find(gw => gw.is_current) || data[0];
        setSelectedGwId(currentGw.id);
      }
    }
    fetchGameweeks();
  }, [leagueConfig.slug, leagueConfig.seasonId]);

  useEffect(() => {
    async function fetchSquadSnapshot() {
      if (!selectedGwId) return;
      setLoading(true);

      const currentGwObj = gameweeks.find(gw => gw.id === selectedGwId);

      const { data: fixturesData } = await supabase
        .from('fixtures')
        .select('id, status')
        .eq('season_id', leagueConfig.seasonId)
        .eq('round', currentGwObj?.round || selectedGwId);

      setGameweekFixtures(fixturesData || []);
      const fixtureIds = (fixturesData || []).map(fixture => fixture.id);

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

      setOtherSquads([]);

      if (snapshotData) {
        const normalizePlayerIds = (ids: unknown): number[] => {
          if (!Array.isArray(ids)) return [];
          return ids
            .map(id => typeof id === 'number' ? id : Number(id))
            .filter(id => Number.isInteger(id));
        };

        const starterIds = normalizePlayerIds(snapshotData.starters);
        const benchIds = normalizePlayerIds(snapshotData.bench);
        const allPlayerIds = [...starterIds, ...benchIds];
        const playersMap = new Map<number, Player>();

        setGameweekPoints({});

        if (allPlayerIds.length > 0 && fixtureIds.length > 0) {
          const { data: statsData } = await supabase
            .from('player_match_stats')
            .select('player_id, points_earned')
            .in('fixture_id', fixtureIds)
            .in('player_id', allPlayerIds);

          if (statsData) {
            const pointsByPlayer: Record<number, number> = {};
            statsData.forEach((stat) => {
              const playerId = Number(stat.player_id);
              const points = Number(stat.points_earned) || 0;
              pointsByPlayer[playerId] = (pointsByPlayer[playerId] || 0) + points;
            });
            setGameweekPoints(pointsByPlayer);
          }
        }

        if (allPlayerIds.length > 0) {
          const { data: playersData } = await supabase
            .from('players')
            .select('*, teams(id, name, logo_url)')
            .in('id', allPlayerIds);

          if (playersData) {
            playersData.forEach(p => playersMap.set(p.id, {
              ...p,
              teams: p.teams ? {
                ...p.teams,
                name: getRussianTeamName(p.teams.id, p.teams.name),
                logo_url: getTeamLogoUrl(p.teams.id),
              } : p.teams,
            }));
          }
        }

        const starters = starterIds.map(id => playersMap.get(id)).filter((player): player is Player => Boolean(player));
        const bench = benchIds.map(id => playersMap.get(id)).filter((player): player is Player => Boolean(player));

        setHistoricalSquad({
          starters,
          bench,
          captain_id: snapshotData.captain_id,
          vice_captain_id: snapshotData.vice_captain_id,
          points: Number(snapshotData.total_points || 0),
          predictionPoints: Number(snapshotData.prediction_points || 0),
          secret_event_player_id: snapshotData.secret_event_player_id,
          secret_event_success: snapshotData.secret_event_success
        });
      } else {
        setHistoricalSquad(null);
      }

      const snapshotTourFinished = Boolean(currentGwObj?.is_finished) || (
        (fixturesData || []).length > 0 && (fixturesData || []).every(fixture => fixture.status === 'finished')
      );
      
      if (snapshotTourFinished) {
        const { data: snapshots } = await supabase
          .from('user_squads')
          .select('id, user_id, starters, bench, captain_id, vice_captain_id, total_points, prediction_points')
          .eq('league', leagueConfig.slug)
          .eq('gameweek_id', selectedGwId)
          .neq('user_id', session.user.id);

        if (snapshots && snapshots.length > 0) {
          const allIds = Array.from(new Set(
            snapshots.flatMap(snapshot => [
              ...(Array.isArray(snapshot.starters) ? snapshot.starters : []),
              ...(Array.isArray(snapshot.bench) ? snapshot.bench : []),
            ]).map(Number),
          ));
          const [{ data: playersData }, { data: profilesData }] = await Promise.all([
            supabase.from('players').select('*, teams(id, name, logo_url)').in('id', allIds),
            supabase.from('profiles').select('id, nickname').in('id', snapshots.map(snapshot => snapshot.user_id)),
          ]);
          const { data: pointsData } = fixtureIds.length > 0 && allIds.length > 0
            ? await supabase
                .from('player_match_stats')
                .select('player_id, points_earned')
                .in('fixture_id', fixtureIds)
                .in('player_id', allIds)
            : { data: [] };
          const pointsMap: Record<number, number> = {};
          (pointsData || []).forEach(stat => {
            const playerId = Number(stat.player_id);
            pointsMap[playerId] = (pointsMap[playerId] || 0) + Number(stat.points_earned || 0);
          });
          const playerMap = new Map((playersData || []).map(player => [
            Number(player.id),
            {
              ...player,
              teams: player.teams ? {
                ...player.teams,
                name: getRussianTeamName(player.teams.id, player.teams.name),
                logo_url: getTeamLogoUrl(player.teams.id),
              } : player.teams,
            } as Player,
          ]));
          const profileMap = new Map((profilesData || []).map(profile => [profile.id, profile.nickname || 'Менеджер']));
          setOtherSquads(snapshots.map(snapshot => ({
            id: snapshot.id,
            userId: snapshot.user_id,
            nickname: profileMap.get(snapshot.user_id) || 'Менеджер',
            starters: (Array.isArray(snapshot.starters) ? snapshot.starters : []).map(Number).map(id => playerMap.get(id)).filter((player): player is Player => Boolean(player)),
            bench: (Array.isArray(snapshot.bench) ? snapshot.bench : []).map(Number).map(id => playerMap.get(id)).filter((player): player is Player => Boolean(player)),
            captainId: snapshot.captain_id ? Number(snapshot.captain_id) : null,
            viceCaptainId: snapshot.vice_captain_id ? Number(snapshot.vice_captain_id) : null,
            playerPoints: pointsMap,
            points: Number(snapshot.total_points || 0),
            predictionPoints: Number(snapshot.prediction_points || 0),
          })));
        }
      }
      setLoading(false);
    }
    fetchSquadSnapshot();
  }, [selectedGwId, leagueConfig.slug, leagueConfig.seasonId, gameweeks]);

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
  const isCurrent = currentGwObj?.is_current || false;

  const allMatchesFinished =
    gameweekFixtures.length > 0 &&
    gameweekFixtures.every(fixture => fixture.status === 'finished');

  let statusText = 'Идет';

  if (allMatchesFinished) {
    statusText = 'Завершен';
  } else if (deadlineTime && now < deadlineTime) {
    statusText = 'Не начался. Доступны замены';
  } else if (deadlineTime && now >= deadlineTime) {
    statusText = 'Идет';
  }

  const tourFinished = isFinished || allMatchesFinished;
  
  // Флаги активности секретного ивента
  const isSecretEventActive = leagueConfig.slug === 'epl' && selectedGwId === 4 && historicalSquad?.secret_event_player_id;
  const isEventSuccess = Boolean(historicalSquad?.secret_event_success);

  const starterPlayers: Player[] = historicalSquad?.starters || [];
  const benchPlayers: Player[] = historicalSquad?.bench || [];
  const captainId = historicalSquad?.captain_id;
  const viceCaptainId = historicalSquad?.vice_captain_id;

  const formationStr = (() => {
    const counts = { D: 0, M: 0, F: 0 };
    starterPlayers.forEach(p => {
      if (counts[p.position as keyof typeof counts] !== undefined) counts[p.position as keyof typeof counts]++;
    });
    return counts.D + counts.M + counts.F > 0 ? `${counts.D}-${counts.M}-${counts.F}` : '—';
  })();

  const PitchSlot = ({ player, isBench = false }: { player?: Player, isBench?: boolean }) => {
    if (!player) return null;
    const isCaptain = player.id === captainId;
    const isViceCaptain = player.id === viceCaptainId;
    const jerseyStyle = getJerseyStyle(player);
    const shortName = player.name.split(' ').pop() || '';

    const isTourStarted = deadlineTime ? now >= deadlineTime : isCurrent || isFinished;
    const hasGameweekPoints = Object.prototype.hasOwnProperty.call(gameweekPoints, player.id);
    const pointsDisplay = isTourStarted && hasGameweekPoints
      ? gameweekPoints[player.id]
      : '-';
    
    let pointsBadgeClass = 'bg-[#12141a]/95 text-white border border-white/20';
    let isEpicPoints = false;

    if (pointsDisplay !== '-') {
      const pts = Number(pointsDisplay);
      if (pts <= 0) {
        pointsBadgeClass = 'bg-gradient-to-b from-red-500 to-red-700 text-white ring-2 ring-black/90 shadow-[0_0_15px_rgba(220,38,38,0.9)]';
      } else if (pts >= 10) {
        pointsBadgeClass = 'bg-gradient-to-br from-yellow-300 via-amber-400 to-orange-500 text-black ring-2 ring-yellow-200/50 shadow-[0_0_25px_rgba(245,158,11,1)]';
        isEpicPoints = true;
      } else {
        pointsBadgeClass = 'bg-[#00e676] text-black ring-2 ring-black/80 shadow-[0_4px_10px_rgba(0,230,118,0.4)]';
      }
    }

    return (
      <div className={`flex flex-col items-center relative w-20 select-none ${isBench ? 'opacity-90' : ''}`}>
        <JerseyIcon
          primary={jerseyStyle.primary}
          secondary={jerseyStyle.secondary}
          pattern={jerseyStyle.pattern}
          isBench={isBench}
          className="w-14 h-14 z-10"
        />

        {isCaptain && !isBench && (
          <div className="absolute -top-1 right-1 bg-gradient-to-br from-[#00e676] to-[#00b35c] text-black text-[11px] font-black w-6 h-6 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(0,230,118,0.9)] z-30 ring-2 ring-black">
            C
          </div>
        )}
        {isViceCaptain && !isBench && (
          <div className="absolute -top-1 right-1 bg-gradient-to-br from-white to-zinc-300 text-black text-[11px] font-black w-6 h-6 rounded-full flex items-center justify-center shadow-[0_0_15px_rgba(255,255,255,0.7)] z-30 ring-2 ring-black">
            V
          </div>
        )}

        <div className={`absolute top-[22px] left-1/2 -translate-x-1/2 flex items-center justify-center min-w-[24px] h-[24px] px-1.5 rounded-full z-20 transition-all ${pointsBadgeClass}`}>
          {isEpicPoints && (
            <svg className="absolute -top-2 -right-2 w-4 h-4 text-yellow-200 drop-shadow-md animate-pulse" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
            </svg>
          )}
          <span className="text-[12px] font-black leading-none">{pointsDisplay}</span>
        </div>

        <div className="mt-1 bg-[#12141a]/95 backdrop-blur-md text-white text-xs font-bold w-full text-center py-0.5 rounded-lg truncate px-1 shadow-lg z-10 border border-white/10">
          {shortName}
        </div>
      </div>
    );
  };

  const renderRow = (role: string) => {
    const roleStarters = starterPlayers.filter(p => p.position === role);
    if (roleStarters.length === 0) return null;
    return (
      <div className="flex justify-center gap-3 sm:gap-6 w-full z-10">
        {roleStarters.map((p, i) => <PitchSlot key={`${role}-${i}`} player={p} />)}
      </div>
    );
  };

  if (loading) return (
    <div className="min-h-screen bg-transparent flex items-center justify-center relative overflow-hidden">
      <div className="fixed inset-0 bg-cover pointer-events-none z-0" style={{ backgroundImage: leagueConfig.slug === 'ucl' ? "url('/ucl-bg-squad.png')" : "url('/wallpaper-team-epl.png')", backgroundPosition: 'center 15%' }} />
      <div className="fixed inset-0 bg-black/75 pointer-events-none z-0" />
      <div className="relative z-10">
        <Loader title="Загрузка тура" subtitle="Смотрим состав на поле..." size="lg" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 flex flex-col items-center pt-6 pb-20 overflow-x-hidden relative">

      {/* Динамическая фоновая картинка для Лиги Чемпионов и АПЛ */}
      <div
        className="fixed inset-0 bg-cover pointer-events-none z-0"
        style={{
          backgroundImage: leagueConfig.slug === 'ucl' ? "url('/ucl-bg-squad.png')" : "url('/wallpaper-team-epl.png')",
          backgroundPosition: 'center 15%'
        }}
      />
      <div className="fixed inset-0 bg-black/75 pointer-events-none z-0" />

      <div className="w-full max-w-7xl px-4 space-y-6 relative z-10">

        <div className="flex justify-center">
          <div className="relative mb-12 bg-[#12141a]/80 backdrop-blur-xl px-6 py-3.5 rounded-2xl flex items-center gap-6 shadow-2xl border border-white/[0.06] w-full max-w-xl justify-between">
            <button onClick={handlePrevGw} className="p-2 hover:bg-white/[0.05] rounded-xl transition text-zinc-400 hover:text-white cursor-pointer">
              <ChevronLeft className="w-5 h-5" />
            </button>

            <div className="text-center">
              <h2 className="text-xl font-black uppercase tracking-wider text-white">
                {currentGwObj?.name || `${selectedGwId} тур`}
              </h2>
              <p className="text-xs text-zinc-400 mt-0.5 font-bold">
                {statusText}
              </p>
            </div>

            {tourFinished && (
              <button
                onClick={() => {
                  if (otherSquads.length > 0) setShowOtherSquads(true);
                  else alert('За этот тур пока нет зафиксированных составов участников.');
                }}
                className="absolute left-1/2 top-full mt-2 -translate-x-1/2 whitespace-nowrap rounded-xl border border-[#00e676]/30 bg-[#00e676]/10 px-3 py-2 text-[10px] font-black uppercase tracking-wider text-[#00e676] hover:bg-[#00e676] hover:text-black transition"
              >
                Составы участников
              </button>
            )}

            <button onClick={handleNextGw} className="p-2 hover:bg-white/[0.05] rounded-xl transition text-zinc-400 hover:text-white cursor-pointer">
              <ChevronRight className="w-5 h-5" />
            </button>
          </div>
        </div>

        {historicalSquad ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">

            <div className="lg:col-span-8 space-y-6 w-full">

              <div className="relative w-full bg-gradient-to-b from-[#0a2614]/60 via-[#0d331b]/60 to-[#0a2614]/60 backdrop-blur-md rounded-2xl border border-[#00e676]/25 shadow-[0_0_35px_rgba(0,230,118,0.1)] py-4 px-6 overflow-hidden">
                <div className="absolute inset-0 pointer-events-none opacity-20">
                  <svg className="w-full h-full" viewBox="0 0 800 550" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect x="300" y="10" width="200" height="25" stroke="#00e676" strokeWidth="3" strokeOpacity="0.5" fill="rgba(0,230,118,0.05)" />
                    <rect x="200" y="35" width="400" height="110" stroke="#00e676" strokeWidth="3" strokeOpacity="0.4" />
                    <rect x="320" y="35" width="160" height="40" stroke="#00e676" strokeWidth="3" strokeOpacity="0.4" />
                    <path d="M 340 145 A 50 50 0 0 0 460 145" stroke="#00e676" strokeWidth="3" strokeOpacity="0.4" fill="none" />
                    <circle cx="400" cy="100" r="4" fill="#00e676" fillOpacity="0.6" />
                    <line x1="50" y1="520" x2="750" y2="520" stroke="#00e676" strokeWidth="3" strokeOpacity="0.3" strokeDasharray="8 8" />
                    <circle cx="400" cy="520" r="70" stroke="#00e676" strokeWidth="3" strokeOpacity="0.3" strokeDasharray="8 8" />
                    <circle cx="400" cy="520" r="3" fill="#00e676" fillOpacity="0.5" />
                  </svg>
                </div>

                <div className="relative z-10 flex flex-col justify-between h-[400px] py-2">
                  {renderRow('F')}
                  {renderRow('M')}
                  {renderRow('D')}
                  {renderRow('G')}
                </div>

                <div className="absolute bottom-2 left-3 z-20">
                  <div className="bg-black/90 backdrop-blur-md text-white px-3 py-1.5 rounded-lg text-xs font-black border border-white/10 shadow-xl">
                    {formationStr}
                  </div>
                </div>
              </div>

              <div className="bg-[#12141a]/80 backdrop-blur-xl p-5 w-fit rounded-2xl border border-white/[0.06] shadow-2xl">
                <div className="flex items-center gap-3 mb-3">
                  <div className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Скамейка запасных</div>
                  <div className="bg-[#00e676]/10 border border-[#00e676]/25 text-[#00e676] text-[10px] font-black px-2.5 py-0.5 rounded-lg shadow-sm">x0.5 очков</div>
                </div>
                <div className="flex gap-3">
                  {benchPlayers.map((bp, idx) => (
                    <div key={`bench-${bp.id}`} className="relative flex flex-col items-center">
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-4 h-4 bg-zinc-900 border border-white/20 rounded-full flex items-center justify-center text-[9px] font-black text-white z-10 shadow pointer-events-none">{idx + 1}</div>
                      <PitchSlot player={bp} isBench={true} />
                      <div className="text-[9px] font-bold text-zinc-500 mt-1">{getRuPosition(bp.position)}</div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

            <div className="lg:col-span-4 w-full">
              <div className="bg-[#12141a]/80 backdrop-blur-xl p-5 rounded-2xl border border-white/[0.06] shadow-2xl space-y-4">
                <h3 className="text-sm font-black uppercase tracking-wider text-white border-b border-white/[0.06] pb-3">
                  Статистика тура
                </h3>
                <div>
                  <div className="text-4xl font-black text-[#00e676] mb-3">
                    {statusText === 'Завершен' || statusText === 'Идет'
                      ? (historicalSquad.points ?? 0) + (historicalSquad.predictionPoints ?? 0)
                      : '-'}{' '}
                    <span className="text-sm text-zinc-400 font-normal">очков</span>
                  </div>
                  {(statusText === 'Завершен' || statusText === 'Идет') && (
                    <div className={`grid gap-2 text-xs font-bold ${isSecretEventActive ? 'grid-cols-3' : 'grid-cols-2'}`}>
                      <div className="rounded-xl border border-white/[0.06] bg-white/[0.03] p-3 flex flex-col justify-between">
                        <div className="text-zinc-500">Состав</div>
                        <div className="mt-1 text-lg text-white">{historicalSquad.points ?? 0}</div>
                      </div>
                      <div className="rounded-xl border border-[#00e676]/20 bg-[#00e676]/[0.06] p-3 flex flex-col justify-between">
                        <div className="text-zinc-500">Предикты</div>
                        <div className="mt-1 text-lg text-[#00e676]">+{historicalSquad.predictionPoints ?? 0}</div>
                      </div>
                      
                      {isSecretEventActive && (
                        <div className={`rounded-xl border p-3 flex flex-col justify-between ${isEventSuccess ? 'border-amber-400/30 bg-amber-400/[0.08]' : 'border-white/[0.06] bg-white/[0.03]'}`}>
                          <div className={isEventSuccess ? "text-amber-500" : "text-zinc-500"}>Без Звёзд</div>
                          <div className={`mt-1 text-lg ${isEventSuccess ? 'text-amber-400' : 'text-zinc-500'}`}>
                            {isEventSuccess ? '+2' : '0'}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                  <p className="text-[11px] text-zinc-400 leading-relaxed mt-3">
                    Итог тура состоит из очков за зафиксированный состав, верные предикты{isSecretEventActive ? ' и секретный ивент' : ''}.
                  </p>
                </div>
              </div>

                {otherSquads.length > 0 && (
                  <div className="mt-6 bg-[#12141a]/80 backdrop-blur-xl p-5 rounded-2xl border border-white/[0.06] shadow-2xl">
                    <div className="flex items-center justify-between border-b border-white/[0.06] pb-3">
                      <div>
                        <h3 className="text-sm font-black uppercase tracking-wider text-white">Составы участников</h3>
                        <p className="text-[10px] text-zinc-500 mt-1">Зафиксированные команды этого тура</p>
                      </div>
                      <span className="text-[10px] font-black uppercase text-[#00e676]">{otherSquads.length} команд</span>
                    </div>
                    <div className="mt-3 space-y-2">
                      {otherSquads.map(squad => (
                        <button
                          key={squad.id}
                          onClick={() => setSelectedOtherSquad(squad)}
                          className="w-full flex items-center justify-between gap-3 rounded-xl border border-white/[0.05] bg-black/25 px-3 py-3 text-left hover:border-[#00e676]/40 hover:bg-[#00e676]/[0.04] transition"
                        >
                          <span className="truncate text-xs font-bold text-white">{squad.nickname}</span>
                          <span className="shrink-0 text-xs font-black text-[#00e676]">{squad.points + squad.predictionPoints} очков</span>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
            </div>

          </div>
        ) : (
          <div className="text-center py-24 bg-[#12141a]/80 backdrop-blur-xl rounded-2xl border border-white/[0.06]">
            <p className="text-zinc-400 font-bold text-sm">В этом туре у вас не было зафиксированного состава.</p>
          </div>
        )}

      </div>

      {selectedOtherSquad && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md px-4 py-8 animate-fade-in">
          <div className="bg-[#12141a] w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-3xl border border-white/[0.08] shadow-2xl p-5">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
              <div>
                <h2 className="text-lg font-black uppercase tracking-wider text-white">{selectedOtherSquad.nickname}</h2>
                <p className="text-xs text-zinc-500 mt-1">Состав за {currentGwObj?.name || `${selectedGwId} тур`}</p>
              </div>
              <button onClick={() => setSelectedOtherSquad(null)} className="p-2 rounded-xl bg-white/[0.04] text-zinc-400 hover:text-white transition">Закрыть</button>
            </div>
            <div className="mt-4 rounded-2xl border border-[#00e676]/20 bg-[#00e676]/[0.05] p-4 text-center">
              <span className="text-[10px] font-black uppercase tracking-widest text-zinc-500">Итого за тур</span>
              <div className="mt-1 text-3xl font-black text-[#00e676]">{selectedOtherSquad.points + selectedOtherSquad.predictionPoints}</div>
              <div className="text-[11px] text-zinc-400">Состав: {selectedOtherSquad.points} • Предикты: +{selectedOtherSquad.predictionPoints}</div>
            </div>
            <div className="mt-5">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-3">Стартовый состав</h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {selectedOtherSquad.starters.map(player => (
                  <div key={player.id} className="rounded-xl border border-white/[0.06] bg-black/25 px-3 py-2">
                    <div className="truncate text-xs font-bold text-white">{player.name}</div>
                    <div className="mt-1 text-[10px] text-zinc-500">{getRuPosition(player.position)}{player.id === selectedOtherSquad.captainId ? ' • C' : player.id === selectedOtherSquad.viceCaptainId ? ' • V' : ''}</div>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-5">
              <h3 className="text-xs font-black uppercase tracking-widest text-zinc-400 mb-3">Скамейка</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {selectedOtherSquad.bench.map(player => (
                  <div key={player.id} className="rounded-xl border border-white/[0.06] bg-black/20 px-3 py-2">
                    <div className="truncate text-xs font-bold text-white">{player.name}</div>
                    <div className="mt-1 text-[10px] text-zinc-500">{getRuPosition(player.position)}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {showOtherSquads && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md px-4 py-8 animate-fade-in">
          <div className="bg-[#12141a] w-full max-w-md max-h-[80vh] overflow-y-auto rounded-3xl border border-white/[0.08] shadow-2xl p-5">
            <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
              <div>
                <h2 className="text-lg font-black uppercase tracking-wider text-white">Составы участников</h2>
                <p className="text-xs text-zinc-500 mt-1">{currentGwObj?.name || `${selectedGwId} тур`}</p>
              </div>
              <button onClick={() => setShowOtherSquads(false)} className="p-2 rounded-xl bg-white/[0.04] text-zinc-400 hover:text-white transition">Закрыть</button>
            </div>
            <div className="mt-4 space-y-2">
              {otherSquads.map(squad => (
                <button
                  key={squad.id}
                  onClick={() => {
                    setShowOtherSquads(false);
                    setSelectedOtherSquad(squad);
                  }}
                  className="w-full flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-black/25 px-3 py-3 text-left hover:border-[#00e676]/40 hover:bg-[#00e676]/[0.04] transition"
                >
                  <span className="truncate text-sm font-bold text-white">{squad.nickname}</span>
                  <span className="shrink-0 text-xs font-black text-[#00e676]">{squad.points + squad.predictionPoints} очков</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}