'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Check, Loader2, Sparkles, Clock, X, Trophy } from 'lucide-react';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const PLAYERS = [
  'Харри Кейн',
  'Ламин Ямаль',
  'Родри',
  'Килиан Мбаппе',
  'Лионель Месси',
  'Усман Дембеле',
  'Хвича Кварацхелия'
];

// Дедлайн: 25 октября 2026, 23:59:59 по МСК (UTC+3)
const DEADLINE = new Date('2026-10-25T23:59:59+03:00');

export function BallonDorWidget() {
  const [predictedName, setPredictedName] = useState('');
  const [savedName, setSavedName] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isDeadlinePassed, setIsDeadlinePassed] = useState(false);
  
  // Новое состояние для ручного ввода
  const [isCustom, setIsCustom] = useState(false);

  useEffect(() => {
    setIsDeadlinePassed(new Date() > DEADLINE);

    async function checkExistingPrediction() {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        setIsLoading(false);
        return;
      }

      const { data } = await supabase
        .from('ballon_dor_predictions')
        .select('predicted_name')
        .eq('user_id', session.user.id)
        .maybeSingle();

      if (data) {
        setSavedName(data.predicted_name);
      }
      setIsLoading(false);
    }
    
    checkExistingPrediction();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!predictedName.trim() || isSubmitting || isDeadlinePassed) return;

    setIsSubmitting(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        alert('Пожалуйста, войдите в аккаунт');
        return;
      }

      const { error } = await supabase
        .from('ballon_dor_predictions')
        .insert([{ 
          user_id: session.user.id, 
          predicted_name: predictedName.trim() 
        }]);

      if (error) throw error;
      setSavedName(predictedName.trim());
    } catch (error) {
      console.error('Ошибка сохранения:', error);
      alert('Произошла ошибка. Попробуйте еще раз.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSelectChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    if (e.target.value === 'custom') {
      setIsCustom(true);
      setPredictedName('');
    } else {
      setPredictedName(e.target.value);
    }
  };

  if (isLoading) {
    return (
      <div className="bg-[#0c1015]/80 border border-[#f8b500]/10 p-6 sm:p-8 rounded-3xl animate-pulse flex justify-center items-center h-[200px] mt-8">
        <Loader2 className="w-8 h-8 text-[#f8b500] animate-spin" />
      </div>
    );
  }

  // Проверяем, угадал ли пользователь Харри Кейна
  const isWinner = savedName?.toLowerCase() === 'харри кейн';

  return (
    <div className="relative w-full mt-6 sm:mt-12 group">
      
      {/* Внутренняя карточка с фоном и свечениями */}
      <div className="relative overflow-hidden bg-[#0c1015] backdrop-blur-xl p-6 sm:p-8 rounded-3xl border border-[#f8b500]/20 shadow-[0_0_40px_rgba(248,181,0,0.08)] min-h-[220px] flex items-center justify-center">
        
        {/* Декоративные свечения на фоне */}
        <div className="absolute top-0 right-0 -mr-20 -mt-20 w-[400px] h-[400px] bg-[#f8b500]/10 rounded-full blur-[80px] pointer-events-none transition-colors duration-700 hover:bg-[#f8b500]/15" />
        <div className="absolute bottom-0 left-0 -ml-20 -mb-20 w-64 h-64 bg-yellow-500/5 rounded-full blur-[60px] pointer-events-none" />

        {/* Центральная часть: Контент и Форма */}
        <div className="relative z-40 w-full max-w-md mx-auto flex flex-col items-center text-center">
          
          {/* Премиальный Заголовок */}
          <div className="mb-3">
            <h2 className="text-2xl sm:text-3xl font-black uppercase tracking-[0.15em] text-transparent bg-clip-text bg-gradient-to-r from-[#FCEabb] via-[#f8b500] to-[#FCEabb] drop-shadow-[0_0_15px_rgba(248,181,0,0.4)]">
              Золотой мяч 2026
            </h2>
          </div>

          <p className="text-xs sm:text-sm text-zinc-400 font-medium leading-relaxed mb-6 max-w-sm">
            Главная награда разыграна! Победители получают свои{' '}
            <span className="text-[#f8b500] font-black drop-shadow-[0_0_8px_rgba(248,181,0,0.6)] whitespace-nowrap">
              +5 бонусных баллов
            </span>{' '}
            к глобальному рейтингу!
          </p>

          {/* Состояние: Выбор сделан */}
          {savedName ? (
            isWinner ? (
              // Плашка для победителей
              <div className="flex items-center justify-center gap-4 bg-gradient-to-r from-[#00e676]/10 to-transparent border border-[#00e676]/30 p-4 rounded-2xl w-full relative overflow-hidden text-left mx-auto shadow-[0_0_20px_rgba(0,230,118,0.15)]">
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-[#00e676] shadow-[0_0_15px_rgba(0,230,118,1)]" />
                <div className="w-10 h-10 rounded-full bg-[#00e676]/20 flex items-center justify-center shrink-0 border border-[#00e676]/40">
                  <Check className="w-5 h-5 text-[#00e676]" />
                </div>
                <div>
                  <span className="text-[10px] text-[#00e676]/80 font-black uppercase tracking-widest block mb-0.5">Золотой мяч забрал Харри Кейн</span>
                  <span className="text-sm font-black text-[#00e676] tracking-wide">Поздравляем! Твои +5 очков начислены 🎉</span>
                </div>
              </div>
            ) : (
              // Плашка для тех, кто не угадал
              <div className="flex items-center justify-center gap-4 bg-zinc-900/80 border border-zinc-700/50 p-4 rounded-2xl w-full relative overflow-hidden text-left mx-auto">
                <div className="absolute left-0 top-0 bottom-0 w-1 bg-zinc-600" />
                <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center shrink-0 border border-zinc-600">
                  <Trophy className="w-4 h-4 text-zinc-500" />
                </div>
                <div>
                  <span className="text-[10px] text-zinc-400 font-black uppercase tracking-widest block mb-0.5">Мяч забрал Кейн (твой выбор: {savedName})</span>
                  <span className="text-sm font-bold text-zinc-300 tracking-wide">Спасибо за участие! Жди новые ивенты 🤫</span>
                </div>
              </div>
            )
          ) : isDeadlinePassed ? (
            
            /* Состояние: Дедлайн прошел, а юзер не голосовал */
            <div className="flex items-center justify-center gap-4 bg-zinc-900/80 border border-zinc-700/50 p-4 rounded-2xl w-full text-left mx-auto">
              <div className="w-10 h-10 rounded-full bg-zinc-800 flex items-center justify-center shrink-0 border border-zinc-600">
                <Clock className="w-5 h-5 text-zinc-400" />
              </div>
              <div>
                <span className="text-base font-black text-zinc-300 tracking-wide block">Голосование завершено</span>
                <span className="text-xs text-zinc-500 font-bold">Победителем стал Харри Кейн</span>
              </div>
            </div>
            
          ) : (
            
            /* Состояние: Форма выбора (на случай если мы сдвинем дедлайн в будущем) */
            <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row justify-center gap-3 w-full relative z-40">
              
              {isCustom ? (
                /* Поле для ручного ввода */
                <div className="relative flex-1 flex gap-2">
                  <input
                    type="text"
                    placeholder="Впиши игрока..."
                    value={predictedName}
                    onChange={(e) => setPredictedName(e.target.value)}
                    className="w-full bg-[#12141a]/90 text-white px-5 py-3.5 rounded-xl border border-[#f8b500]/50 focus:border-[#f8b500] focus:ring-1 focus:ring-[#f8b500]/50 outline-none transition font-bold shadow-inner"
                    required
                    autoFocus
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setIsCustom(false);
                      setPredictedName('');
                    }}
                    className="px-4 bg-white/5 hover:bg-white/10 rounded-xl border border-white/10 text-zinc-400 hover:text-white transition flex items-center justify-center shrink-0"
                    title="Вернуться к списку"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              ) : (
                /* Выпадающий список */
                <div className="relative flex-1">
                  <select
                    value={predictedName}
                    onChange={handleSelectChange}
                    className="w-full bg-[#12141a]/90 text-white px-5 py-3.5 rounded-xl border border-white/10 hover:border-[#f8b500]/40 focus:border-[#f8b500] focus:ring-1 focus:ring-[#f8b500]/50 outline-none transition font-bold appearance-none cursor-pointer shadow-inner relative z-20"
                    required
                  >
                    <option value="" disabled className="text-zinc-500">
                      Выберите игрока...
                    </option>
                    {PLAYERS.map((player) => (
                      <option key={player} value={player} className="bg-[#12141a] text-white">
                        {player}
                      </option>
                    ))}
                    <option value="custom" className="bg-[#12141a] text-[#f8b500] font-black">
                      + Свой вариант (написать)...
                    </option>
                  </select>
                  <div className="absolute right-5 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-400 z-20">
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={!predictedName.trim() || isSubmitting}
                className="bg-gradient-to-r from-[#FCEabb] via-[#f8b500] to-[#FCEabb] hover:brightness-110 text-black font-black uppercase tracking-wider px-8 py-3.5 rounded-xl transition shadow-[0_0_20px_rgba(248,181,0,0.35)] hover:shadow-[0_0_30px_rgba(248,181,0,0.6)] disabled:opacity-50 disabled:grayscale flex items-center justify-center gap-2 shrink-0 relative z-20"
              >
                {isSubmitting ? <Loader2 className="w-5 h-5 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                Ответить
              </button>
            </form>
          )}
        </div>
      </div>

      {/* 3D Картинка Харри Кейна (СЛЕВА) */}
      <div className="hidden md:block absolute left-0 lg:-left-4 bottom-0 z-30 pointer-events-none transition-transform duration-700 group-hover:scale-[1.02] origin-bottom">
        <img 
          src="/kane_1.png" 
          alt="Харри Кейн" 
          className="h-[340px] md:h-[430px] w-auto object-contain object-bottom drop-shadow-[25px_20px_30px_rgba(0,0,0,0.8)] filter brightness-105" 
        />
      </div>

      {/* 3D Картинка Харри Кейна (СПРАВА) */}
      <div className="hidden md:block absolute right-0 lg:-right-4 bottom-0 z-30 pointer-events-none transition-transform duration-700 group-hover:scale-[1.02] origin-bottom">
        <img 
          src="/kane.png" 
          alt="Харри Кейн" 
          className="h-[340px] md:h-[430px] w-auto object-contain object-bottom drop-shadow-[-25px_20px_30px_rgba(0,0,0,0.8)] filter brightness-105" 
        />
      </div>

    </div>
  );
}