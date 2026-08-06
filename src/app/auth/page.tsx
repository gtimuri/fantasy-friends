'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useRouter } from 'next/navigation';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function AuthPage() {
  const router = useRouter();
  const [isLogin, setIsLogin] = useState(true);
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [fullName, setFullName] = useState('');
  const [age, setAge] = useState('');
  const [favoriteTeamId, setFavoriteTeamId] = useState('');
  
  const [teams, setTeams] = useState<any[]>([]);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  // Загружаем список команд для выбора при регистрации
  useEffect(() => {
    async function loadTeams() {
      const { data } = await supabase.from('teams').select('*').order('name');
      if (data) setTeams(data);
    }
    loadTeams();
  }, []);

  async function checkNicknameAvailability(nick: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('nickname', nick)
      .maybeSingle();

    if (error) return false;
    return data === null;
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    if (!isLogin) {
      if (!nickname.trim()) {
        setError('Введите никнейм');
        setLoading(false);
        return;
      }

      const isAvailable = await checkNicknameAvailability(nickname);
      if (!isAvailable) {
        setError('Этот никнейм уже занят другим пользователем');
        setLoading(false);
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
      });

      if (signUpError) {
        setError(signUpError.message);
        setLoading(false);
        return;
      }

      if (data.user) {
        await supabase.from('profiles').insert([
          { 
            id: data.user.id, 
            email, 
            nickname,
            full_name: fullName.trim() || null,
            age: age ? parseInt(age, 10) : null,
            favorite_team_id: favoriteTeamId || null
          }
        ]);
      }

      // Устанавливаем флаг перед переходом и отправляем в турниры
      sessionStorage.setItem('showSplash', 'true');
      router.push('/main');
    } else {
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        setError('Неверный email или пароль');
        setLoading(false);
        return;
      }

      // Устанавливаем флаг перед переходом и отправляем в турниры
      sessionStorage.setItem('showSplash', 'true');
      router.push('/main');
    }

    setLoading(false);
  };

  return (
    <div className="min-h-screen bg-transparent text-gray-200 flex items-center justify-center p-4 font-sans relative">
      {/* Декоративное фоновое свечение */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] h-[600px] bg-[#00e676]/5 rounded-full blur-[120px] pointer-events-none" />

      <div className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] p-8 sm:p-10 rounded-3xl w-full max-w-md shadow-2xl relative overflow-hidden animate-fade-in">
        {/* Верхняя неоновая полоса */}
        <div className="absolute top-0 inset-x-0 h-[2px] bg-gradient-to-r from-transparent via-[#00e676]/60 to-transparent" />

        <div className="text-center mb-8">
          <h1 className="text-2xl font-black text-white uppercase tracking-widest">
            {isLogin ? 'Вход' : 'Регистрация'}
          </h1>
          <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-widest mt-2">
            {isLogin ? 'Добро пожаловать обратно' : 'Создайте свой профиль менеджера'}
          </p>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-[10px] font-black uppercase tracking-wider text-center mb-6 animate-fade-in shadow-inner">
            {error}
          </div>
        )}

        <form onSubmit={handleAuth} className="space-y-4">
          <div className="animate-fade-in space-y-4">
            {!isLogin && (
              <>
                <div>
                  <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1.5 ml-1">Никнейм</label>
                  <input
                    type="text"
                    value={nickname}
                    onChange={(e) => setNickname(e.target.value)}
                    className="w-full bg-[#060709] border border-white/[0.06] rounded-xl px-4 py-3.5 text-white focus:outline-none focus:border-[#00e676] transition-colors shadow-inner text-sm font-bold placeholder:text-zinc-600"
                    placeholder="Уникальный ник"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1.5 ml-1">Имя и Фамилия</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    className="w-full bg-[#060709] border border-white/[0.06] rounded-xl px-4 py-3.5 text-white focus:outline-none focus:border-[#00e676] transition-colors shadow-inner text-sm font-bold placeholder:text-zinc-600"
                    placeholder="Необязательно"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1.5 ml-1">Возраст</label>
                    <input
                      type="number"
                      value={age}
                      onChange={(e) => setAge(e.target.value)}
                      className="w-full bg-[#060709] border border-white/[0.06] rounded-xl px-4 py-3.5 text-white focus:outline-none focus:border-[#00e676] transition-colors shadow-inner text-sm font-bold placeholder:text-zinc-600"
                      placeholder="25"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1.5 ml-1">Команда</label>
                    <select
                      value={favoriteTeamId}
                      onChange={(e) => setFavoriteTeamId(e.target.value)}
                      className="w-full bg-[#060709] border border-white/[0.06] rounded-xl px-4 py-3.5 text-white focus:outline-none focus:border-[#00e676] transition-colors shadow-inner text-sm font-bold text-ellipsis cursor-pointer"
                    >
                      <option value="" className="text-zinc-500">Нет</option>
                      {teams.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </>
            )}
          </div>

          <div>
            <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1.5 ml-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-[#060709] border border-white/[0.06] rounded-xl px-4 py-3.5 text-white focus:outline-none focus:border-[#00e676] transition-colors shadow-inner text-sm font-bold placeholder:text-zinc-600"
              placeholder="name@example.com"
              required
            />
          </div>

          <div>
            <label className="block text-[10px] font-black text-zinc-500 uppercase tracking-widest mb-1.5 ml-1">Пароль</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-[#060709] border border-white/[0.06] rounded-xl px-4 py-3.5 text-white focus:outline-none focus:border-[#00e676] transition-colors shadow-inner text-xl font-bold placeholder:text-zinc-600 tracking-widest"
              placeholder="••••••••"
              required
            />
          </div>

          <div className="pt-4">
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#00e676] text-black font-black text-xs uppercase tracking-widest py-4 rounded-xl hover:bg-[#00c853] transition-all shadow-[0_0_20px_rgba(0,230,118,0.2)] disabled:opacity-50 disabled:shadow-none disabled:cursor-not-allowed"
            >
              {loading ? 'Обработка...' : (isLogin ? 'Войти в аккаунт' : 'Создать аккаунт')}
            </button>
          </div>
        </form>

        <div className="mt-8 text-center">
          <button
            type="button"
            onClick={() => {
              setIsLogin(!isLogin);
              setError('');
            }}
            className="text-[10px] font-black text-zinc-500 hover:text-white transition-colors cursor-pointer uppercase tracking-widest border-b border-transparent hover:border-white pb-0.5"
          >
            {isLogin ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти'}
          </button>
        </div>
      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.4s ease-out forwards; }
      `}} />
    </div>
  );
}