'use client';

import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { useParams } from 'next/navigation';
import { PredictionCard } from '@/components/ui/PredictionCard';
import { Lock, Clock, CheckCircle2, Loader2, Check } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://qslkygfonyhjxqfccwuz.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFzbGt5Z2ZvbnloanhxZmNjd3V6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2MzA2MTQsImV4cCI6MjEwMDIwNjYxNH0.buH42Q_IdZFWjSN7dzzCde6hfJ0HXi_8ws43b2jqOu4';
const supabase = createClient(supabaseUrl, supabaseKey);

interface Question {
  id: string;
  question_text: string;
  deadline: string;
}

export default function PredictionsPage() {
  const params = useParams();
  const league = params.league as string; 
  
  const [currentGw, setCurrentGw] = useState(1);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [predictions, setPredictions] = useState<Record<string, boolean>>({});
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAlreadySaved, setIsAlreadySaved] = useState(false); 
  
  const gameweeks = Array.from({ length: 12 }, (_, i) => i + 1);
  const selectedCount = Object.keys(predictions).length;

  const currentDeadline = questions.length > 0 ? new Date(questions[0].deadline) : null;
  const now = new Date();
  
  const isLocked = currentDeadline ? now > currentDeadline : false;
  const openTime = currentDeadline ? new Date(currentDeadline.getTime() - 7 * 24 * 60 * 60 * 1000) : null;
  const isNotYetOpen = openTime ? now < openTime : false;
  
  const isCardsDisabled = isLocked || isNotYetOpen || isAlreadySaved; 

  useEffect(() => {
    async function loadData() {
      setIsLoading(true);
      setIsAlreadySaved(false); 
      
      // 1. Получаем вопросы
      const { data: qData } = await supabase
        .from('prediction_questions')
        .select('id, question_text, deadline')
        .eq('league', league)
        .eq('gameweek', currentGw)
        .order('id', { ascending: true });

      if (qData) {
        setQuestions(qData);
      } else {
        setQuestions([]);
      }

      // 2. Получаем юзера
      const { data: { user }, error: authError } = await supabase.auth.getUser();
      
      if (authError) console.error("Ошибка авторизации при загрузке:", authError);
      if (!user) console.warn("Пользователь не найден. Убедитесь, что вы авторизованы.");

      // 3. Ищем сохраненные ответы
      if (user) {
        const { data: pData, error: pError } = await supabase
          .from('user_predictions')
          .select('question_id, predicted_answer')
          .eq('user_id', user.id)
          .eq('league', league)
          .eq('gameweek', currentGw);

        if (pError) console.error("Ошибка загрузки предиктов:", pError);

        if (pData && pData.length > 0) {
          const loadedPredictions: Record<string, boolean> = {};
          pData.forEach(p => {
            loadedPredictions[p.question_id] = p.predicted_answer;
          });
          setPredictions(loadedPredictions);
          setIsAlreadySaved(true); 
        } else {
          setPredictions({});
        }
      } else {
        setPredictions({});
      }
      
      setIsLoading(false);
    }

    loadData();
  }, [currentGw, league]);

  const handleSelect = (id: string, answer: boolean | null) => {
    if (isCardsDisabled) return; 

    setPredictions(prev => {
      const newPredictions = { ...prev };
      if (answer === null) {
        delete newPredictions[id];
      } else {
        if (selectedCount >= 3 && !(id in prev)) {
          return prev; 
        }
        newPredictions[id] = answer;
      }
      return newPredictions;
    });
  };

  const handleSavePredictions = async () => {
    setIsSaving(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      
      if (!user) {
        alert('Ошибка авторизации. Пожалуйста, войдите в аккаунт.');
        setIsSaving(false);
        return;
      }

      const upsertData = Object.entries(predictions).map(([questionId, answer]) => ({
        user_id: user.id,
        league: league,
        gameweek: currentGw,
        question_id: questionId,
        predicted_answer: answer
      }));

      await supabase
        .from('user_predictions')
        .delete()
        .eq('user_id', user.id)
        .eq('league', league)
        .eq('gameweek', currentGw);

      const { error } = await supabase
        .from('user_predictions')
        .insert(upsertData);

      if (error) throw error;
      
      setIsAlreadySaved(true); 
      
    } catch (error) {
      console.error('Ошибка сохранения:', error);
      alert('Произошла ошибка при сохранении. Попробуйте еще раз.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="flex flex-col w-full max-w-4xl mx-auto gap-6 pb-32 pt-4 px-4">
      
      <div className="flex flex-col bg-zinc-900/50 border border-zinc-800/80 p-6 rounded-3xl backdrop-blur-md relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-[#00e676]/10 rounded-full blur-3xl pointer-events-none -translate-y-1/2 translate-x-1/3" />
        
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl md:text-3xl font-black uppercase text-white tracking-wide">
              Предикты <span className="text-[#00e676]">{league === 'epl' ? 'АПЛ' : league.toUpperCase()}</span>
            </h1>
            <p className="text-sm text-zinc-400 mt-1 font-medium">
              Выбери любые 3 исхода из 5. За каждый правильный +1 очко.
            </p>
          </div>

          <div className={`flex items-center gap-3 px-5 py-3 rounded-2xl border font-bold ${
            isNotYetOpen ? 'bg-zinc-800/50 border-zinc-700 text-zinc-400' :
            isLocked ? 'bg-red-500/10 border-red-500/20 text-red-500' :
            isAlreadySaved ? 'bg-[#00e676]/10 border-[#00e676]/30 text-[#00e676]' :
            selectedCount === 3 ? 'bg-[#00e676]/10 border-[#00e676]/30 text-[#00e676]' : 'bg-zinc-950/80 border-zinc-800 text-zinc-300'
          }`}>
            {isNotYetOpen ? (
              <><Clock className="w-5 h-5" /> Тур еще закрыт</>
            ) : isLocked ? (
              <><Lock className="w-5 h-5" /> Прием закрыт</>
            ) : isAlreadySaved ? (
              <><CheckCircle2 className="w-5 h-5" /> Предикты приняты</>
            ) : selectedCount === 3 ? (
              <><CheckCircle2 className="w-5 h-5" /> Выбрано 3/3</>
            ) : (
              <><span className="text-xl leading-none">{selectedCount}</span> <span className="text-sm opacity-50">/ 3</span></>
            )}
          </div>
        </div>

        <div className="relative z-10 mt-6 pt-6 border-t border-zinc-800/50">
          <div className="flex overflow-x-auto pb-4 -mb-4 gap-2 scrollbar-hide snap-x">
            {gameweeks.map((gw) => (
              <button
                key={gw}
                onClick={() => setCurrentGw(gw)}
                className={`shrink-0 snap-start px-5 py-2.5 rounded-xl text-sm font-black transition-all ${
                  currentGw === gw 
                    ? 'bg-[#00e676] text-black shadow-[0_0_20px_rgba(0,230,118,0.3)]' 
                    : 'bg-zinc-950 border border-zinc-800 text-zinc-500 hover:text-zinc-300 hover:border-zinc-700'
                }`}
              >
                Тур {gw}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between px-2 text-sm min-h-[24px]">
        {currentDeadline && (
          <div className="flex items-center gap-2 text-zinc-400 font-medium">
            <Clock className="w-4 h-4" />
            <span>Дедлайн: {currentDeadline.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        )}
        {!isCardsDisabled && selectedCount < 3 && !isLoading && questions.length > 0 && (
          <span className="text-[#00e676] animate-pulse font-bold text-xs uppercase tracking-widest">
            Осталось выбрать: {3 - selectedCount}
          </span>
        )}
      </div>

      <motion.div 
        key={currentGw}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3 min-h-[300px]"
      >
         {isLoading ? (
           <div className="flex items-center justify-center h-full flex-1">
             <Loader2 className="w-8 h-8 text-[#00e676] animate-spin" />
           </div>
         ) : isNotYetOpen ? (
           <div className="flex flex-col items-center justify-center h-full flex-1 text-zinc-500 gap-3 bg-zinc-900/30 rounded-3xl border border-zinc-800/50 p-8 text-center mt-4">
             <Lock className="w-12 h-12 text-zinc-600 mb-2" />
             <h3 className="text-xl font-bold text-white uppercase tracking-wider">Рановато для предиктов</h3>
             <p className="text-sm max-w-sm leading-relaxed">
               Прием ответов на {currentGw} тур откроется <br/>
               <span className="text-[#00e676] font-bold">
                 {openTime?.toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
               </span>
             </p>
           </div>
         ) : questions.length === 0 ? (
           <div className="flex flex-col items-center justify-center h-full flex-1 text-zinc-500 gap-2">
             <span className="text-3xl">🔮</span>
             <p>Вопросы для {currentGw} тура еще не добавлены</p>
           </div>
         ) : (
           questions.map((q, index) => {
             const isSelected = q.id in predictions;
             const isCardLocked = isCardsDisabled || (!isSelected && selectedCount >= 3);

             return (
               <PredictionCard
                 key={q.id}
                 id={q.id}
                 number={index + 1}
                 text={q.question_text}
                 selectedAnswer={predictions[q.id] ?? null}
                 isLocked={isCardLocked}
                 onSelect={handleSelect}
               />
             );
           })
         )}
      </motion.div>

      {/* Выводим кнопку всегда, если тур активен и выбраны ответы (или они уже сохранены) */}
      {(!isLocked && !isNotYetOpen && (selectedCount > 0 || isAlreadySaved)) && (
        <motion.div 
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-24 left-0 w-full flex justify-center px-4 z-50 pointer-events-none"
        >
          <button 
            disabled={selectedCount < 3 || isSaving || isAlreadySaved}
            onClick={handleSavePredictions}
            className={`pointer-events-auto flex items-center justify-center gap-3 w-full max-w-sm py-4 rounded-full font-black uppercase tracking-widest transition-all ${
              isAlreadySaved
                ? 'bg-zinc-900/90 text-zinc-500 border border-zinc-800 cursor-not-allowed backdrop-blur-md shadow-none'
                : selectedCount === 3 
                  ? 'bg-[#00e676] text-black shadow-2xl hover:scale-105 hover:shadow-[0_0_40px_rgba(0,230,118,0.5)]' 
                  : 'bg-zinc-800 text-zinc-500 shadow-2xl cursor-not-allowed'
            }`}
          >
            {isSaving ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Сохранение...</>
            ) : isAlreadySaved ? (
              <><Check className="w-5 h-5" /> Предикты сохранены</>
            ) : selectedCount === 3 ? (
              'Подтвердить предикты'
            ) : (
              `Выберите еще ${3 - selectedCount}`
            )}
          </button>
        </motion.div>
      )}
      
    </div>
  );
}