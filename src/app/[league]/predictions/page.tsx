'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useParams } from 'next/navigation';
import { PredictionCard } from '@/components/ui/PredictionCard';
import { Lock, Clock, CheckCircle2, Loader2, Check, Info, X, Shield, AlertTriangle } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || 'https://qslkygfonyhjxqfccwuz.supabase.co';
const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFzbGt5Z2ZvbnloanhxZmNjd3V6Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODQ2MzA2MTQsImV4cCI6MjEwMDIwNjYxNH0.buH42Q_IdZFWjSN7dzzCde6hfJ0HXi_8ws43b2jqOu4';
const supabase = createClient(supabaseUrl, supabaseKey);

interface Question {
  id: string;
  question_text: string;
  deadline: string;
  correct_answer?: boolean | null;
}

export default function PredictionsPage() {
  const params = useParams();
  const league = params.league as string; 
  const isUcl = league === 'ucl';
  
  const [currentGw, setCurrentGw] = useState(1);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [predictions, setPredictions] = useState<Record<string, boolean>>({});
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [isAlreadySaved, setIsAlreadySaved] = useState(false); 
  
  const [isInfoOpen, setIsInfoOpen] = useState(false);
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);
  
  // В ЛЧ 8 туров (league phase), в АПЛ 38
  const gameweeks = Array.from({ length: isUcl ? 8 : 38 }, (_, i) => i + 1);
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
      setIsInfoOpen(false); 
      
      // Вычисляем правильный ID тура для базы данных
      const dbGameweek = isUcl ? currentGw + 100 : currentGw;
      
      const { data: qData } = await supabase
        .from('prediction_questions')
        .select('id, question_text, deadline, correct_answer')
        .eq('league', league)
        .eq('gameweek', dbGameweek) // Используем dbGameweek вместо currentGw
        .order('id', { ascending: true });

      if (qData) {
        setQuestions(qData);
      } else {
        setQuestions([]);
      }

      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (authError) console.error("Ошибка авторизации при загрузке:", authError);

      if (user) {
        const { data: pData, error: pError } = await supabase
          .from('user_predictions')
          .select('question_id, predicted_answer')
          .eq('user_id', user.id)
          .eq('league', league)
          .eq('gameweek', dbGameweek); // Используем dbGameweek вместо currentGw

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
  }, [currentGw, league, isUcl]);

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

      // Вычисляем правильный ID тура для базы данных перед сохранением
      const dbGameweek = isUcl ? currentGw + 100 : currentGw;

      const upsertData = Object.entries(predictions).map(([questionId, answer]) => ({
        user_id: user.id,
        league: league,
        gameweek: dbGameweek, // Используем dbGameweek
        question_id: questionId,
        predicted_answer: answer
      }));

      await supabase
        .from('user_predictions')
        .delete()
        .eq('user_id', user.id)
        .eq('league', league)
        .eq('gameweek', dbGameweek); // Используем dbGameweek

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
    <div className="flex flex-col w-full max-w-4xl mx-auto gap-6 pb-32 pt-4 px-4 relative overflow-visible min-h-screen">
      
      {/* ФОНОВАЯ КАРТИНКА ПРЕДИКТОВ */}
      <div 
        className="fixed inset-0 bg-cover pointer-events-none z-0"
        style={{ 
          backgroundImage: isUcl ? "url('/ucl-bg-predicts.png')" : "url('/wallpaper-predicts.png')",
          backgroundPosition: 'center 15%' 
        }}
      />
      {/* Затемнение фона */}
      <div className="fixed inset-0 bg-black/55 pointer-events-none z-0" />

      <div className="flex flex-col bg-zinc-900/80 border border-zinc-700/80 p-6 rounded-3xl backdrop-blur-xl relative z-20 shadow-2xl overflow-visible">
        
        {/* Изолируем свечение */}
        <div className="absolute inset-0 rounded-3xl overflow-hidden pointer-events-none">
          <div className={`absolute top-0 right-0 w-64 h-64 rounded-full blur-3xl -translate-y-1/2 translate-x-1/3 ${isUcl ? 'bg-[#2182ff]/15' : 'bg-[#00e676]/10'}`} />
        </div>
        
        {/* ПЛАШКА ПОДСКАЗКИ СЛЕВА */}
        <AnimatePresence>
          {isInfoOpen && (
            <motion.div 
              initial={{ opacity: 0, x: -15, scale: 0.95 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -15, scale: 0.95 }}
              className={`absolute top-0 left-0 md:-left-[330px] z-[70] w-[280px] md:w-[310px] bg-[#0c1214]/95 border rounded-2xl p-5 shadow-2xl backdrop-blur-2xl ${isUcl ? 'border-[#2182ff]/40' : 'border-[#00e676]/40'}`}
            >
              <div className="flex justify-between items-center mb-4">
                <h3 className={`text-[11px] font-black uppercase tracking-widest flex items-center gap-1.5 ${isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}`}>
                  <Info className="w-4 h-4"/> Как это работает
                </h3>
                <button onClick={() => setIsInfoOpen(false)} className="p-1">
                  <X className="w-4 h-4 text-zinc-400 hover:text-white transition-colors" />
                </button>
              </div>
              <ul className="space-y-3 text-xs md:text-sm text-zinc-200 font-medium">
                <li className="flex gap-2 items-start"><CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`}/> В каждом туре доступно 5 предиктов</li>
                <li className="flex gap-2 items-start"><CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`}/> Нужно выбрать любые 3 из 5</li>
                <li className="flex gap-2 items-start"><CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`}/> За каждый правильный предикт +1 очко</li>
                <li className="flex gap-2 items-start"><CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`}/> Максимум за тур +3 очка</li>
                <li className="flex gap-2 items-start bg-yellow-500/10 text-yellow-400 p-2.5 rounded-xl border border-yellow-500/30">
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5"/> После подтверждения изменить выбор нельзя
                </li>
                <li className="flex gap-2 items-start"><CheckCircle2 className={`w-4 h-4 shrink-0 mt-0.5 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`}/> Выбор нужно подтвердить до дедлайна тура</li>
              </ul>
            </motion.div>
          )}
        </AnimatePresence>

        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          
          <div className="flex items-center gap-3">
            <h1 className="text-2xl md:text-3xl font-black uppercase text-white tracking-wide">
              Предикты <span className={isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}>{isUcl ? 'ЛЧ' : 'АПЛ'}</span>
            </h1>
            <button 
              onClick={() => setIsInfoOpen(!isInfoOpen)} 
              className="text-zinc-400 hover:text-white transition-colors mt-1"
              title="Информация"
            >
              <Info className="w-5 h-5 md:w-6 md:h-6" />
            </button>
          </div>

          <div className={`flex items-center gap-3 px-5 py-3 rounded-2xl border font-bold ${
            isNotYetOpen ? 'bg-zinc-800/80 border-zinc-600 text-zinc-300' :
            isLocked ? 'bg-red-500/20 border-red-500/30 text-red-400' :
            isAlreadySaved ? (isUcl ? 'bg-[#2182ff]/20 border-[#2182ff]/40 text-[#58a9ff]' : 'bg-[#00e676]/20 border-[#00e676]/40 text-[#00e676]') :
            selectedCount === 3 ? (isUcl ? 'bg-[#2182ff]/20 border-[#2182ff]/40 text-[#58a9ff]' : 'bg-[#00e676]/20 border-[#00e676]/40 text-[#00e676]') : 'bg-zinc-950/90 border-zinc-700 text-zinc-200'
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
              <><span className="text-xl leading-none">{selectedCount}</span> <span className="text-sm opacity-60">/ 3</span></>
            )}
          </div>
        </div>

        <div className="relative z-10 mt-6 pt-6 border-t border-zinc-700/60">
          <div className="flex overflow-x-auto pb-4 -mb-4 gap-2 scrollbar-hide snap-x">
            {gameweeks.map((gw) => (
              <button
                key={gw}
                onClick={() => setCurrentGw(gw)}
                className={`shrink-0 snap-start px-5 py-2.5 rounded-xl text-sm font-black transition-all ${
                  currentGw === gw 
                    ? (isUcl ? 'bg-[#2182ff] text-white shadow-[0_0_20px_rgba(33,130,255,0.4)]' : 'bg-[#00e676] text-black shadow-[0_0_20px_rgba(0,230,118,0.5)]')
                    : 'bg-zinc-950/80 border border-zinc-700 text-zinc-400 hover:text-white hover:border-zinc-500'
                }`}
              >
                Тур {gw}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center justify-between px-2 text-sm min-h-[24px] relative z-10 font-semibold">
        {currentDeadline && (
          <div className="flex items-center gap-2 text-zinc-200">
            <Clock className={`w-4 h-4 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`} />
            <span>Дедлайн: {currentDeadline.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</span>
          </div>
        )}
        {!isCardsDisabled && selectedCount < 3 && !isLoading && questions.length > 0 && (
          <span className={`animate-pulse font-bold text-xs uppercase tracking-widest px-3 py-1 rounded-full border ${isUcl ? 'bg-[#2182ff]/10 text-[#58a9ff] border-[#2182ff]/30' : 'bg-[#00e676]/10 text-[#00e676] border-[#00e676]/30'}`}>
            Осталось выбрать: {3 - selectedCount}
          </span>
        )}
      </div>

      <motion.div 
        key={currentGw}
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex flex-col gap-3 min-h-[300px] relative z-10"
      >
         {isLoading ? (
           <div className="flex items-center justify-center h-full flex-1">
             <Loader2 className={`w-8 h-8 animate-spin ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`} />
           </div>
         ) : isNotYetOpen ? (
           <div className="flex flex-col items-center justify-center h-full flex-1 text-zinc-300 gap-3 bg-zinc-900/70 rounded-3xl border border-zinc-700/80 p-8 text-center mt-4 backdrop-blur-md shadow-xl">
             <Lock className="w-12 h-12 text-zinc-500 mb-2" />
             <h3 className="text-xl font-bold text-white uppercase tracking-wider">Рановато для предиктов</h3>
             <p className="text-sm max-w-sm leading-relaxed">
               Прием ответов на {currentGw} тур откроется <br/>
               <span className={`font-bold ${isUcl ? 'text-[#58a9ff]' : 'text-[#00e676]'}`}>
                 {openTime?.toLocaleString('ru-RU', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })}
               </span>
             </p>
           </div>
         ) : questions.length === 0 ? (
           <div className="flex flex-col items-center justify-center h-full flex-1 text-zinc-300 gap-2 bg-zinc-900/70 rounded-3xl p-8 backdrop-blur-md border border-zinc-700/80">
             <span className="text-3xl">🔮</span>
             <p>Вопросы для {currentGw} тура еще не добавлены</p>
           </div>
         ) : (
           questions.map((q, index) => {
             const isSelected = q.id in predictions;
             const isCardLocked = isCardsDisabled || (!isSelected && selectedCount >= 3);
             
             // Проверяем, есть ли уже правильный ответ в БД
             const hasResult = q.correct_answer !== null && q.correct_answer !== undefined;
             const isCorrect = isSelected && predictions[q.id] === q.correct_answer;
             const isWrong = isSelected && predictions[q.id] !== q.correct_answer;

             return (
               <div key={q.id} className="relative w-full">
                 
                 {/* Плашка если пользователь делал предикт и известен результат (Оставляем ее зеленой/красной как индикатор успеха) */}
                 {hasResult && isSelected && (
                   <div className={`absolute -top-3 right-4 z-20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider shadow-lg border flex items-center gap-1.5 ${
                     isCorrect 
                       ? 'bg-[#00e676] text-black border-[#00e676]' 
                       : 'bg-red-500 text-white border-red-400'
                   }`}>
                     {isCorrect ? (
                       <><Check className="w-3 h-3" strokeWidth={3} /> +1 Очко</>
                     ) : (
                       <><X className="w-3 h-3" strokeWidth={3} /> Мимо</>
                     )}
                   </div>
                 )}

                 {/* Плашка если пользователь НЕ делал предикт, но правильный ответ уже известен (для истории) */}
                 {hasResult && !isSelected && (
                   <div className="absolute -top-3 right-4 z-20 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider bg-zinc-800 text-zinc-400 border border-zinc-700 flex items-center gap-1">
                     Ответ: <span className="text-white">{q.correct_answer ? 'ДА' : 'НЕТ'}</span>
                   </div>
                 )}

                 <PredictionCard
                   id={q.id}
                   number={index + 1}
                   text={q.question_text}
                   selectedAnswer={predictions[q.id] ?? null}
                   isLocked={isCardLocked}
                   onSelect={handleSelect}
                 />
               </div>
             );
           })
         )}
      </motion.div>

      {(!isLocked && !isNotYetOpen && (selectedCount > 0 || isAlreadySaved)) && (
        <motion.div 
          initial={{ opacity: 0, y: 50 }}
          animate={{ opacity: 1, y: 0 }}
          className="fixed bottom-24 left-0 w-full flex justify-center px-4 z-40 pointer-events-none"
        >
          <button 
            disabled={selectedCount < 3 || isSaving || isAlreadySaved}
            onClick={() => {
              if (!isAlreadySaved) setIsConfirmModalOpen(true);
            }}
            className={`pointer-events-auto flex items-center justify-center gap-3 w-full max-w-sm py-4 rounded-full font-black uppercase tracking-widest transition-all shadow-2xl ${
              isAlreadySaved
                ? 'bg-zinc-900/95 text-zinc-400 border border-zinc-700 cursor-not-allowed backdrop-blur-md shadow-none'
                : selectedCount === 3 
                  ? (isUcl ? 'bg-[#2182ff] text-white hover:scale-105 hover:shadow-[0_0_40px_rgba(33,130,255,0.5)]' : 'bg-[#00e676] text-black hover:scale-105 hover:shadow-[0_0_40px_rgba(0,230,118,0.5)]')
                  : 'bg-zinc-800/90 text-zinc-500 cursor-not-allowed border border-zinc-700'
            }`}
          >
            {isSaving ? (
              <><Loader2 className="w-5 h-5 animate-spin" /> Сохранение...</>
            ) : isAlreadySaved ? (
              <><Check className={`w-5 h-5 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`} /> Предикты сохранены</>
            ) : selectedCount === 3 ? (
              'Подтвердить предикты'
            ) : (
              `Выберите еще ${3 - selectedCount}`
            )}
          </button>
        </motion.div>
      )}

      {/* Модальное окно подтверждения */}
      {isConfirmModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-md px-4">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className="bg-[#0b1215] border border-zinc-700 rounded-3xl w-full max-w-sm p-6 text-center shadow-2xl relative"
          >
            <div className="flex justify-center mb-5 relative">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center border ${isUcl ? 'bg-[#2182ff]/10 border-[#2182ff]/20' : 'bg-[#00e676]/10 border-[#00e676]/20'}`}>
                <Shield className={`w-8 h-8 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`} />
              </div>
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="absolute top-0 right-0 text-zinc-400 hover:text-white transition-colors p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 className="text-xl md:text-2xl font-bold text-white mb-3">Подтвердить выбор?</h2>
            <p className="text-sm text-zinc-300 mb-8 leading-relaxed px-2">
              После подтверждения изменить выбранные предикты в этом туре будет нельзя.
            </p>

            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="flex-1 py-3.5 rounded-xl font-bold text-sm text-white bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 transition-colors"
              >
                Вернуться к выбору
              </button>
              <button
                onClick={() => {
                  setIsConfirmModalOpen(false);
                  handleSavePredictions();
                }}
                className={`flex-1 py-3.5 rounded-xl font-bold text-sm transition-colors ${
                  isUcl 
                    ? 'text-white bg-[#2182ff] hover:bg-[#1a6be6] shadow-[0_0_20px_rgba(33,130,255,0.3)]' 
                    : 'text-black bg-[#00e676] hover:bg-[#00c853] shadow-[0_0_20px_rgba(0,230,118,0.3)]'
                }`}
              >
                Подтвердить
              </button>
            </div>
          </motion.div>
        </div>
      )}
      
    </div>
  );
}