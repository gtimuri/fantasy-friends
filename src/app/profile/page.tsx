'use client';

import { useEffect, useState, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import WelcomeScreen from '@/components/WelcomeScreen'; 
import Loader from '@/components/ui/loader';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const UserIcon = () => (
  <svg className="w-10 h-10 text-zinc-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M5.121 17.804A13.937 13.937 0 0112 16c2.5 0 4.847.655 6.879 1.804M15 10a3 3 0 11-6 0 3 3 0 016 0zm6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
  </svg>
);

const AVAILABLE_AVATARS = [
  '/avatars/bobby.png',
  '/avatars/cheetah.png',
  '/avatars/foxy.png',
  '/avatars/hippy.png',
  '/avatars/puddly.png',
  '/avatars/reddy.png',
];

export default function ProfilePage() {
  const router = useRouter();
  const [profile, setProfile] = useState<any>(null);
  const [team, setTeam] = useState<any>(null);
  const [allTeams, setAllTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [showSplash, setShowSplash] = useState(false);
  // Используем useRef, чтобы флаг пережил двойной рендер React Strict Mode
  const isFreshLoginRef = useRef(false);

  const [isEditing, setIsEditing] = useState(false);
  const [newNickname, setNewNickname] = useState('');
  const [newFullName, setNewFullName] = useState('');
  const [newAge, setNewAge] = useState('');
  const [newFavoriteTeamId, setNewFavoriteTeamId] = useState('');
  const [newAvatarUrl, setNewAvatarUrl] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // Безопасно проверяем флаг. Если он есть — сохраняем в useRef и state, затем удаляем.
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

      const { data: teamData } = await supabase
        .from('user_teams')
        .select('*')
        .eq('user_id', session.user.id)
        .maybeSingle();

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
      
      setTeam(teamData);
      if (teamsData) setAllTeams(teamsData);

      // Проверяем через useRef, был ли это свежий логин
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

  // Если грузимся — решаем, что показать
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
        <div className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] rounded-2xl p-6 flex flex-col sm:flex-row items-center sm:items-start gap-6 shadow-2xl">
          
          {/* Аватарка (Отображение) */}
          {!isEditing && (
             <div className="w-24 h-24 sm:w-28 sm:h-28 flex items-center justify-center shrink-0">
              {profile?.avatar_url ? (
                <img 
                  src={profile.avatar_url} 
                  alt="Avatar" 
                  className="w-full h-full object-contain drop-shadow-2xl hover:scale-105 transition-transform"
                />
              ) : (
                <UserIcon />
              )}
            </div>
          )}

          <div className="flex-1 text-center sm:text-left w-full">
            {!isEditing ? (
              <div>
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
            ) : (
              <div className="space-y-6 w-full">
                
                {/* Выбор аватара */}
                <div className="space-y-2">
                    <label className="block text-[10px] font-black uppercase text-zinc-500 tracking-wider">Выберите аватар</label>
                    <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
                    {AVAILABLE_AVATARS.map((avatar) => (
                        <button
                          key={avatar}
                          onClick={() => setNewAvatarUrl(avatar)}
                          className={`relative w-16 h-16 shrink-0 flex items-center justify-center transition-all ${
                              newAvatarUrl === avatar 
                              ? 'drop-shadow-[0_0_15px_rgba(0,230,118,0.6)] scale-110' 
                              : 'opacity-75 hover:opacity-100 hover:scale-105'
                          }`}
                      >
                          <img 
                            src={avatar} 
                            alt="Avatar option" 
                            className="w-full h-full object-contain"
                          />
                      </button>
                    ))}
                    </div>
                </div>

                <div className="space-y-4 max-w-md">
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
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {error && <p className="text-red-400 text-xs font-bold">{error}</p>}

                <div className="flex gap-3 pt-2 max-w-md">
                  <button onClick={handleSave} disabled={saving} className="flex-1 bg-[#00e676] text-black text-xs font-black uppercase tracking-wider px-5 py-3 rounded-xl hover:bg-[#00c853] transition shadow-[0_0_20px_rgba(0,230,118,0.25)]">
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
                  }} className="flex-1 bg-white/[0.05] border border-white/[0.08] text-zinc-300 text-xs font-black uppercase tracking-wider px-5 py-3 rounded-xl hover:bg-white/[0.1] transition">
                    Отмена
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Турниры / Команда и Обновления */}
        <div className="space-y-4">
          <h2 className="text-xs font-black text-zinc-500 uppercase tracking-widest">Разделы и турниры</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            
            {/* Карточка команды */}
            <div className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] rounded-2xl p-6 shadow-2xl flex flex-col justify-between gap-6 hover:border-white/15 transition-all">
              <div>
                <span className="text-[10px] font-black text-[#00e676] uppercase tracking-wider bg-[#00e676]/10 px-2.5 py-1 rounded-md border border-[#00e676]/20">Английская Премьер-Лига</span>
                <h3 className="text-xl font-black text-white mt-3 mb-1">{team ? team.team_name : 'Состав не собран'}</h3>
                <p className="text-xs text-zinc-400 font-medium leading-relaxed">Управляйте своим составом, трансферами и бюджетом.</p>
              </div>
              <Link href="/squad" className="w-full block text-center bg-[#00e676] text-black font-black text-xs uppercase tracking-wider py-3.5 rounded-xl hover:bg-[#00c853] transition shadow-[0_0_20px_rgba(0,230,118,0.25)]">
                {team ? 'Управлять составом' : 'Создать команду'}
              </Link>
            </div>

            {/* Карточка патч-ноутов */}
            <div className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] rounded-2xl p-6 shadow-2xl flex flex-col justify-between gap-6 hover:border-white/15 transition-all">
              <div>
                <span className="text-[10px] font-black text-zinc-400 uppercase tracking-wider bg-white/[0.05] px-2.5 py-1 rounded-md border border-white/[0.08]">Версия v1.2.0</span>
                <h3 className="text-xl font-black text-white mt-3 mb-1">История патчей</h3>
                <p className="text-xs text-zinc-400 font-medium leading-relaxed">Узнайте, какие изменения и улучшения были добавлены в игру.</p>
              </div>
              <Link href="/changelog" className="w-full block text-center bg-white/[0.05] border border-white/[0.1] text-white font-black text-xs uppercase tracking-wider py-3.5 rounded-xl hover:bg-white/[0.1] transition">
                Смотреть обновления
              </Link>
            </div>

          </div>
        </div>

      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        .animate-fade-in { animation: fadeIn 0.3s ease-out forwards; }
        .scrollbar-hide::-webkit-scrollbar { display: none; }
        .scrollbar-hide { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </div>
  );
}