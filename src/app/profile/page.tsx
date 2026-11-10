'use client';

import { useEffect, useState, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import WelcomeScreen from '@/components/WelcomeScreen'; 
import Loader from '@/components/ui/loader';
import AchievementsSection from '@/components/profile/AchievementsSection';
import ManagerCareerSection from '@/components/profile/ManagerCareerSection';
import RivalrySection from '@/components/profile/RivalrySection';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const UserIcon = () => (
  <svg className="w-10 h-10 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const CloseIcon = () => (
  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
  </svg>
);

const CheckIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
  </svg>
);

const UserAvatarEditIcon = () => (
  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
  </svg>
);

const AVAILABLE_AVATARS = [
  '/avatars/mour.png',
  '/avatars/clown.png',
  '/avatars/legend.png',
  '/avatars/poker.png',
  '/avatars/cold.png',
  '/avatars/weirdo.png',
  '/avatars/kokorin.png',
  '/avatars/lewa.png',
  '/avatars/nonchalant.png',
];

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [teams, setTeams] = useState<any[]>([]);
  const [allTeams, setAllTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [showSplash, setShowSplash] = useState(false);
  const isFreshLoginRef = useRef(false);

  const [isEditing, setIsEditing] = useState(false);
  const [newNickname, setNewNickname] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newAge, setNewAge] = useState('');
  const [newFavoriteTeamId, setNewFavoriteTeamId] = useState('');
  const [newAvatarUrl, setNewAvatarUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  // Состояния для модального окна выбора аватара
  const [showAvatarModal, setShowAvatarModal] = useState(false);
  const [tempAvatarUrl, setTempAvatarUrl] = useState('');

  useEffect(() => {
    if (sessionStorage.getItem('showSplash') === 'true') {
      isFreshLoginRef.current = true;
      setShowSplash(true);
      sessionStorage.removeItem('showSplash');
    }

    async function loadData() {
      const startTime = Date.now();
      const { data: { session } } = await supabase.auth.getSession();

      if (!session) {
        router.push('/auth');
        return;
      }

      const { data: profileData } = await supabase
        .from('profiles')
        .select(`*, favorite_team:teams(*)`)
        .eq('id', session.user.id)
        .single();

      // У пользователя может быть отдельная команда в каждом турнире.
      // maybeSingle() здесь ломал загрузку, если записей больше одной.
      const { data: teamData, error: teamsError } = await supabase
        .from('user_teams')
        .select('*')
        .eq('user_id', session.user.id)
        .order('created_at', { ascending: true });

      if (teamsError) {
        console.error('Не удалось загрузить команды пользователя:', teamsError);
      }

      const { data: teamsData } = await supabase
        .from('teams')
        .select('*')
        .order('name');

      setProfile(profileData);
      setNewNickname(profileData?.nickname || '');
      setNewFullName(profileData?.full_name || '');
      setNewAge(profileData?.age ? profileData.age.toString() : '');
      setNewFavoriteTeamId(profileData?.favorite_team_id || '');
      setNewAvatarUrl(profileData?.avatar_url || '');

      setTeams(teamData || []);
      if (teamsData) setAllTeams(teamsData);

      if (isFreshLoginRef.current) {
        const elapsedTime = Date.now() - startTime;
        const minLoadingTime = 1800; 
        if (elapsedTime < minLoadingTime) {
          await new Promise(resolve => setTimeout(resolve, minLoadingTime - elapsedTime));
        }
      }

      setLoading(false);
    }

    loadData();
  }, [router]);

  async function checkNicknameAvailability(nickname: string) {
    if (!nickname.trim()) return false;
    const { data, error } = await supabase
      .from('profiles')
      .select('id, nickname')
      .eq('nickname', nickname)
      .maybeSingle();

    if (error) return false;
    return data === null || data.id === profile.id;
  }

  const handleSave = async () => {
    if (!newNickname.trim()) {
      setError('Никнейм не может быть пустым');
      return;
    }

    setSaving(true);
    setError('');

    const isAvailable = await checkNicknameAvailability(newNickname);
    if (!isAvailable) {
      setError('Этот никнейм уже занят');
      setSaving(false);
      return;
    }

    const updatedFields = {
      nickname: newNickname,
      full_name: newFullName.trim() || null,
      age: newAge ? parseInt(newAge, 10) : null,
      favorite_team_id: newFavoriteTeamId || null,
      avatar_url: newAvatarUrl || null
    };

    const { error: updateError } = await supabase
      .from('profiles')
      .update(updatedFields)
      .eq('id', profile.id);

    if (updateError) {
      setError('Ошибка: ' + updateError.message);
    } else {
      const { data: updatedProfile } = await supabase
        .from('profiles')
        .select(`*, favorite_team:teams(*)`)
        .eq('id', profile.id)
        .single();

      setProfile(updatedProfile);
      setIsEditing(false);
    }
    setSaving(false);
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.push('/auth');
  };

  const openAvatarModal = () => {
    setTempAvatarUrl(newAvatarUrl || AVAILABLE_AVATARS[0]);
    setShowAvatarModal(true);
  };

  const confirmAvatarSelection = () => {
    setNewAvatarUrl(tempAvatarUrl);
    setShowAvatarModal(false);
  };

  if (loading) {
    return showSplash ? (
      <WelcomeScreen />
    ) : (
      <div className="min-h-screen bg-transparent flex items-center justify-center">
        <Loader title="Личный кабинет" subtitle="Синхронизация профиля..." size="lg" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 flex flex-col items-center pt-6 pb-20 px-4">
      <div className="w-full max-w-4xl space-y-6 animate-fade-in">

        {/* Шапка */}
        <div className="bg-[#12141a]/85 backdrop-blur-2xl p-5 rounded-2xl border border-white/[0.06] shadow-2xl flex justify-between items-center">
          <h1 className="text-xl font-black text-white uppercase tracking-wide">Личный кабинет</h1>
          <button onClick={handleLogout} className="text-xs font-black uppercase tracking-wider text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 px-4 py-2.5 rounded-xl transition shadow-lg">
            Сменить аккаунт
          </button>
        </div>

        {/* Основной блок профиля */}
        <div className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] rounded-2xl p-6 shadow-2xl">

          {!isEditing ? (
            // РЕЖИМ ПРОСМОТРА
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
              <div className="w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0">
                {profile?.avatar_url ? (
                  <div className="w-full h-full rounded-full border border-white/10 overflow-hidden shadow-xl hover:scale-105 transition-transform">
                    <img 
                      src={profile.avatar_url} 
                      alt="Avatar" 
                      className="w-full h-full object-cover"
                    />
                  </div>
                ) : (
                  <UserIcon />
                )}
              </div>
              <div className="flex-1 text-center sm:text-left w-full">
                <div className="flex flex-col sm:flex-row items-center sm:items-center justify-between gap-3 mb-2">
                  <h2 className="text-2xl font-black text-white tracking-wide">{profile?.nickname || 'Менеджер'}</h2>
                  <button onClick={() => setIsEditing(true)} className="text-xs font-black uppercase tracking-wider text-[#00e676] bg-[#00e676]/10 border border-[#00e676]/30 px-3 py-1.5 rounded-xl hover:bg-[#00e676]/20 transition shadow-sm">
                    Редактировать
                  </button>
                </div>
                <p className="text-zinc-400 text-sm font-medium mb-5">{profile?.email}</p>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="bg-[#060709] px-4 py-3 rounded-xl border border-white/[0.06] shadow-inner">
                    <div className="text-[10px] text-zinc-500 uppercase font-black tracking-wider">Имя и Фамилия</div>
                    <div className="text-white text-xs font-extrabold mt-0.5 truncate">{profile?.full_name || 'Не указано'}</div>
                  </div>
                  <div className="bg-[#060709] px-4 py-3 rounded-xl border border-white/[0.06] shadow-inner">
                    <div className="text-[10px] text-zinc-500 uppercase font-black tracking-wider">Возраст</div>
                    <div className="text-white text-xs font-extrabold mt-0.5">{profile?.age ? `${profile.age} лет` : 'Не указан'}</div>
                  </div>
                  <div className="bg-[#060709] px-4 py-3 rounded-xl border border-white/[0.06] shadow-inner">
                    <div className="text-[10px] text-zinc-500 uppercase font-black tracking-wider">Любимая команда</div>
                    <div className="text-white text-xs font-extrabold mt-0.5 truncate">{profile?.favorite_team?.name || 'Не выбрана'}</div>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            // РЕЖИМ РЕДАКТИРОВАНИЯ
            <div className="flex flex-col sm:flex-row items-center sm:items-start gap-8 w-full">
              
              {/* Левая колонка - Аватар */}
              <div className="flex flex-col items-center shrink-0 w-full sm:w-auto">
                <div className="relative w-32 h-32 rounded-full border border-[#00e676]/30 shadow-[0_0_20px_rgba(0,230,118,0.15)] overflow-hidden bg-[#060709] flex items-center justify-center">
                  {newAvatarUrl ? (
                    <img src={newAvatarUrl} alt="Selected Avatar" className="w-full h-full object-cover" />
                  ) : (
                    <UserIcon />
                  )}
                </div>
                <button 
                  onClick={openAvatarModal} 
                  className="mt-4 flex items-center gap-2 text-xs font-bold text-white bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] px-4 py-2.5 rounded-xl transition w-full justify-center"
                >
                  <UserAvatarEditIcon /> Сменить аватар
                </button>
              </div>

              {/* Правая колонка - Инпуты */}
              <div className="flex-1 space-y-4 w-full">
                <div>
                  <label className="block text-[10px] font-black uppercase text-zinc-500 tracking-wider mb-1.5">Никнейм</label>
                  <input 
                    type="text"
                    value={newNickname}
                    onChange={(e) => setNewNickname(e.target.value)}
                    className="bg-[#060709] border border-white/[0.06] text-white px-3.5 py-2.5 rounded-xl text-xs font-bold w-full focus:outline-none focus:border-[#00e676] transition shadow-inner"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-zinc-500 tracking-wider mb-1.5">Имя и Фамилия</label>
                  <input 
                    type="text"
                    value={newFullName}
                    onChange={(e) => setNewFullName(e.target.value)}
                    className="bg-[#060709] border border-white/[0.06] text-white px-3.5 py-2.5 rounded-xl text-xs font-bold w-full focus:outline-none focus:border-[#00e676] transition shadow-inner"
                    placeholder="Иван Иванов"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-zinc-500 tracking-wider mb-1.5">Возраст</label>
                  <input 
                    type="number"
                    value={newAge}
                    onChange={(e) => setNewAge(e.target.value)}
                    className="bg-[#060709] border border-white/[0.06] text-white px-3.5 py-2.5 rounded-xl text-xs font-bold w-full focus:outline-none focus:border-[#00e676] transition shadow-inner"
                    placeholder="25"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black uppercase text-zinc-500 tracking-wider mb-1.5">Любимая команда</label>
                  <select
                    value={newFavoriteTeamId}
                    onChange={(e) => setNewFavoriteTeamId(e.target.value)}
                    className="bg-[#060709] border border-white/[0.06] text-white px-3.5 py-2.5 rounded-xl text-xs font-bold w-full focus:outline-none focus:border-[#00e676] transition shadow-inner"
                  >
                    <option value="">Не выбрана</option>
                    {allTeams.map((t) => (
                      <option key={t.id} value={t.id}>{t.name}</option>
                    ))}
                  </select>
                </div>

                {error && <p className="text-red-400 text-xs font-bold">{error}</p>}

                <div className="flex gap-3 pt-3">
                  <button onClick={handleSave} disabled={saving} className="bg-[#00e676] text-black text-xs font-black uppercase tracking-wider px-6 py-3.5 rounded-xl hover:bg-[#00c853] transition shadow-[0_0_20px_rgba(0,230,118,0.25)] flex-1 sm:flex-none text-center">
                    {saving ? 'Сохранение...' : 'Сохранить'}
                  </button>
                  <button onClick={() => { 
                    setIsEditing(false); 
                    setNewNickname(profile?.nickname || '');
                    setNewFullName(profile?.full_name || '');
                    setNewAge(profile?.age ? profile.age.toString() : '');
                    setNewFavoriteTeamId(profile?.favorite_team_id || '');
                    setNewAvatarUrl(profile?.avatar_url || '');
                    setError(''); 
                  }} className="bg-white/[0.05] border border-white/[0.08] text-zinc-300 text-xs font-black uppercase tracking-wider px-6 py-3.5 rounded-xl hover:bg-white/[0.1] transition flex-1 sm:flex-none text-center">
                    Отмена
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <AchievementsSection />

        <ManagerCareerSection />

        <RivalrySection />

        {/* Турниры / Команда и Обновления */}
        <div className="space-y-4">
          <h2 className="text-xs font-black text-zinc-500 uppercase tracking-widest">Мои турниры</h2>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {[
              {
                league: 'epl',
                title: 'Английская Премьер-Лига',
                href: '/epl/squad',
                accent: '#00e676',
                accentClass: 'text-[#00e676] bg-[#00e676]/10 border-[#00e676]/20',
                buttonClass: 'bg-[#00e676] hover:bg-[#00c853] shadow-[0_0_20px_rgba(0,230,118,0.18)]',
              },
              {
                league: 'ucl',
                title: 'Лига чемпионов',
                href: '/ucl/squad',
                accent: '#2563eb',
                accentClass: 'text-[#60a5fa] bg-[#2563eb]/10 border-[#2563eb]/25',
                buttonClass: 'bg-[#2563eb] hover:bg-[#1d4ed8] shadow-[0_0_20px_rgba(37,99,235,0.22)]',
              },
            ].map((tournament) => {
              const tournamentTeam = teams.find(
                (item) => String(item.league || '').toLowerCase() === tournament.league
              );

              return (
                <div
                  key={tournament.league}
                  className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] rounded-2xl p-6 shadow-2xl flex flex-col justify-between gap-6 hover:border-white/15 transition-all min-h-[210px]"
                >
                  <div>
                    <span className={`inline-flex text-[10px] font-black uppercase tracking-wider px-2.5 py-1 rounded-md border ${tournament.accentClass}`}>
                      {tournament.title}
                    </span>
                    <h3 className="text-xl font-black text-white mt-3 mb-1">
                      {tournamentTeam?.team_name || 'Команда ещё не создана'}
                    </h3>
                    <p className="text-xs text-zinc-400 font-medium leading-relaxed">
                      {tournamentTeam
                        ? 'Управляйте составом, трансферами и бюджетом.'
                        : 'Создайте команду, чтобы участвовать в турнире.'}
                    </p>
                    {tournamentTeam && (
                      <div className="mt-4 flex items-center gap-2 text-xs text-zinc-400">
                        <span className="text-white font-black text-base tabular-nums">
                          {Number(tournamentTeam.total_points || 0).toLocaleString('ru-RU')}
                        </span>
                        <span>очков за сезон</span>
                      </div>
                    )}
                  </div>
                  <Link
                    href={tournament.href}
                    className={`w-full text-center px-5 py-3.5 rounded-xl text-black font-black text-xs uppercase tracking-wider transition shrink-0 ${tournament.buttonClass}`}
                  >
                    {tournamentTeam ? 'Управлять составом' : 'Создать команду'}
                  </Link>
                </div>
              );
            })}
          </div>
          
          {/* Патчи - аккуратная маленькая кнопка внизу */}
          <div className="flex justify-center pt-6 pb-2">
            <Link href="/changelog" className="flex items-center gap-2 text-zinc-500 hover:text-white transition-colors text-[11px] font-bold uppercase tracking-widest bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.04] px-4 py-2 rounded-xl">
              <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
              </svg>
              Версия v1.5.0 • Что нового?
            </Link>
          </div>
        </div>

      </div>

      {/* МОДАЛЬНОЕ ОКНО ВЫБОРА АВАТАРА */}
      {showAvatarModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md px-4 animate-fade-in">
          <div className="bg-[#12141a] w-full max-w-lg p-6 sm:p-8 rounded-3xl border border-white/[0.08] shadow-2xl relative flex flex-col">
            
            <button 
              onClick={() => setShowAvatarModal(false)}
              className="absolute top-5 right-5 text-zinc-500 hover:text-white transition p-1"
            >
              <CloseIcon />
            </button>

            <h2 className="text-center font-black uppercase text-white mb-8 tracking-wide text-lg sm:text-xl">
              Выберите аватар
            </h2>

            <div className="grid grid-cols-3 gap-4 sm:gap-6 place-items-center mb-8">
              {AVAILABLE_AVATARS.map((avatar) => {
                const isSelected = tempAvatarUrl === avatar;
                return (
                  <div 
                    key={avatar} 
                    onClick={() => setTempAvatarUrl(avatar)}
                    className="relative cursor-pointer group"
                  >
                    <div className={`w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden transition-all duration-300 ${
                      isSelected 
                        ? 'border-2 border-[#00e676] shadow-[0_0_30px_rgba(0,230,118,0.6)] scale-105' 
                        : 'border border-white/10 opacity-60 group-hover:opacity-100 group-hover:scale-105'
                    }`}>
                      <img src={avatar} alt="avatar option" className="w-full h-full object-cover" />
                    </div>
                    {isSelected && (
                      <div className="absolute top-0 right-0 bg-[#00e676] text-black w-6 h-6 rounded-full flex items-center justify-center border-2 border-[#12141a] shadow-lg animate-fade-in">
                        <CheckIcon />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex gap-3 sm:gap-4 mt-auto">
              <button 
                onClick={confirmAvatarSelection} 
                className="flex-1 bg-[#00e676] text-black text-xs font-black uppercase tracking-wider py-4 rounded-xl hover:bg-[#00c853] transition shadow-[0_0_20px_rgba(0,230,118,0.25)]"
              >
                Выбрать
              </button>
              <button 
                onClick={() => setShowAvatarModal(false)} 
                className="flex-1 bg-white/[0.05] border border-white/[0.08] text-zinc-300 text-xs font-black uppercase tracking-wider py-4 rounded-xl hover:bg-white/[0.1] transition"
              >
                Отмена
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