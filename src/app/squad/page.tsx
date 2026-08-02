'use client';

import PlayerAvatar from '@/components/PlayerAvatar';
import PlayerCard from '@/components/PlayerCard'; // Импортируем нашу новую карточку
import { useEffect, useState, useMemo, useId } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import Loader from '@/components/ui/loader'; 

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

interface Fixture {
  id: number;
  homeTeam: string;
  awayTeam: string;
  kickoff: string;
}

// 8 valid formations for classic fantasy football (1 GK always on field)
const VALID_FORMATIONS = ['3-5-2','3-4-3','4-5-1','4-4-2','4-3-3','5-4-1','5-3-2','5-2-3'];

// Validates that a set of 11 starters forms a valid lineup
const isValidLineup = (starterPlayersList: Player[]): boolean => {
  if (starterPlayersList.length !== 11) return false;
  const counts = { G: 0, D: 0, M: 0, F: 0 };
  starterPlayersList.forEach(p => {
    if (counts[p.position as keyof typeof counts] !== undefined) counts[p.position as keyof typeof counts]++;
  });
  return counts.G === 1 && counts.D >= 3 && counts.D <= 5 && counts.M >= 2 && counts.M <= 5 && counts.F >= 1 && counts.F <= 3 && (counts.D + counts.M + counts.F === 10);
};

const POSITION_TABS = [
  { id: 'ALL', label: 'ВСЕ' },
  { id: 'G', label: 'ВР' },
  { id: 'D', label: 'ЗЩ' },
  { id: 'M', label: 'ПЗ' },
  { id: 'F', label: 'НП' }
];

// НОВЫЙ КОМПОНЕНТ ДЖЕРСИ
const JerseyIcon = ({ 
  primary = "#3b82f6", 
  secondary = "#ffffff", 
  pattern = "plain", 
  isBench = false,
  className = "w-14 h-14" 
}) => {
  const clipId = useId();
  // На скамейке форма становится серой
  const fill1 = isBench ? "#52525b" : primary; 
  const fill2 = isBench ? "#3f3f46" : secondary; 
  const actualPattern = isBench ? "plain" : pattern;

  // Главный контур джерси (соответствует референсу)
  const jerseyPath = "M 25,95 L 25,45 L 10,40 L 15,25 L 35,32 L 42,20 L 58,20 L 65,32 L 85,25 L 90,40 L 75,45 L 75,95 Z";
  
  // Контур рукавов для паттерна 'sleeves'
  const leftSleevePath = "M 10,40 L 15,25 L 35,32 L 25,45 Z";
  const rightSleevePath = "M 90,40 L 85,25 L 65,32 L 75,45 Z";

  return (
    <svg 
      viewBox="0 0 100 100" 
      className={`${className} drop-shadow-[0_4px_6px_rgba(0,0,0,0.5)] transition-transform hover:scale-110`}
    >
      <defs>
        <clipPath id={clipId}>
          <path d={jerseyPath} />
        </clipPath>
      </defs>

      {/* Базовый цвет футболки */}
      <rect x="0" y="0" width="100" height="100" fill={fill1} clipPath={`url(#${clipId})`} />

      {/* Паттерны */}
      <g clipPath={`url(#${clipId})`}>
        {actualPattern === 'stripes' && (
          <>
            {[18, 38, 58, 78].map(x => (
              <rect key={x} x={x} y="0" width="8" height="100" fill={fill2} />
            ))}
          </>
        )}
        {actualPattern === 'halves' && (
          <rect x="50" y="0" width="50" height="100" fill={fill2} />
        )}
        {actualPattern === 'sleeves' && (
          <>
            <path d={leftSleevePath} fill={fill2} />
            <path d={rightSleevePath} fill={fill2} />
          </>
        )}
      </g>

      {/* Обводка футболки (черная или темно-серая, как на референсе) */}
      <path 
        d={jerseyPath} 
        fill="none" 
        stroke="#1a1a1a"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />

      {/* Линии отделяющие рукава от торса (реглан/классика) */}
      <path d="M 25,45 L 35,32" fill="none" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" />
      <path d="M 75,45 L 65,32" fill="none" stroke="#1a1a1a" strokeWidth="1.5" strokeLinecap="round" />

      {/* Воротник (задняя часть шеи) */}
      <path d="M 42,20 C 50,26 58,20 58,20" fill="none" stroke="#1a1a1a" strokeWidth="2.5" />
      
      {/* Цветная окантовка воротника */}
      <path d="M 42,20 C 50,25 58,20 58,20 Z" fill={fill2 === '#ffffff' ? fill1 : fill2} />
      
      {/* Детализация рукавов (манжеты) */}
      <path d="M 10,40 L 25,45" fill="none" stroke="#1a1a1a" strokeWidth="3" opacity="0.8" />
      <path d="M 90,40 L 75,45" fill="none" stroke="#1a1a1a" strokeWidth="3" opacity="0.8" />
    </svg>
  );
};

const AddIcon = () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>;
const RemoveIcon = () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M20 12H4" /></svg>;
const InfoIcon = () => <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" /></svg>;
const CloseIcon = () => <svg className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" /></svg>;

const FormBars = ({ reverse = false }) => (
  <div className={`flex gap-0.5 items-end h-4 ${reverse ? 'flex-row-reverse' : ''} hidden sm:flex`}>
    <div className="w-1.5 bg-[#00e676] h-full rounded-sm"></div>
    <div className="w-1.5 bg-[#00e676] h-3 rounded-sm"></div>
    <div className="w-1.5 bg-red-500 h-1.5 rounded-sm"></div>
    <div className="w-1.5 bg-[#00e676] h-2.5 rounded-sm"></div>
    <div className="w-1.5 bg-red-500 h-2 rounded-sm"></div>
  </div>
);

function calculateAutomaticPrice(player: Player): number {
  return player.price || 0;
}

const getRuPosition = (pos: string) => {
  switch(pos) {
    case 'G': return 'ВР'; case 'D': return 'ЗЩ'; case 'M': return 'ПЗ'; case 'F': return 'НП'; default: return pos;
  }
};

