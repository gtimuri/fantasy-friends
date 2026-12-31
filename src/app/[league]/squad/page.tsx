'use client';

import './squad.css';
import './market.css';
import MarketComparison from './MarketComparison';
import { supabase } from '@/lib/supabase';
import PlayerAvatar from '@/components/PlayerAvatar';
import PlayerCard from '@/components/PlayerCard';
import UclPlayerCardV1 from '@/components/UclPlayerCardV1';
import EplPlayerCardV1 from '@/components/EplPlayerCardV1';
import { UclPlayerRankingModal } from '@/components/UclPlayerRankingV1';
import { EplPlayerRankingCompact, EplPlayerRankingModal } from '@/components/EplPlayerRankingV1';
import { useCallback, useEffect, useState, useMemo, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Loader from '@/components/ui/loader'; 
import { motion, AnimatePresence } from 'framer-motion';
// Добавляем импорт иконок lucide-react для дизайна в стиле предиктов
import { Info, X, CheckCircle2, AlertTriangle, ArrowLeftRight, LockKeyhole } from 'lucide-react';
import { getRussianTeamName, getTeamLogoUrl } from '@/lib/team-names';
import { ScoringEngine } from '@/lib/scoring';
import { currentGameweek, previousSquad as previousSquadForUser, transferCount as countTransfers } from '@/lib/current-gameweek';
import { isPastDeadline, resolveCaptaincy, validateSquad } from '@/lib/squad-safety';
import { getLeagueConfig } from '@/lib/league-config';
import { SECRET_EVENT_ENABLED } from '@/lib/secret-event';
import SecretEventDoubleHit, { type SecretEventStage } from '@/components/SecretEventDoubleHit';
import SecretEventDuel, { type DuelCandidate } from '@/components/SecretEventDuel';


interface Team {
  id: number;
  name: string;
  logo_url?: string;
}

export interface Player {
  id: number;
  name: string;
  position: string;
  jersey_number: number;
  team_id: number;
  price?: number;
  total_points?: number;
  matches_played?: number;
  injury_status?: string | null;
  injury_reason?: string | null;
  injury_return_date?: string | null;
  teams?: Team;
}

const isPlayerInjured = (player: Player): boolean =>
  Boolean(player.injury_status && !['fit', 'none', ''].includes(player.injury_status.toLowerCase()));

const getInjuryLabel = (status?: string | null): string => {
  switch (status?.toLowerCase()) {
    case 'daytoday':
    case 'day_to_day': return 'Под вопросом';
    case 'doubtful': return 'Под вопросом';
    case 'out':
    case 'injured': return 'Травмирован';
    case 'recovering': return 'Восстанавливается';
    default: return 'Недоступен';
  }
};

export interface UpcomingFixture {
  id: number;
  round: number;
  startTime: string;
  homeTeamId: number;
  awayTeamId: number;
  homeTeam: string;
  awayTeam: string;
}

interface UserPrediction {
  id: string;
  question: string;
  answer: boolean;
}

function CompactTeamLogo({ teamId, teamName }: { teamId: number; teamName: string }) {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white/[0.08] text-[8px] font-black text-zinc-300">{teamName.slice(0, 2).toUpperCase()}</span>;
  }

  return (
    <img
      src={getTeamLogoUrl(teamId)}
      alt={teamName}
      className="h-6 w-6 shrink-0 rounded-full object-contain"
      onError={() => setHasError(true)}
    />
  );
}

// 7 valid formations for classic fantasy football (1 GK always on field; minimum 3 DEF, 3 MID, 1 FWD)
// Validates that a set of 11 starters forms a valid lineup
const isValidLineup = (starterPlayersList: Player[]): boolean => {
  if (starterPlayersList.length !== 11) return false;
  const counts = { G: 0, D: 0, M: 0, F: 0 };
  starterPlayersList.forEach(p => {
    if (counts[p.position as keyof typeof counts] !== undefined) counts[p.position as keyof typeof counts]++;
  });
  return counts.G === 1 && counts.D >= 3 && counts.D <= 5 && counts.M >= 3 && counts.M <= 5 && counts.F >= 1 && counts.F <= 3 && (counts.D + counts.M + counts.F === 10);
};

const POSITION_TABS = [
  { id: 'ALL', label: 'ВСЕ' },
  { id: 'G', label: 'ВР' },
  { id: 'D', label: 'ЗЩ' },
  { id: 'M', label: 'ПЗ' },
  { id: 'F', label: 'НП' }
];

const AddIcon = () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>;
const RemoveIcon = () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M20 12H4" /></svg>;
const InfoIcon = () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const CloseIcon = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>;

function calculateAutomaticPrice(player: Player): number {
  return player.price || 0;
}

const getRuPosition = (pos: string) => {
  switch(pos) {
    case 'G': return 'ВР'; case 'D': return 'ЗЩ'; case 'M': return 'ПЗ'; case 'F': return 'НП'; default: return pos;
  }
};


