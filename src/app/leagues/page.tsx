'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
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
  team_name: string;
  total_points: number;
  avatar_url?: string | null;
}

interface League {
  id: string;
  name: string;
  code: string;
  owner_id: string;
}

export default function LeaguesPage() {
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState<'global' | 'private'>('global');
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
        .select('user_id, team_name, total_points')
        .order('total_points', { ascending: false })
        .limit(100);

      // Подгружаем аватары из правильной таблицы profiles
      let avatarMap: Record<string, string> = {};
      if (globalData && globalData.length > 0) {
        const uids = globalData.map((t: any) => t.user_id);
        const { data: profiles } = await supabase
          .from('profiles')
          .select('id, avatar_url')
          .in('id', uids);
        if (profiles) {
          profiles.forEach((p: any) => { if (p.avatar_url) avatarMap[p.id] = p.avatar_url; });
        }
      }

      setGlobalLeaderboard((globalData || []).map((t: any) => ({ ...t, avatar_url: avatarMap[t.user_id] || null })));

      // Загрузка приватных лиг пользователя
      await loadMyLeagues(session.user.id);
      setLoading(false);
    }
    initData();
  }, [router]);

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
      .select('user_id, team_name, total_points')
      .in('user_id', userIds);

    if (teamsData) {
      const uids = teamsData.map((t: any) => t.user_id);
      let avatarMap: Record<string, string> = {};
      const { data: profiles } = await supabase
        .from('profiles')
        .select('id, avatar_url')
        .in('id', uids);
      if (profiles) {
        profiles.forEach((p: any) => { if (p.avatar_url) avatarMap[p.id] = p.avatar_url; });
      }

      const formatted = teamsData.map((t: any) => ({
        user_id: t.user_id,
        team_name: t.team_name || 'Без названия',
        total_points: t.total_points || 0,
        avatar_url: avatarMap[t.user_id] || null,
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
      <div className="fixed inset-0 bg-cover pointer-events-none z-0" style={{ backgroundImage: "url('/wallpaper-rating-epl.png')", backgroundPosition: 'center 15%' }} />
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
        className="fixed inset-0 bg-cover pointer-events-none z-0"
        style={{ 
          backgroundImage: "url('/wallpaper-rating-epl.png')",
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
        </div>

        {activeTab === 'global' && renderLeaderboardCard('Глобальный рейтинг', globalLeaderboard)}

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

        {/* ЗАКОММЕНТИРОВАННЫЙ КОД ДЛЯ ПРИВАТНЫХ ЛИГ 
        
        {activeTab === 'private' && !selectedLeague && (
          <div className="space-y-6 animate-fade-in">
            <div className="flex gap-4">
              <button onClick={() => setShowCreateModal(true)} className="flex-1 bg-[#00e676]/10 text-[#00e676] border border-[#00e676]/30 py-3.5 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-[#00e676] hover:text-black transition shadow-lg">Создать лигу</button>
              <button onClick={() => setShowJoinModal(true)} className="flex-1 bg-white/[0.05] text-white border border-white/[0.08] py-3.5 rounded-xl font-black text-xs uppercase tracking-wider hover:bg-white/[0.1] transition shadow-lg">Вступить по коду</button>
            </div>

            <h2 className="text-xs font-black text-zinc-500 uppercase tracking-widest">Мои лиги</h2>
            {myLeagues.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {myLeagues.map(league => (
                  <div key={league.id} onClick={() => { setSelectedLeague(league); loadLeagueLeaderboard(league.id); }} className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] p-5 rounded-2xl cursor-pointer hover:border-[#00e676]/50 transition group shadow-2xl">
                    <h3 className="text-base font-black text-white group-hover:text-[#00e676] transition truncate">{league.name}</h3>
                    <div className="text-xs text-zinc-400 mt-2 font-medium">Код: <span className="font-mono text-white bg-black/60 px-2 py-0.5 rounded-lg border border-white/[0.06] select-all">{league.code}</span></div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-12 bg-[#12141a]/85 backdrop-blur-2xl rounded-2xl border border-white/[0.06] text-zinc-500 text-xs font-bold uppercase tracking-wider shadow-2xl">Вы еще не состоите ни в одной приватной лиге.</div>
            )}
          </div>
        )}

        {activeTab === 'private' && selectedLeague && (
          <div className="animate-fade-in space-y-4">
            <div className="bg-[#12141a]/85 backdrop-blur-2xl p-5 rounded-2xl border border-white/[0.06] shadow-2xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <button onClick={() => setSelectedLeague(null)} className="text-zinc-400 hover:text-white bg-white/[0.05] border border-white/[0.08] p-2.5 rounded-xl transition shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M10 19l-7-7m0 0l7-7m-7 7h18" /></svg>
                </button>
                <div className="min-w-0">
                  <h2 className="text-lg font-black text-white tracking-wide truncate">{selectedLeague.name}</h2>
                  <div className="text-xs text-zinc-400 font-medium mt-0.5">Код: <span className="font-mono font-black text-[#00e676] bg-black/60 px-2 py-0.5 rounded-lg border border-white/[0.06] select-all">{selectedLeague.code}</span></div>
                </div>
              </div>
              <button 
                onClick={handleLeaveOrDeleteLeague} 
                className="bg-red-500/10 text-red-400 border border-red-500/30 px-4 py-2.5 rounded-xl text-[10px] font-black uppercase tracking-wider hover:bg-red-500 hover:text-white transition shadow-lg shrink-0 w-full sm:w-auto"
              >
                {selectedLeague.owner_id === user?.id ? 'Удалить лигу' : 'Выйти'}
              </button>
            </div>
            {renderLeaderboardCard(selectedLeague.name, leagueLeaderboard)}
          </div>
        )}
        
        */}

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