// НОВЫЕ СТИЛИ КОМАНД
const TEAM_STYLES: Record<string, { primary: string; secondary: string; pattern: string }> = {
  'Arsenal': { primary: '#ef0107', secondary: '#ffffff', pattern: 'sleeves' },
  'Aston Villa': { primary: '#670e36', secondary: '#94bee5', pattern: 'sleeves' },
  'Bournemouth': { primary: '#b91c1c', secondary: '#1a1a1a', pattern: 'stripes' },
  'Brentford': { primary: '#e31b23', secondary: '#ffffff', pattern: 'stripes' },
  'Brighton & Hove Albion': { primary: '#0057b8', secondary: '#ffffff', pattern: 'stripes' },
  'Chelsea': { primary: '#034694', secondary: '#034694', pattern: 'plain' },
  'Coventry City': { primary: '#002b49', secondary: '#002b49', pattern: 'plain' },
  'Crystal Palace': { primary: '#1b458f', secondary: '#eb172b', pattern: 'halves' },
  'Everton': { primary: '#003399', secondary: '#003399', pattern: 'plain' },
  'Fulham': { primary: '#ffffff', secondary: '#1a1a1a', pattern: 'sleeves' },
  'Hull City': { primary: '#de8f38', secondary: '#1a1a1a', pattern: 'stripes' },
  'Ipswich Town': { primary: '#0000ff', secondary: '#ffffff', pattern: 'sleeves' },
  'Leeds United': { primary: '#ffffff', secondary: '#1d4189', pattern: 'plain' },
  'Liverpool FC': { primary: '#c8102e', secondary: '#c8102e', pattern: 'plain' },
  'Manchester City': { primary: '#6cabdd', secondary: '#6cabdd', pattern: 'plain' },
  'Manchester United': { primary: '#da291c', secondary: '#da291c', pattern: 'plain' },
  'Newcastle United': { primary: '#ffffff', secondary: '#1a1a1a', pattern: 'stripes' },
  'Nottingham Forest': { primary: '#dd1021', secondary: '#dd1021', pattern: 'plain' },
  'Sunderland': { primary: '#eb172b', secondary: '#ffffff', pattern: 'stripes' },
  'Tottenham Hotspur': { primary: '#ffffff', secondary: '#132257', pattern: 'plain' }
};

const getJerseyStyle = (player: Player) => {
  if (player.position === 'G') return { primary: '#eab308', secondary: '#ca8a04', pattern: 'plain' };
  
  const teamName = player.teams?.name;
  if (teamName && TEAM_STYLES[teamName]) {
    return TEAM_STYLES[teamName];
  }
  
  switch (player.position) {
    case 'D': return { primary: '#3b82f6', secondary: '#2563eb', pattern: 'plain' };
    case 'M': return { primary: '#059669', secondary: '#047857', pattern: 'plain' };
    case 'F': return { primary: '#dc2626', secondary: '#b91c1c', pattern: 'plain' };
    default: return { primary: '#ffffff', secondary: '#e5e5e5', pattern: 'plain' };
  }
};