// --- КОМПОНЕНТ КНОПКИ С ПРАВИЛАМИ СБОРКИ СОСТАВА (СТИЛЬ ПРЕДИКТОВ) ---
function SquadInfoButton({ league }: { league?: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const isUcl = league === 'ucl';

  return (
    <div className="relative inline-block z-[100]">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="text-zinc-400 hover:text-white transition-colors flex items-center justify-center p-1"
        title="Правила и ограничения"
      >
        <Info className="w-5 h-5 md:w-6 md:h-6" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <>
            <div 
              className="fixed inset-0 z-40 bg-black/40 backdrop-blur-sm md:hidden"
              onClick={() => setIsOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: -10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: -10 }}
              transition={{ duration: 0.2 }}
              className="absolute right-0 md:left-full md:ml-4 top-12 md:top-0 w-[300px] md:w-[340px] bg-[#0c1214] border border-zinc-700 rounded-2xl p-5 shadow-2xl backdrop-blur-xl z-50 text-left"
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className={`text-[11px] font-black uppercase tracking-widest ${isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}`}>Как собирать состав</h3>
                <button onClick={() => setIsOpen(false)} className="p-1">
                  <X className="w-4 h-4 text-zinc-400 hover:text-white transition-colors" />
                </button>
              </div>

              <ul className="space-y-3 text-xs md:text-sm text-zinc-200 font-medium">
                <li className="flex gap-2 items-start"><CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}`}/> 15 игроков: 2 ВР, 5 ЗЩ, 5 ПЗ, 3 НАП</li>
                <li className="flex gap-2 items-start"><CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}`}/> Максимум 3 игрока из одного клуба</li>
                
                <li className="flex gap-2 items-start bg-yellow-500/10 text-yellow-400 p-2.5 rounded-xl border border-yellow-500/30">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5"/> 3 бесплатные замены перед новым туром
                </li>

                <li className="flex gap-2 items-start bg-white/[0.03] p-2.5 rounded-xl border border-white/10">
                  <div className="flex flex-col gap-1.5 w-full">
                    <div className="flex items-center gap-2">
                      <span className={`${isUcl ? 'bg-[#2182ff] text-white' : 'bg-[#00e676] text-black'} text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center shrink-0`}>C</span>
                      <span className="text-zinc-200 font-bold text-xs">Капитан получает <span className={isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}>x2 очков</span></span>
                    </div>
                    <div className="flex items-start gap-2">
                      <span className="bg-white text-black text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5">V</span>
                      <span className="text-zinc-400 text-[11px] leading-tight">Вице-капитан получает x2, если кэп не вышел на поле ни на минуту</span>
                    </div>
                  </div>
                </li>

                <li className="pt-3 border-t border-zinc-700/60 w-full mt-2">
                   <span className="text-[10px] font-black uppercase tracking-widest text-zinc-400 block mb-2">Начисление очков</span>
                   <div className="grid grid-cols-1 gap-1.5 w-full text-[11px] font-bold">
                       <div className="flex justify-between items-center bg-white/[0.03] px-2.5 py-1.5 rounded-lg border border-white/[0.03]">
                          <span className="text-zinc-300">Гол (ВР/ЗЩ | ПЗ | НАП)</span>
                          <span className={isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}>+6 | +5 | +4</span>
                       </div>
                       <div className="flex justify-between items-center bg-white/[0.03] px-2.5 py-1.5 rounded-lg border border-white/[0.03]">
                          <span className="text-zinc-300">Ассист (Все)</span>
                          <span className={isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}>+3</span>
                       </div>
                       <div className="flex justify-between items-center bg-white/[0.03] px-2.5 py-1.5 rounded-lg border border-white/[0.03]">
                          <span className="text-zinc-300">Сухарь (ВР/ЗЩ | ПЗ)</span>
                          <span className={isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}>+4 | +1</span>
                       </div>
                       <div className="flex justify-between items-center bg-white/[0.03] px-2.5 py-1.5 rounded-lg border border-white/[0.03]">
                          <span className="text-zinc-300">Сейвы (за 3) | Отбил пен</span>
                          <span className={isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}>+1 | +5</span>
                       </div>
                   </div>
                </li>
              </ul>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function SquadPage() {
  const savingRef = useRef(false);
  const [isDeadlinePassed, setIsDeadlinePassed] = useState(true);
  const [deadlineTime, setDeadlineTime] = useState<string | null>(null);

  // Дедлайн пересчитывается постоянно: раньше он считался один раз при загрузке,
  // и открытая в телефоне вкладка позволяла менять состав уже после дедлайна.
  useEffect(() => {
    if (!deadlineTime) return;
    const check = () => setIsDeadlinePassed(isPastDeadline(deadlineTime));
    check();
    const id = setInterval(check, 15000);
    document.addEventListener('visibilitychange', check);
    window.addEventListener('focus', check);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', check);
      window.removeEventListener('focus', check);
    };
  }, [deadlineTime]);
  const params = useParams();
  const league = params.league as string;
  const leagueConfig = getLeagueConfig(league);
  const isUclPlayerCardV1 = league === 'ucl' && process.env.NEXT_PUBLIC_UCL_PLAYER_CARD_V1 === 'true';
  const [currentGameweekId, setCurrentGameweekId] = useState<number>(1);
  const [currentRound, setCurrentRound] = useState<number | null>(null);
  const [secretEventStage, setSecretEventStage] = useState<SecretEventStage>('idle');
  
  // ИЗМЕНЕНИЕ ДЛЯ ИВЕНТА ЛЧ "ДВОЙНОЙ УДАР": вместо одного ID храним массив из двух
  const [secretPlayerIds, setSecretPlayerIds] = useState<number[]>([]);
  const [secretEventResolvedPoints, setSecretEventResolvedPoints] = useState<number | null>(null);
  
  const [hasPreviousSquad, setHasPreviousSquad] = useState(false);
  const [transfersUsed, setTransfersUsed] = useState(0);
  const [transferWindowBaseline, setTransferWindowBaseline] = useState<{
    starters: number[];
    bench: Array<number | null>;
    captainId: number | null;
    viceCaptainId: number | null;
  } | null>(null);

  const router = useRouter();
  const [user, setUser] = useState<{ id: string } | null>(null);
  const [userTeamName, setUserTeamName] = useState<string>('Моя команда');
  const [isEditingTeamName, setIsEditingTeamName] = useState(false);
  const [tempTeamName, setTempTeamName] = useState('');
  const [showTeamNameModal, setShowTeamNameModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');

  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [upcomingFixtures, setUpcomingFixtures] = useState<UpcomingFixture[]>([]);
  const [showAllUpcomingFixtures, setShowAllUpcomingFixtures] = useState(false);
  const [userPredictions, setUserPredictions] = useState<UserPrediction[]>([]);
  const [predictionsGameweek, setPredictionsGameweek] = useState<number | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState(false);

  const [captainId, setCaptainId] = useState<number | null>(null);
  const [viceCaptainId, setViceCaptainId] = useState<number | null>(null);
  const [savedCaptainId, setSavedCaptainId] = useState<number | null>(null);
  const [savedViceCaptainId, setSavedViceCaptainId] = useState<number | null>(null);

  // Обновленная логика хранения игроков
  const [starterIds, setStarterIds] = useState<number[]>([]);
  const [savedStarterIds, setSavedStarterIds] = useState<number[]>([]);
  
  // Строгая скамейка запасных: всегда 4 слота (могут быть null)
  const [benchSlots, setBenchSlots] = useState<(number | null)[]>([null, null, null, null]);
  const [savedBenchSlots, setSavedBenchSlots] = useState<(number | null)[]>([null, null, null, null]);
  
  const [isTransferMode, setIsTransferMode] = useState<boolean>(false);
  const [marketPane, setMarketPane] = useState<'squad' | 'catalog'>('squad');
  const [onlyNeeded, setOnlyNeeded] = useState(true);
  const [mobileSalePosition, setMobileSalePosition] = useState('ALL');
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const packageReviewRef = useRef<HTMLDialogElement>(null);
  const [draftSlots, setDraftSlots] = useState<Array<{player: Player; benchIndex: number | null}>>([]);
  const [draftSlotId, setDraftSlotId] = useState<number | null>(null);
  const [draftPairs, setDraftPairs] = useState<Array<{outgoing: Player; incoming: Player}>>([]);
  const [reviewPairId, setReviewPairId] = useState<number | null>(null);
  const [swapSourceId, setSwapSourceId] = useState<number | null>(null);
  const [mobileTransferPlayer, setMobileTransferPlayer] = useState<Player | null>(null);

  // Индекс слота на скамейке, по которому кликнули
  const [targetBenchIndex, setTargetBenchIndex] = useState<number | null>(null);

  const [squadView, setSquadView] = useState<'pitch' | 'list'>('pitch');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [infoPlayer, setInfoPlayer] = useState<Player | null>(null);
  const [playerCardData, setPlayerCardData] = useState<{
    points: number;
    games: number;
    wins: number;
    minutes: number;
    averagePoints: number;
    seasonStats: {
      saves: number | null;
      cleanSheets: number | null;
      penaltiesSaved: number | null;
      goalsConceded: number | null;
      tackles: number | null;
      interceptions: number | null;
      blocks: number | null;
      clearances: number | null;
      goals: number | null;
      assists: number | null;
      defence: number | null;
      creativity: number | null;
    };
    recentMatches: Array<{
      id: string;
      opponent: string;
      opponentTeamId: number;
      date: string;
      result: 'W' | 'L' | 'D';
      score: string;
      goals: number;
      assists: number;
      points: number;
      minutes: number;
      pointsBreakdown: Array<{ label: string; value: number }>;
    }>;
  } | null>(null);
  
  const [showFullRanking, setShowFullRanking] = useState<boolean>(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('all');
  const [sortConfig, setSortConfig] = useState<{ key: 'points' | 'price' | 'name', direction: 'desc' | 'asc' }>({ key: 'price', direction: 'desc' });
  const [maxPrice, setMaxPrice] = useState(0);
  const [onlyAffordable, setOnlyAffordable] = useState(false);
  const [candidateId, setCandidateId] = useState<number | null>(null);
  const [marketLimit, setMarketLimit] = useState(60);
  const [seasonFixtures, setSeasonFixtures] = useState<number[]>([]);
  const [activeTab, setActiveTab] = useState<string>('ALL');

  const MAX_BUDGET = 100.0;
  const MAX_PLAYERS = 15; 

  // Динамически вычисляем все ID (основа + запас)
  const selectedPlayerIds = useMemo(() => {
    const validBench = benchSlots.filter((id): id is number => id !== null);
    return [...starterIds, ...validBench];
  }, [starterIds, benchSlots]);

  const transferCount = useMemo(() => {
    if (!transferWindowBaseline) {
      return 0;
    }

    const baselinePlayerIds = [
      ...transferWindowBaseline.starters,
      ...transferWindowBaseline.bench.filter((id): id is number => id !== null),
    ];
    return countTransfers(baselinePlayerIds, selectedPlayerIds);
  }, [selectedPlayerIds, transferWindowBaseline]);

  const hasTransferLimit = currentGameweekId > 1 && hasPreviousSquad;
  const transferWindowUsed = hasTransferLimit ? Math.min(3, Math.max(transfersUsed, transferCount)) : 0;
  const transfersRemaining = hasTransferLimit ? Math.max(0, 3 - transferWindowUsed) : 0;
  const transferLimitExceeded = hasTransferLimit && transferCount > 3;

  const selectedPlayers = selectedPlayerIds
    .map(id => players.find(p => p.id === id))
    .filter((p): p is Player => p !== undefined);

  // Секретные ивенты: ЛЧ — «Двойной удар», АПЛ 11 — «Сухая связка».
  const isCleanSheetEvent = SECRET_EVENT_ENABLED && league === 'epl' && currentGameweekId === 11;
  const secretEventActive = SECRET_EVENT_ENABLED && (isCleanSheetEvent || (league === 'ucl' && currentGameweekId === 103));

  const isSecretEventEligible = (player: Player): boolean => {
    if (!secretEventActive) return false;
    if (isCleanSheetEvent) {
      if (player.position !== 'G' && player.position !== 'D') return false;
      if (secretPlayerIds.includes(player.id)) return true;
      return !secretPlayerIds.some(id => players.find(p => p.id === id)?.position === player.position);
    }
    return player.id !== captainId;
  };
  
  // Собираем выбранных игроков для передачи в виджет
  const secretEventSelectedPlayers = secretPlayerIds
    .map(id => players.find(player => player.id === id))
    .filter((p): p is Player => !!p);

  const secretEventSelectionMode =
    secretEventActive &&
    secretEventStage === 'selecting' &&
    !isDeadlinePassed;

  const starterPlayers = useMemo(() =>
    starterIds.map(id => players.find(p => p.id === id)).filter((p): p is Player => !!p),
    [starterIds, players]
  );

  const currentFormation = useMemo(() => {
    const counts = { G: 0, D: 0, M: 0, F: 0 };
    starterPlayers.forEach(p => {
      if (counts[p.position as keyof typeof counts] !== undefined) {
        counts[p.position as keyof typeof counts]++;
      }
    });
    return counts;
  }, [starterPlayers]);

  const formationStr = currentFormation.D + currentFormation.M + currentFormation.F > 0
    ? `${currentFormation.D}-${currentFormation.M}-${currentFormation.F}`
    : '—';

  const currentSpent = selectedPlayers.reduce((sum, p) => sum + calculateAutomaticPrice(p), 0);
  const remainingBudget = Number((MAX_BUDGET - currentSpent).toFixed(1));

  const fullRankedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      const pointsB = b.total_points || 0;
      const pointsA = a.total_points || 0;
      if (pointsB !== pointsA) {
        return pointsB - pointsA;
      }
      return calculateAutomaticPrice(b) - calculateAutomaticPrice(a);
    });
  }, [players]);

  const topPerformers = useMemo(() => fullRankedPlayers.slice(0, 5), [fullRankedPlayers]);

  const resetMarket = useCallback((position = 'ALL') => {
    setActiveTab(position);
    setSearchQuery('');
    setSelectedTeamId('all');
    setMaxPrice(0);
    setOnlyAffordable(false);
    setCandidateId(null);
    setMarketLimit(60);
    setSortConfig({ key: 'price', direction: 'desc' });
  }, []);

  const openMarket = useCallback((position = 'ALL') => {
    resetMarket(position);
    setOnlyNeeded(true);
    setMarketPane(position === 'ALL' ? 'squad' : 'catalog');
    setMobileSalePosition('ALL');
    setMobileFiltersOpen(false);
    setSwapSourceId(null);
    setTargetBenchIndex(null);
    setIsTransferMode(true);
  }, [resetMarket]);

  useEffect(() => {
    const showMarket = (event: Event) => {
      event.preventDefault();
      if (!isTransferMode) openMarket();
    };
    const link = document.querySelector('.squad-market-link');
    const initialMarket = window.location.hash === '#player-market'
      ? requestAnimationFrame(() => {
          window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
          openMarket();
        })
      : null;
    link?.addEventListener('click', showMarket);
    return () => {
      link?.removeEventListener('click', showMarket);
      if (initialMarket !== null) cancelAnimationFrame(initialMarket);
    };
  }, [league, isTransferMode, openMarket]);

  useEffect(() => {
    async function initData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/auth');
        return;
      }
      setUser(session.user);
      let seasonFixtureIds: number[] = [];
      let allowedTeamIds = leagueConfig.teamIds || [];

      const { data: gwData, error: gwError } = await currentGameweek(leagueConfig);
      if (gwError || !gwData) {
        setDeadlineTime(null);
        setIsDeadlinePassed(true);
      }
      const activeGameweekId = gwData?.id || 1;
      if (gwData) {
        setCurrentGameweekId(activeGameweekId);
        setCurrentRound(gwData.round ?? activeGameweekId);
        setIsDeadlinePassed(isPastDeadline(gwData.deadline_time));
        setDeadlineTime(gwData.deadline_time);

        if (gwData.id > 1) {
          const { data: previousSquad } = await previousSquadForUser(session.user.id, league, activeGameweekId);

          setHasPreviousSquad(Boolean(previousSquad));

          if (previousSquad) {
            const normalizeBaselineIds = (value: unknown): number[] => {
              if (!Array.isArray(value)) return [];
              return value
                .map((id: unknown) => Number(id))
                .filter((id: number) => Number.isFinite(id));
            };

            const baselineStarters = normalizeBaselineIds(previousSquad.starters);
            const baselineBench = normalizeBaselineIds(previousSquad.bench);

            setTransferWindowBaseline({
              starters: baselineStarters,
              bench: Array.from({ length: 4 }, (_, index) => baselineBench[index] ?? null),
              captainId: Number(previousSquad.captain_id) || null,
              viceCaptainId: Number(previousSquad.vice_captain_id) || null,
            });
          }
        }

        const { data: seasonFixtures } = await supabase
          .from('fixtures')
          .select('id, home_team_id, away_team_id')
          .eq('season_id', leagueConfig.seasonId);
        seasonFixtureIds = (seasonFixtures || []).map(fixture => fixture.id);
        setSeasonFixtures(seasonFixtureIds);
        const seasonTeamIds = Array.from(new Set(
          (seasonFixtures || []).flatMap(fixture => [fixture.home_team_id, fixture.away_team_id])
        ));
        allowedTeamIds = leagueConfig.slug === 'ucl'
          ? leagueConfig.teamIds || []
          : seasonTeamIds;

        const { data: fixturesData } = await supabase
          .from('fixtures')
          .select('id, round, start_time, home_team_id, away_team_id')
          .eq('season_id', leagueConfig.seasonId)
          .eq('round', gwData.round || activeGameweekId)
          .order('start_time', { ascending: true });

        const { data: fixtureTeams } = await supabase
          .from('teams')
          .select('id, name')
          .in('id', Array.from(new Set((fixturesData || []).flatMap(fixture => [fixture.home_team_id, fixture.away_team_id]))));
        const fixtureTeamsMap = new Map((fixtureTeams || []).map(team => [team.id, team]));
        setUpcomingFixtures((fixturesData || []).map(fixture => ({
          id: fixture.id,
          round: fixture.round,
          startTime: fixture.start_time,
          homeTeamId: fixture.home_team_id,
          awayTeamId: fixture.away_team_id,
          homeTeam: getRussianTeamName(fixture.home_team_id, fixtureTeamsMap.get(fixture.home_team_id)?.name || 'Хозяева'),
          awayTeam: getRussianTeamName(fixture.away_team_id, fixtureTeamsMap.get(fixture.away_team_id)?.name || 'Гости'),
        })));

        const { data: questions } = await supabase
          .from('prediction_questions')
          .select('id, question_text')
          .eq('league', league)
          .eq('gameweek', activeGameweekId)
          .order('id', { ascending: true });
        const questionIds = (questions || []).map(question => question.id);
        const { data: savedPredictions } = questionIds.length > 0
          ? await supabase
              .from('user_predictions')
              .select('question_id, predicted_answer')
              .eq('user_id', session.user.id)
              .eq('league', league)
              .eq('gameweek', activeGameweekId)
          : { data: [] };
        const savedMap = new Map((savedPredictions || []).map(prediction => [prediction.question_id, prediction.predicted_answer]));
        setUserPredictions((questions || [])
          .filter(question => savedMap.has(question.id))
          .map(question => ({
            id: question.id,
            question: question.question_text,
            answer: Boolean(savedMap.get(question.id)),
          })));
        setPredictionsGameweek(activeGameweekId);
      }

      const { data: teamData } = await supabase
        .from('user_teams')
        .select('*')
        .eq('user_id', session.user.id)
        .eq('league', league)
        .single();

      if (teamData) {
        setTransfersUsed(teamData.transfers_gameweek_id === activeGameweekId ? (teamData.transfers_used || 0) : 0);
        if (teamData.team_name) {
          setUserTeamName(teamData.team_name);
          setTempTeamName(teamData.team_name);
        }
        
        // Загружаем выбор именно для текущего ивента, не смешивая его с прошлыми секретными событиями.
        if (SECRET_EVENT_ENABLED && league === 'epl' && activeGameweekId === 11) {
          const ids = [
            teamData.clean_sheet_goalkeeper_id,
            teamData.clean_sheet_defender_id,
          ].filter((id): id is number => Number.isFinite(Number(id)) && id !== null);
          if (ids.length > 0) {
            setSecretPlayerIds(ids);
            setSecretEventStage('confirmed');
          }
        } else if (SECRET_EVENT_ENABLED && teamData.secret_event_player_id) {
          const ids = [teamData.secret_event_player_id];
          if (teamData.secret_event_player_id_2) {
             ids.push(teamData.secret_event_player_id_2);
          }
          setSecretPlayerIds(ids);
          setSecretEventStage('confirmed');
        }
        
        const loadedStarters = teamData.starters || [];
        const loadedBench = teamData.bench || [];
        const paddedBench = [null, null, null, null].map((_, i) => loadedBench[i] || null);

        setStarterIds(loadedStarters);
        setSavedStarterIds([...loadedStarters]);
        
        setBenchSlots(paddedBench);
        setSavedBenchSlots([...paddedBench]);

        setCaptainId(teamData.captain_id || null);
        setSavedCaptainId(teamData.captain_id || null);
        setViceCaptainId(teamData.vice_captain_id || null);
        setSavedViceCaptainId(teamData.vice_captain_id || null);
      }

      let teamsQuery = supabase.from('teams').select('id, name, logo_url').order('name');
      if (allowedTeamIds.length > 0) teamsQuery = teamsQuery.in('id', allowedTeamIds);
      const { data: teamsData } = await teamsQuery;
      setTeams((teamsData || []).map(team => ({
        ...team,
        name: getRussianTeamName(team.id, team.name),
        logo_url: getTeamLogoUrl(team.id),
      })));

      let playersQuery = supabase.from('players').select('*, teams(id, name, logo_url)').order('name');
      if (allowedTeamIds.length > 0) playersQuery = playersQuery.in('team_id', allowedTeamIds);
      const { data: playersData, error: playersError } = await playersQuery;
      if (playersError) {
        setLoadError(true);
        setLoading(false);
        return;
      }
      const availablePlayerIds = new Set((playersData || []).map(player => Number(player.id)));
      if (playersData) {
        setStarterIds(previous => previous.filter(playerId => availablePlayerIds.has(Number(playerId))));
        setSavedStarterIds(previous => previous.filter(playerId => availablePlayerIds.has(Number(playerId))));
        setBenchSlots(previous => previous.map(playerId => (
          playerId !== null && !availablePlayerIds.has(Number(playerId)) ? null : playerId
        )));
        setSavedBenchSlots(previous => previous.map(playerId => (
          playerId !== null && !availablePlayerIds.has(Number(playerId)) ? null : playerId
        )));
        setCaptainId(previous => previous !== null && availablePlayerIds.has(Number(previous)) ? previous : null);
        setSavedCaptainId(previous => previous !== null && availablePlayerIds.has(Number(previous)) ? previous : null);
        setViceCaptainId(previous => previous !== null && availablePlayerIds.has(Number(previous)) ? previous : null);
        setSavedViceCaptainId(previous => previous !== null && availablePlayerIds.has(Number(previous)) ? previous : null);
      }
      const playerIds = (playersData || []).map(player => player.id);
      const { data: leaguePlayerData } = playerIds.length > 0
        ? await supabase
            .from('player_league_data')
            .select('player_id, price, total_points')
            .eq('league', leagueConfig.slug)
            .in('player_id', playerIds)
        : { data: [] };
      const leagueDataMap = new Map(
        (leaguePlayerData || []).map(data => [Number(data.player_id), data]),
      );
      const { data: seasonStats } = seasonFixtureIds.length > 0 && playerIds.length > 0
        ? await supabase
            .from('player_match_stats')
            .select('player_id, points_earned')
            .in('fixture_id', seasonFixtureIds)
            .in('player_id', playerIds)
        : { data: [] };
      const seasonPoints = new Map<number, number>();
      const seasonMatches = new Map<number, number>();
      (seasonStats || []).forEach(stat => {
        const playerId = Number(stat.player_id);
        seasonPoints.set(playerId, (seasonPoints.get(playerId) || 0) + Number(stat.points_earned || 0));
        seasonMatches.set(playerId, (seasonMatches.get(playerId) || 0) + 1);
      });

      setPlayers((playersData || []).map(player => ({
        ...player,
        price: leagueDataMap.get(player.id)?.price ?? player.price ?? 5,
        total_points: leagueDataMap.has(player.id)
          ? Number(leagueDataMap.get(player.id)?.total_points || 0)
          : seasonPoints.get(player.id) || 0,
        matches_played: seasonMatches.get(Number(player.id)) || 0,
      })).map(player => player.teams ? {
        ...player,
        teams: {
          ...player.teams,
          name: getRussianTeamName(player.teams.id, player.teams.name),
          logo_url: getTeamLogoUrl(player.teams.id),
        },
      } : player));

      setLoading(false);
    }
    initData();
  }, [router, league, leagueConfig]);

  useEffect(() => {
    if (!infoPlayer) return;

    let cancelled = false;
    async function loadPlayerCardData() {
      const emptySeasonStats = {
        saves: null,
        cleanSheets: null,
        penaltiesSaved: null,
        goalsConceded: null,
        tackles: null,
        interceptions: null,
        blocks: null,
        clearances: null,
        goals: null,
        assists: null,
        defence: null,
        creativity: null,
      };

      const { data: playerStats, error: statsError } = await supabase
        .from('player_match_stats')
        .select(`
          fixture_id,
          minutes_played,
          goals,
          assists,
          goals_conceded,
          saves,
          penalties_saved,
          yellow_cards,
          red_cards,
          own_goals,
          missed_penalties,
          error_lead_to_goal,
          won_tackle,
          interception_won,
          total_clearance,
          outfielder_block,
          key_pass,
          big_chance_created,
          points_earned
        `)
        .eq('player_id', infoPlayer!.id);

      if (statsError || !playerStats || playerStats.length === 0) {
        if (!cancelled) {
          setPlayerCardData({
            points: infoPlayer!.total_points || 0,
            games: 0,
            wins: 0,
            minutes: 0,
            averagePoints: 0,
            seasonStats: emptySeasonStats,
            recentMatches: [],
          });
        }
        return;
      }

      const fixtureIds = playerStats.map(stat => Number(stat.fixture_id)).filter(Number.isInteger);
      const { data: fixtures } = await supabase
        .from('fixtures')
        .select('id, start_time, home_team_id, away_team_id, home_score, away_score')
        .eq('season_id', leagueConfig.seasonId)
        .in('id', fixtureIds);
      const fixturesMap = new Map((fixtures || []).map(fixture => [Number(fixture.id), fixture]));
      const seasonPlayerStats = playerStats.filter(stat => fixturesMap.has(Number(stat.fixture_id)));

      const matches = seasonPlayerStats
        .map(stat => {
          const fixture = fixturesMap.get(Number(stat.fixture_id));
          if (!fixture) return null;

          const isHome = fixture.home_team_id === infoPlayer!.team_id;
          const teamScore = isHome ? fixture.home_score : fixture.away_score;
          const opponentScore = isHome ? fixture.away_score : fixture.home_score;
          const opponentId = isHome ? fixture.away_team_id : fixture.home_team_id;
          const opponent = getRussianTeamName(opponentId, 'Соперник');
          const result: 'W' | 'L' | 'D' = teamScore > opponentScore ? 'W' : teamScore < opponentScore ? 'L' : 'D';

          const matchStats = {
            minutesPlayed: Number(stat.minutes_played || 0),
            goals: Number(stat.goals || 0),
            assists: Number(stat.assists || 0),
            goalsConcededWhilePlaying: Number(stat.goals_conceded || 0),
            saves: Number(stat.saves || 0),
            penaltiesSaved: Number(stat.penalties_saved || 0),
            yellowCards: Number(stat.yellow_cards || 0),
            redCards: Number(stat.red_cards || 0),
            ownGoals: Number(stat.own_goals || 0),
            missedPenalties: Number(stat.missed_penalties || 0),
            errorLeadToAGoal: Number(stat.error_lead_to_goal || 0),
            wonTackle: Number(stat.won_tackle || 0),
            interceptionWon: Number(stat.interception_won || 0),
            totalClearance: Number(stat.total_clearance || 0),
            outfielderBlock: Number(stat.outfielder_block || 0),
            keyPass: Number(stat.key_pass || 0),
            bigChanceCreated: Number(stat.big_chance_created || 0),
          };

          return {
            id: String(stat.fixture_id),
            opponent,
            opponentTeamId: Number(opponentId),
            date: fixture.start_time || '',
            result,
            score: `${teamScore ?? 0}:${opponentScore ?? 0}`,
            goals: Number(stat.goals || 0),
            assists: Number(stat.assists || 0),
            points: Number(stat.points_earned || 0),
            minutes_played: Number(stat.minutes_played || 0),
            minutes: Number(stat.minutes_played || 0),
            pointsBreakdown: ScoringEngine.buildBreakdown(infoPlayer!.position, matchStats),
          };
        })
        .filter(Boolean)
        .filter(match => Number(match!.minutes_played || 0) > 0)
        .sort((a, b) => new Date(b!.date).getTime() - new Date(a!.date).getTime());

      const totalPoints = matches.reduce((sum, match) => sum + (match?.points || 0), 0);
      const totalMinutes = matches.reduce((sum, match) => sum + (match?.minutes || 0), 0);
      const wins = matches.filter(match => match?.result === 'W').length;
      const normalizedPosition = infoPlayer!.position === 'G' ? 'GK'
        : infoPlayer!.position === 'D' ? 'DEF'
          : infoPlayer!.position === 'M' ? 'MID'
            : infoPlayer!.position === 'F' ? 'FWD'
              : infoPlayer!.position;

      const sumField = (field: keyof (typeof seasonPlayerStats)[number]) =>
        seasonPlayerStats.reduce((sum, stat) => sum + Number(stat[field] || 0), 0);

      const seasonStats = {
        saves: normalizedPosition === 'GK' ? sumField('saves') : null,
        cleanSheets: normalizedPosition === 'GK'
          ? seasonPlayerStats.filter(stat => Number(stat.minutes_played || 0) >= 60 && Number(stat.goals_conceded || 0) === 0).length
          : null,
        penaltiesSaved: normalizedPosition === 'GK' ? sumField('penalties_saved') : null,
        goalsConceded: normalizedPosition === 'GK' ? sumField('goals_conceded') : null,
        tackles: normalizedPosition === 'DEF' ? sumField('won_tackle') : null,
        interceptions: normalizedPosition === 'DEF' ? sumField('interception_won') : null,
        blocks: normalizedPosition === 'DEF' ? sumField('outfielder_block') : null,
        clearances: normalizedPosition === 'DEF' ? sumField('total_clearance') : null,
        goals: normalizedPosition === 'MID' || normalizedPosition === 'FWD' ? sumField('goals') : null,
        assists: normalizedPosition === 'MID' || normalizedPosition === 'FWD' ? sumField('assists') : null,
        defence: null,
        creativity: null,
      };

      if (!cancelled) {
        setPlayerCardData({
          points: Math.round(totalPoints * 10) / 10,
          games: matches.length,
          wins,
          minutes: totalMinutes,
          averagePoints: matches.length > 0
            ? Math.round((totalPoints / matches.length) * 10) / 10
            : 0,
          seasonStats,
          recentMatches: matches.map(match => ({
            id: match!.id,
            opponent: match!.opponent,
            opponentTeamId: match!.opponentTeamId,
            date: match!.date,
            result: match!.result,
            score: match!.score,
            goals: match!.goals,
            assists: match!.assists,
            points: match!.points,
            minutes: match!.minutes,
            pointsBreakdown: match!.pointsBreakdown || [],
          })),
        });
      }
    }

    loadPlayerCardData();
    return () => { cancelled = true; };
  }, [infoPlayer, leagueConfig.seasonId]);

  const wouldSwapProduceValidLineup = (benchId: number, starterId: number): boolean => {
    const newStarterIds = starterIds.map(id => id === starterId ? benchId : id);
    const newStarterPlayers = newStarterIds
      .map(id => players.find(p => p.id === id))
      .filter((p): p is Player => !!p);
    return isValidLineup(newStarterPlayers);
  };

  const canSwapPlayers = (p1: Player, p2: Player) => {
    if (p1.position === 'G' || p2.position === 'G') {
      return p1.position === 'G' && p2.position === 'G';
    }
    return true; 
  };

  const handleSwapSelect = (benchPlayerId: number) => {
    setSwapSourceId(prev => prev === benchPlayerId ? null : benchPlayerId);
  };

  const handleSwapTarget = (starterPlayerId: number) => {
    if (!swapSourceId) return;
    if (!wouldSwapProduceValidLineup(swapSourceId, starterPlayerId)) {
      alert('Эта замена нарушает допустимую схему (мин. 3 ЗЩ, 3 ПЗ, 1 НП)!');
      setSwapSourceId(null);
      return;
    }
    
    // Меняем местами игрока на поле и игрока в нужном слоте запаса
    const benchIndex = benchSlots.indexOf(swapSourceId);
    if (benchIndex !== -1) {
       const newBench = [...benchSlots];
       newBench[benchIndex] = starterPlayerId;
       setBenchSlots(newBench);
    }
    setStarterIds(prev => prev.map(id => id === starterPlayerId ? swapSourceId : id));
    setSwapSourceId(null);
  };

  const handleMobileBenchSwap = (benchPlayer: Player) => {
    if (!mobileTransferPlayer || isDeadlinePassed) return;
    const starterPlayer = mobileTransferPlayer;
    if (!canSwapPlayers(benchPlayer, starterPlayer)) {
      alert('Можно менять местами только игроков одной позиции.');
      return;
    }
    if (!wouldSwapProduceValidLineup(benchPlayer.id, starterPlayer.id)) {
      alert('Эта замена нарушает допустимую схему состава.');
      return;
    }
    const benchIndex = benchSlots.indexOf(benchPlayer.id);
    if (benchIndex === -1) return;
    setBenchSlots(prev => prev.map((id, index) => index === benchIndex ? starterPlayer.id : id));
    setStarterIds(prev => prev.map(id => id === starterPlayer.id ? benchPlayer.id : id));
    setMobileTransferPlayer(null);
    setSelectedId(benchPlayer.id);
  };

  const isValidSwapTarget = (playerId: number) => {
    if (!swapSourceId || !starterIds.includes(playerId)) return false;
    const benchPlayer = players.find(p => p.id === swapSourceId);
    const starterPlayer = players.find(p => p.id === playerId);
    if (!benchPlayer || !starterPlayer) return false;
    if (!canSwapPlayers(benchPlayer, starterPlayer)) return false;
    return wouldSwapProduceValidLineup(swapSourceId, playerId);
  };

  const hasUnsavedChanges = useMemo(() => {
    const startersChanged = JSON.stringify([...starterIds].sort()) !== JSON.stringify([...savedStarterIds].sort());
    const benchChanged = JSON.stringify(benchSlots) !== JSON.stringify(savedBenchSlots);
    const captainChanged = captainId !== savedCaptainId;
    const viceCaptainChanged = viceCaptainId !== savedViceCaptainId;

    return startersChanged || benchChanged || captainChanged || viceCaptainChanged;
  }, [starterIds, savedStarterIds, benchSlots, savedBenchSlots, captainId, savedCaptainId, viceCaptainId, savedViceCaptainId]);

  // «Дуэль друзей» (АПЛ, 16 тур): выбирать можно только игроков из СОХРАНЁННОГО состава, кроме капитана
  const isDuelEvent = SECRET_EVENT_ENABLED && league === 'epl' && currentGameweekId === 16;
  const duelCandidates: DuelCandidate[] = useMemo(() => {
    const ids = [...savedStarterIds, ...savedBenchSlots.filter((id): id is number => id !== null)];
    return ids
      .filter((id) => id !== savedCaptainId)
      .map((id) => players.find((p) => p.id === id))
      .filter((p): p is Player => !!p)
      .map((p) => ({ id: p.id, name: p.name, club: p.teams?.name || 'Клуб', position: p.position }));
  }, [savedStarterIds, savedBenchSlots, savedCaptainId, players]);

  const isEpl = league === 'epl';
  const tacticalLayout = league === 'epl' || league === 'ucl';
  const selected = selectedPlayers.find(p => p.id === selectedId)
    ?? starterPlayers.find(p => p.id === captainId) ?? starterPlayers[0] ?? selectedPlayers[0];
  const round = currentRound ?? "—";
  const captain = starterPlayers.find(p => p.id === captainId);
  const vice = starterPlayers.find(p => p.id === viceCaptainId);
  const hasValidStartingLineup = isValidLineup(starterPlayers);
  const ready = selectedPlayerIds.length === MAX_PLAYERS && captain && vice && remainingBudget >= 0 && hasValidStartingLineup;
  const price = (value: number) => value.toFixed(1).replace('.', ',');
  const surname = (player: Player) => player.name.trim().split(' ').pop();
  const marketOpen = isTransferMode;
  const savedPlayerIds = [...savedStarterIds, ...savedBenchSlots.filter((id): id is number => id !== null)];
  const savedSpent = players.filter(player => savedPlayerIds.includes(player.id)).reduce((sum,player) => sum + calculateAutomaticPrice(player),0);
  const soldPlayers = savedPlayerIds.filter(id => !selectedPlayerIds.includes(id)).map(id => players.find(player => player.id === id)).filter((player): player is Player => !!player);
  const boughtPlayers = selectedPlayers.filter(player => !savedPlayerIds.includes(player.id));
  const draftSlot = draftSlots.find(slot => slot.player.id === draftSlotId);
  const reviewPair = draftPairs.find(pair => pair.outgoing.id === reviewPairId);
  const chosenCandidate = players.find(player => player.id === candidateId);
  const matchingSlot = (position: string) => draftSlot?.player.position === position ? draftSlot : draftSlots.find(slot => slot.player.position === position);
  const outgoing = reviewPair?.outgoing ?? (chosenCandidate ? matchingSlot(chosenCandidate.position)?.player : draftSlot?.player);
  const available = remainingBudget;
  const baselineIds = transferWindowBaseline ? [...transferWindowBaseline.starters, ...transferWindowBaseline.bench] : [];
  const savedSales = baselineIds.filter(id => id !== null && !savedPlayerIds.includes(id)).map(id => players.find(player => player.id === id)).filter((player): player is Player => !!player);
  const savedPurchases = baselineIds.length ? savedPlayerIds.filter(id => !baselineIds.includes(id)).map(id => players.find(player => player.id === id)).filter((player): player is Player => !!player) : [];
  const positionNeeds = [{id:'G', label:'ВР', name:'Вратари', max:2}, {id:'D', label:'ЗЩ', name:'Защитники', max:5}, {id:'M', label:'ПЗ', name:'Полузащитники', max:5}, {id:'F', label:'НП', name:'Нападающие', max:3}]
    .map(pos => ({...pos, missing: Math.max(0, pos.max - selectedPlayers.filter(player => player.position === pos.id).length)}));
  const saleRoster = [...selectedPlayers, ...draftSlots.map(slot => slot.player).filter(player => !selectedPlayerIds.includes(player.id))];
  // Reserve is an indicative lower bound; a future choice of club can reduce availability.
  const reserveByPosition = useMemo(() => {
    const roster = players.filter(player => selectedPlayerIds.includes(player.id));
    const pool = players.filter(player => !selectedPlayerIds.includes(player.id) && player.team_id != null && (player.price ?? 0) > 0)
      .sort((a, b) => calculateAutomaticPrice(a) - calculateAutomaticPrice(b));
    const positions = [{id:'G',max:2},{id:'D',max:5},{id:'M',max:5},{id:'F',max:3}];
    const cheapest = positions.map(pos => {
      const need = Math.max(0, pos.max - roster.filter(player => player.position === pos.id).length);
      const chosen: Player[] = [];
      for (const player of pool) {
        if (chosen.length >= need) break;
        if (player.position === pos.id && [...roster, ...chosen].filter(p => p.team_id === player.team_id).length < 3) chosen.push(player);
      }
      return {id:pos.id, need, prices:chosen.map(calculateAutomaticPrice)};
    });
    return Object.fromEntries(cheapest.map(pos => {
      const others = cheapest.map(group => ({...group, required: Math.max(0, group.need - (group.id === pos.id ? 1 : 0))}));
      return [pos.id, others.some(group => group.prices.length < group.required) ? null : others.reduce((sum, group) => sum + group.prices.slice(0, group.required).reduce((a,b) => a+b, 0), 0)];
    })) as Record<string, number | null>;
  }, [players, selectedPlayerIds]);
  const openCatalog = (position = 'ALL') => {
    setMarketPane('catalog'); setReviewPairId(null);
    setDraftSlotId(draftSlots.find(slot => slot.player.position === position)?.player.id ?? null);
    setOnlyNeeded(position === 'ALL' || positionNeeds.some(pos => pos.id === position && pos.missing > 0)); resetMarket(position);
    requestAnimationFrame(() => { if (window.matchMedia('(max-width:800px)').matches) window.scrollTo({top:0,behavior:'auto'}); else document.getElementById('market-workspace')?.scrollIntoView({block:'start', behavior:'smooth'}); });
  };
  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [marketOpen]);

  useEffect(() => {
    document.getElementById('market-list')?.scrollTo({ top: 0 });
  }, [activeTab, searchQuery, maxPrice, selectedTeamId, onlyAffordable, sortConfig]);

  const canSave = hasUnsavedChanges && hasValidStartingLineup && !validateSquad(starterIds, benchSlots.filter((id): id is number => id !== null), players).error;

  const discardDraft = () => {
    setStarterIds([...savedStarterIds]);
    setBenchSlots([...savedBenchSlots]);
    setCaptainId(savedCaptainId);
    setViceCaptainId(savedViceCaptainId);
    setCandidateId(null);
    setTargetBenchIndex(null);
    setDraftSlots([]);
    setDraftSlotId(null);
    setDraftPairs([]);
    setReviewPairId(null);
  };

  const resetTransferWindowToPreviousSquad = async () => {
    if (!transferWindowBaseline || !user || !userTeamName) return;
    if (!window.confirm('Вернуть сохранённый состав к началу тура? Это отменит уже сохранённые трансферы этого тура.')) return;

    const baselineStarters = [...transferWindowBaseline.starters];
    const baselineBench = [null, null, null, null].map((_, i) => transferWindowBaseline.bench[i] ?? null);
    const baselineBenchIds = baselineBench.filter((id): id is number => id !== null);
    const baselineCaptainId = transferWindowBaseline.captainId ?? null;
    const baselineViceCaptainId = transferWindowBaseline.viceCaptainId ?? null;

    const saved = await saveToDatabase(userTeamName, baselineStarters, baselineBenchIds, baselineCaptainId, baselineViceCaptainId, 0);
    if (saved) {
      setStarterIds(baselineStarters);
      setBenchSlots(baselineBench);
    }
  };

  const handleSaveTeam = () => {
    if (transferLimitExceeded) {
      alert(`В этом туре доступно замен: ${transfersRemaining}.`);
      return;
    }

    if (selectedPlayerIds.length !== MAX_PLAYERS) {
      alert(`Нужно собрать полную команду (${MAX_PLAYERS} игроков)!`);
      return;
    }

    const { captain: finalCap, vice: finalVice } = resolveCaptaincy(starterIds, captainId, viceCaptainId);

    setCaptainId(finalCap);
    setViceCaptainId(finalVice);

    const validBenchIds = benchSlots.filter((id): id is number => id !== null);

    if (!userTeamName || userTeamName === 'Моя команда') {
      setNewTeamName(userTeamName);
      setShowTeamNameModal(true);
      return;
    }

    saveToDatabase(userTeamName, starterIds, validBenchIds, finalCap, finalVice);
  };

  // --- ИЗМЕНЕНИЯ: Сохраняем сразу двух игроков в БД ---
  const handleConfirmSecretEvent = async () => {
    if (!secretEventActive) return;
    if (!user || secretPlayerIds.length !== 2) {
       alert(isCleanSheetEvent ? "Нужно выбрать одного вратаря и одного защитника!" : "Нужно выбрать 2 игроков!");
       return;
    }

    const savedIds = isCleanSheetEvent
      ? [
          secretPlayerIds.find(id => players.find(p => p.id === id)?.position === 'G'),
          secretPlayerIds.find(id => players.find(p => p.id === id)?.position === 'D'),
        ]
      : secretPlayerIds;

    if (savedIds.some(id => !id)) {
      alert("Для ивента нужны один вратарь и один защитник.");
      return;
    }

    setSecretEventStage('confirmed');

    const eventSelectionUpdate = isCleanSheetEvent
      ? {
          clean_sheet_goalkeeper_id: savedIds[0],
          clean_sheet_defender_id: savedIds[1],
        }
      : {
          secret_event_player_id: savedIds[0],
          secret_event_player_id_2: savedIds[1],
        };

    const { error } = await supabase
      .from('user_teams')
      .update(eventSelectionUpdate)
      .eq('user_id', user.id)
      .eq('league', league);

    if (error) {
      alert('Ошибка при сохранении выбора ивента: ' + error.message);
      setSecretEventStage('picked'); // Откат UI при ошибке
    }
  };

  const handleResetSecretEvent = async () => {
    if (!secretEventActive) return;
    if (!user) return;
    
    setSecretPlayerIds([]);
    setSecretEventStage('idle');
    setSecretEventResolvedPoints(null);
    
    const resetSelection = isCleanSheetEvent
      ? { clean_sheet_goalkeeper_id: null, clean_sheet_defender_id: null }
      : { secret_event_player_id: null, secret_event_player_id_2: null };

    await supabase
      .from('user_teams')
      .update(resetSelection)
      .eq('user_id', user.id)
      .eq('league', league);
  };
  // ---------------------------------------------------------------

  const saveToDatabase = async (
    teamName: string,
    starters: number[],
    bench: number[],
    cap: number | null,
    vice: number | null,
    transfersOverride?: number,
  ) => {
    if (!user || savingRef.current) return;
    const validation = validateSquad(starters, bench, players);
    if (validation.error) { alert(validation.error); return; }
    const baseline = transferWindowBaseline ? [...transferWindowBaseline.starters, ...transferWindowBaseline.bench.filter((id): id is number => id !== null)] : [];
    const finalTransferCount = hasTransferLimit ? countTransfers(baseline, [...starters, ...bench]) : 0;
    if (hasTransferLimit && (transfersOverride ?? Math.max(transfersUsed, finalTransferCount)) > 3) { alert('Лимит трансферов исчерпан.'); return; }
    // Enforce formation rules at the persistence boundary so no save path can bypass them.
    const starterPlayers = starters.map(id => players.find(p => p.id === id)).filter((p): p is Player => !!p);
    if (!isValidLineup(starterPlayers) || starterPlayers.length !== starters.length) {
      const counts = { G: 0, D: 0, M: 0, F: 0 };
      starterPlayers.forEach(player => {
        if (player.position in counts) counts[player.position as keyof typeof counts]++;
      });
      alert(`Недопустимая схема: ${counts.G} ВР, ${counts.D} ЗЩ, ${counts.M} ПЗ, ${counts.F} НП. Нужно: 1 ВР, минимум 3 ЗЩ, 3 ПЗ и 1 НП.`);
      return;
    }

    savingRef.current = true;
    try {
      // Перепроверяем дедлайн по свежим данным из базы прямо перед сохранением
      const { data: freshGw, error: freshError } = await currentGameweek(leagueConfig);
      if (freshError || !freshGw || Number(freshGw.id) !== currentGameweekId) {
        alert('Не удалось подтвердить актуальный тур. Обнови страницу перед сохранением.');
        return;
      }
      if (isPastDeadline(freshGw.deadline_time)) {
        setIsDeadlinePassed(true);
        setIsTransferMode(false);
        alert('Дедлайн тура уже прошёл, состав больше нельзя менять.');
        return;
      }

      const { captain: safeCaptain, vice: safeVice } = resolveCaptaincy(starters, cap, vice);
      const nextTransfersUsed = transfersOverride ?? (hasTransferLimit ? Math.max(transfersUsed, finalTransferCount) : 0);

      const { error } = await supabase
        .from('user_teams')
        .upsert({
          user_id: user.id,
          league,
          team_name: teamName,
          starters: starters,
          bench: bench,
          captain_id: safeCaptain,
          vice_captain_id: safeVice,
          budget_spent: validation.spent,
          transfers_used: nextTransfersUsed,
          transfers_gameweek_id: currentGameweekId,
        }, { onConflict: 'user_id,league' });

      if (error) {
        alert('Ошибка при сохранении команды: ' + error.message);
      } else {
        setSavedStarterIds([...starters]);
      
        const paddedBench = [null, null, null, null].map((_, i) => bench[i] || null);
        setSavedBenchSlots([...paddedBench]);
      
        setCaptainId(safeCaptain);
        setViceCaptainId(safeVice);
        setSavedCaptainId(safeCaptain);
        setSavedViceCaptainId(safeVice);
        setTransfersUsed(nextTransfersUsed);
        setUserTeamName(teamName);
        setIsTransferMode(false);
        setSwapSourceId(null);
        setTargetBenchIndex(null);
        setShowTeamNameModal(false);
        setDraftSlots([]);
        setDraftSlotId(null);
        setDraftPairs([]);
        setReviewPairId(null);
        return true;
      }
    } catch {
      alert('Не удалось сохранить состав. Попробуй ещё раз.');
    } finally {
      savingRef.current = false;
    }
  };

  const handleExitTransferMode = () => {
    setIsTransferMode(false);
    setSwapSourceId(null);
    setTargetBenchIndex(null);
  };

  const handleUpdateTeamNameDirectly = async () => {
    if (!tempTeamName.trim() || !user) return;

    const { error } = await supabase
      .from('user_teams')
      .update({ team_name: tempTeamName.trim() })
      .eq('user_id', user.id)
      .eq('league', league);

    if (!error) {
      setUserTeamName(tempTeamName.trim());
      setIsEditingTeamName(false);
    } else {
      alert('Ошибка при обновлении названия: ' + error.message);
    }
  };

  const POSITION_LIMITS: Record<string, { min: number; max: number }> = {
    G: { min: 2, max: 2 },
    D: { min: 5, max: 5 },
    M: { min: 5, max: 5 },
    F: { min: 3, max: 3 },
  };

  const transferCountAfter = (player: Player, replacing?: Player) => {
    if (!transferWindowBaseline) return 0;
    const baseline = [...transferWindowBaseline.starters, ...transferWindowBaseline.bench.filter((id): id is number => id !== null)];
    const next = selectedPlayerIds.filter(id => id !== replacing?.id);
    return countTransfers(baseline, [...next, player.id]);
  };

  const togglePlayerSelection = (player: Player, replacing?: Player) => {
    if (!isTransferMode || isDeadlinePassed) return;
    
    // Удаление игрока
    if (selectedPlayerIds.includes(player.id)) {
      if (hasTransferLimit && transferWindowBaseline) {
        const baseline = [...transferWindowBaseline.starters, ...transferWindowBaseline.bench.filter((id): id is number => id !== null)];
        if (countTransfers(baseline, selectedPlayerIds.filter(id => id !== player.id)) > 3) {
          alert('Лимит трансферов исчерпан.');
          return;
        }
      }
      if (secretPlayerIds.includes(player.id)) {
        setSecretPlayerIds(prev => prev.filter(id => id !== player.id));
        setSecretEventStage('idle');
        setSecretEventResolvedPoints(null);
      }
      const benchIndex = benchSlots.indexOf(player.id);
      const pair = draftPairs.find(item => item.incoming.id === player.id);
      const removed = pair?.outgoing ?? player;
      setDraftPairs(prev => prev.filter(item => item.incoming.id !== player.id));
      setDraftSlots(prev => [...prev, {player: removed, benchIndex: benchIndex < 0 ? null : benchIndex}]);
      setDraftSlotId(removed.id);
      setStarterIds(prev => prev.filter(id => id !== player.id));
      setBenchSlots(prev => prev.map(id => id === player.id ? null : id));
      setTargetBenchIndex(null); // Сбрасываем таргет
      setCandidateId(null);
    } else {
      // Добавление игрока
      if (replacing && hasTransferLimit && transferCountAfter(player, replacing) > 3) return alert('Лимит трансферов исчерпан.');
      if (replacing && replacing.position !== player.position) return alert('Выбери игрока той же позиции.');
      const retained = selectedPlayers.filter(p => p.id !== replacing?.id);
      if (retained.length >= MAX_PLAYERS) return alert('Команда полностью укомплектована!');

      const limits = POSITION_LIMITS[player.position];
      const currentCount = retained.filter(p => p.position === player.position).length;
      if (limits && currentCount >= limits.max) {
        const posName = getRuPosition(player.position);
        return alert(`Максимум игроков на позиции ${posName} — ${limits.max}.`);
      }

      const MAX_PER_TEAM = 3;
      const playersFromSameTeam = retained.filter(p => p.team_id === player.team_id).length;
      if (playersFromSameTeam >= MAX_PER_TEAM) {
        return alert(`Из одного клуба можно взять не более ${MAX_PER_TEAM} игроков!`);
      }

      const vacantSlot = draftSlots.find(slot => slot.player.id === replacing?.id);
      if (replacing && vacantSlot) {
        if (vacantSlot.benchIndex === null) setStarterIds(prev => [...prev, player.id]);
        else setBenchSlots(prev => prev.map((id, index) => index === vacantSlot.benchIndex ? player.id : id));
        const remainingSlots = draftSlots.filter(slot => slot.player.id !== replacing.id);
        if (player.id !== replacing.id) setDraftPairs(prev => [...prev, {outgoing: replacing, incoming: player}]);
        setDraftSlots(remainingSlots);
        setDraftSlotId(remainingSlots[0]?.player.id ?? null);
        setSelectedId(player.id);
        setCandidateId(null);
        return;
      }
      if (replacing) {
        const previous = draftPairs.find(pair => pair.incoming.id === replacing.id);
        setDraftPairs(prev => {
          const others = prev.filter(pair => pair.incoming.id !== replacing.id);
          const original = previous?.outgoing ?? replacing;
          return player.id === original.id ? others : [...others, {outgoing: original, incoming: player}];
        });
        setStarterIds(prev => prev.map(id => id === replacing.id ? player.id : id));
        setBenchSlots(prev => prev.map(id => id === replacing.id ? player.id : id));
        setSelectedId(player.id);
        setCandidateId(null);
        return;
      }

      // ЕСЛИ ДОБАВЛЯЕМ В КОНКРЕТНЫЙ СЛОТ НА СКАМЕЙКЕ
      if (targetBenchIndex !== null) {
        if (targetBenchIndex === 0 && player.position !== 'G') {
           return alert('На первое место скамейки можно поставить только Вратаря!');
        }
        if (targetBenchIndex !== 0 && player.position === 'G') {
           return alert('Вратарь должен быть на первом месте скамейки запасных!');
        }
        
        const newBench = [...benchSlots];
        newBench[targetBenchIndex] = player.id;
        setBenchSlots(newBench);
        setTargetBenchIndex(null); // Сбрасываем таргет после добавления
      } else {
        // Обычное добавление (в основу, если есть место)
        if (starterIds.length < 11) {
          const starterCounts = { G: 0, D: 0, M: 0, F: 0 };
          starterIds.forEach(id => {
            const p = players.find(pp => pp.id === id);
            if (p) starterCounts[p.position as keyof typeof starterCounts]++;
          });

          const pos = player.position as keyof typeof starterCounts;
          let shouldAddToStarters = false;

          if (pos === 'G') {
            shouldAddToStarters = starterCounts.G < 1;
          } else {
            const maxStartersForPos = { D: 5, M: 5, F: 3 };
            shouldAddToStarters = starterCounts[pos] < maxStartersForPos[pos as 'D'|'M'|'F'] 
              && (starterCounts.D + starterCounts.M + starterCounts.F) < 10;
          }

          if (shouldAddToStarters) {
            setStarterIds(prev => [...prev, player.id]);
          } else {
            // Если в основе нет места для этой позиции, кидаем в запас
            const emptyBenchIndex = benchSlots.findIndex((id, idx) => id === null && (player.position === 'G' ? idx === 0 : idx > 0));
            if (emptyBenchIndex !== -1) {
               const newBench = [...benchSlots];
               newBench[emptyBenchIndex] = player.id;
               setBenchSlots(newBench);
            } else {
               return alert('Нет свободного места для этой позиции!');
            }
          }
        } else {
          // Если основа полностью собрана, пытаемся кинуть в запас
          const emptyBenchIndex = benchSlots.findIndex((id, idx) => id === null && (player.position === 'G' ? idx === 0 : idx > 0));
          if (emptyBenchIndex !== -1) {
             const newBench = [...benchSlots];
             newBench[emptyBenchIndex] = player.id;
             setBenchSlots(newBench);
          } else {
             return alert('Нет свободного места для этой позиции!');
          }
        }
      }
    }
  };

  const filteredAndSortedPlayers = useMemo(() => {
    let result = players.map(p => ({ ...p, calculatedPrice: calculateAutomaticPrice(p) }));

    // === ИСКЛЮЧАЕМ ИГРОКОВ, КОТОРЫЕ ПОКИНУЛИ КЛУБЫ АПЛ ===
    result = result.filter(p => p.team_id !== null);

    const normalize = (name: string) => name.toLowerCase().replaceAll('ё', 'е');
    if (searchQuery.trim()) result = result.filter(p => normalize(p.name).includes(normalize(searchQuery.trim())));
    if (selectedTeamId !== 'all') result = result.filter(p => p.team_id === Number(selectedTeamId));
    if (activeTab !== 'ALL') result = result.filter(p => p.position === activeTab);
    if (marketOpen) {
      if (maxPrice) result = result.filter(p => p.calculatedPrice <= maxPrice);
      if (onlyAffordable) result = result.filter(p => p.calculatedPrice <= available);
    } else {
      result = result.filter(p => p.calculatedPrice >= 4 && p.calculatedPrice <= 20);
    }
    result.sort((a, b) => {
      if (sortConfig.key === 'name') return a.name.localeCompare(b.name, 'ru') * (sortConfig.direction === 'asc' ? 1 : -1);
      const valA = sortConfig.key === 'points' ? (a.total_points || 0) : a.calculatedPrice;
      const valB = sortConfig.key === 'points' ? (b.total_points || 0) : b.calculatedPrice;
      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
    return result;
  }, [players, searchQuery, selectedTeamId, activeTab, marketOpen, maxPrice, onlyAffordable, available, sortConfig]);

  const toggleSort = (key: 'points' | 'price' | 'name') => {
    setMarketLimit(60);
    if (sortConfig.key === key) {
      setSortConfig({ key, direction: sortConfig.direction === 'desc' ? 'asc' : 'desc' });
    } else {
      setSortConfig({ key, direction: key === 'name' ? 'asc' : 'desc' });
    }
  };

  // Компонент слота игрока на поле/скамейке
  const PitchSlot = ({ player, expectedRole, isBench = false, benchIndex }: { player?: Player, expectedRole: string, isBench?: boolean, benchIndex?: number }) => {
    const isCaptain = player?.id === captainId;
    const isViceCaptain = player?.id === viceCaptainId;
    const isSwapTarget = player && !isBench ? isValidSwapTarget(player.id) : false;
    const isSwapSource = player?.id === swapSourceId;
    const isSecretEligible = player ? isSecretEventEligible(player) : false;
    
    // Проверка, выбран ли игрок для секретного ивента
    const isSecretChosen = player && secretPlayerIds.includes(player.id);
    const showInjuryBadge = player ? isPlayerInjured(player) : false;

    const handleSlotClick = () => {
      if (secretEventSelectionMode) {
        if (player && isSecretEligible) {
          if (!isCleanSheetEvent && player.id === captainId) {
             alert("Капитана выбирать нельзя!");
             return;
          }

          if (secretPlayerIds.includes(player.id)) {
            // Если уже выбран, убираем
            setSecretPlayerIds(prev => prev.filter(id => id !== player.id));
          } else {
            // Иначе добавляем, если еще не выбрано 2
            if (secretPlayerIds.length >= 2) {
               alert("Можно выбрать только двух игроков!");
               return;
            }
            if (isCleanSheetEvent && secretPlayerIds.some(id => players.find(p => p.id === id)?.position === player.position)) {
               alert("Нужен один вратарь и один защитник.");
               return;
            }
            const newIds = [...secretPlayerIds, player.id];
            setSecretPlayerIds(newIds);
            if (newIds.length === 2) {
               setSecretEventStage('picked');
            }
          }
          setSecretEventResolvedPoints(null);
        }
        return;
      }
      if (swapSourceId && player && !isBench) {
        if (isSwapTarget) {
          handleSwapTarget(player.id);
        } else {
          setSwapSourceId(null);
        }
        return;
      }
      if (swapSourceId) { setSwapSourceId(null); return; }
      
      // Клик по пустому слоту (+)
      if (!player) {
        if (!isDeadlinePassed) {
          openMarket(expectedRole === '+' ? 'ALL' : expectedRole);
          
          // Запоминаем конкретный слот запаса, куда кликнул пользователь
          if (isBench && benchIndex !== undefined) {
             setTargetBenchIndex(benchIndex);
          } else {
             setTargetBenchIndex(null);
          }

          // Плавный скролл к рынку игроков

        }
        return;
      }
      
      // Клик по существующему игроку
      {
        setSelectedId(player.id);
        if (window.matchMedia('(max-width: 920px)').matches) {
          document.querySelector('.squad-aside')?.scrollIntoView({ block: 'start' });
        }
        return;
      }

    };

    if (!player) {
      return (
        <button type="button" disabled={isDeadlinePassed} onClick={handleSlotClick} aria-label={`Добавить игрока ${getRuPosition(expectedRole)}`} className="pitch-slot flex flex-col items-center justify-center h-[clamp(5.4rem,9.5vw,8rem)] opacity-60 hover:opacity-100 transition-opacity cursor-pointer group select-none">
          <div className={`w-[clamp(3.15rem,5.8vw,5rem)] h-[clamp(3.15rem,5.8vw,5rem)] mb-1 rounded-2xl border border-dashed border-white/30 flex items-center justify-center transition-all ${targetBenchIndex === benchIndex ? 'bg-[#00e676]/20 border-[#00e676] animate-pulse' : 'bg-black/30 group-hover:border-[#00e676] group-hover:bg-[#00e676]/10'}`}>
            <svg className={`w-5 h-5 ${targetBenchIndex === benchIndex ? 'text-[#00e676]' : 'text-white/40 group-hover:text-[#00e676]'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
          </div>
          <span className="text-[10px] text-zinc-400 uppercase tracking-widest">{expectedRole !== '+' ? getRuPosition(expectedRole) : ''}</span>
        </button>
      );
    }

    const shortName = surname(player);
    const priceStr = player ? calculateAutomaticPrice(player).toFixed(1) : '';

    return (
      <div 
        onClick={handleSlotClick}
        className={`pitch-slot flex flex-col items-center relative group select-none transition-all duration-200
          cursor-pointer
          ${isBench ? 'opacity-90' : ''} 
          ${isSwapTarget ? 'scale-110 z-50' : ''}
          ${isSwapSource ? 'ring-2 ring-[#00e676] rounded-xl' : ''}
          ${secretEventSelectionMode && player && !isSecretEligible ? 'opacity-45' : ''}
          ${secretEventSelectionMode && isSecretEligible ? 'z-30' : ''}
        `}
      >
        {isTransferMode && !isDeadlinePassed && (
          <>
            <button onClick={(e) => { e.stopPropagation(); togglePlayerSelection(player); }} aria-label={`Убрать с поля ${player.name}`} className="hidden sm:flex absolute -top-2 -right-2 bg-red-500/90 hover:bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shadow-lg z-30"><RemoveIcon /></button>
            {!isBench && (
              <span className={`pointer-events-none absolute -top-2 -right-2 z-30 flex h-6 w-6 items-center justify-center rounded-full border border-white/20 shadow-lg sm:hidden ${league === 'ucl' ? 'bg-[#2182ff] text-white' : 'bg-[#00e676] text-black'}`}>
                <AddIcon />
              </span>
            )}
          </>
        )}

        <button 
          onClick={(e) => { e.stopPropagation(); setPlayerCardData(null); setInfoPlayer(player); }}
          className="absolute -top-2 -left-2 bg-blue-500/90 hover:bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity shadow-lg z-30 text-[10px] font-black"
          title="Информация" aria-label={`Информация об игроке ${player.name}`}
        >
          i
        </button>

        {isSwapTarget && (
          <div className="absolute inset-0 -inset-x-1 -inset-y-1 rounded-xl border-2 border-[#00e676] bg-[#00e676]/10 z-0 animate-pulse pointer-events-none" />
        )}

        {secretEventSelectionMode && isSecretEligible && (
          <div
            className={`pointer-events-none absolute left-1/2 -translate-x-1/2 rounded-full ${
              isBench ? 'top-0 h-20 w-20 blur-2xl' : 'top-1 h-16 w-16 blur-xl'
            } ${
              isSecretChosen
                ? 'bg-amber-300/45 shadow-[0_0_38px_rgba(251,191,36,.55)]'
                : isBench
                  ? 'bg-[#00e676]/30 shadow-[0_0_34px_rgba(0,230,118,.32)]'
                  : 'bg-[#00e676]/35 shadow-[0_0_34px_rgba(0,230,118,.42)]'
            }`}
          />
        )}

        <button
          type="button"
          className="player-tile"
          aria-pressed={selected?.id === player.id}
          aria-label={player.name}
          onClick={event => { event.stopPropagation(); handleSlotClick(); }}
        >
          <PlayerAvatar id={player.id} name={player.name} className="tile-portrait" />
          <span className="tile-name">{shortName}</span>
          <span className="tile-price">{isEpl ? price(calculateAutomaticPrice(player)) : priceStr}</span>
        </button>

        {showInjuryBadge && (
          <img
            src="/icons/injury-badge.png"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-2.5 z-20 h-5 w-5 object-contain drop-shadow-[0_0_7px_rgba(255,45,65,0.72)]"
          />
        )}

        {isCaptain && !isBench && <div className={`absolute -top-2 -left-1 text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-lg z-20 ring-2 ring-black ${league === 'ucl' ? 'bg-[#2182ff] text-white' : 'bg-[#00e676] text-black'}`}>C</div>}
        {isViceCaptain && !isBench && <div className="absolute -top-2 -left-1 bg-white text-black text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-lg z-20 ring-2 ring-black">V</div>}

      </div>
    );
  };

  const renderRow = (role: string) => {
    const roleStarters = starterPlayers.filter(p => p.position === role);
    const rowGap = 'squad-row';
    if (roleStarters.length === 0) {
      if (selectedPlayerIds.length < MAX_PLAYERS) {
        return <div className={`flex justify-center ${rowGap} w-full z-10`}><PitchSlot expectedRole={role} /></div>;
      }
      return <div className={`flex justify-center ${rowGap} w-full z-10`} />;
    }
    return <div className={`flex justify-center ${rowGap} w-full z-10`}>{roleStarters.map((p, i) => <PitchSlot key={`${role}-${i}`} player={p} expectedRole={role} />)}</div>;
  };

  const setLeader = (player: Player, role: 'C' | 'V') => {
    if (!starterIds.includes(player.id) || isDeadlinePassed || isTransferMode) return;
    if (role === 'C') {
      if (viceCaptainId === player.id) setViceCaptainId(null);
      setCaptainId(captainId === player.id ? null : player.id);
    } else {
      if (captainId === player.id) setCaptainId(null);
      setViceCaptainId(viceCaptainId === player.id ? null : player.id);
    }
  };

  function changeMarketFilter(update: () => void) {
    setMarketLimit(60);
    update();
  }

  const hasVacancies = positionNeeds.some(pos => pos.missing > 0);
  const candidates = marketOpen ? filteredAndSortedPlayers.filter(p => !selectedPlayerIds.includes(p.id) && (!onlyNeeded || !hasVacancies || positionNeeds.some(pos => pos.id === p.position && pos.missing > 0))) : [];
  const incoming = reviewPair?.incoming ?? candidates.find(p => p.id === candidateId);
  const marketCount = marketOpen ? players.filter(p => p.team_id != null && !selectedPlayerIds.includes(p.id)).length : 0;
  const marketPositions = ['Все', 'Вратари', 'Защитники', 'Полузащитники', 'Нападающие'];
  const buyReason = (player: Player) => {
    if (isDeadlinePassed) return 'Дедлайн закрыт';
    if (!positionNeeds.some(pos => pos.id === player.position && pos.missing > 0)) return 'Сначала продай игрока этой позиции';
    if (selectedPlayers.filter(p => p.team_id === player.team_id).length >= 3) return 'Лимит клуба';
    if (hasTransferLimit && transferCountAfter(player, matchingSlot(player.position)?.player) > 3) return 'Лимит трансферов';
    if (calculateAutomaticPrice(player) > available) return 'Не хватает бюджета';
    return '';
  };
  const buyPlayer = (player: Player) => {
    if (buyReason(player)) return;
    togglePlayerSelection(player, matchingSlot(player.position)?.player);
    setReviewPairId(null);
    const remainingPositions = positionNeeds.filter(pos => pos.missing - (pos.id === player.position ? 1 : 0) > 0);
    if (remainingPositions.length === 0) {
      setMarketPane('catalog');
      requestAnimationFrame(() => window.scrollTo({top:0,behavior:'auto'}));
    } else {
      setSearchQuery('');
      if (!remainingPositions.some(pos => pos.id === activeTab)) setActiveTab(remainingPositions.length === 1 ? remainingPositions[0].id : 'ALL');
    }
  };

  if (loadError) return <div className="squad-shell"><p role="alert" className="squad-panel p-8 text-center">Не удалось загрузить игроков.</p></div>;
  if (loading) return (
    <div className="min-h-screen bg-transparent flex items-center justify-center relative overflow-hidden">
      <div className="fixed inset-0 bg-cover pointer-events-none z-0" style={{ backgroundImage: "url('/tournament-background.jpg')", backgroundPosition: 'center 15%' }} />
      <div className="fixed inset-0 bg-black/42 pointer-events-none z-0" />
      <div className="relative z-10">
        <Loader title="Загрузка дашборда" subtitle="Готовим ваше футбольное поле..." size="lg" />
      </div>
    </div>
  );

  return (
    <div className="epl-squad" data-league={league}>

      <div className={tacticalLayout ? "squad-shell" : "w-full max-w-[1680px] px-3 sm:px-6 xl:px-10 space-y-5 relative z-10"}>

        {/* Шапка команды, переключатели и кнопки управления */}
        {marketOpen ? (
          <div className="market-title">
            <div>
              <b className="squad-kicker">{isEpl ? "АПЛ" : "ЛЧ"} · Тур {round}</b>
              <h1>Рынок игроков</h1>
              <p>Найди усиление состава и сравни футболистов перед трансфером.</p>
            </div>
            <button type="button" className="squad-button" onClick={() => {
              setTargetBenchIndex(null);
              setIsTransferMode(false);
            }}>← К составу</button>
          </div>
        ) : (
        <div className={tacticalLayout ? "squad-title" : "relative overflow-hidden panel p-3 shadow-[0_22px_70px_rgba(0,0,0,.28)] backdrop-blur-xl sm:p-6"}>
          <div className={`pointer-events-none absolute -right-16 -top-24 h-64 w-64 rounded-full blur-3xl ${league === 'ucl' ? 'bg-[#1878e8]/20' : 'bg-[#00d878]/15'}`} />
          <div className={tacticalLayout ? "squad-title-row" : "relative z-10 flex flex-col gap-5 xl:flex-row xl:items-center xl:justify-between"}>
          <div className="min-w-0 w-full sm:w-auto">
            {tacticalLayout ? <b className="squad-kicker">{isEpl ? "Английская Премьер-лига" : "Лига чемпионов"} · Тур {round}</b> : <span>Моя команда</span>}
            {!isEditingTeamName ? (
              <div className="flex items-center gap-3 mt-1">
                <h1 className="text-2xl break-words min-w-0 text-white sm:text-3xl lg:text-4xl">{userTeamName}</h1>
                <button 
                  onClick={() => { setTempTeamName(userTeamName); setIsEditingTeamName(true); }}
                  className={`p-1.5 rounded-xl transition border border-white/[0.08] bg-white/[0.05] text-zinc-400 ${league === 'ucl' ? 'hover:text-[#58a9ff]' : 'hover:text-[#00e676]'}`}
                  title="Изменить название"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
                
                <SquadInfoButton league={league} />
              </div>
            ) : (
              <div className="flex items-center gap-2 mt-2">
                <input 
                  type="text" 
                  value={tempTeamName} 
                  onChange={(e) => setTempTeamName(e.target.value)}
                  className={`bg-[#060709] border border-white/[0.1] text-white px-3.5 py-2 rounded-xl text-xs font-bold outline-none transition shadow-inner ${league === 'ucl' ? 'focus:border-[#2182ff]' : 'focus:border-[#00e676]'}`}
                  autoFocus
                />
                <button 
                  onClick={handleUpdateTeamNameDirectly}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${league === 'ucl' ? 'bg-[#2182ff] text-white hover:bg-[#1a6bde]' : 'bg-[#00e676] text-black hover:bg-[#00c853]'}`}
                >
                  ОК
                </button>
                <button 
                  onClick={() => setIsEditingTeamName(false)}
                  className={`bg-white/[0.05] text-zinc-400 px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition border border-white/[0.08] ${league === 'ucl' ? 'hover:bg-[#1a6bde] hover:text-white' : 'hover:bg-[#00c853] hover:text-white'}`}
                >
                  Отмена
                </button>
              </div>
            )}

            {tacticalLayout && <p>{hasUnsavedChanges ? 'Есть несохранённые изменения' : ready ? `Состав зафиксирован на тур ${round}` : 'Соберите состав'}</p>}
            {!tacticalLayout && (
            <div className="flex gap-5 sm:gap-7 mt-4 border-b border-white/[0.08] w-fit">
              <button onClick={() => setSquadView('pitch')} className={`text-xs sm:text-sm py-2 font-extrabold tracking-wider transition border-b-2 ${squadView === 'pitch' ? (league === 'ucl' ? 'border-[#2182ff] text-[#58a9ff]' : 'border-[#00e676] text-[#00e676]') : 'border-transparent text-zinc-500 hover:text-white'}`}>РАССТАНОВКА</button>
              <button onClick={() => setSquadView('list')} className={`text-xs sm:text-sm py-2 font-extrabold tracking-wider transition border-b-2 ${squadView === 'list' ? (league === 'ucl' ? 'border-[#2182ff] text-[#58a9ff]' : 'border-[#00e676] text-[#00e676]') : 'border-transparent text-zinc-500 hover:text-white'}`}>СПИСКОМ</button>
            </div>
            )}
          </div>

          {tacticalLayout ? (
            <button type="button" className="squad-button" onClick={() => openMarket()}>
              <ArrowLeftRight size={16} /> Трансферы
            </button>
          ) : (
          <div className="flex items-center gap-3 flex-wrap pb-3 xl:pb-0">
            {isTransferMode && !isDeadlinePassed && (
              <button onClick={() => { setStarterIds([]); setBenchSlots([null, null, null, null]); setSwapSourceId(null); setTargetBenchIndex(null); setSecretPlayerIds([]); setSecretEventStage('idle'); setSecretEventResolvedPoints(null); }} className="text-zinc-400 hover:text-white transition text-xs font-bold border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 rounded-xl">
                Очистить поле
              </button>
            )}

            {isTransferMode || hasUnsavedChanges ? (
              <div className="flex gap-2">
                <button onClick={handleSaveTeam} disabled={!canSave || isDeadlinePassed || transferLimitExceeded} className={`py-2.5 px-5 rounded-xl text-xs font-black uppercase tracking-wider transition shadow-lg ${(canSave && !isDeadlinePassed && !transferLimitExceeded) ? (league === 'ucl' ? 'bg-[#2182ff] text-white hover:bg-[#1a6bde] shadow-[0_0_20px_rgba(33,130,255,0.4)]' : 'bg-[#00e676] text-black hover:bg-[#00c853] shadow-[0_0_20px_rgba(0,230,118,0.25)]') : 'bg-white/[0.05] text-zinc-500 cursor-not-allowed border border-white/[0.04]'}`}>Сохранить</button>
                <button onClick={handleExitTransferMode} className="py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider border border-white/[0.08] text-zinc-300 hover:bg-white/[0.05] transition">
                  Выйти
                </button>
              </div>
            ) : (
              <button onClick={() => { if(!isDeadlinePassed) { setIsTransferMode(true); setTargetBenchIndex(null); setTimeout(() => document.getElementById('player-market')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120); } }} disabled={isDeadlinePassed} className={`py-2.5 px-6 rounded-xl text-xs font-black uppercase tracking-wider transition shadow-lg ${isDeadlinePassed ? 'border border-white/[0.06] text-zinc-600 cursor-not-allowed' : (league === 'ucl' ? 'bg-[linear-gradient(180deg,rgba(12,50,101,0.7),rgba(4,24,55,0.88))] border border-[#2182ff]/70 text-[#58a9ff] hover:bg-[#0b3263] hover:border-[#57a6ff] hover:text-white shadow-[0_0_22px_rgba(20,106,255,0.12)]' : 'bg-white/[0.05] border border-[#00e676]/40 text-[#00e676] hover:bg-[#00e676] hover:text-black hover:shadow-[0_0_20px_rgba(0,230,118,0.25)]')}`}>Трансферы</button>
            )}
            {hasTransferLimit && (
              <div className={`flex items-center gap-3 rounded-xl border px-3 py-2 text-[10px] font-black uppercase tracking-wider ${transferLimitExceeded ? 'border-red-500/30 bg-red-500/10 text-red-300' : 'border-white/[0.08] bg-white/[0.03] text-zinc-300'}`}>
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400">Использовано:</span>
                  <span className="text-white">{transferWindowUsed}/3</span>
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-zinc-400">Осталось:</span>
                  <span className={league === 'ucl' ? 'text-[#58a9ff]' : 'text-[#00e676]'}>{transfersRemaining}</span>
                </div>
                {hasUnsavedChanges && (
                  <button
                    onClick={discardDraft}
                    className={`ml-1 rounded-lg border border-white/[0.08] bg-black/20 px-2 py-1 text-[9px] font-black uppercase tracking-wider transition ${league === 'ucl' ? 'text-[#58a9ff] hover:border-[#2182ff]/50 hover:bg-[#2182ff]/10' : 'text-[#00e676] hover:border-[#00e676]/40 hover:bg-[#00e676]/10'}`}
                  >
                    Сбросить изменения
                  </button>
                )}
              </div>
            )}
          </div>
          )}
          </div>
        </div>

        )}
        {tacticalLayout && !marketOpen && (
          <section className="squad-metrics" aria-label="Показатели состава">
            <div><small>Команда</small><strong>{starterPlayers.length}<em> / 11</em></strong>
              {marketOpen && hasUnsavedChanges ? 'Черновик состава' : ready ? 'Состав готов' : 'Состав не готов'} · {formationStr}</div>
            <div><small>Бюджет команды</small><strong>{price(currentSpent)} <em>/ {MAX_BUDGET} млн</em></strong>
              Осталось <b>{price(remainingBudget)} млн</b>
              <div className="squad-meter"><span style={{ width: `${Math.min(100, currentSpent / MAX_BUDGET * 100)}%` }} /></div>
            </div>
            <div><small>Осталось трансферов</small><strong>{hasTransferLimit ? transfersRemaining : '∞'}{hasTransferLimit && <em> / 3</em>}</strong>
              {hasTransferLimit ? `Использовано ${transferWindowUsed} из 3` : 'Без лимита'}</div>
            <div><small>Дедлайн · Тур {round}</small><strong className="deadline">{isDeadlinePassed ? 'Закрыт' : deadlineTime ? new Date(deadlineTime).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }) : '—'}</strong>
              {isDeadlinePassed ? `Тур ${round} · изменения недоступны` : deadlineTime && new Date(deadlineTime).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' })}</div>
          </section>
        )}
        {!marketOpen && (
        <div className={tacticalLayout ? "squad-grid" : "grid w-full grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1.62fr)_minmax(340px,.78fr)]"}>

          <div id="squad-zone" className={tacticalLayout ? "squad-zone" : "min-w-0 space-y-7 sm:space-y-8"}>
            {tacticalLayout && (
              <div className="squad-zone-head">
                <h2>Стартовый состав <small>{formationStr}</small></h2>
                <div className="squad-switch">
                  <button aria-pressed={squadView === 'pitch'} onClick={() => setSquadView('pitch')}>Поле</button>
                  <button aria-pressed={squadView === 'list'} onClick={() => setSquadView('list')}>Список</button>
                </div>
              </div>
            )}

            {squadView === 'pitch' && (
              <section id="squad-pitch" className={`relative w-full overflow-hidden rounded-lg border border-white/15 bg-[var(--pitch)] px-1.5 py-5 shadow-[0_28px_90px_rgba(0,0,0,.42)] ring-1 ring-white/5 backdrop-blur-xl sm:px-5 sm:py-7 lg:px-8 ${league === 'ucl' ? 'shadow-[0_28px_90px_rgba(0,30,90,.32)]' : ''}`}>
                {!tacticalLayout && (
                <div className="pointer-events-none absolute inset-0 opacity-45">
                  <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(255,255,255,.10),transparent_70%),repeating-linear-gradient(90deg,rgba(255,255,255,.035)_0px,rgba(255,255,255,.035)_1px,transparent_1px,transparent_12.5%)]" /><div className="absolute inset-0 bg-[repeating-linear-gradient(180deg,rgba(255,255,255,.035)_0px,rgba(255,255,255,.035)_68px,transparent_68px,transparent_136px)]" />
                  <svg className="absolute inset-0 h-full w-full" viewBox="0 0 800 550" fill="none" preserveAspectRatio="none">
                    <rect x="18" y="16" width="764" height="518" rx="2" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.42" />
                    <line x1="18" y1="275" x2="782" y2="275" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.38" />
                    <circle cx="400" cy="275" r="72" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.38" />
                    <circle cx="400" cy="275" r="4" fill={league === 'ucl' ? '#58a9ff' : '#00e676'} fillOpacity="0.45" />
                    <rect x="220" y="16" width="360" height="112" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.38" />
                    <rect x="315" y="16" width="170" height="48" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.38" />
                    <path d="M330 128 A70 70 0 0 0 470 128" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.34" />
                    <rect x="220" y="422" width="360" height="112" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.38" />
                    <rect x="315" y="486" width="170" height="48" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.38" />
                    <path d="M330 422 A70 70 0 0 1 470 422" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2.5" strokeOpacity="0.34" />
                    <path d="M18 42 A26 26 0 0 0 44 16 M756 16 A26 26 0 0 0 782 42 M18 508 A26 26 0 0 1 44 534 M756 534 A26 26 0 0 1 782 508" stroke={league === 'ucl' ? '#58a9ff' : '#00e676'} strokeWidth="2" strokeOpacity="0.3" />
                  </svg>
                </div>

                )}
                <div className="relative z-10 flex h-[490px] flex-col justify-between pt-2 pb-6 sm:h-[620px] sm:py-5 lg:h-[730px]">
                  {renderRow('F')}
                  {renderRow('M')}
                  {renderRow('D')}
                  {renderRow('G')}
                </div>

                {!tacticalLayout && <div className="absolute bottom-3 left-3 right-3 z-20 flex items-center justify-between gap-3 sm:bottom-4 sm:left-5 sm:right-5"><span className="rounded-full border border-white/15 bg-[#06130d]/80 px-3 py-1.5 text-[9px] font-black uppercase tracking-[.18em] text-white/75 backdrop-blur">Стартовый состав</span><span className={`rounded-full border px-3 py-1.5 text-[10px] font-black tabular-nums backdrop-blur ${league === 'ucl' ? 'border-[#58a9ff]/40 bg-[#061a31]/90 text-[#a8d2ff]' : 'border-[#00e676]/35 bg-[#061b12]/90 text-[#9af2bd]'}`}>{formationStr || '—'} · {starterPlayers.length}/11</span></div>}
              </section>
            )}

            {tacticalLayout && squadView === 'pitch' && (
              <div className="squad-legend"><span>Цены игроков · млн</span><span><b>C</b> Капитан　<b>V</b> Вице-капитан</span></div>
            )}
            {squadView === 'list' && (
              <div className="w-full py-6 sm:py-8 border-y border-white/[0.10]">
                <div className="text-xs text-zinc-500 mb-3 font-extrabold uppercase tracking-widest">Основа</div>
                <div className="flex flex-col gap-2 mb-4">
                  {['G', 'D', 'M', 'F'].flatMap(role => {
                    return starterPlayers.filter(p => p.position === role).map(p => (
                      <div key={p.id} className="flex justify-between items-center border-b border-white/[0.08] py-3 text-sm">
                        <div className="flex min-w-0 items-center gap-3">
                          <span className="text-zinc-500 font-black text-xs w-7 bg-white/[0.03] py-1 text-center rounded-lg">{getRuPosition(p.position)}</span> 
                          <button onClick={() => setInfoPlayer(p)} className="w-7 h-8 shrink-0 flex items-center justify-center text-blue-400 bg-blue-500/10 rounded-lg text-xs font-black shrink-0 hover:bg-blue-500/20 transition">
                            <InfoIcon />
                          </button>
                          {p.teams?.logo_url && <img src={p.teams.logo_url} alt={p.teams.name} className="w-4 h-4 object-contain shrink-0" />}
                          <span className="font-bold text-white break-words min-w-0">{p.name}</span>
                          {p.id === captainId && <span className="text-[#00e676] text-xs font-black bg-[#00e676]/10 px-2 py-0.5 rounded-md">(C)</span>}
                          {p.id === viceCaptainId && <span className="text-white text-xs font-black bg-white/10 px-2 py-0.5 rounded-md">(V)</span>}
                        </div>
                        <div className="flex items-center gap-4">
                          <span className="text-[#00e676] font-black">{calculateAutomaticPrice(p).toFixed(1)}</span>
                          {isTransferMode && !isDeadlinePassed && <button onClick={() => togglePlayerSelection(p)} className="text-red-400 hover:text-red-300 p-1 bg-red-500/10 rounded-lg"><RemoveIcon/></button>}
                        </div>
                      </div>
                    ));
                  })}
                </div>
              </div>
            )}

            <div className={tacticalLayout ? "squad-bench" : "relative flex w-full flex-col justify-between gap-5 panel p-4 shadow-xl backdrop-blur-xl sm:flex-row sm:items-center sm:gap-8 sm:p-6"}>
              <div className="flex-1 min-w-0 w-full">
                <div className="flex items-center gap-3 mb-3">
                  <h3>Скамейка запасных</h3>
                  <div className={`border text-[10px] font-black px-2.5 py-0.5 rounded-lg shadow-sm ${league === 'ucl' ? 'bg-[#2182ff]/10 border-[#2182ff]/25 text-[#58a9ff]' : 'bg-[#00e676]/10 border-[#00e676]/25 text-[#00e676]'}`}>x0.5 очков</div>
                  {swapSourceId && <div className="bg-blue-500/10 border border-blue-500/25 text-blue-400 text-[10px] font-black px-2.5 py-0.5 rounded-lg shadow-sm animate-pulse">Выберите игрока на поле для замены</div>}
                </div>
                <div className={tacticalLayout ? "bench-row" : "flex justify-center gap-1 sm:gap-3 lg:gap-5"}>
                  {/* Рендерим ровно 4 слота запаса */}
                  {benchSlots.map((playerId, idx) => {
                    const player = playerId ? players.find(p => p.id === playerId) : undefined;
                    // Первый слот всегда вратарь ('G'), остальные — любые полевые ('+')
                    const role = idx === 0 ? 'G' : '+';
                    
                    return (
                      <div
                        key={`bench-slot-${idx}`}
                        className={`relative flex flex-col items-center transition-all duration-200 ${
                          secretEventSelectionMode && player && !isSecretEventEligible(player)
                            ? 'opacity-35 grayscale'
                            : ''
                        }`}
                      >
                        <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-4 h-4 bg-zinc-900 border border-white/20 rounded-full flex items-center justify-center text-[9px] font-black text-white z-10 shadow pointer-events-none">{idx + 1}</div>
                        <PitchSlot player={player} expectedRole={role} isBench={true} benchIndex={idx} />
                        {player && !isDeadlinePassed && (!tacticalLayout || secretEventSelectionMode) && (
                          secretEventSelectionMode ? (
                            isSecretEventEligible(player) ? (
                              <button
                                onClick={(e) => {
                                  e.stopPropagation();
                                  if (!isCleanSheetEvent && player.id === captainId) {
                                     alert("Капитана выбирать нельзя!");
                                     return;
                                  }

                                  if (secretPlayerIds.includes(player.id)) {
                                    setSecretPlayerIds(prev => prev.filter(id => id !== player.id));
                                  } else {
                                    if (secretPlayerIds.length >= 2) {
                                       alert("Можно выбрать только двух игроков!");
                                       return;
                                    }
                                    if (isCleanSheetEvent && secretPlayerIds.some(id => players.find(p => p.id === id)?.position === player.position)) {
                                       alert("Нужен один вратарь и один защитник.");
                                       return;
                                    }
                                    const newIds = [...secretPlayerIds, player.id];
                                    setSecretPlayerIds(newIds);
                                    if (newIds.length === 2) {
                                       setSecretEventStage('picked');
                                    }
                                  }
                                  setSecretEventResolvedPoints(null);
                                }}
                                className={`mt-1.5 flex h-8 w-8 items-center justify-center rounded-full border transition-all hover:scale-110 ${
                                  secretPlayerIds.includes(player.id)
                                    ? 'border-amber-400 bg-amber-400 text-black shadow-[0_0_14px_rgba(251,191,36,0.6)]'
                                    : 'border-[#00e676]/60 bg-[#00e676]/12 text-[#00e676] shadow-[0_0_14px_rgba(0,230,118,.18)] hover:bg-[#00e676] hover:text-black'
                                }`}
                                title="Выбрать для секретного ивента"
                              >
                                {secretPlayerIds.includes(player.id) ? (
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={3}><path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7"/></svg>
                                ) : (
                                  <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2.3">
                                    <circle cx="12" cy="12" r="7" />
                                    <path strokeLinecap="round" strokeLinejoin="round" d="m9.5 12 1.7 1.7 3.6-3.8" />
                                  </svg>
                                )}
                              </button>
                            ) : (
                              <div className="mt-1.5 h-8 w-8" />
                            )
                          ) : (
                            <button
                              onClick={(e) => { e.stopPropagation(); handleSwapSelect(player.id); }}
                              className={`mt-1.5 w-7 h-7 flex items-center justify-center rounded-full text-sm font-black transition-all ${
                                swapSourceId === player.id
                                  ? 'bg-[#00e676] text-black shadow-[0_0_12px_rgba(0,230,118,0.5)] scale-110'
                                  : 'bg-white/[0.08] text-zinc-400 hover:bg-[#00e676]/20 hover:text-[#00e676] border border-white/10'
                              }`}
                              title="Заменить"
                            >
                              ↑
                            </button>
                          )
                        )}
                        {!tacticalLayout && <div className="text-[9px] font-bold text-zinc-500 mt-0.5">{player ? getRuPosition(player.position) : (idx === 0 ? 'ВР' : 'ЗАП')}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>

              {!tacticalLayout && <div className="flex items-center gap-6 border-t sm:border-t-0 sm:border-l border-white/[0.10] pt-4 sm:pt-0 sm:pl-7 w-full sm:w-auto justify-around">
                <div><span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block mb-1">Стоимость</span><span className="text-2xl font-black text-white tracking-tight">{currentSpent.toFixed(1)}</span></div>
                <div className="w-[1px] h-10 bg-white/[0.06]" />
                <div><span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block mb-1">Баланс</span><span className={`text-2xl font-black tracking-tight ${league === 'ucl' ? 'text-[#58a9ff]' : 'text-[#00e676]'}`}>{remainingBudget.toFixed(1)}</span></div>
              </div>}
            </div>

          </div>

          {tacticalLayout ? (
            <aside className="squad-aside">
              {selected && (
                <section className="squad-panel">
                  <div className="squad-detail">
                    <PlayerAvatar id={selected.id} name={selected.name} className="tile-portrait" />
                    <div>
                      <b className="squad-kicker">{({ G: 'Вратарь', D: 'Защитник', M: 'Полузащитник', F: 'Нападающий' } as Record<string, string>)[selected.position]}</b>
                      <h2>{surname(selected)}</h2>
                      {selected.id === captainId ? 'Капитан' : selected.id === viceCaptainId ? 'Вице-капитан' : selected.teams?.name}
                    </div>
                  </div>
                  <div className="squad-stats">
                    <div>Цена игрока<strong>{price(calculateAutomaticPrice(selected))} <small>млн</small></strong></div>
                    <div>Роль<strong>{selected.id === captainId ? 'C' : selected.id === viceCaptainId ? 'V' : getRuPosition(selected.position)}</strong></div>
                  </div>
                  <button className="squad-button highlight" onClick={() => setInfoPlayer(selected)}>Премиальная карточка игрока</button>
                  <div className="squad-actions">
                    <button className="squad-button" disabled={isDeadlinePassed || isTransferMode || !starterIds.includes(selected.id)}
                      onClick={() => setLeader(selected, 'C')}>{selected.id === captainId ? '✓ Капитан' : 'Назначить C'}</button>
                    <button className="squad-button" disabled={isDeadlinePassed || isTransferMode || !starterIds.includes(selected.id)}
                      onClick={() => setLeader(selected, 'V')}>{selected.id === viceCaptainId ? '✓ Вице-капитан' : 'Назначить V'}</button>
                    <button className="squad-button" disabled={isDeadlinePassed} onClick={() => {
                      if (starterIds.includes(selected.id)) setMobileTransferPlayer(selected);
                      else handleSwapSelect(selected.id);
                    }}>Поменять со скамейкой</button>
                    <button className="squad-button" onClick={() => openMarket(selected.position)}>Найти замену</button>
                  </div>
                  {isDeadlinePassed && <p className="squad-alert"><LockKeyhole size={14} /> Дедлайн закрыт. Можно изучать состав и рынок, но менять игроков нельзя.</p>}
                  {swapSourceId && <p className="squad-alert">Выберите игрока на поле для замены</p>}
                  <a className="squad-button" href="#squad-zone">К составу ↑</a>
                </section>
              )}
              <section className="squad-panel">
                <div className="squad-panel-title"><h2>Готовность к туру</h2><b>{ready ? 'Готов' : 'Не готов'}</b></div>
                <div className="squad-ready" data-ready={selectedPlayerIds.length === MAX_PLAYERS}><span>Старт и запас</span><strong>{selectedPlayerIds.length}/{MAX_PLAYERS}</strong></div>
                <div className="squad-ready" data-ready={Boolean(captain)}><span>Капитан</span><strong>{captain ? surname(captain) : '—'}</strong></div>
                <div className="squad-ready" data-ready={Boolean(vice)}><span>Вице-капитан</span><strong>{vice ? surname(vice) : '—'}</strong></div>
                <div className="squad-ready" data-ready={remainingBudget >= 0}><span>{remainingBudget >= 0 ? 'Бюджет соблюдён' : 'Бюджет превышен'}</span><strong>{price(remainingBudget)} млн</strong></div>
                <button className="squad-button primary" onClick={handleSaveTeam} disabled={!canSave || isDeadlinePassed || transferLimitExceeded}>
                  {!hasUnsavedChanges && ready ? 'Состав зафиксирован' : 'Сохранить состав'}
                </button>
                <a className="squad-button highlight" href={upcomingFixtures.length && !isTransferMode ? "#squad-fixtures" : `/${league}/matches`}>К матчам тура ↓</a>
                {isTransferMode && !isDeadlinePassed && <button className="squad-button" onClick={() => {
                  setStarterIds([]); setBenchSlots([null, null, null, null]); setSwapSourceId(null); setTargetBenchIndex(null);
                }}>Очистить поле</button>}
                {hasUnsavedChanges && <button className="squad-button" onClick={discardDraft}>Отменить несохранённые изменения</button>}
                {hasTransferLimit && transfersUsed > 0 && !isDeadlinePassed && <button className="squad-button" onClick={resetTransferWindowToPreviousSquad}>Сбросить сохранённые трансферы тура</button>}
              </section>
            </aside>
          ) : (
          <aside className="min-w-0 space-y-5">
            <div className="panel p-5 shadow-[0_20px_65px_rgba(0,0,0,.28)] backdrop-blur-xl sm:p-6">
              <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-zinc-500">Панель менеджера</p><h2 className="mt-1 text-xl font-black tracking-tight text-white">Состав тура</h2></div><span className={`rounded-full px-3 py-1 text-[9px] font-black uppercase tracking-wider ${league === 'ucl' ? 'bg-blue-500/15 text-blue-300' : 'bg-emerald-500/15 text-emerald-300'}`}>{league === 'ucl' ? 'Лига чемпионов' : 'АПЛ'}</span></div>
              <div className="mt-5 grid grid-cols-2 gap-2"><div className="rounded-2xl bg-white/[0.045] p-3"><p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Игроков</p><p className="mt-1 text-2xl font-black tabular-nums text-white">{selectedPlayerIds.length}<span className="ml-1 text-xs text-zinc-500">/ 15</span></p></div><div className="rounded-2xl bg-white/[0.045] p-3"><p className="text-[9px] font-bold uppercase tracking-wider text-zinc-500">Расстановка</p><p className="mt-1 text-2xl font-black tabular-nums text-white">{formationStr || '—'}</p></div></div>
              <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-4"><span className="text-xs text-zinc-400">Доступный бюджет</span><strong className={`text-xl font-black tabular-nums ${league === 'ucl' ? 'text-[#73b7ff]' : 'text-[#64e9a0]'}`}>{remainingBudget.toFixed(1)}</strong></div>
              <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-white/10"><div className={`h-full rounded-full ${league === 'ucl' ? 'bg-[#368ff0]' : 'bg-[#19c978]'}`} style={{ width: `${Math.max(0, Math.min(100, (currentSpent / (currentSpent + remainingBudget || 1)) * 100))}%` }} /></div><p className="mt-2 text-right text-[9px] font-bold uppercase tracking-wider text-zinc-500">Потрачено {currentSpent.toFixed(1)}</p>
            </div>


            <div className="panel p-5 shadow-xl backdrop-blur-xl">
              <p className="text-[10px] font-black uppercase tracking-[.2em] text-zinc-500">Следующий шаг</p>
              {selectedPlayerIds.length < MAX_PLAYERS ? (
                <>
                  <p className="mt-3 text-sm font-extrabold text-white">Дополни состав</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">Выбрано {selectedPlayerIds.length} из {MAX_PLAYERS} игроков. Осталось добавить {MAX_PLAYERS - selectedPlayerIds.length}.</p>
                  <button type="button" disabled={isDeadlinePassed} onClick={() => {
                    if (isDeadlinePassed) return;
                    setIsTransferMode(true);
                    setTimeout(() => document.getElementById('player-market')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
                  }} className={`mt-4 w-full rounded-xl px-4 py-3 text-xs font-black uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-40 ${league === 'ucl' ? 'bg-[#2182ff] text-white hover:bg-[#1a6bde]' : 'bg-[#00e676] text-black hover:bg-[#00c853]'}`}>Перейти к игрокам</button>
                </>
              ) : !captainId || !viceCaptainId ? (
                <>
                  <p className="mt-3 text-sm font-extrabold text-white">Назначь капитана и вице-капитана</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">Выбери лидеров среди игроков стартового состава — капитан получит двойные очки.</p>
                  <a href="#squad-pitch" className={`mt-4 flex w-full items-center justify-center rounded-xl border px-4 py-3 text-xs font-black uppercase tracking-wider transition ${league === 'ucl' ? 'border-[#2182ff]/40 bg-[#2182ff]/10 text-[#8fc5ff] hover:bg-[#2182ff]/20' : 'border-[#00e676]/40 bg-[#00e676]/10 text-[#7df0ad] hover:bg-[#00e676]/20'}`}>К стартовому составу</a>
                </>
              ) : hasUnsavedChanges ? (
                <>
                  <p className="mt-3 text-sm font-extrabold text-white">Сохрани изменения</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">Состав обновлён, но изменения ещё не сохранены.</p>
                  <button type="button" onClick={handleSaveTeam} disabled={!canSave || isDeadlinePassed || transferLimitExceeded} className={`mt-4 w-full rounded-xl px-4 py-3 text-xs font-black uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-40 ${league === 'ucl' ? 'bg-[#2182ff] text-white hover:bg-[#1a6bde]' : 'bg-[#00e676] text-black hover:bg-[#00c853]'}`}>Сохранить состав</button>
                </>
              ) : (
                <>
                  <p className="mt-3 text-sm font-extrabold text-white">Состав готов к туру</p>
                  <p className="mt-1 text-[11px] leading-relaxed text-zinc-400">Все 15 игроков выбраны, капитан и вице-капитан назначены. Можно следить за матчами тура.</p>
                  <a href="#squad-fixtures" className={`mt-4 flex w-full items-center justify-center rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-xs font-black uppercase tracking-wider text-zinc-300 transition hover:bg-white/[0.08] hover:text-white`}>К матчам тура</a>
                </>
              )}
            </div>
          </aside>
          )}
        </div>

        )}
        {isDuelEvent && (
          <div id="secret-event" className="mt-12 scroll-mt-24 sm:mt-16">
            <SecretEventDuel candidates={duelCandidates} hasUnsavedChanges={hasUnsavedChanges} />
          </div>
        )}

        {secretEventActive && (
          <div id="secret-event" className="mt-12 scroll-mt-24 sm:mt-16">
            <SecretEventDoubleHit
              eventVariant={isCleanSheetEvent ? 'clean-sheet-link' : 'double-hit'}
              stage={secretEventSelectedPlayers.length > 0 ? secretEventStage : (secretEventStage === 'selecting' ? 'selecting' : 'idle')}
              resolvedPoints={secretEventSelectedPlayers.length > 0 ? secretEventResolvedPoints : null}
              deadlinePassed={isDeadlinePassed}
              selectedPlayer={null}
              selectedPlayers={secretEventSelectedPlayers.map(p => ({
                id: p.id,
                name: p.name,
                club: p.teams?.name || 'Клуб',
                position: getRuPosition(p.position),
                price: p.price || 0,
                imageUrl: `/players/${p.id}.png`
              }))}
              onStartSelection={() => {
                setIsTransferMode(false);
                setSwapSourceId(null);
                setTargetBenchIndex(null);
                setSecretEventResolvedPoints(null);
                setSecretEventStage('selecting');
                document.getElementById('squad-pitch')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
              }}
              onConfirm={handleConfirmSecretEvent}
              onReset={handleResetSecretEvent}
              onEdit={() => {
                setSecretEventResolvedPoints(null);
                setSecretEventStage('selecting');
              }}
              onRemovePlayer={(playerIdToRemove) => {
                setSecretPlayerIds(prev => {
                  const newIds = prev.filter(id => id !== playerIdToRemove);
                  if (newIds.length < 2) setSecretEventStage('selecting');
                  return newIds;
                });
              }}
            />
          </div>
        )}

        <div id="squad-content" className="w-full flex flex-col gap-10 sm:gap-14">
        {isTransferMode && !tacticalLayout ? (
          <div className="flex items-center justify-between border-b border-white/[0.10] py-3">
            <span className="text-sm font-bold text-white">Рынок игроков</span>
            <button type="button" onClick={handleExitTransferMode} className={`text-xs font-bold transition ${league === 'ucl' ? 'text-[#58a9ff]' : 'text-[#00e676]'} hover:text-white`}>Вернуться к составу</button>
          </div>
        ) : null}

        {marketOpen ? (
          <div id="player-market">
            {isDeadlinePassed && <p className="market-notice"><LockKeyhole size={20} /><span><b>Дедлайн закрыт.</b> Сравнивать игроков можно, подтверждать трансфер нельзя.</span></p>}
            <section className="market-live" aria-label="Черновик трансферов">
                <div className="basket-heading">
                  <div><span className="squad-kicker">Трансферное окно{deadlineTime ? ' · до ' + new Date(deadlineTime).toLocaleString('ru-RU',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'}) : ''}</span><h2>Пакет · {selectedPlayerIds.length}/15</h2></div>
                  <span className="basket-state" data-ready={canSave && !transferLimitExceeded && !isDeadlinePassed}>{isDeadlinePassed ? 'Дедлайн закрыт' : canSave && !transferLimitExceeded ? 'Готов к сохранению' : hasVacancies ? positionNeeds.filter(pos=>pos.missing).map(pos=>pos.label+' ×'+pos.missing).join(' · ') : 'Состав полный'}</span>
                </div>
                <div className="basket-metrics">
                  <div><small>Продажи</small><strong className="basket-out">+{price(soldPlayers.reduce((sum, player) => sum + calculateAutomaticPrice(player), 0))}</strong></div>
                  <div><small>Покупки</small><strong className="basket-in">−{price(boughtPlayers.reduce((sum, player) => sum + calculateAutomaticPrice(player), 0))}</strong></div>
                  <div><small>Остаток из 100</small><strong data-negative={remainingBudget < 0}>{price(remainingBudget)}</strong></div>
                  <div><small>Занято в туре</small><strong>{hasTransferLimit ? `${transferWindowUsed}/3` : '∞'}</strong></div>
                </div>
                <div className="market-live-trades">
                  <div><small>На выход · {soldPlayers.length}</small><span>{soldPlayers.length ? soldPlayers.map(surname).join(' · ') : '—'}</span></div>
                  <div><small>На вход · {boughtPlayers.length}</small><span>{boughtPlayers.length ? boughtPlayers.map(surname).join(' · ') : '—'}</span></div>
                  <button type="button" className="squad-button primary" onClick={() => packageReviewRef.current?.showModal()} disabled={!canSave || isDeadlinePassed || transferLimitExceeded}>Проверить пакет {soldPlayers.length || ''}</button>
                </div>
                <div className="market-mobile-tabs" aria-label="Шаги трансферов">
                  <button aria-pressed={marketPane === 'squad'} onClick={() => {setMarketPane('squad');requestAnimationFrame(() => window.scrollTo({top:0,behavior:'auto'}));}}><span>{marketPane==='catalog' && soldPlayers.length ? '✓' : '1'}</span> Продать</button>
                  <button aria-pressed={marketPane === 'catalog'} onClick={() => openCatalog()}><span>{hasVacancies ? '2' : boughtPlayers.length ? '✓' : '2'}</span> Купить</button>
                  <button disabled={!canSave || isDeadlinePassed || transferLimitExceeded} onClick={() => packageReviewRef.current?.showModal()}><span>3</span> Проверить</button>
                </div>
            </section>
            <div className="market-workspace" id="market-workspace" data-pane={marketPane}>
              <div className="market-left">
              <section className="market-notice market-basket" aria-label="Мой состав и пакет">
                <div className="market-step"><h3>1. Кого продаём?</h3><p>Отметь всех, кого хочешь убрать. Деньги сразу поступят в общий бюджет черновика.</p></div>
                {hasUnsavedChanges && <button type="button" className="market-mobile-reset" onClick={discardDraft}>Сбросить весь черновик</button>}
                <div className="market-mobile-sale-filter" aria-label="Позиция игрока на продажу">
                  {POSITION_TABS.map(tab => <button type="button" key={tab.id} aria-pressed={mobileSalePosition===tab.id} onClick={() => setMobileSalePosition(tab.id)}>{tab.label}</button>)}
                </div>
                <div className="market-sale-roster" data-mobile-position={mobileSalePosition}>
                  {positionNeeds.map(pos => <section key={pos.id} data-position={pos.id} className="market-sale-group"><h4>{pos.name}</h4>
                    {saleRoster.filter(player => player.position === pos.id).sort((a,b) => a.id - b.id).map(player => {
                      const sold = !selectedPlayerIds.includes(player.id);
                      return <button type="button" key={player.id} aria-label={sold ? 'Вернуть ' + player.name : 'Продать ' + player.name} aria-pressed={sold} disabled={isDeadlinePassed} className="market-sale-player" data-sold={sold} onClick={() => {
                        if (sold) { togglePlayerSelection(player, player); return; }
                        togglePlayerSelection(player);
                        setReviewPairId(null);
                        setOnlyNeeded(true);
                        setActiveTab('ALL');
                        setSearchQuery('');
                        setMarketLimit(60);
                      }}>
                        <PlayerAvatar id={player.id} name="" className="basket-photo" />
                        <span><b>{player.name}</b><small>{price(calculateAutomaticPrice(player))} млн{boughtPlayers.some(p=>p.id===player.id) ? ' · куплен' : ''}</small></span><strong>{sold ? '↶' : '−'}</strong><span className="mobile-sale-mark">{sold ? 'Вернуть' : 'Продать'}</span>
                      </button>;
                    })}
                  </section>)}
                </div>
                <div className="market-desktop-needs"><div className="market-step"><h3>2. Кого покупаем?</h3><p>{selectedPlayerIds.length === MAX_PLAYERS ? 'Все позиции заполнены. Для новой покупки отметь игрока на продажу.' : 'Заполни недостающие позиции. Можно покупать в любом порядке.'}</p></div>
                <div className="market-needs" aria-label="Недостающие позиции">
                  {positionNeeds.map(pos => <button key={pos.id} type="button" data-missing={pos.missing > 0} aria-label={pos.name + ': нужно ' + pos.missing} onClick={() => openCatalog(pos.id)}>
                    <span>{pos.name}</span><b>{pos.missing ? 'Нужно ' + pos.missing : '✓ Полный'}</b>{pos.missing > 0 && <small>{reserveByPosition[pos.id] === null ? 'Нет оценки' : 'До ' + price(Math.max(0, available - reserveByPosition[pos.id]!)) + ' млн*'}</small>}
                  </button>)}
                </div>
                {hasVacancies && <p className="market-reserve-note">*Ориентир: оставляем деньги на самых доступных игроков других свободных мест. Лимиты клубов и окончательный выбор могут изменить цену.</p>}
                <button type="button" className="squad-button market-open-catalog" onClick={() => openCatalog()}>Подобрать игроков →</button></div>
                <div className="market-package-block" data-changed={hasUnsavedChanges} data-mobile-completed={draftPairs.length>0}>
                <div id="market-package" className="market-step"><h3><span className="desktop-package-label">3. Итоговый пакет</span><span className="mobile-package-label">Подобранные замены</span> · {selectedPlayerIds.length}/{MAX_PLAYERS}</h3><p>{soldPlayers.length} на выход · {boughtPlayers.length} на вход · {hasUnsavedChanges ? 'Пока не сохранён' : 'Изменений нет'}</p></div>
                <div className="basket-pairs">
                  {draftPairs.map(pair => <div className="basket-pair" key={pair.outgoing.id}>
                    <div className="basket-person"><PlayerAvatar id={pair.outgoing.id} name="" className="basket-photo" /><div><small>НА ВЫХОД · {getRuPosition(pair.outgoing.position)}</small><b>{pair.outgoing.name}</b><span>+{price(calculateAutomaticPrice(pair.outgoing))}</span></div></div>
                    <ArrowLeftRight className="basket-arrow" size={17} />
                    <div className="basket-person"><PlayerAvatar id={pair.incoming.id} name="" className="basket-photo" /><div><small>НА ВХОД · {getRuPosition(pair.incoming.position)}</small><b>{pair.incoming.name}</b><span>−{price(calculateAutomaticPrice(pair.incoming))}</span></div></div>
                    <div className="basket-pair-actions">
                      <button type="button" className="basket-action" aria-label={`Сравнить: ${pair.outgoing.name} → ${pair.incoming.name}`} onClick={() => { setMarketPane('catalog'); setReviewPairId(pair.outgoing.id); setCandidateId(null); requestAnimationFrame(() => document.getElementById('market-comparison')?.focus()); }}>Сравнить</button>
                      <button type="button" className="basket-action" aria-label={`Отменить: ${pair.outgoing.name} → ${pair.incoming.name}`} onClick={() => {
                  const linked = draftPairs.find(item => item.incoming.id === pair.outgoing.id);
                  if (selectedPlayerIds.includes(pair.outgoing.id) && !linked) { alert('Этот игрок уже в составе.'); return; }
                  const restore = (id: number) => id === pair.incoming.id ? pair.outgoing.id : linked && id === pair.outgoing.id ? pair.incoming.id : id;
                  setStarterIds(ids => ids.map(restore));
                  setBenchSlots(ids => ids.map(id => id === null ? null : restore(id)));
                  setDraftPairs(pairs => pairs.filter(item => item.incoming.id !== pair.incoming.id).map(item => linked && item.incoming.id === linked.incoming.id ? {...item, incoming: pair.incoming} : item));
                  setReviewPairId(null);
                  setSelectedId(pair.outgoing.id);
                  setCandidateId(null);
                 }}><X size={16} /><span className="sr-only">Отменить</span></button>
                    </div>
                  </div>)}
                  {draftSlots.map(slot => <div key={`open-${slot.player.id}`} className="basket-pair" data-vacant="true">
                    <div className="basket-person"><PlayerAvatar id={slot.player.id} name="" className="basket-photo" /><div><small>НА ВЫХОД · {getRuPosition(slot.player.position)}</small><b>{slot.player.name}</b><span>+{price(calculateAutomaticPrice(slot.player))}</span></div></div>
                    <ArrowLeftRight className="basket-arrow" size={17} />
                    <button type="button" className="basket-vacant" onClick={() => {openCatalog(slot.player.position); setDraftSlotId(slot.player.id);}}>+ Выбрать {getRuPosition(slot.player.position)}</button>
                  </div>)}
                </div>
                <div className="basket-footer"><small>{selectedPlayerIds.length < MAX_PLAYERS ? 'Заполни все позиции, чтобы подтвердить пакет.' : remainingBudget < 0 ? 'Бюджет превышен.' : 'Все изменения сохраняются одним подтверждением.'}</small><button type="button" className="squad-button" onClick={discardDraft} disabled={!hasUnsavedChanges}>Сбросить изменения</button><button type="button" className="squad-button primary" aria-label="Проверить состав" onClick={() => packageReviewRef.current?.showModal()} disabled={!canSave || isDeadlinePassed || transferLimitExceeded}>Проверить {soldPlayers.length ? `пакет · ${soldPlayers.length}` : 'состав'}</button></div></div>
              </section>
              {(savedSales.length > 0 || savedPurchases.length > 0) && <details className="squad-panel market-history"><summary>Уже сохранённые трансферы тура · {transfersUsed}</summary><div><p><b>Проданы:</b> {savedSales.map(player => player.name).join(', ') || '—'}</p><p><b>Куплены:</b> {savedPurchases.map(player => player.name).join(', ') || '—'}</p></div></details>}
              </div>
            <div className="market-grid market-right">
              <section className="squad-panel market-catalog" id="market-catalog" data-mobile-complete={!hasVacancies && boughtPlayers.length>0 && canSave && !reviewPair}>
                <div className="market-mobile-complete"><CheckCircle2 size={36}/><h2>Все места заполнены</h2><p>Куплено {boughtPlayers.length} · состав {selectedPlayerIds.length}/15. Теперь проверь пакет и подтверди изменения.</p>{boughtPlayers.map(player=><div key={player.id}><PlayerAvatar id={player.id} name="" className="basket-photo"/><b>{player.name}</b><span>{price(calculateAutomaticPrice(player))} млн</span></div>)}<button type="button" className="squad-button" onClick={() => {setMarketPane('squad');requestAnimationFrame(() => document.getElementById('market-package')?.scrollIntoView({block:'start'}));}}>Изменить пакет</button></div>
                <div className="market-heading">
                  <div><b className="squad-kicker">Scouting / {isEpl ? "АПЛ" : "ЛЧ"}</b><h2>Подбор игроков</h2></div>
                  <span><b>{marketCount}</b> в рынке</span>
                </div>
                <div className="market-source market-pool"><div><b>Общий бюджет покупок</b><p>{positionNeeds.filter(pos => pos.missing).map(pos => pos.label + ' ×' + pos.missing).join(' · ') || 'Все позиции заполнены'}</p></div><div className="market-funds">Доступно<b>{price(available)} млн</b></div></div>
                <button type="button" className="squad-button market-return" onClick={() => {setMarketPane('squad'); requestAnimationFrame(() => document.getElementById('market-package')?.scrollIntoView({block:'start', behavior:'smooth'}));}}>↑ К пакету · {soldPlayers.length} продано / {boughtPlayers.length} куплено</button>
                <div className="market-mobile-buy-needs">
                  <h3>{hasVacancies ? '2. Заполни свободные позиции' : '2. Рынок игроков'}</h3>
                  {hasVacancies ? <div>{positionNeeds.filter(pos=>pos.missing>0).map(pos=><button type="button" key={pos.id} aria-pressed={activeTab===pos.id} aria-label={pos.name + ': нужно ' + pos.missing} onClick={()=>{setActiveTab(pos.id);setOnlyNeeded(true);setSearchQuery('');setMarketLimit(60);}}><b>{pos.name} ×{pos.missing}</b>{reserveByPosition[pos.id] != null && <small>До {price(Math.max(0,available-reserveByPosition[pos.id]!))} млн*</small>}</button>)}</div> : <p>Сначала отметь игрока на продажу, чтобы купить замену.</p>}
                  {hasVacancies && <small>*С учётом ориентировочного резерва на остальные места.</small>}
                </div>
                <div className="market-search">
                  <label>Поиск по фамилии
                    <input type="search" placeholder="Например, Кейн" value={searchQuery} onChange={event => changeMarketFilter(() => setSearchQuery(event.target.value))} />
                  </label>
                  <button className="squad-button" aria-pressed={onlyAffordable} onClick={() => changeMarketFilter(() => setOnlyAffordable(!onlyAffordable))}>По бюджету</button>
                </div>
                <button type="button" className="market-mobile-filter-switch" aria-expanded={mobileFiltersOpen} onClick={() => setMobileFiltersOpen(!mobileFiltersOpen)}>{mobileFiltersOpen ? 'Скрыть фильтры ↑' : 'Клуб, цена и другие фильтры ↓'}</button>
                <div className="market-filters" data-mobile-open={mobileFiltersOpen}>
                  <label>Клуб
                    <select aria-label="Клуб" value={selectedTeamId} onChange={event => changeMarketFilter(() => setSelectedTeamId(event.target.value))}>
                      <option value="all">Все клубы</option>
                      {teams.map(team => <option key={team.id} value={team.id}>{team.name}</option>)}
                    </select>
                  </label>
                  <label>Цена до, млн
                    <select aria-label="Цена до, млн" value={maxPrice} onChange={event => changeMarketFilter(() => setMaxPrice(Number(event.target.value)))}>
                      <option value="0">Без ограничения</option>
                      {[4.5, 5, 6, 7, 8, 9, 10, 12, 15].map(value => <option key={value} value={value}>{price(value)}</option>)}
                    </select>
                  </label>
                </div>
                <div className="market-tabs" data-mobile-open={mobileFiltersOpen || !hasVacancies} aria-label="Фильтр по позиции">
                  {POSITION_TABS.map((tab, index) => (
                    <button key={tab.id} aria-label={marketPositions[index]} aria-pressed={activeTab === tab.id} onClick={() => changeMarketFilter(() => {setActiveTab(tab.id); if (tab.id !== 'ALL' && !positionNeeds.some(pos => pos.id === tab.id && pos.missing > 0)) setOnlyNeeded(false);})}>
                      <span>{marketPositions[index]}</span><abbr>{tab.label}</abbr>
                    </button>
                  ))}
                </div>
                <button type="button" className="squad-button market-needed-toggle" data-mobile-open={mobileFiltersOpen} aria-pressed={onlyNeeded} onClick={() => {setOnlyNeeded(!onlyNeeded);setActiveTab('ALL');setMarketLimit(60);}}>Только нужные позиции {onlyNeeded ? '✓' : ''}</button>
                {hasVacancies && activeTab !== 'ALL' && reserveByPosition[activeTab] != null && <div className="market-reserve">На эту позицию до <b>{price(Math.max(0,available-reserveByPosition[activeTab]!))} млн*</b> · резерв на остальные {price(reserveByPosition[activeTab]!)} млн</div>}
                <div className="market-caption">
                  <span><b>{candidates.length}</b> игроков · показано {Math.min(candidates.length, marketLimit)}</span>
                  <button onClick={() => resetMarket()}>Сбросить фильтры</button>
                </div>
                <div className="market-columns">
                  {(['name', 'points', 'price'] as const).map((key, index) => (
                    <button key={key} aria-pressed={sortConfig.key === key} onClick={() => toggleSort(key)}>
                      {['Игрок', 'Очки', 'Цена'][index]} {sortConfig.key === key ? (sortConfig.direction === 'desc' ? '↓' : '↑') : '↕'}
                    </button>
                  ))}
                </div>
                <div className="market-list" id="market-list">
                  {candidates.slice(0, marketLimit).map(p => {
                    const unavailable = buyReason(p);
                    const reserveRisk = reserveByPosition[p.position] != null && available - p.calculatedPrice + 0.001 < reserveByPosition[p.position]!;
                    return (
                      <div className="market-record" key={p.id}>
                        <button className="market-choice" aria-pressed={p.id === candidateId} onClick={() => {
                          setReviewPairId(null);
                          setCandidateId(p.id);
                          requestAnimationFrame(() => document.getElementById('market-comparison')?.focus());
                        }}>
                          <PlayerAvatar id={p.id} name="" className="market-photo" />
                          <span>{p.name}<small>{getRuPosition(p.position)} · {p.teams?.name}{isPlayerInjured(p) && ` · ${getInjuryLabel(p.injury_status)}`}</small></span>
                          <b>{p.total_points ?? '—'}</b>
                          <b>{price(p.calculatedPrice)}<small data-fit={!unavailable && !reserveRisk}>{unavailable ? (unavailable === 'Сначала продай игрока этой позиции' ? 'Нет места' : unavailable === 'Не хватает бюджета' ? 'Дорого' : unavailable) : reserveRisk ? 'Риск для резерва' : 'Доступен'}</small></b>
                        </button>
                        <button className="market-info" aria-label={`Карточка ${p.name}`} onClick={() => setInfoPlayer(p)}>i</button>
                        <button type="button" className="market-buy" disabled={!!unavailable} aria-label={`Купить ${p.name}`} title={unavailable || 'Добавить в пакет'} onClick={() => buyPlayer(p)}><span className="desktop-buy-mark">+</span><span className="mobile-buy-mark">Купить</span></button>
                      </div>
                    );
                  })}
                  {!candidates.length && <p>Игроки не найдены</p>}
                  {candidates.length > marketLimit && <button className="squad-button" onClick={() => setMarketLimit(marketLimit + 60)}>
                    Показать ещё {Math.min(60, candidates.length - marketLimit)} ↓
                  </button>}
                </div>
              </section>
              {incoming ? <div className="market-comparison-wrap"><button type="button" className="market-mobile-compare-back" onClick={()=>{setCandidateId(null);setReviewPairId(null);requestAnimationFrame(()=>document.getElementById('market-catalog')?.scrollIntoView({block:'start'}));}}>← Назад к игрокам</button><MarketComparison
                outgoing={outgoing} incoming={incoming} alreadyRemoved={Boolean(outgoing)} purchaseBlocked={incoming ? buyReason(incoming) : ''} reviewOnly={Boolean(reviewPair)} onExitReview={() => setReviewPairId(null)} fixtures={upcomingFixtures} seasonFixtures={seasonFixtures}
                round={round} budget={remainingBudget} available={available} transfers={hasTransferLimit ? transfersRemaining : null}
                transfersAfter={hasTransferLimit && incoming ? Math.max(0, 3 - Math.max(transfersUsed, transferCountAfter(incoming, outgoing))) : null}
                limitExceeded={Boolean(hasTransferLimit && incoming && outgoing && transferCountAfter(incoming, outgoing) > 3)}
                closed={isDeadlinePassed} onInfo={setInfoPlayer}
                onTransfer={() => incoming && buyPlayer(incoming)}
                onSave={undefined}
                onReset={undefined}
                onRemove={undefined}
              /></div> : <aside className="squad-panel market-compare-empty" id="market-comparison" tabIndex={-1}><h2>Сравнение игроков</h2><p>Нажми на имя игрока в каталоге, чтобы сравнить очки, статистику и ближайшие матчи. Для покупки без сравнения нажми «+».</p></aside>}
            </div>
            </div>
            <div className="market-mobile-dock">
              <div className="market-dock-summary"><div><small>Доступно на покупки</small><b>{price(available)} млн</b></div><div><small>Трансферы · состав</small><b>{hasTransferLimit ? transferWindowUsed+'/3' : '∞'} · {selectedPlayerIds.length}/15</b></div></div>
              {hasUnsavedChanges && <div className="market-dock-trades"><span>− {soldPlayers.length ? soldPlayers.map(surname).join(', ') : '—'}</span><span>+ {boughtPlayers.length ? boughtPlayers.map(surname).join(', ') : '—'}</span></div>}
              {marketPane==='squad' && hasVacancies ? <button type="button" className="market-dock-next" disabled={isDeadlinePassed} onClick={()=>openCatalog(positionNeeds.filter(pos=>pos.missing>0).length===1 ? positionNeeds.find(pos=>pos.missing>0)!.id : 'ALL')}>К покупкам · {MAX_PLAYERS-selectedPlayerIds.length} →</button> :
              canSave && !isDeadlinePassed && !transferLimitExceeded ? <button type="button" className="market-dock-next" onClick={()=>packageReviewRef.current?.showModal()}>Проверить пакет →</button> :
              <button type="button" className="market-dock-next" disabled>{isDeadlinePassed ? 'Дедлайн закрыт' : marketPane==='squad' ? 'Выбери игроков на продажу' : 'Выбери ещё '+(MAX_PLAYERS-selectedPlayerIds.length)+' игрока'}</button>}
            </div>
            <dialog ref={packageReviewRef} className="market-review" aria-label="Подтверждение пакета">
              <div className="market-review-heading"><div><span className="squad-kicker">Тур {round}</span><h2>Проверь изменения</h2></div><button type="button" aria-label="Закрыть подтверждение" onClick={() => packageReviewRef.current?.close()}><X size={22}/></button></div>
              <div className="market-review-totals"><div><small>Стоимость до</small><b>{price(savedSpent)}</b></div><div><small>Стоимость после</small><b>{price(currentSpent)}</b><small>{currentSpent > savedSpent ? '+' : ''}{price(currentSpent-savedSpent)} млн</small></div><div><small>Свободно</small><b>{price(remainingBudget)}</b></div></div>
              <div className="market-review-changes"><h3>Изменения состава</h3><div><section><small>Продажа</small>{soldPlayers.map(player=><p key={player.id}><b>{player.name}</b><span>+{price(calculateAutomaticPrice(player))}</span></p>)}</section><section><small>Покупка</small>{boughtPlayers.map(player=><p key={player.id}><b>{player.name}</b><span>−{price(calculateAutomaticPrice(player))}</span></p>)}</section></div></div>
              {boughtPlayers.length > 0 && <div className="market-review-fixtures"><h3>Ближайшие матчи новичков</h3>{boughtPlayers.map(player => {const match=upcomingFixtures.find(f=>f.homeTeamId===player.team_id||f.awayTeamId===player.team_id);return <p key={player.id}><b>{surname(player)}</b><span>{match ? (match.homeTeamId===player.team_id ? match.awayTeam+' · дома' : match.homeTeam+' · в гостях') : 'Нет данных'}</span></p>})}</div>}
              <details className="market-review-roster"><summary>Весь состав до и после</summary>
              {positionNeeds.map(pos => <div className="market-review-line" key={pos.id}><h3>{pos.name}</h3><div><section><small>До</small>{savedPlayerIds.map(id => players.find(p => p.id === id)).filter((p): p is Player => p?.position === pos.id).map(player => <p key={player.id} data-change={!selectedPlayerIds.includes(player.id) ? 'out' : 'same'}>{!selectedPlayerIds.includes(player.id) ? '− ' : ''}{player.name}</p>)}</section><section><small>После</small>{selectedPlayers.filter(player => player.position === pos.id).map(player => <p key={player.id} data-change={!savedPlayerIds.includes(player.id) ? 'in' : 'same'}>{!savedPlayerIds.includes(player.id) ? '+ ' : ''}{player.name}</p>)}</section></div></div>)}
              </details>
              <div className="market-review-footer"><button type="button" className="squad-button" onClick={() => packageReviewRef.current?.close()}>Назад</button><button type="button" className="squad-button primary" aria-label="Сохранить состав" disabled={!canSave || isDeadlinePassed || transferLimitExceeded} onClick={() => {packageReviewRef.current?.close();handleSaveTeam();}}>Подтвердить пакет</button></div>
            </dialog>
          </div>
        ) : isTransferMode ? (
              <div id="player-market" className="relative w-full overflow-hidden panel p-4 shadow-[0_24px_75px_rgba(0,0,0,.3)] backdrop-blur-xl space-y-5 animate-fade-in scroll-mt-24 sm:p-6">
                <div className="flex justify-between items-center border-b border-white/[0.06] pb-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-black uppercase tracking-wider text-white">Рынок игроков</h3>
                    {targetBenchIndex !== null && (
                      <span className="bg-[#00e676]/20 text-[#00e676] border border-[#00e676]/30 px-2 py-0.5 rounded text-[10px] font-black uppercase tracking-widest animate-pulse">
                        В ЗАПАС (СЛОТ {targetBenchIndex + 1})
                      </span>
                    )}
                  </div>
                  <button aria-label="Закрыть рынок" onClick={() => { setIsTransferMode(false); setTargetBenchIndex(null); }} className="text-zinc-400 hover:text-white"><CloseIcon /></button>
                </div>

                <div className="space-y-3">
                  <div className="relative">
                    <svg className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                    <input type="text" placeholder="Поиск игрока..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-[#060709] text-white rounded-xl py-2.5 pl-9 pr-3 text-xs font-bold border border-white/[0.06] focus:outline-none focus:border-[#00e676] shadow-inner transition" />
                  </div>

                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <select value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value)} className="w-full bg-[#060709] text-white py-2.5 pl-3 pr-8 rounded-xl border border-white/[0.06] outline-none text-xs font-bold appearance-none shadow-inner transition focus:border-[#00e676]">
                        <option value="all">Все клубы</option>
                        {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                      <div className="absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
                         <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" /></svg>
                      </div>
                    </div>
                    
                    {/* КНОПКИ СОРТИРОВКИ */}
                    <div className="flex gap-2 items-center">
                      <button 
                        onClick={() => toggleSort('points')}
                        className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                          sortConfig.key === 'points' 
                            ? 'bg-white/[0.1] text-white border border-white/20' 
                            : 'bg-transparent text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        Очки 
                        <span className="flex text-lg leading-none items-center opacity-70">
                          {sortConfig.key === 'points' && sortConfig.direction === 'desc' ? '↓' : sortConfig.key === 'points' && sortConfig.direction === 'asc' ? '↑' : '↓↑'}
                        </span>
                      </button>
                      
                      <button 
                        onClick={() => toggleSort('price')}
                        className={`flex items-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${
                          sortConfig.key === 'price' 
                            ? 'bg-white/[0.1] text-white border border-white/20' 
                            : 'bg-transparent text-zinc-500 hover:text-zinc-300'
                        }`}
                      >
                        Цена 
                        <span className="flex text-lg leading-none items-center opacity-70">
                           {sortConfig.key === 'price' && sortConfig.direction === 'desc' ? '↓' : sortConfig.key === 'price' && sortConfig.direction === 'asc' ? '↑' : '↓↑'}
                        </span>
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2 border-b border-white/[0.06] pb-2 font-black text-[11px] uppercase overflow-x-auto">
                    {POSITION_TABS.map(tab => (
                      <button key={tab.id} onClick={() => changeMarketFilter(() => setActiveTab(tab.id))} className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${activeTab === tab.id ? 'bg-[#00e676] text-black' : 'text-zinc-400 hover:text-white bg-white/[0.03]'}`}>{tab.label}</button>
                    ))}
                  </div>
                </div>

                {/* БЕСКОНЕЧНЫЙ СКРОЛЛ ИГРОКОВ (без пагинации) */}
                <div className="flex flex-col gap-2 max-h-[500px] overflow-y-auto pr-1 pb-2">
                  {filteredAndSortedPlayers.length > 0 ? filteredAndSortedPlayers.map(player => {
                    const isSelected = selectedPlayerIds.includes(player.id);
                    const match = upcomingFixtures.find(f => f.homeTeamId === player.team_id || f.awayTeamId === player.team_id);
                    return (
                      <div key={player.id} className="flex items-center justify-between border-b border-white/[0.08] py-3 hover:bg-white/[0.025] transition">
                        <div className="flex min-w-0 items-center gap-2.5">
                          <button aria-label={`Подробнее о ${player.name}`} onClick={() => setInfoPlayer(player)} className="w-7 h-8 shrink-0 flex items-center justify-center text-blue-400 bg-blue-500/10 rounded-lg text-xs font-black"><InfoIcon /></button>
                          <div>
                            <div className="font-bold text-white text-sm break-words">{player.name}</div>
                            <div className="text-[11px] text-[var(--muted)] flex flex-wrap items-center gap-1.5 mt-1">
                              <span className="font-bold text-zinc-300 bg-white/[0.05] px-1.5 py-0.5 rounded leading-none">{getRuPosition(player.position)}</span>
                              {player.teams?.logo_url && <img src={player.teams?.logo_url} alt={player.teams?.name} className="w-3.5 h-3.5 object-contain shrink-0" />}
                              <span>{player.teams?.name}</span>
                              {match && <span>· vs {match.homeTeamId === player.team_id ? match.awayTeam : match.homeTeam}</span>}
                              {isPlayerInjured(player) && <span className="font-black text-red-400">• {getInjuryLabel(player.injury_status)}</span>}
                            </div>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-3">
                          <div className="flex flex-col items-end">
                            <span className="text-[#00e676] font-black text-sm">{player.calculatedPrice.toFixed(1)}</span>
                            <span className="text-zinc-500 font-bold text-[9px] uppercase tracking-wider">{player.total_points || 0} очк</span>
                          </div>
                          <button aria-label={`${isSelected ? "Убрать" : "Добавить"} ${player.name}`} disabled={isDeadlinePassed} onClick={() => togglePlayerSelection(player)} className={`w-8 h-8 flex items-center justify-center rounded-lg transition ${isDeadlinePassed ? 'opacity-50 bg-zinc-800 text-zinc-500 cursor-not-allowed' : isSelected ? 'bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white' : 'bg-[#00e676]/10 text-[#00e676] hover:bg-[#00e676] hover:text-black'}`}>
                            {isSelected ? <RemoveIcon /> : <AddIcon />}
                          </button>
                        </div>
                      </div>
                    );
                  }) : <div className="text-center py-8 text-zinc-500 text-xs uppercase font-bold">Игроки не найдены</div>}
                </div>
              </div>
            ) : (
              <div id="squad-ranking" className={tacticalLayout ? "squad-lower" : "relative w-full py-7 sm:py-9 space-y-7 border-y border-white/[0.10] scroll-mt-24"}>
                {league === 'epl' && (
                  <EplPlayerRankingCompact
                    players={topPerformers}
                    onOpenFull={() => setShowFullRanking(true)}
                    onPlayerClick={(playerId) => {
                      const player = players.find(item => item.id === playerId);
                      if (!player) return;
                      setPlayerCardData(null);
                      setInfoPlayer(player);
                    }}
                  />
                )}

                {league === 'ucl' && (
                  <EplPlayerRankingCompact
                    players={topPerformers}
                    onOpenFull={() => setShowFullRanking(true)}
                    onPlayerClick={(playerId) => {
                      const player = players.find(item => item.id === playerId);
                      if (!player) return;
                      setPlayerCardData(null);
                      setInfoPlayer(player);
                    }}
                  />
                )}

                <div className={tacticalLayout ? "squad-lower-content" : "grid grid-cols-1 xl:grid-cols-[1.15fr_0.85fr] gap-10 xl:gap-14 items-start"}>
                {/* --- БЛОК БЛИЖАЙШИХ МАТЧЕЙ --- */}
{upcomingFixtures.length > 0 && (
  <div id="squad-fixtures" className={tacticalLayout ? "squad-panel" : "relative z-10 mt-8 pt-7 border-t border-white/[0.12] scroll-mt-24"}>
    <div className="squad-panel-title">
      <div>
        <b className="squad-kicker">Тур {upcomingFixtures[0].round}</b>
        <h2>Матчи тура</h2>
      </div>
      <span>{upcomingFixtures.length} матчей</span>
    </div>
    <div className="grid grid-cols-1 gap-x-12">
      {(showAllUpcomingFixtures ? upcomingFixtures : upcomingFixtures.slice(0, 6)).map((fixture, index) => (
        <div key={fixture.id}>
          {tacticalLayout && (index === 0 || new Date(fixture.startTime).toDateString() !== new Date(upcomingFixtures[index - 1].startTime).toDateString()) && (
            <p className="fixture-date">{new Date(fixture.startTime).toLocaleDateString('ru-RU', { day: 'numeric', month: 'short' })}</p>
          )}
        <div className="group fixture-row flex items-center justify-between gap-3 border-b border-white/[0.10] px-2 py-5 transition-colors hover:bg-white/[0.025]">
          <div className="flex min-w-0 flex-1 items-center justify-end gap-3">
            <span className="truncate text-right text-[13px] sm:text-sm font-bold text-white transition group-hover:text-white">{fixture.homeTeam}</span>
            <CompactTeamLogo teamId={fixture.homeTeamId} teamName={fixture.homeTeam} />
          </div>
          <div className="flex shrink-0 flex-col items-center leading-none px-2">
            <span className={`text-[12px] font-black ${params.league === 'ucl' ? 'text-[#58a9ff]' : 'text-[#00e676]'}`}>
              {new Date(fixture.startTime).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span className="mt-1 text-[9px] font-bold text-zinc-500">
              {new Date(fixture.startTime).toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' })}
            </span>
          </div>
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <CompactTeamLogo teamId={fixture.awayTeamId} teamName={fixture.awayTeam} />
            <span className="truncate text-[13px] sm:text-sm font-bold text-white transition group-hover:text-white">{fixture.awayTeam}</span>
          </div>
        </div>
        </div>
      ))}
    </div>
    {upcomingFixtures.length > 6 && (
      <button className="squad-button" onClick={() => setShowAllUpcomingFixtures(prev => !prev)}>
        {showAllUpcomingFixtures ? 'Скрыть' : `Все ${upcomingFixtures.length} матчей ↓`}
      </button>
    )}
  </div>
)}

                {predictionsGameweek && (
                  <div id="squad-predictions" className={tacticalLayout ? "squad-panel" : "relative z-10 mt-8 pt-7 border-t border-white/[0.10] scroll-mt-24"}>
                    <div className="squad-panel-title">
                      <div>
                        <b className="squad-kicker">Тур {predictionsGameweek > 100 ? predictionsGameweek % 100 : predictionsGameweek}</b>
                        <h2>Мои предикты</h2>
                      </div>
                      <button onClick={() => router.push(`/${league}/predictions`)} className="squad-button">Открыть →</button>
                    </div>
                    {userPredictions.length > 0 ? (
                      <div className="space-y-2">
                        {userPredictions.map(prediction => (
                          <div key={prediction.id} className="group flex items-center gap-4 border-b border-white/[0.10] px-2 py-4 transition-colors hover:bg-white/[0.025]">
                            {prediction.answer ? <CheckCircle2 className="h-4 w-4 shrink-0 text-[#00e676]" /> : <X className="h-4 w-4 shrink-0 text-red-300" />}
                            <span className="text-[12px] sm:text-[13px] leading-relaxed text-zinc-200 flex-1">{prediction.question}</span>
                            <span className={`text-[10px] font-black uppercase tracking-wider px-3 py-1.5 rounded-full border ${prediction.answer ? 'border-[#00e676]/30 bg-[#00e676]/10 text-[#00e676]' : 'border-red-400/30 bg-red-400/10 text-red-300'}`}>{prediction.answer ? 'ДА' : 'НЕТ'}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <button className="squad-prediction-empty" onClick={() => router.push(`/${league}/predictions`)}>
                        <span>◎</span>
                        <span>Предикты ещё не выбраны<small>Твои прогнозы на матчи тура</small></span>
                      </button>
                    )}
                  </div>
                )}
              </div>
              </div>
            )}
          </div>
          {tacticalLayout && <footer className="squad-footer">FANTASY &amp; FRIENDS · 26/27</footer>}
      </div>

      {league === 'ucl' && (
        <UclPlayerRankingModal
          players={fullRankedPlayers}
          isOpen={showFullRanking}
          onClose={() => setShowFullRanking(false)}
          onPlayerClick={(playerId) => {
            const player = players.find(item => item.id === playerId);
            if (!player) return;
            setPlayerCardData(null);
            setInfoPlayer(player);
          }}
        />
      )}

      {league === 'epl' && (
        <EplPlayerRankingModal
          players={fullRankedPlayers}
          isOpen={showFullRanking}
          onClose={() => setShowFullRanking(false)}
          onPlayerClick={(playerId) => {
            const player = players.find(item => item.id === playerId);
            if (!player) return;
            setPlayerCardData(null);
            setInfoPlayer(player);
          }}
        />
      )}

      {/* --- МОДАЛКА ПОЛНОГО РЕЙТИНГА ДЛЯ ОСТАЛЬНЫХ ЛИГ --- */}
      {showFullRanking && league !== 'ucl' && league !== 'epl' && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md px-4 animate-fade-in py-10">
          <div className="bg-[#12141a] w-full max-w-2xl h-[90vh] flex flex-col rounded-3xl border border-white/[0.08] shadow-2xl relative overflow-hidden">
            
            {/* Шапка модалки */}
            <div className="p-5 border-b border-white/[0.06] flex justify-between items-center bg-[#0c1015] shrink-0 relative overflow-hidden">
              {/* Фон шапки с волнами */}
              <div className="absolute top-0 right-0 bottom-0 w-[60%] pointer-events-none flex items-center justify-end z-0 overflow-hidden">
                <svg className="absolute inset-0 w-full h-full text-[#00e676]/40" preserveAspectRatio="none" viewBox="0 0 200 40" fill="none">
                  <path d="M0 35 Q 60 10, 120 25 T 200 15" stroke="currentColor" strokeWidth="1" opacity="0.6" strokeLinecap="round" />
                  <path d="M20 45 Q 80 0, 140 20 T 200 5" stroke="currentColor" strokeWidth="0.5" opacity="0.3" strokeLinecap="round" />
                </svg>
              </div>

              <div className="flex items-center gap-4 relative z-10">
                <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                  {/* Закругленный светящийся шестиугольник */}
                  <svg className="absolute inset-0 w-full h-full text-[#00e676]/40 drop-shadow-[0_0_6px_rgba(0,230,118,0.5)]" viewBox="0 0 24 24" fill="rgba(0,230,118,0.05)" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round">
                    <polygon points="12 2.5 21 8 21 16 12 21.5 3 16 3 8" />
                  </svg>
                  {/* Кубок со звездой */}
                  <svg className="w-5 h-5 text-[#00e676] drop-shadow-[0_0_8px_rgba(0,230,118,1)] relative z-10" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 7H4a2 2 0 000 4h3m10-4h3a2 2 0 010 4h-3M7 4h10a2 2 0 012 2v3a6 6 0 01-12 0V6a2 2 0 012-2zm5 11v5m-4 0h8" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 7l.9 1.5h1.6l-1.2 1.1.4 1.6-1.7-1-1.7 1 .4-1.6-1.2-1.1h1.6L12 7z" fill="currentColor" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-xl font-black uppercase tracking-wide text-white drop-shadow-md">Топ-100 лиги</h2>
                  <p className="text-[11px] text-zinc-500 font-medium mt-0.5">Лучшие игроки по набранным очкам</p>
                </div>
              </div>
              <button onClick={() => setShowFullRanking(false)} className="relative z-10 text-zinc-500 hover:text-white transition p-2 bg-white/[0.03] rounded-xl hover:bg-white/[0.1]">
                <CloseIcon />
              </button>
            </div>

            {/* Список игроков */}
            <div className="flex-1 overflow-y-auto p-4 space-y-2">
              {fullRankedPlayers.slice(0, 100).map((player, idx) => {
                const rank = idx + 1;
                let fillUrl = "";
                let stroke = "";
                let textColor = "";
                let hasCrown = false;

                if (rank === 1) { fillUrl = "url(#gold-modal)"; stroke = "#ca8a04"; textColor = "#422006"; hasCrown = true; }
                else if (rank === 2) { fillUrl = "url(#silver-modal)"; stroke = "#94a3b8"; textColor = "#1e293b"; }
                else if (rank === 3) { fillUrl = "url(#bronze-modal)"; stroke = "#b45309"; textColor = "#451a03"; }
                else { fillUrl = "#27272a"; stroke = "#3f3f46"; textColor = "#a1a1aa"; }

                return (
                  <div 
                    key={player.id} 
                    onClick={() => setInfoPlayer(player)}
                    className={`group flex items-center justify-between p-3 rounded-2xl border transition cursor-pointer ${
                      rank === 1 
                        ? 'bg-gradient-to-r from-yellow-500/10 to-transparent border-yellow-500/30 shadow-[inset_0_0_20px_rgba(234,179,8,0.05)]' 
                        : 'bg-[#060709]/80 border-white/[0.04] hover:bg-white/[0.03] hover:border-white/[0.08]'
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="relative flex flex-col items-center justify-center w-8 h-10 shrink-0">
                        {hasCrown && (
                          <svg className="absolute -top-3 w-5 h-5 text-yellow-500 drop-shadow-md z-10" fill="currentColor" viewBox="0 0 24 24">
                              <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z"/>
                          </svg>
                        )}
                        <svg className="absolute inset-0 w-full h-full drop-shadow-lg" viewBox="0 0 32 40" fill="none">
                          {rank <= 3 && (
                            <defs>
                              {rank === 1 && (
                                <linearGradient id="gold-modal" x1="0" y1="0" x2="32" y2="40" gradientUnits="userSpaceOnUse">
                                  <stop stopColor="#fde047" />
                                  <stop offset="1" stopColor="#d97706" />
                                </linearGradient>
                              )}
                              {rank === 2 && (
                                <linearGradient id="silver-modal" x1="0" y1="0" x2="32" y2="40" gradientUnits="userSpaceOnUse">
                                  <stop stopColor="#f8fafc" />
                                  <stop offset="1" stopColor="#94a3b8" />
                                </linearGradient>
                              )}
                              {rank === 3 && (
                                <linearGradient id="bronze-modal" x1="0" y1="0" x2="32" y2="40" gradientUnits="userSpaceOnUse">
                                  <stop stopColor="#fbbf24" />
                                  <stop offset="1" stopColor="#b45309" />
                                </linearGradient>
                              )}
                            </defs>
                          )}
                          <path d="M4 2 h24 v22 l-12 12 l-12 -12 z" fill={fillUrl} stroke={stroke} strokeWidth="1.5" strokeLinejoin="round" />
                        </svg>
                        <span className="relative z-10 font-black text-sm" style={{ color: textColor }}>{rank}</span>
                      </div>
                      
                      <PlayerAvatar 
                        id={player.id} 
                        name={player.name} 
                        className={`w-11 h-11 rounded-full shrink-0 object-cover bg-[#12141a] transition-transform ${
                          rank === 1 ? 'border-2 border-yellow-500/50 shadow-[0_0_10px_rgba(234,179,8,0.3)]' : 'border border-white/10'
                        }`} 
                      />
                      
                      <div className="flex flex-col justify-center">
                        <div className="font-extrabold text-white text-[13px] tracking-wide">{player.name}</div>
                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-black text-zinc-400 bg-white/[0.05] px-1.5 py-0.5 rounded text-[9px] uppercase leading-none">{getRuPosition(player.position)}</span>
                          <div className="flex items-center gap-1.5">
                            {player.teams?.logo_url && <img src={player.teams.logo_url} alt={player.teams?.name} className="w-3.5 h-3.5 object-contain" />}
                            <span className="text-[10px] text-zinc-500 font-medium">{player.teams?.name}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="text-right flex flex-col items-end gap-1 pr-2">
                      <div className="text-[#00e676] font-black text-sm">{player.total_points || 0} <span className="text-[11px] font-bold text-[#00e676]">очков</span></div>
                      <div className="text-xs text-zinc-400 font-medium">
                        {calculateAutomaticPrice(player).toFixed(1)}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* --- МОБИЛЬНОЕ МЕНЮ ДЕЙСТВИЙ В РЕЖИМЕ ТРАНСФЕРОВ --- */}
      {mobileTransferPlayer && (
        <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/75 p-3 backdrop-blur-sm sm:items-center" onClick={() => setMobileTransferPlayer(null)}>
          <div role="dialog" aria-modal="true" aria-label="Замена игрока" tabIndex={-1}
            ref={node => { if (node && !node.contains(document.activeElement)) node.focus(); }}
            onKeyDown={event => { if (event.key === 'Escape') setMobileTransferPlayer(null); }}
            className="w-full max-w-lg max-h-[85dvh] overflow-auto rounded-[28px] border border-white/10 bg-[#101820] p-4 pb-[max(1rem,env(safe-area-inset-bottom))] shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" />
            <div className="mb-4 flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.18em] text-zinc-500">Изменение состава</div>
                <div className="mt-1 text-lg font-black text-white">{mobileTransferPlayer.name}</div>
                <div className="mt-0.5 text-xs font-semibold text-zinc-400">{getRuPosition(mobileTransferPlayer.position)} · {mobileTransferPlayer.teams?.name || 'Клуб не указан'}</div>
              </div>
              <button type="button" aria-label="Закрыть замену" onClick={() => setMobileTransferPlayer(null)} className="rounded-full bg-white/[0.06] p-2 text-zinc-300"><X className="h-5 w-5" /></button>
            </div>

            <div className="space-y-2">
              <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-zinc-500">Без расхода трансфера</div>
              {benchSlots
                .filter((id): id is number => id !== null)
                .map(id => players.find(candidate => candidate.id === id))
                .filter((candidate): candidate is Player => !!candidate && candidate.position === mobileTransferPlayer.position)
                .map(benchPlayer => {
                  const valid = canSwapPlayers(benchPlayer, mobileTransferPlayer) && wouldSwapProduceValidLineup(benchPlayer.id, mobileTransferPlayer.id);
                  return (
                    <button key={benchPlayer.id} type="button" disabled={!valid || isDeadlinePassed} onClick={() => handleMobileBenchSwap(benchPlayer)} className="flex w-full items-center justify-between rounded-2xl border border-white/[0.08] bg-white/[0.04] px-3 py-3 text-left transition enabled:hover:border-white/20 disabled:opacity-40">
                      <span>
                        <span className="block text-sm font-bold text-white">{benchPlayer.name}</span>
                        <span className="mt-0.5 block text-[10px] text-zinc-500">{benchPlayer.teams?.name || 'Клуб не указан'} · {getRuPosition(benchPlayer.position)}</span>
                      </span>
                      <span className="text-xs font-black text-emerald-400">Поставить</span>
                    </button>
                  );
                })}
              {!benchSlots.some(id => id !== null && players.find(candidate => candidate.id === id)?.position === mobileTransferPlayer.position) && (
                <div className="rounded-xl border border-dashed border-white/10 px-3 py-3 text-center text-xs text-zinc-500">На скамейке нет игрока этой позиции</div>
              )}

              {isTransferMode && <div className="border-t border-white/[0.08] pt-3">
                <div className="mb-2 text-[10px] font-black uppercase tracking-widest text-zinc-500">С расходом трансфера</div>
                <button type="button" disabled={isDeadlinePassed || transferLimitExceeded} onClick={() => {
                  const outgoing = mobileTransferPlayer;
                  togglePlayerSelection(outgoing);
                  setActiveTab(outgoing.position);
                  setSearchQuery('');
                  setMobileTransferPlayer(null);
                  setTimeout(() => document.getElementById('player-market')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 120);
                }} className={`flex w-full items-center justify-between rounded-2xl px-4 py-3.5 text-left font-black transition disabled:cursor-not-allowed disabled:opacity-40 ${league === 'ucl' ? 'bg-[#2182ff]/15 text-[#78baff] border border-[#2182ff]/30' : 'bg-[#00e676]/10 text-[#00e676] border border-[#00e676]/25'}`}>
                  <span>
                    <span className="block text-sm">Купить нового игрока</span>
                    <span className="mt-0.5 block text-[10px] font-semibold opacity-70">Откроется рынок с фильтром по позиции</span>
                  </span>
                  <span className="text-lg">→</span>
                </button>
                {transferLimitExceeded && <div className="mt-2 text-[10px] text-red-300">Лимит трансферов на этот тур исчерпан</div>}
              </div>}
            </div>
          </div>
        </div>
      )}

      {/* --- КАРТОЧКА ИГРОКА ПО ЦЕНТРУ --- */}
      {infoPlayer && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center overflow-hidden bg-black/80 p-2 backdrop-blur-md animate-fade-in sm:p-4"
          role="dialog" aria-modal="true" aria-label={infoPlayer.name} tabIndex={-1}
          ref={node => { if (node && !node.contains(document.activeElement)) node.focus(); }}
          onKeyDown={event => { if (event.key === 'Escape') setInfoPlayer(null); }}
          onClick={event => { if (event.target === event.currentTarget) setInfoPlayer(null); }}
        >
          {isUclPlayerCardV1 ? (
            <UclPlayerCardV1
              key={infoPlayer.id}
              player={{
                id: infoPlayer.id,
                name: infoPlayer.name,
                team: infoPlayer.teams?.name || 'Клуб не указан',
                teamId: infoPlayer.team_id,
                position: infoPlayer.position,
                imageUrl: `/players/${infoPlayer.id}.png`,
                points: playerCardData?.points ?? (infoPlayer.total_points || 0),
                price: calculateAutomaticPrice(infoPlayer),
                minutes: playerCardData?.minutes ?? 0,
                averagePoints: playerCardData?.averagePoints ?? 0,
                recentMatches: playerCardData?.recentMatches || [],
                injury: isPlayerInjured(infoPlayer) ? {
                  reason: infoPlayer.injury_reason || undefined,
                  returnDate: infoPlayer.injury_return_date || undefined,
                } : null,
                seasonStats: playerCardData?.seasonStats || {
                  saves: null,
                  cleanSheets: null,
                  penaltiesSaved: null,
                  goalsConceded: null,
                  tackles: null,
                  interceptions: null,
                  blocks: null,
                  clearances: null,
                  goals: null,
                  assists: null,
                  defence: null,
                  creativity: null,
                },
              }}
              onClose={() => setInfoPlayer(null)}
              isCaptain={captainId === infoPlayer.id}
              isViceCaptain={viceCaptainId === infoPlayer.id}
              canAssignLeadership={starterIds.includes(infoPlayer.id) && !isDeadlinePassed && !isTransferMode}
              onCaptain={() => setLeader(infoPlayer, 'C')}
              onViceCaptain={() => setLeader(infoPlayer, 'V')}
              transferAction={isTransferMode ? {
                selected: selectedPlayerIds.includes(infoPlayer.id),
                disabled: isDeadlinePassed || (!selectedPlayerIds.includes(infoPlayer.id) && !!buyReason(infoPlayer)),
                onToggle: () => {
                  if (selectedPlayerIds.includes(infoPlayer.id)) togglePlayerSelection(infoPlayer);
                  else buyPlayer(infoPlayer);
                  setInfoPlayer(null);
                },
              } : undefined}
            />
          ) : league === 'epl' ? (
            <EplPlayerCardV1
              key={infoPlayer.id}
              player={{
                id: infoPlayer.id,
                name: infoPlayer.name,
                team: infoPlayer.teams?.name || 'Клуб не указан',
                teamId: infoPlayer.team_id,
                position: infoPlayer.position,
                imageUrl: `/players/${infoPlayer.id}.png`,
                points: playerCardData?.points ?? (infoPlayer.total_points || 0),
                price: calculateAutomaticPrice(infoPlayer),
                minutes: playerCardData?.minutes ?? 0,
                averagePoints: playerCardData?.averagePoints ?? 0,
                recentMatches: playerCardData?.recentMatches || [],
                injury: isPlayerInjured(infoPlayer) ? {
                  reason: infoPlayer.injury_reason || undefined,
                  returnDate: infoPlayer.injury_return_date || undefined,
                } : null,
                seasonStats: playerCardData?.seasonStats || {
                  saves: null,
                  cleanSheets: null,
                  penaltiesSaved: null,
                  goalsConceded: null,
                  tackles: null,
                  interceptions: null,
                  blocks: null,
                  clearances: null,
                  goals: null,
                  assists: null,
                  defence: null,
                  creativity: null,
                },
              }}
              onClose={() => setInfoPlayer(null)}
              isCaptain={captainId === infoPlayer.id}
              isViceCaptain={viceCaptainId === infoPlayer.id}
              canAssignLeadership={starterIds.includes(infoPlayer.id) && !isDeadlinePassed && !isTransferMode}
              onCaptain={() => setLeader(infoPlayer, 'C')}
              onViceCaptain={() => setLeader(infoPlayer, 'V')}
              transferAction={isTransferMode ? {
                selected: selectedPlayerIds.includes(infoPlayer.id),
                disabled: isDeadlinePassed || (!selectedPlayerIds.includes(infoPlayer.id) && !!buyReason(infoPlayer)),
                onToggle: () => {
                  if (selectedPlayerIds.includes(infoPlayer.id)) togglePlayerSelection(infoPlayer);
                  else buyPlayer(infoPlayer);
                  setInfoPlayer(null);
                },
              } : undefined}
            />
          ) : (
            <div className="relative my-auto flex max-h-[calc(100dvh-24px)] w-full max-w-md flex-col gap-2">
              <PlayerCard
                player={{
                  firstName: infoPlayer.name.split(' ')[0] || '',
                  lastName: infoPlayer.name.split(' ').slice(1).join(' ') || '',
                  team: infoPlayer.teams?.name || 'Клуб не указан',
                  teamId: infoPlayer.team_id,
                  position: infoPlayer.position,
                  jerseyNumber: String(infoPlayer.jersey_number ?? ''),
                  imageUrl: `/players/${infoPlayer.id}.png`,
                  points: playerCardData?.points ?? (infoPlayer.total_points || 0),
                  games: playerCardData?.games || 0,
                  wins: playerCardData?.wins || 0,
                  price: calculateAutomaticPrice(infoPlayer),
                  minutes: playerCardData?.minutes ?? 0,
                  form: playerCardData?.averagePoints,
                  nextMatch: upcomingFixtures.find(f => f.homeTeamId === infoPlayer.team_id)?.awayTeam ?? upcomingFixtures.find(f => f.awayTeamId === infoPlayer.team_id)?.homeTeam,
                  recentMatches: playerCardData?.recentMatches || [],
                  injury: isPlayerInjured(infoPlayer) ? {
                    status: infoPlayer.injury_status || 'unavailable',
                    reason: infoPlayer.injury_reason || undefined,
                    returnDate: infoPlayer.injury_return_date || undefined,
                  } : null,
                }}
                onClose={() => setInfoPlayer(null)}
              />

              <div className="premium-card-legacy-actions panel shrink-0 p-3">
                {isTransferMode ? (
                  <button
                    disabled={isDeadlinePassed || (!selectedPlayerIds.includes(infoPlayer.id) && !!buyReason(infoPlayer))}
                    title={selectedPlayerIds.includes(infoPlayer.id) ? undefined : buyReason(infoPlayer) || undefined}
                    onClick={() => { if(selectedPlayerIds.includes(infoPlayer.id)) togglePlayerSelection(infoPlayer); else buyPlayer(infoPlayer); setInfoPlayer(null); }}
                    className={`w-full disabled:opacity-40 disabled:cursor-not-allowed py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition shadow-lg ${isDeadlinePassed ? 'opacity-50 cursor-not-allowed bg-zinc-800 text-zinc-500' : selectedPlayerIds.includes(infoPlayer.id) ? 'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500 hover:text-white' : 'bg-[#00e676] text-black hover:bg-[#00c853] shadow-[0_0_20px_rgba(0,230,118,0.25)]'}`}
                  >
                    {selectedPlayerIds.includes(infoPlayer.id) ? 'Убрать из состава' : 'Добавить в состав'}
                  </button>
                ) : (
                  starterIds.includes(infoPlayer.id) && !isDeadlinePassed ? (
                    <div className="flex gap-2">
                      <button onClick={() => { if (viceCaptainId === infoPlayer.id) setViceCaptainId(null); setCaptainId(infoPlayer.id); setInfoPlayer(null); }} className={`flex-1 py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition border ${captainId === infoPlayer.id ? 'bg-[#00e676] text-black border-[#00e676] shadow-[0_0_15px_rgba(0,230,118,0.25)]' : 'bg-transparent text-[#00e676] border-[#00e676]/40 hover:bg-[#00e676]/10'}`}>
                        {captainId === infoPlayer.id ? 'Капитан (C)' : 'Сделать (C)'}
                      </button>
                      <button onClick={() => { if (captainId === infoPlayer.id) setCaptainId(null); setViceCaptainId(infoPlayer.id); setInfoPlayer(null); }} className={`flex-1 py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition border ${viceCaptainId === infoPlayer.id ? 'bg-white text-black border-white shadow-[0_0_15px_rgba(255,255,255,0.25)]' : 'bg-transparent text-white border-white/40 hover:bg-white/10'}`}>
                        {viceCaptainId === infoPlayer.id ? 'Вице-кап (V)' : 'Сделать (V)'}
                      </button>
                    </div>
                  ) : (
                    <div className="pt-1 text-center text-[10px] font-black uppercase tracking-widest text-zinc-500">
                      {isDeadlinePassed
                        ? 'Дедлайн прошёл, изменения запрещены'
                        : selectedPlayerIds.includes(infoPlayer.id)
                          ? 'Игрок на скамейке запасных'
                          : 'Игрок не в составе'}
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* --- МОДАЛКА ИМЕНИ КОМАНДЫ --- */}
      {showTeamNameModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in px-4">
          <div className="bg-[#12141a] w-full max-w-md p-6 rounded-3xl border border-white/[0.08] shadow-2xl space-y-4">
            <h2 className="text-2xl font-black text-white tracking-wide">Назовите команду</h2>
            <input type="text" placeholder="Например: Спартанцы..." value={newTeamName} onChange={(e) => setNewTeamName(e.target.value)} className="w-full bg-[#060709] text-white p-3.5 rounded-xl outline-none border border-white/[0.06] focus:border-[#00e676] transition text-sm font-bold" autoFocus />
            <div className="flex gap-3 pt-2">
              <button onClick={() => setShowTeamNameModal(false)} className="flex-1 py-3.5 font-black text-xs uppercase tracking-wider rounded-xl border border-white/[0.08] text-zinc-400 hover:bg-white/[0.05] transition">Отмена</button>
              <button onClick={() => { const { captain: finalCap, vice: finalVice } = resolveCaptaincy(starterIds, captainId, viceCaptainId); saveToDatabase(newTeamName, starterIds, selectedPlayerIds.filter(id => !starterIds.includes(id)), finalCap, finalVice); }} disabled={!newTeamName.trim()} className="flex-1 py-3.5 font-black text-xs uppercase tracking-wider rounded-xl bg-[#00e676] text-black hover:bg-[#00c853] transition disabled:opacity-50 shadow-[0_0_20px_rgba(0,230,118,0.25)]">Сохранить</button>
            </div>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }
        .animate-fade-in { animation: fadeIn 0.2s ease-out forwards; }
        .animate-slide-left { animation: slideLeft 0.3s ease-out forwards; }
        
        /* Скрытие стандартного скроллбара для красивого бесконечного скролла */
        .overflow-y-auto::-webkit-scrollbar {
          width: 4px;
        }
        .overflow-y-auto::-webkit-scrollbar-track {
          background: transparent;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 4px;
        }
        .overflow-y-auto::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
      `}} />
    </div>
  );
}
