'use client';

import { useEffect, useState, Suspense } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';
import Loader from '@/components/ui/loader'; 
import { LeaderboardPodium, type LeaderboardRanking as LeaderboardPodiumRanking } from '@/components/ui/leaderboard-podium';
import { LeaderboardRankings, type LeaderboardRankingItem } from '@/components/ui/leaderboard-rankings';
import Rays from "@/components/ui/light-rays"; // Добавили для красивого фона заглушки

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface TeamRank {
  user_id: string;
  team_name: string; // Сюда теперь будем писать никнейм
  total_points: number;
  avatar_url?: string | null;
}

interface League {
  id: string;
  name: string;
  code: string;
  owner_id: string;
}

function LeaguesPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'global' | 'private'>('global');
  const [rankingLeague, setRankingLeague] = useState<'epl' | 'ucl'>('epl');

  useEffect(() => {
    const requestedLeague = searchParams.get('league');
    if (requestedLeague === 'epl' || requestedLeague === 'ucl') {
      setRankingLeague(requestedLeague);
    }
  }, [searchParams]);
  const [globalLeaderboard, setGlobalLeaderboard] = useState<TeamRank[]>([]);

  // Состояния для приватных лиг
  const [myLeagues, setMyLeagues] = useState<League[]>([]);
  const [selectedLeague, setSelectedLeague] = useState<League | null>(null);
  const [leagueLeaderboard, setLeagueLeaderboard] = useState<TeamRank[]>([]);

  // Модальные окна
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);
  const [newLeagueName, setNewLeagueName] = useState('');
  const [joinCode, setJoinCode] = useState('');

  // Динамический фон в зависимости от выбранного турнира
  const backgroundImage = rankingLeague === 'ucl' ? "url('/ucl-bg-squad.png')" : "url('/wallpaper-rating-epl.png')";

  useEffect(() => {
    async function initData() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        router.push('/auth');
        return;
      }
      setUser(session.user);

      // Загрузка глобального топа (топ 100)
      const { data: globalData } = await supabase
        .from('user_teams')
        .select('user_id, total_points')
        .eq('league', rankingLeague)
        .order('total_points', { ascending: false })
        .limit(100);

      // Подгружаем аватары и НИКНЕЙМЫ из правильной таблицы profiles
      let profileMap: Record<string, { avatar_url?: string, nickname?: string }> = {};
      if (globalData && globalData.length > 0) {
        const uids = globalData.map((t: any) => t.user_id);
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, avatar_url, nickname')
          .in('id', uids);
        if (profiles) {
          profiles.forEach((p: any) => { 
            profileMap[p.id] = { avatar_url: p.avatar_url, nickname: p.nickname }; 
          });
        }
      }

      setGlobalLeaderboard((globalData || []).map((t: any) => ({ 
        user_id: t.user_id,
        team_name: profileMap[t.user_id]?.nickname || 'Менеджер', // Используем никнейм вместо названия команды
        total_points: t.total_points || 0,
        avatar_url: profileMap[t.user_id]?.avatar_url || null 
      })));

      // Загрузка приватных лиг пользователя
      await loadMyLeagues(session.user.id);
      setLoading(false);
    }
    initData();
  }, [router, rankingLeague]);

  const loadMyLeagues = async (userId: string) => {
    const { data } = await supabase
      .from('league_members')
      .select('leagues (id, name, code, owner_id)')
      .eq('user_id', userId);

    if (data) {
      setMyLeagues(data.map(d => d.leagues as unknown as League).filter(Boolean));
    }
  };

  const loadLeagueLeaderboard = async (leagueId: string) => {
    const { data: members, error: memberError } = await supabase
      .from('league_members')
      .select('user_id')
      .eq('league_id', leagueId);

    if (memberError || !members || members.length === 0) {
      setLeagueLeaderboard([]);
      return;
    }

    const userIds = members.map(m => m.user_id);

    const { data: teamsData } = await supabase
      .from('user_teams')
      .select('user_id, total_points')
      .in('user_id', userIds);

    if (teamsData) {
      const uids = teamsData.map((t: any) => t.user_id);
      let profileMap: Record<string, { avatar_url?: string, nickname?: string }> = {};
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, avatar_url, nickname')
        .in('id', uids);
      if (profiles) {
        profiles.forEach((p: any) => { 
          profileMap[p.id] = { avatar_url: p.avatar_url, nickname: p.nickname }; 
        });
      }

      const formatted = teamsData.map((t: any) => ({
        user_id: t.user_id,
        team_name: profileMap[t.user_id]?.nickname || 'Менеджер', // Используем никнейм
        total_points: t.total_points || 0,
        avatar_url: profileMap[t.user_id]?.avatar_url || null,
      })).sort((a: any, b: any) => b.total_points - a.total_points);

      setLeagueLeaderboard(formatted);
    }
  };

  const handleCreateLeague = async () => {
    if (!newLeagueName.trim()) return;

    const code = Math.random().toString(36).substring(2, 8).toUpperCase();

    const { data: league, error: leagueError } = await supabase
      .from('leagues')
      .insert({ name: newLeagueName, code, owner_id: user.id })
      .select()
      .single();

    if (leagueError) return alert('Ошибка создания лиги: ' + leagueError.message);

    await supabase.from('league_members').insert({ league_id: league.id, user_id: user.id });

    setShowCreateModal(false);
    setNewLeagueName('');
    loadMyLeagues(user.id);
  };

  const handleJoinLeague = async () => {
    if (!joinCode.trim()) return;

    const { data: league, error: findError } = await supabase
      .from('leagues')
      .select('*')
      .eq('code', joinCode.trim().toUpperCase())
      .single();

    if (findError || !league) return alert('Лига с таким кодом не найдена!');

    const { error: joinError } = await supabase
      .from('league_members')
      .insert({ league_id: league.id, user_id: user.id });

    if (joinError) {
      if (joinError.code === '23505') alert('Вы уже состоите в этой лиге!');
      else alert('Ошибка при вступлении: ' + joinError.message);
    } else {
      setShowJoinModal(false);
      setJoinCode('');
      loadMyLeagues(user.id);
    }
  };

  const handleLeaveOrDeleteLeague = async () => {
    if (!selectedLeague || !user) return;

    const isOwner = selectedLeague.owner_id === user.id;
    const confirmMessage = isOwner
      ? `Вы создатель этой лиги. Удалить лигу "${selectedLeague.name}" насовсем для всех участников?`
      : `Вы уверены, что хотите навсегда выйти из лиги "${selectedLeague.name}"?`;

    if (!confirm(confirmMessage)) return;

    if (isOwner) {
      await supabase.from('league_members').delete().eq('league_id', selectedLeague.id);
      const { error } = await supabase.from('leagues').delete().eq('id', selectedLeague.id);

      if (error) {
        alert('Ошибка при удалении лиги: ' + error.message);
        return;
      }
    } else {
      const { error } = await supabase
        .from('league_members')
        .delete()
        .eq('league_id', selectedLeague.id)
        .eq('user_id', user.id);

      if (error) {
        alert('Ошибка при выходе из лиги: ' + error.message);
        return;
      }
    }

    setSelectedLeague(null);
    await loadMyLeagues(user.id);
  };

  const renderLeaderboardCard = (title: string, data: TeamRank[]) => {
    if (data.length === 0) {
      return (
        <div className="text-center py-12 bg-[#12141a]/85 backdrop-blur-2xl rounded-2xl border border-white/[0.06] text-zinc-500 text-xs font-bold uppercase tracking-wider shadow-2xl">
          Пока нет участников
        </div>
      );
    }

    // Подготовка топ-3 участников для подиума
    const podiumRankings: LeaderboardPodiumRanking[] = data.slice(0, 3).map((team, idx) => ({
      userId: team.user_id,
      userName: team.team_name,
      rank: idx + 1,
      value: team.total_points,
      avatarUrl: team.avatar_url || undefined,
    }));

    // Все остальные участники для списка
    const listRankings: LeaderboardRankingItem[] = data.map((team, idx) => ({
      userId: team.user_id,
      userName: team.team_name,
      rank: idx + 1,
      value: team.total_points,
      avatarUrl: team.avatar_url || undefined,
    }));

    return (
      <div className="bg-[#12141a]/85 backdrop-blur-2xl rounded-2xl border border-white/[0.06] p-6 shadow-2xl space-y-6">
        <div className="flex items-center justify-between border-b border-white/[0.06] pb-4">
          <h3 className="text-lg font-black text-white uppercase tracking-wider">{title}</h3>
          <span className="text-xs text-zinc-400 font-bold">{data.length} участников</span>
        </div>

        {podiumRankings.length > 0 && (
          <div className="py-2">
            <LeaderboardPodium rankings={podiumRankings} />
          </div>
        )}

        <LeaderboardRankings 
          rankings={listRankings} 
          currentUserId={user?.id}
          showPagination={data.length > 10}
          defaultPageSize={10}
        />
      </div>
    );
  };

  if (loading) return (
    <div className="min-h-screen bg-transparent flex items-center justify-center relative overflow-hidden">
      {/* ФОНОВАЯ КАРТИНКА ПРИ ЗАГРУЗКЕ */}
      <div className="fixed inset-0 bg-cover pointer-events-none z-0" style={{ backgroundImage: backgroundImage, backgroundPosition: 'center 15%' }} />
      <div className="fixed inset-0 bg-black/65 pointer-events-none z-0" />
      <div className="relative z-10">
        <Loader title="Турнирные таблицы" subtitle="Подсчитываем очки участников..." size="lg" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 flex flex-col items-center pt-6 pb-20 px-4 relative overflow-hidden">

      {/* ФОНОВАЯ КАРТИНКА РЕЙТИНГА */}
      <div 
        className="fixed inset-0 bg-cover pointer-events-none z-0 transition-all duration-500 ease-in-out"
        style={{ 
          backgroundImage: backgroundImage,
          backgroundPosition: 'center 15%' 
        }}
      />
      {/* Затемнение фона для хорошей читаемости текста и карточек */}
      <div className="fixed inset-0 bg-black/65 pointer-events-none z-0" />

      <div className="w-full max-w-4xl space-y-6 relative z-10">

        {/* Шапка и вкладки */}
        <div className="bg-[#12141a]/85 backdrop-blur-2xl p-5 rounded-2xl shadow-2xl border border-white/[0.06]">
          <h1 className="text-xl font-black text-white uppercase tracking-wide mb-4">Таблица лидеров</h1>
          <div className="flex gap-6 border-b border-white/[0.06] pb-2 font-black text-xs tracking-wider uppercase">
            <button onClick={() => { setActiveTab('global'); setSelectedLeague(null); }} className={`pb-2 transition ${activeTab === 'global' ? 'text-[#00e676] border-b-2 border-[#00e676]' : 'text-zinc-500 hover:text-zinc-300'}`}>Глобальная лига</button>
            <button onClick={() => setActiveTab('private')} className={`pb-2 transition ${activeTab === 'private' ? 'text-[#00e676] border-b-2 border-[#00e676]' : 'text-zinc-500 hover:text-zinc-300'}`}>Приватные лиги</button>
          </div>
          <div className="mt-4 flex gap-2">
            {(['epl', 'ucl'] as const).map(league => (
              <button
                key={league}
                onClick={() => setRankingLeague(league)}
                className={`px-3 py-2 rounded-xl text-[10px] font-black uppercase tracking-wider transition ${rankingLeague === league ? 'bg-[#00e676] text-black' : 'bg-black/30 text-zinc-400 border border-white/[0.06]'}`}
              >
                {league === 'epl' ? 'АПЛ' : 'Лига чемпионов'}
              </button>
            ))}
          </div>
        </div>

        {activeTab === 'global' && renderLeaderboardCard(rankingLeague === 'epl' ? 'Рейтинг АПЛ' : 'Рейтинг Лиги чемпионов', globalLeaderboard)}

        {/* ЗАГЛУШКА ДЛЯ ПРИВАТНЫХ ЛИГ */}
        {activeTab === 'private' && (
          <div className="bg-[#12141a]/85 backdrop-blur-2xl rounded-2xl border border-white/[0.06] p-10 sm:p-16 shadow-2xl flex flex-col items-center justify-center text-center relative overflow-hidden animate-fade-in">
            {/* Декоративные лучи на фоне */}
            <div className="absolute inset-0 pointer-events-none opacity-40 z-0">
              <Rays style={{ zIndex: 0, backgroundColor: 'transparent', width: '100%', height: '100%' }} />
            </div>
            
            <div className="relative z-10 w-24 h-24 mb-6 rounded-full bg-gradient-to-br from-[#00e676]/20 to-transparent border border-[#00e676]/30 flex items-center justify-center shadow-[0_0_30px_rgba(0,230,118,0.2)]">
              <svg className="w-12 h-12 text-[#00e676] drop-shadow-[0_0_8px_rgba(0,230,118,0.8)]" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            
            <h2 className="relative z-10 text-2xl sm:text-3xl font-black text-white uppercase tracking-widest mb-4">В разработке</h2>
            <p className="relative z-10 text-zinc-400 text-sm max-w-md mx-auto leading-relaxed">
              Совсем скоро вы сможете создавать закрытые турниры, приглашать друзей по коду и выяснить, кто из вас лучший менеджер. Осталось совсем немного!
            </p>
          </div>
        )}

      </div>

      {(showCreateModal || showJoinModal) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md px-4 animate-fade-in">
          <div className="bg-[#12141a] w-full max-w-sm p-6 rounded-3xl border border-white/[0.08] shadow-2xl space-y-4">
            <h2 className="text-2xl font-black text-white tracking-wide">{showCreateModal ? 'Создать лигу' : 'Вступить в лигу'}</h2>

            {showCreateModal ? (
              <input type="text" placeholder="Название лиги..." value={newLeagueName} onChange={e => setNewLeagueName(e.target.value)} className="w-full bg-[#060709] text-white p-3.5 rounded-xl outline-none border border-white/[0.06] focus:border-[#00e676] transition text-xs font-bold shadow-inner" autoFocus />
            ) : (
              <input type="text" placeholder="Код (например, A1B2C3)" value={joinCode} onChange={e => setJoinCode(e.target.value.toUpperCase())} className="w-full bg-[#060709] text-white p-3.5 rounded-xl outline-none border border-white/[0.06] focus:border-[#00e676] transition text-xs font-mono font-bold uppercase shadow-inner" autoFocus />
            )}

            <div className="flex gap-3 pt-2">
              <button onClick={() => { setShowCreateModal(false); setShowJoinModal(false); }} className="flex-1 py-3.5 font-black text-xs uppercase tracking-wider rounded-xl border border-white/[0.08] text-zinc-400 hover:bg-white/[0.05] transition">Отмена</button>
              <button onClick={showCreateModal ? handleCreateLeague : handleJoinLeague} className="flex-1 py-3.5 font-black text-xs uppercase tracking-wider rounded-xl bg-[#00e676] text-black hover:bg-[#00c853] transition shadow-[0_0_20px_rgba(0,230,118,0.25)]">
                {showCreateModal ? 'Создать' : 'Вступить'}
              </button>
            </div>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .animate-fade-in { animation: fadeIn 0.2s ease-out forwards; }
      `}} />
    </div>
  );
}

// Техническая обертка Suspense для решения ошибки билда в Next.js
export default function LeaguesPage() {
  return (
    <Suspense fallback={<div className="min-h-screen bg-[#050b14]" />}>
      <LeaguesPageContent />
    </Suspense>
  );
}