export default function SquadPage() {
  const [gameweek, setGameweek] = useState<{id: number, name: string, deadline: string} | null>(null);
  const [fixtures, setFixtures] = useState<Fixture[]>([]);
  const [isDeadlinePassed, setIsDeadlinePassed] = useState(false);
  const [showFixturesModal, setShowFixturesModal] = useState(false);
  
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [userTeamName, setUserTeamName] = useState<string>('Моя команда');
  const [isEditingTeamName, setIsEditingTeamName] = useState(false);
  const [tempTeamName, setTempTeamName] = useState('');
  const [showTeamNameModal, setShowTeamNameModal] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');

  const [players, setPlayers] = useState<Player[]>([]);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  
  const [captainId, setCaptainId] = useState<number | null>(null);
  const [viceCaptainId, setViceCaptainId] = useState<number | null>(null);
  const [savedCaptainId, setSavedCaptainId] = useState<number | null>(null);
  const [savedViceCaptainId, setSavedViceCaptainId] = useState<number | null>(null);

  const [savedPlayerIds, setSavedPlayerIds] = useState<number[]>([]);
  const [selectedPlayerIds, setSelectedPlayerIds] = useState<number[]>([]);
  const [starterIds, setStarterIds] = useState<number[]>([]);
  const [savedStarterIds, setSavedStarterIds] = useState<number[]>([]);
  const [isTransferMode, setIsTransferMode] = useState<boolean>(false);
  const [swapSourceId, setSwapSourceId] = useState<number | null>(null);
  
  const [draggedPlayerId, setDraggedPlayerId] = useState<number | null>(null);
  const [dragOverPlayerId, setDragOverPlayerId] = useState<number | null>(null);

  const [squadView, setSquadView] = useState<'pitch' | 'list'>('pitch');
  const [infoPlayer, setInfoPlayer] = useState<Player | null>(null);
  
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTeamId, setSelectedTeamId] = useState<string>('all');
  const [sortConfig, setSortConfig] = useState<{ key: 'points' | 'price', direction: 'desc' | 'asc' }>({ key: 'points', direction: 'desc' });
  const [minPrice, setMinPrice] = useState<number>(4);
  const [maxPrice, setMaxPrice] = useState<number>(20.0);
  const [activeTab, setActiveTab] = useState<string>('ALL');
  
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const MAX_BUDGET = 100.0;
  const MAX_PLAYERS = 15; 

  const selectedPlayers = selectedPlayerIds
    .map(id => players.find(p => p.id === id))
    .filter((p): p is Player => p !== undefined);

  // Auto-detect formation from explicit starterIds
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

  const topPerformers = useMemo(() => {
    const aplPlayers = players.filter(p => p.teams?.name && TEAM_STYLES[p.teams.name]);
    return [...aplPlayers].sort((a, b) => {
      const pointsB = b.total_points || 0;
      const pointsA = a.total_points || 0;
      if (pointsB !== pointsA) {
        return pointsB - pointsA;
      }
      return calculateAutomaticPrice(b) - calculateAutomaticPrice(a);
    }).slice(0, 5);
  }, [players]);

  const currentBenchIds = useMemo(() => {
    return selectedPlayerIds.filter(id => !starterIds.includes(id));
  }, [selectedPlayerIds, starterIds]);

  const benchPlayers = useMemo(() =>
    currentBenchIds.map(id => players.find(p => p.id === id)).filter((p): p is Player => !!p),
    [currentBenchIds, players]
  );
  
  useEffect(() => {
    async function initData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/auth');
        return;
      }
      setUser(session.user);

      const { data: gwData } = await supabase
        .from('gameweeks')
        .select('*')
        .eq('is_current', true)
        .single();

      if (gwData) {
        setGameweek({ id: gwData.id, name: gwData.name, deadline: gwData.deadline_time });
        setIsDeadlinePassed(new Date() > new Date(gwData.deadline_time));

        const { data: fixData } = await supabase
          .from('fixtures')
          .select(`id, start_time, home_team:teams!home_team_id(name), away_team:teams!away_team_id(name)`)
          .eq('round', gwData.id)
          .order('start_time', { ascending: true });

        if (fixData) {
          setFixtures(fixData.map((f: any) => ({
            id: f.id,
            homeTeam: f.home_team?.name || 'Неизвестно',
            awayTeam: f.away_team?.name || 'Неизвестно',
            kickoff: f.start_time
          })));
        }
      }

      const { data: teamData } = await supabase
        .from('user_teams')
        .select('*')
        .eq('user_id', session.user.id)
        .single();

      if (teamData) {
        if (teamData.team_name) {
          setUserTeamName(teamData.team_name);
          setTempTeamName(teamData.team_name);
        }
        const loadedStarters = teamData.starters || [];
        const loadedBench = teamData.bench || [];
        const allLoaded = [...loadedStarters, ...loadedBench];
        setSavedPlayerIds(allLoaded);
        setSelectedPlayerIds(allLoaded);
        setStarterIds(loadedStarters);
        setSavedStarterIds([...loadedStarters]);

        setCaptainId(teamData.captain_id || null);
        setSavedCaptainId(teamData.captain_id || null);
        setViceCaptainId(teamData.vice_captain_id || null);
        setSavedViceCaptainId(teamData.vice_captain_id || null);
      }

      const { data: teamsData } = await supabase.from('teams').select('id, name, logo_url').order('name');
      setTeams(teamsData || []);
      
      const { data: playersData } = await supabase.from('players').select('*, teams(id, name, logo_url)').order('name');
      setPlayers(playersData || []);
      
      setLoading(false);
    }
    initData();
  }, [router]);

  useEffect(() => { setCurrentPage(1); }, [searchQuery, selectedTeamId, sortConfig, minPrice, maxPrice, activeTab]);

  const handleDragStart = (e: React.DragEvent, playerId: number) => {
    setDraggedPlayerId(playerId);
    e.dataTransfer.effectAllowed = 'move';
  };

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

  const handleDrop = (e: React.DragEvent, targetPlayerId?: number) => {
    e.preventDefault();
    if (!draggedPlayerId || !targetPlayerId || draggedPlayerId === targetPlayerId) {
      setDraggedPlayerId(null);
      return;
    }

    const draggedPlayer = players.find(p => p.id === draggedPlayerId);
    const targetPlayer = players.find(p => p.id === targetPlayerId);
    if (!draggedPlayer || !targetPlayer) return;

    if (!canSwapPlayers(draggedPlayer, targetPlayer)) {
      alert('ВР можно менять только с ВР!');
      setDraggedPlayerId(null);
      return;
    }

    const draggedIsStarter = starterIds.includes(draggedPlayerId);
    const targetIsStarter = starterIds.includes(targetPlayerId);
    if (draggedIsStarter !== targetIsStarter) {
      const benchId = draggedIsStarter ? targetPlayerId : draggedPlayerId;
      const starterId = draggedIsStarter ? draggedPlayerId : targetPlayerId;
      if (!wouldSwapProduceValidLineup(benchId, starterId)) {
        alert('Эта замена нарушает допустимую схему (мин. 3 ЗЩ, 2 ПЗ, 1 НП)!');
        setDraggedPlayerId(null);
        return;
      }
      setStarterIds(prev => prev.map(id =>
        id === draggedPlayerId ? targetPlayerId :
        id === targetPlayerId ? draggedPlayerId : id
      ));
    }

    setSelectedPlayerIds(prevIds => {
      const newIds = [...prevIds];
      const draggedIdx = newIds.indexOf(draggedPlayerId);
      const targetIdx = newIds.indexOf(targetPlayerId);
      if (draggedIdx > -1 && targetIdx > -1) {
        newIds[draggedIdx] = targetPlayerId;
        newIds[targetIdx] = draggedPlayerId;
      }
      return newIds;
    });
    setDraggedPlayerId(null);
  };

  const handleSwapSelect = (benchPlayerId: number) => {
    setSwapSourceId(prev => prev === benchPlayerId ? null : benchPlayerId);
  };

  const handleSwapTarget = (starterPlayerId: number) => {
    if (!swapSourceId) return;
    if (!wouldSwapProduceValidLineup(swapSourceId, starterPlayerId)) {
      alert('Эта замена нарушает допустимую схему (мин. 3 ЗЩ, 2 ПЗ, 1 НП)!');
      setSwapSourceId(null);
      return;
    }
    setStarterIds(prev => prev.map(id => id === starterPlayerId ? swapSourceId : id));
    setSwapSourceId(null);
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
    const playersChanged = JSON.stringify([...selectedPlayerIds].sort()) !== JSON.stringify([...savedPlayerIds].sort());
    const captainChanged = captainId !== savedCaptainId;
    const viceCaptainChanged = viceCaptainId !== savedViceCaptainId;

    return startersChanged || playersChanged || captainChanged || viceCaptainChanged;
  }, [starterIds, savedStarterIds, selectedPlayerIds, savedPlayerIds, captainId, savedCaptainId, viceCaptainId, savedViceCaptainId]);

  const canSave = selectedPlayerIds.length === MAX_PLAYERS && hasUnsavedChanges;

  const handleSaveTeam = () => {
    if (selectedPlayerIds.length !== MAX_PLAYERS) {
      alert(`Нужно собрать полную команду (${MAX_PLAYERS} игроков)!`);
      return;
    }

    let finalCap = captainId;
    let finalVice = viceCaptainId;
    
    if (!finalCap || !starterIds.includes(finalCap)) finalCap = starterIds[0] || null;
    if (!finalVice || !starterIds.includes(finalVice) || finalVice === finalCap) finalVice = starterIds[1] || null;
    
    setCaptainId(finalCap);
    setViceCaptainId(finalVice);

    const benchIds = selectedPlayerIds.filter(id => !starterIds.includes(id));

    if (!userTeamName || userTeamName === 'Моя команда') {
      setNewTeamName(userTeamName);
      setShowTeamNameModal(true);
      return;
    }
    
    saveToDatabase(userTeamName, starterIds, benchIds, finalCap, finalVice);
  };

  const saveToDatabase = async (teamName: string, starters: number[], bench: number[], cap: number | null, vice: number | null) => {
    const combined = [...starters, ...bench];
    const { error } = await supabase
      .from('user_teams')
      .upsert({ 
        user_id: user.id, 
        team_name: teamName,
        starters: starters,
        bench: bench,
        captain_id: cap,
        vice_captain_id: vice,
        budget_spent: currentSpent
      }, { onConflict: 'user_id' }); 

    if (error) {
      alert('Ошибка при сохранении команды: ' + error.message);
    } else {
      setSavedPlayerIds(combined);
      setSavedStarterIds([...starters]);
      setSavedCaptainId(cap);
      setSavedViceCaptainId(vice);
      setUserTeamName(teamName);
      setIsTransferMode(false);
      setSwapSourceId(null);
      setShowTeamNameModal(false);
    }
  };

  const handleUpdateTeamNameDirectly = async () => {
    if (!tempTeamName.trim() || !user) return;
    const { error } = await supabase
      .from('user_teams')
      .update({ team_name: tempTeamName.trim() })
      .eq('user_id', user.id);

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

  const togglePlayerSelection = (player: Player) => {
    if (!isTransferMode || isDeadlinePassed) return;
    if (selectedPlayerIds.includes(player.id)) {
      setSelectedPlayerIds(selectedPlayerIds.filter(id => id !== player.id));
      setStarterIds(prev => prev.filter(id => id !== player.id));
    } else {
      if (currentSpent + calculateAutomaticPrice(player) > MAX_BUDGET) return alert('Недостаточно бюджета!');
      if (selectedPlayerIds.length >= MAX_PLAYERS) return alert('Команда полностью укомплектована!');
      
      const limits = POSITION_LIMITS[player.position];
      const currentCount = selectedPlayers.filter(p => p.position === player.position).length;
      if (limits && currentCount >= limits.max) {
        const posName = getRuPosition(player.position);
        return alert(`Максимум игроков на позиции ${posName} — ${limits.max}.`);
      }

      const MAX_PER_TEAM = 3;
      const playersFromSameTeam = selectedPlayers.filter(p => p.team_id === player.team_id).length;
      if (playersFromSameTeam >= MAX_PER_TEAM) {
        return alert(`Из одного клуба можно взять не более ${MAX_PER_TEAM} игроков!`);
      }

      setSelectedPlayerIds([...selectedPlayerIds, player.id]);
      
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
        }
      }
    }
  };

  const filteredAndSortedPlayers = useMemo(() => {
    let result = players.map(p => ({ ...p, calculatedPrice: calculateAutomaticPrice(p) }));
    if (searchQuery) result = result.filter(p => p.name.toLowerCase().includes(searchQuery.toLowerCase()));
    if (selectedTeamId !== 'all') result = result.filter(p => p.team_id === Number(selectedTeamId));
    if (activeTab !== 'ALL') result = result.filter(p => p.position === activeTab);
    result = result.filter(p => p.calculatedPrice >= minPrice && p.calculatedPrice <= maxPrice);
    result.sort((a, b) => {
      let valA = sortConfig.key === 'points' ? (a.total_points || 0) : a.calculatedPrice;
      let valB = sortConfig.key === 'points' ? (b.total_points || 0) : b.calculatedPrice;
      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return a.name.localeCompare(b.name);
    });
    return result;
  }, [players, searchQuery, selectedTeamId, activeTab, minPrice, maxPrice, sortConfig]);

  const totalPages = Math.ceil(filteredAndSortedPlayers.length / ITEMS_PER_PAGE);
  const paginatedPlayers = filteredAndSortedPlayers.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const PitchSlot = ({ player, expectedRole, isBench = false }: { player?: Player, expectedRole: string, isBench?: boolean }) => {
    const isCaptain = player?.id === captainId;
    const isViceCaptain = player?.id === viceCaptainId;
    const isSwapTarget = player && !isBench ? isValidSwapTarget(player.id) : false;
    const isSwapSource = player?.id === swapSourceId;

    const handleSlotClick = () => {
      if (swapSourceId && player && !isBench) {
        if (isSwapTarget) {
          handleSwapTarget(player.id);
        } else {
          setSwapSourceId(null);
        }
        return;
      }
      if (swapSourceId) { setSwapSourceId(null); return; }
      if (!isTransferMode) {
        if (player) setInfoPlayer(player);
        return;
      }
      setActiveTab(expectedRole);
      setIsTransferMode(true);
    };

    if (!player) {
      return (
        <div onClick={handleSlotClick} className="flex flex-col items-center justify-center w-20 h-24 opacity-60 hover:opacity-100 transition-opacity cursor-pointer group select-none">
          <div className="w-12 h-12 mb-1 rounded-xl border border-dashed border-white/30 bg-black/30 flex items-center justify-center group-hover:border-[#00e676] group-hover:bg-[#00e676]/10 transition-all">
            <svg className="w-5 h-5 text-white/40 group-hover:text-[#00e676]" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" /></svg>
          </div>
          <div className="text-[10px] text-zinc-400 uppercase tracking-widest">{expectedRole !== '+' ? getRuPosition(expectedRole) : ''}</div>
        </div>
      );
    }
    
    // Получаем стили для конкретного игрока
    const jerseyStyle = player ? getJerseyStyle(player) : { primary: '#fff', secondary: '#eee', pattern: 'plain' };
    const shortName = player ? (player.name.split(' ').pop() || '') : '';
    const priceStr = player ? calculateAutomaticPrice(player).toFixed(1) : '';

    return (
      <div 
        onClick={handleSlotClick} 
        className={`flex flex-col items-center relative w-20 group select-none transition-all duration-200
          cursor-pointer
          ${isBench ? 'opacity-90' : ''} 
          ${isSwapTarget ? 'scale-110 z-50' : ''}
          ${isSwapSource ? 'ring-2 ring-[#00e676] rounded-xl' : ''}
        `}
      >
        {isTransferMode && !isDeadlinePassed && (
          <button onClick={(e) => { e.stopPropagation(); togglePlayerSelection(player); }} className="absolute -top-2 -right-2 bg-red-500/90 hover:bg-red-500 text-white rounded-full p-1 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-30"><RemoveIcon /></button>
        )}
        
        <button 
          onClick={(e) => { e.stopPropagation(); setInfoPlayer(player); }} 
          className="absolute -top-2 -left-2 bg-blue-500/90 hover:bg-blue-500 text-white rounded-full w-5 h-5 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-lg z-30 text-[10px] font-black"
          title="Информация"
        >
          i
        </button>

        {isSwapTarget && (
          <div className="absolute inset-0 -inset-x-1 -inset-y-1 rounded-xl border-2 border-[#00e676] bg-[#00e676]/10 z-0 animate-pulse pointer-events-none" />
        )}

        {/* НОВЫЙ ВЫЗОВ ДЖЕРСИ */}
        <JerseyIcon 
          primary={jerseyStyle.primary}
          secondary={jerseyStyle.secondary}
          pattern={jerseyStyle.pattern}
          isBench={isBench}
          className="w-14 h-14 z-10 group-hover:scale-110 transition-transform" 
        />
        
        {isCaptain && !isBench && <div className="absolute -top-2.5 left-6 bg-[#00e676] text-black text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-lg z-20 ring-2 ring-black">C</div>}
        {isViceCaptain && !isBench && <div className="absolute -top-2.5 left-6 bg-white text-black text-[10px] font-black w-5 h-5 rounded-full flex items-center justify-center shadow-lg z-20 ring-2 ring-black">V</div>}
        
        <div className="absolute top-7 bg-black/90 backdrop-blur-md text-white text-[10px] font-extrabold px-2 py-0.5 rounded-md border border-white/15 shadow-lg z-20">{priceStr}</div>
        <div className="mt-1 bg-[#12141a]/95 backdrop-blur-md text-white text-xs font-bold w-full text-center py-0.5 rounded-lg truncate px-1 shadow-lg z-10 border border-white/10 group-hover:border-[#00e676]/50">{shortName}</div>
      </div>
    );
  };

  const renderRow = (role: string) => {
    const roleStarters = starterPlayers.filter(p => p.position === role);
    if (roleStarters.length === 0) {
      if (selectedPlayerIds.length < MAX_PLAYERS) {
        return <div className="flex justify-center gap-3 sm:gap-6 w-full z-10"><PitchSlot expectedRole={role} /></div>;
      }
      return <div className="flex justify-center gap-3 sm:gap-6 w-full z-10" />;
    }
    return <div className="flex justify-center gap-3 sm:gap-6 w-full z-10">{roleStarters.map((p, i) => <PitchSlot key={`${role}-${i}`} player={p} expectedRole={role} />)}</div>;
  };

  if (loading) return (
    <div className="min-h-screen bg-transparent flex items-center justify-center">
      <Loader title="Загрузка дашборда" subtitle="Готовим ваше футбольное поле..." size="lg" />
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 flex flex-col items-center pt-6 pb-20 overflow-x-hidden">
      <div className="w-full max-w-7xl px-4 space-y-6">

        {/* --- ПЛАШКА ДЕДЛАЙНА --- */}
        {gameweek && (
          <div className="bg-[#12141a]/80 backdrop-blur-xl p-3.5 rounded-2xl text-center border border-white/[0.06] flex justify-between items-center px-5 w-full shadow-2xl">
            <div className="flex items-center gap-3">
              <span className="w-2 h-2 rounded-full bg-[#00e676] animate-pulse"></span>
              <div className="font-extrabold text-white uppercase text-xs tracking-wider">{gameweek.name}</div>
              <button 
                onClick={() => setShowFixturesModal(true)} 
                className="bg-white/[0.05] hover:bg-white/[0.1] text-zinc-300 hover:text-white text-[10px] uppercase font-extrabold px-3 py-1.5 rounded-xl transition border border-white/[0.08]"
              >
                Расписание
              </button>
            </div>
            {isDeadlinePassed ? (
              <div className="text-red-400 font-extrabold uppercase text-xs bg-red-500/10 border border-red-500/20 px-3 py-1 rounded-xl">Дедлайн прошел</div>
            ) : (
              <div className="text-[#00e676] font-extrabold text-xs uppercase tracking-wide bg-[#00e676]/10 border border-[#00e676]/20 px-3.5 py-1 rounded-xl hidden sm:block">
                Дедлайн: {new Date(gameweek.deadline).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' })} МСК
              </div>
            )}
          </div>
        )}
        
        {/* Шапка команды, переключатели и кнопки управления */}
        <div className="bg-[#12141a]/80 backdrop-blur-xl p-5 rounded-2xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-2xl relative z-20 border border-white/[0.06]">
          <div className="w-full sm:w-auto">
            <span className="text-[10px] font-black uppercase text-zinc-500 tracking-wider">Моя команда</span>
            
            {!isEditingTeamName ? (
              <div className="flex items-center gap-3 mt-1">
                <h1 className="text-xl sm:text-2xl font-black text-white tracking-wide uppercase">{userTeamName}</h1>
                <button 
                  onClick={() => { setTempTeamName(userTeamName); setIsEditingTeamName(true); }}
                  className="text-zinc-400 hover:text-[#00e676] bg-white/[0.05] border border-white/[0.08] p-1.5 rounded-xl transition"
                  title="Изменить название"
                >
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                  </svg>
                </button>
              </div>
            ) : (
              <div className="flex items-center gap-2 mt-2">
                <input 
                  type="text" 
                  value={tempTeamName} 
                  onChange={(e) => setTempTeamName(e.target.value)}
                  className="bg-[#060709] border border-white/[0.1] text-white px-3.5 py-2 rounded-xl text-xs font-bold outline-none focus:border-[#00e676] transition shadow-inner"
                  autoFocus
                />
                <button 
                  onClick={handleUpdateTeamNameDirectly}
                  className="bg-[#00e676] text-black px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-[#00c853] transition"
                >
                  ОК
                </button>
                <button 
                  onClick={() => setIsEditingTeamName(false)}
                  className="bg-white/[0.05] text-zinc-400 px-3 py-2 rounded-xl text-xs font-black uppercase tracking-wider hover:bg-[#00c853] transition border border-white/[0.08]"
                >
                  Отмена
                </button>
              </div>
            )}
            
            <div className="flex gap-2 mt-3 bg-[#060709] p-1 rounded-xl border border-white/[0.06] w-fit">
              <button onClick={() => setSquadView('pitch')} className={`text-xs px-3.5 py-1.5 rounded-lg font-extrabold tracking-wider transition ${squadView === 'pitch' ? 'bg-[#00e676] text-black shadow-[0_0_15px_rgba(0,230,118,0.25)]' : 'text-zinc-400 hover:text-white'}`}>РАССТАНОВКА</button>
              <button onClick={() => setSquadView('list')} className={`text-xs px-3.5 py-1.5 rounded-lg font-extrabold tracking-wider transition ${squadView === 'list' ? 'bg-[#00e676] text-black shadow-[0_0_15px_rgba(0,230,118,0.25)]' : 'text-zinc-400 hover:text-white'}`}>СПИСКОМ</button>
            </div>
          </div>

          <div className="flex items-center gap-3 flex-wrap">
            {isTransferMode && !isDeadlinePassed && (
              <button onClick={() => { setSelectedPlayerIds([]); setStarterIds([]); setSwapSourceId(null); }} className="text-zinc-400 hover:text-white transition text-xs font-bold border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 rounded-xl">
                Очистить поле
              </button>
            )}

            {isTransferMode || hasUnsavedChanges ? (
              <div className="flex gap-2">
                <button onClick={handleSaveTeam} disabled={!canSave || isDeadlinePassed} className={`py-2.5 px-5 rounded-xl text-xs font-black uppercase tracking-wider transition shadow-lg ${(canSave && !isDeadlinePassed) ? 'bg-[#00e676] text-black hover:bg-[#00c853] shadow-[0_0_20px_rgba(0,230,118,0.25)]' : 'bg-white/[0.05] text-zinc-500 cursor-not-allowed border border-white/[0.04]'}`}>Сохранить</button>
                <button onClick={() => { setSelectedPlayerIds([...savedPlayerIds]); setStarterIds([...savedStarterIds]); setCaptainId(savedCaptainId); setViceCaptainId(savedViceCaptainId); setIsTransferMode(false); setSwapSourceId(null); }} className="py-2.5 px-4 rounded-xl text-xs font-black uppercase tracking-wider border border-white/[0.08] text-zinc-300 hover:bg-white/[0.05] transition">
                  {hasUnsavedChanges ? 'Отменить' : 'Выйти'}
                </button>
              </div>
            ) : (
              <button onClick={() => !isDeadlinePassed && setIsTransferMode(true)} disabled={isDeadlinePassed} className={`py-2.5 px-6 rounded-xl text-xs font-black uppercase tracking-wider transition shadow-lg ${isDeadlinePassed ? 'border border-white/[0.06] text-zinc-600 cursor-not-allowed' : 'bg-white/[0.05] border border-[#00e676]/40 text-[#00e676] hover:bg-[#00e676] hover:text-black hover:shadow-[0_0_20px_rgba(0,230,118,0.25)]'}`}>Трансферы</button>
            )}
          </div>
        </div>

        {/* --- ГЛАВНЫЙ СЕТКА-КОНТЕЙНЕР --- */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          
          <div className="lg:col-span-7 space-y-6 w-full">
            
            {squadView === 'pitch' && (
              <div className="relative w-full bg-gradient-to-b from-[#0a2614]/60 via-[#0d331b]/60 to-[#0a2614]/60 backdrop-blur-md rounded-2xl border border-[#00e676]/25 shadow-[0_0_35px_rgba(0,230,118,0.1)] py-4 px-6 overflow-hidden">
                <div className="absolute inset-0 pointer-events-none opacity-20">
                  <svg className="w-full h-full" viewBox="0 0 800 550" fill="none" xmlns="http://www.w3.org/2000/svg">
                    <rect x="300" y="10" width="200" height="25" stroke="#00e676" strokeWidth="3" strokeOpacity="0.5" fill="rgba(0,230,118,0.05)" />
                    <rect x="200" y="35" width="400" height="110" stroke="#00e676" strokeWidth="3" strokeOpacity="0.4" />
                    <rect x="320" y="35" width="160" height="40" stroke="#00e676" strokeWidth="3" strokeOpacity="0.4" />
                    <path d="M 340 145 A 50 50 0 0 0 460 145" stroke="#00e676" strokeWidth="3" strokeOpacity="0.4" fill="none" />
                    <circle cx="400" cy="100" r="4" fill="#00e676" fillOpacity="0.6" />
                    <line x1="50" y1="520" x2="750" y2="520" stroke="#00e676" strokeWidth="3" strokeOpacity="0.3" strokeDasharray="8 8" />
                    <circle cx="400" cy="520" r="70" stroke="#00e676" strokeWidth="3" strokeOpacity="0.3" />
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
                    {formationStr || '—'}
                  </div>
                </div>
              </div>
            )}

            {squadView === 'list' && (
              <div className="bg-[#12141a]/80 backdrop-blur-xl w-full p-5 rounded-2xl border border-white/[0.06] shadow-2xl">
                <div className="text-xs text-zinc-500 mb-3 font-extrabold uppercase tracking-widest">Основа</div>
                <div className="flex flex-col gap-2 mb-4">
                  {['G', 'D', 'M', 'F'].flatMap(role => {
                    return starterPlayers.filter(p => p.position === role).map(p => (
                      <div key={p.id} className="flex justify-between items-center bg-[#060709] p-3 rounded-xl border border-white/[0.04] text-sm">
                        <div className="flex items-center gap-3">
                          <span className="text-zinc-500 font-black text-xs w-7 bg-white/[0.03] py-1 text-center rounded-lg">{getRuPosition(p.position)}</span> 
                          <button onClick={() => setInfoPlayer(p)} className="w-6 h-6 flex items-center justify-center text-blue-400 bg-blue-500/10 rounded-lg text-xs font-black shrink-0 hover:bg-blue-500/20 transition">
                            <InfoIcon />
                          </button>
                          {p.teams?.logo_url && <img src={p.teams.logo_url} alt={p.teams.name} className="w-4 h-4 object-contain shrink-0" />}
                          <span className="font-bold text-white">{p.name}</span>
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

            <div className="bg-[#12141a]/80 backdrop-blur-xl w-full p-5 flex flex-col sm:flex-row justify-between items-center gap-6 border border-white/[0.06] rounded-2xl shadow-2xl relative">
              <div className="flex-1 w-full">
                <div className="flex items-center gap-3 mb-3">
                  <div className="text-[10px] font-black text-zinc-400 uppercase tracking-widest">Скамейка запасных</div>
                  <div className="bg-[#00e676]/10 border border-[#00e676]/25 text-[#00e676] text-[10px] font-black px-2.5 py-0.5 rounded-lg shadow-sm">x0.5 очков</div>
                  {swapSourceId && <div className="bg-blue-500/10 border border-blue-500/25 text-blue-400 text-[10px] font-black px-2.5 py-0.5 rounded-lg shadow-sm animate-pulse">Выберите игрока на поле для замены</div>}
                </div>
                <div className="flex gap-3">
                  {benchPlayers.map((bp, idx) => (
                    <div key={`bench-${bp.id}`} className="relative flex flex-col items-center">
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 w-4 h-4 bg-zinc-900 border border-white/20 rounded-full flex items-center justify-center text-[9px] font-black text-white z-10 shadow pointer-events-none">{idx + 1}</div>
                      <PitchSlot player={bp} expectedRole={bp.position} isBench={true} />
                      {!isDeadlinePassed && (
                        <button
                          onClick={(e) => { e.stopPropagation(); handleSwapSelect(bp.id); }}
                          className={`mt-1.5 w-7 h-7 flex items-center justify-center rounded-full text-sm font-black transition-all ${
                            swapSourceId === bp.id
                              ? 'bg-[#00e676] text-black shadow-[0_0_12px_rgba(0,230,118,0.5)] scale-110'
                              : 'bg-white/[0.08] text-zinc-400 hover:bg-[#00e676]/20 hover:text-[#00e676] border border-white/10'
                          }`}
                          title="Заменить"
                        >
                          ↑
                        </button>
                      )}
                      <div className="text-[9px] font-bold text-zinc-500 mt-0.5">{getRuPosition(bp.position)}</div>
                    </div>
                  ))}
                  {Array.from({ length: Math.max(0, 4 - benchPlayers.length) }).map((_, i) => (
                    <div key={`bench-empty-${i}`} className="relative">
                      <PitchSlot expectedRole="+" isBench={true} />
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-6 border-t sm:border-t-0 sm:border-l border-white/[0.06] pt-4 sm:pt-0 sm:pl-6 w-full sm:w-auto justify-around">
                <div><span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block mb-1">Стоимость</span><span className="text-2xl font-black text-white tracking-tight">{currentSpent.toFixed(1)}</span></div>
                <div className="w-[1px] h-10 bg-white/[0.06]" />
                <div><span className="text-[10px] font-black text-zinc-500 uppercase tracking-widest block mb-1">Баланс</span><span className="text-2xl font-black text-[#00e676] tracking-tight">{remainingBudget.toFixed(1)}</span></div>
              </div>
            </div>

          </div>

          <div className="lg:col-span-5 w-full">
            {isTransferMode ? (
              <div id="player-market" className="bg-[#12141a]/90 backdrop-blur-xl p-4 rounded-2xl border border-white/[0.08] shadow-2xl space-y-4 animate-fade-in sticky top-6">
                <div className="flex justify-between items-center border-b border-white/[0.06] pb-3">
                  <h3 className="text-sm font-black uppercase tracking-wider text-white">Рынок игроков</h3>
                  <button onClick={() => setIsTransferMode(false)} className="text-zinc-400 hover:text-white"><CloseIcon /></button>
                </div>

                <div className="space-y-3">
                  <input type="text" placeholder="Поиск игрока..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className="w-full bg-[#060709] text-white rounded-xl py-2 px-3 text-xs font-bold border border-white/[0.06] focus:outline-none focus:border-[#00e676]" />
                  
                  <div className="flex gap-2">
                    <select value={selectedTeamId} onChange={(e) => setSelectedTeamId(e.target.value)} className="bg-[#060709] text-white py-2 px-3 rounded-xl border border-white/[0.06] outline-none text-xs font-bold flex-1">
                      <option value="all">Все клубы</option>
                      {teams.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>

                  <div className="flex gap-2 border-b border-white/[0.06] pb-2 font-black text-[11px] uppercase overflow-x-auto">
                    {POSITION_TABS.map(tab => (
                      <button key={tab.id} onClick={() => setActiveTab(tab.id)} className={`px-2.5 py-1 rounded-lg transition whitespace-nowrap ${activeTab === tab.id ? 'bg-[#00e676] text-black' : 'text-zinc-400 hover:text-white bg-white/[0.03]'}`}>{tab.label}</button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-col gap-2 max-h-[420px] overflow-y-auto pr-1">
                  {paginatedPlayers.length > 0 ? paginatedPlayers.map(player => {
                    const isSelected = selectedPlayerIds.includes(player.id);
                    return (
                      <div key={player.id} className="flex items-center justify-between bg-[#060709] p-2.5 rounded-xl border border-white/[0.04] hover:border-white/10 transition">
                        <div className="flex items-center gap-2.5">
                          <button onClick={() => setInfoPlayer(player)} className="w-6 h-6 flex items-center justify-center text-blue-400 bg-blue-500/10 rounded-lg text-xs font-black"><InfoIcon /></button>
                          <div>
                            <div className="font-extrabold text-white text-xs">{player.name}</div>
                            <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                              <span className="font-bold text-zinc-300 bg-white/[0.05] px-1.5 py-0.2 rounded">{getRuPosition(player.position)}</span>
                              {player.teams?.logo_url && <img src={player.teams.logo_url} alt={player.teams?.name} className="w-3.5 h-3.5 object-contain shrink-0" />}
                              <span>{player.teams?.name}</span>
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-[#00e676] font-black text-xs">{player.calculatedPrice.toFixed(1)}</span>
                          <button disabled={isDeadlinePassed} onClick={() => togglePlayerSelection(player)} className={`w-7 h-7 flex items-center justify-center rounded-lg transition ${isDeadlinePassed ? 'opacity-50 bg-zinc-800 text-zinc-500' : isSelected ? 'bg-red-500/10 text-red-400 hover:bg-red-500 hover:text-white' : 'bg-[#00e676]/10 text-[#00e676] hover:bg-[#00e676] hover:text-black'}`}>
                            {isSelected ? <RemoveIcon /> : <AddIcon />}
                          </button>
                        </div>
                      </div>
                    );
                  }) : <div className="text-center py-8 text-zinc-500 text-xs uppercase font-bold">Игроки не найдены</div>}
                </div>

                {totalPages > 1 && (
                  <div className="flex justify-between items-center pt-2 text-xs font-bold text-zinc-400">
                    <button onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1} className="px-3 py-1 bg-black rounded-lg disabled:opacity-30">Назад</button>
                    <span>{currentPage} / {totalPages}</span>
                    <button onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages} className="px-3 py-1 bg-black rounded-lg disabled:opacity-30">Вперед</button>
                  </div>
                )}
              </div>
            ) : (
              <div className="bg-[#12141a]/80 backdrop-blur-xl p-5 rounded-2xl border border-white/[0.06] shadow-2xl space-y-4">
                <div className="flex justify-between items-center border-b border-white/[0.06] pb-3">
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-wider text-white">Топ игроков тура</h3>
                    <p className="text-[10px] text-zinc-400 mt-0.5">Лидеры по очкам и стоимости</p>
                  </div>
                  <span className="text-xl">🔥</span>
                </div>

                <div className="flex flex-col gap-2.5">
                  {topPerformers.map((player, idx) => (
                    <div key={player.id} className="flex items-center justify-between bg-[#060709] p-3 rounded-xl border border-white/[0.04] hover:border-white/10 transition">
                      <div className="flex items-center gap-3">
                        <span className="text-zinc-500 font-black text-xs w-5 text-center">{idx + 1}</span>
                        <button onClick={() => setInfoPlayer(player)} className="w-6 h-6 flex items-center justify-center text-blue-400 bg-blue-500/10 rounded-lg text-xs font-black shrink-0 hover:bg-blue-500/20 transition">
                          <InfoIcon />
                        </button>
                        <PlayerAvatar id={player.id} name={player.name} className="w-8 h-8 rounded-lg shrink-0" />
                        <div>
                          <div className="font-extrabold text-white text-xs">{player.name}</div>
                          <div className="text-[10px] text-zinc-400 flex items-center gap-1.5 mt-0.5">
                            <span className="font-bold text-zinc-300 bg-white/[0.05] px-1.5 py-0.2 rounded">{getRuPosition(player.position)}</span>
                            {player.teams?.logo_url && <img src={player.teams.logo_url} alt={player.teams?.name} className="w-3.5 h-3.5 object-contain shrink-0" />}
                            <span>{player.teams?.name}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-[#00e676] font-black text-xs">{player.total_points || 0} очков</div>
                        <div className="text-[10px] text-zinc-400 mt-0.5">{calculateAutomaticPrice(player).toFixed(1)}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

        </div>
      </div>

      {/* --- НОВАЯ КАРТОЧКА ИГРОКА ПО ЦЕНТРУ (ЗАМЕНЯЕТ ШТОРКУ) --- */}
      {infoPlayer && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in overflow-y-auto">
          <div className="relative w-full max-w-md flex flex-col gap-4 my-auto">
            
            {/* Наша новая карточка */}
            <PlayerCard 
              player={{
                firstName: infoPlayer.name.split(' ')[0] || '',
                lastName: infoPlayer.name.split(' ').slice(1).join(' ') || '',
                team: infoPlayer.teams?.name || 'Клуб не указан',
                jerseyNumber: String(infoPlayer.jersey_number || '10'),
                
                imageUrl: `/players/${infoPlayer.id}.png`,
                
                points: infoPlayer.total_points || 0,
                games: 0, // Заглушка, позже прикрутим из API
                wins: 0,  // Заглушка, позже прикрутим из API
                recentMatches: [
                  { id: '1', opponent: 'Матч 1', result: 'D', score: '-:-', goals: 0, assists: 0 },
                  { id: '2', opponent: 'Матч 2', result: 'D', score: '-:-', goals: 0, assists: 0 },
                  { id: '3', opponent: 'Матч 3', result: 'D', score: '-:-', goals: 0, assists: 0 }
                ]
              }}
              onClose={() => setInfoPlayer(null)}
            />

            {/* Блок с кнопками (Трансферы / Капитанство), которые раньше были внизу шторки */}
            <div className="bg-[#12141a] p-4 rounded-3xl border border-white/[0.08] shadow-2xl shrink-0">
              {isTransferMode ? (
                <button 
                  disabled={isDeadlinePassed}
                  onClick={() => { togglePlayerSelection(infoPlayer); setInfoPlayer(null); }}
                  className={`w-full py-3.5 rounded-xl font-black text-xs uppercase tracking-wider transition shadow-lg ${isDeadlinePassed ? 'opacity-50 cursor-not-allowed bg-zinc-800 text-zinc-500' : selectedPlayerIds.includes(infoPlayer.id) ? 'bg-red-500/10 text-red-400 border border-red-500/30 hover:bg-red-500 hover:text-white' : 'bg-[#00e676] text-black hover:bg-[#00c853] shadow-[0_0_20px_rgba(0,230,118,0.25)]'}`}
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
                  <div className="text-center text-zinc-500 text-[10px] uppercase font-black tracking-widest pt-1">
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
              <button onClick={() => { let finalCap = captainId; let finalVice = viceCaptainId; if (!finalCap || !starterIds.includes(finalCap)) finalCap = starterIds[0] || null; if (!finalVice || !starterIds.includes(finalVice) || finalVice === finalCap) finalVice = starterIds[1] || null; saveToDatabase(newTeamName, starterIds, selectedPlayerIds.filter(id => !starterIds.includes(id)), finalCap, finalVice); }} disabled={!newTeamName.trim()} className="flex-1 py-3.5 font-black text-xs uppercase tracking-wider rounded-xl bg-[#00e676] text-black hover:bg-[#00c853] transition disabled:opacity-50 shadow-[0_0_20px_rgba(0,230,118,0.25)]">Сохранить</button>
            </div>
          </div>
        </div>
      )}

      {/* --- МОДАЛКА РАСПИСАНИЯ --- */}
      {showFixturesModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md animate-fade-in px-4">
          <div className="bg-[#12141a] w-full max-w-3xl max-h-[85vh] overflow-y-auto rounded-3xl border border-white/[0.08] shadow-2xl p-5 sm:p-6 space-y-4">
            <div className="flex justify-between items-center sticky top-0 bg-[#12141a] z-10 pb-3 border-b border-white/[0.06]">
              <div>
                <h2 className="text-2xl font-black text-white tracking-wide">Матчи – {gameweek?.name}</h2>
                <div className="text-xs text-zinc-400 mt-1 font-bold flex items-center gap-2">
                  <div className="w-4 h-4 bg-white rounded-full flex items-center justify-center text-black text-[10px] font-black">Р</div>
                  Россия
                </div>
              </div>
              <button onClick={() => setShowFixturesModal(false)} className="text-zinc-400 hover:text-white bg-white/[0.05] border border-white/[0.08] rounded-full p-2 transition"><CloseIcon/></button>
            </div>
            
            <div className="flex flex-col gap-3">
              {fixtures.length > 0 ? fixtures.map(fixture => {
                const dateObj = new Date(fixture.kickoff);
                const dateStr = dateObj.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'Europe/Moscow' });
                const timeStr = dateObj.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });

                return (
                  <div key={fixture.id} className="bg-[#060709] rounded-2xl border border-white/[0.06] p-4 flex flex-col items-center relative hover:border-white/15 transition-colors">
                    <div className="text-[10px] text-zinc-500 mb-3 uppercase tracking-widest font-black">Россия. {dateStr}</div>
                    
                    <div className="flex w-full items-center justify-center">
                      <div className="flex items-center justify-end gap-3 flex-1">
                        <span className="font-extrabold text-white text-sm sm:text-base text-right">{fixture.homeTeam}</span>
                        <FormBars reverse={false} />
                      </div>
                      
                      <div className="mx-4 sm:mx-6 shrink-0 bg-[#12141a] text-white text-xs font-black px-3.5 py-2 rounded-xl border border-white/[0.08] shadow-xl">
                        {timeStr}
                      </div>
                      
                      <div className="flex items-center justify-start gap-3 flex-1">
                        <FormBars reverse={true} />
                        <span className="font-extrabold text-white text-sm sm:text-base text-left">{fixture.awayTeam}</span>
                      </div>
                    </div>
                  </div>
                );
              }) : (
                <div className="text-center py-12 bg-[#060709] rounded-2xl border border-white/[0.06] text-zinc-500 text-xs font-bold uppercase tracking-wider">
                  Расписание для этого тура еще не сформировано или номер тура не совпадает.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
      
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        @keyframes slideLeft { from { transform: translateX(100%); } to { transform: translateX(0); } }
        .animate-fade-in { animation: fadeIn 0.2s ease-out forwards; }
        .animate-slide-left { animation: slideLeft 0.3s ease-out forwards; }
      `}} />
    </div>
  );
}