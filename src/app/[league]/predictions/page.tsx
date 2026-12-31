'use client';

import { supabase } from '@/lib/supabase';
import { useState, useEffect } from 'react';
import { motion } from 'framer-motion';
import { currentGameweek } from '@/lib/current-gameweek';
import { getLeagueConfig } from '@/lib/league-config';
import '../squad/squad.css';
import './predictions.css';
import { useParams } from 'next/navigation';
import { PredictionCard } from '@/components/ui/PredictionCard';
import { X, Shield } from 'lucide-react';


interface Question {
  id: string;
  question_text: string;
  deadline: string;
  correct_answer?: boolean | null;
}

function deadlinePassed(deadline: Date) {
  return Date.now() > deadline.getTime();
}

export default function PredictionsPage() {
  const params = useParams();
  const league = params.league as string;
  const isUcl = league === 'ucl';

  const [currentGw, setCurrentGw] = useState(1);
  const [activeGw, setActiveGw] = useState(1);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [predictions, setPredictions] = useState<Record<string, boolean>>({});

  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [isAlreadySaved, setIsAlreadySaved] = useState(false);

  const [now, setNow] = useState(() => Date.now());
  const [isConfirmModalOpen, setIsConfirmModalOpen] = useState(false);

  // В ЛЧ 8 туров (league phase), в АПЛ 38
  const gameweeks = Array.from({ length: isUcl ? 8 : 38 }, (_, i) => i + 1);
  const selectedCount = Object.keys(predictions).length;

  const currentDeadline = questions.length > 0 ? new Date(questions[0].deadline) : null;


  const isLocked = currentDeadline ? now > currentDeadline.getTime() : false;
  const openTime = currentDeadline ? new Date(currentDeadline.getTime() - 7 * 24 * 60 * 60 * 1000) : null;
  const isNotYetOpen = openTime ? now < openTime.getTime() : false;

  const isCardsDisabled = isLocked || isNotYetOpen || isAlreadySaved || isSaving || isLoading;

  useEffect(() => {
    let cancelled = false;
    currentGameweek(getLeagueConfig(league)).then(({ data }) => {
      if (!data || cancelled) return;
      const round = data.round ?? (isUcl ? data.id - 100 : data.id);
      if (round > 0 && round <= (isUcl ? 8 : 38)) {
        setActiveGw(round);
        setCurrentGw(round);
      }
    });
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { cancelled = true; clearInterval(timer); };
  }, [league, isUcl]);

  useEffect(() => {
    let cancelled = false;
    async function loadData() {
      setIsLoading(true);
      setLoadError(false);
      setIsAlreadySaved(false);
      setIsConfirmModalOpen(false);

      // Вычисляем правильный ID тура для базы данных
      const dbGameweek = isUcl ? currentGw + 100 : currentGw;

      const { data: qData, error: questionsError } = await supabase
        .from('prediction_questions')
        .select('id, question_text, deadline, correct_answer')
        .eq('league', league)
        .eq('gameweek', dbGameweek) // Используем dbGameweek вместо currentGw
        .order('id', { ascending: true });

      if (cancelled) return;
      if (questionsError) {
        setLoadError(true);
        setIsLoading(false);
        return;
      }
      setQuestions(qData ?? []);

      const { data: { user }, error: authError } = await supabase.auth.getUser();
      if (cancelled) return;
      if (authError || !user) {
        setLoadError(true);
        setIsLoading(false);
        return;
      }

      const { data: pData, error: pError } = await supabase
        .from('user_predictions')
        .select('question_id, predicted_answer')
        .eq('user_id', user.id)
        .eq('league', league)
        .eq('gameweek', dbGameweek); // Используем dbGameweek вместо currentGw
      if (cancelled) return;
      if (pError) {
        setLoadError(true);
        setIsLoading(false);
        return;
      }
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


      setIsLoading(false);
    }

    loadData();
    return () => { cancelled = true; };
  }, [currentGw, league, isUcl]);

  const handleSelect = (id: string, answer: boolean | null) => {
    if (isCardsDisabled) return;

    setPredictions(prev => {
      const newPredictions = { ...prev };
      if (answer === null) {
        delete newPredictions[id];
      } else {
        if (Object.keys(prev).length >= 3 && !(id in prev)) {
          return prev;
        }
        newPredictions[id] = answer;
      }
      return newPredictions;
    });
  };

  const handleSavePredictions = async () => {
    if (isSaving || isCardsDisabled || selectedCount !== 3 || !currentDeadline || deadlinePassed(currentDeadline)) return;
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

      const { error: deleteError } = await supabase
        .from('user_predictions')
        .delete()
        .eq('user_id', user.id)
        .eq('league', league)
        .eq('gameweek', dbGameweek); // Используем dbGameweek

      if (deleteError) throw deleteError;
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

  if (loadError) return <div className="squad-shell"><p role="alert" className="squad-panel p-8 text-center">Не удалось загрузить предикты.</p></div>;

  const chosen = questions.filter(q => q.id in predictions);
  const status = isLoading ? 'Загрузка…' : !questions.length ? 'Нет вопросов' : isNotYetOpen ? 'Тур ещё закрыт' :
    isLocked ? 'Приём закрыт' : isAlreadySaved ? 'Предикты приняты' : 'Приём открыт';
  const date = (value: Date) => value.toLocaleString('ru-RU', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <div className="squad-shell predictions-screen" data-league={league}>
      <div className="pred-hero">
        <div>
          <b className="squad-kicker">{isUcl ? 'Лига чемпионов' : 'Английская Премьер-лига'} · 26/27</b>
          <h1>Предикты</h1>
          <p>Пять вопросов. Три ответа. До трёх дополнительных очков.</p>
          <div className="pred-meta">
            <b data-locked={isCardsDisabled}>{status}</b>
            <span>Тур {currentGw}</span>
            {currentDeadline && <span>Дедлайн {date(currentDeadline)}</span>}
          </div>
        </div>
      </div>
      <div className="pred-rounds">
        {activeGw > 1 && <button aria-pressed={currentGw === activeGw - 1} onClick={() => setCurrentGw(activeGw - 1)}>
          <b>Тур {activeGw - 1}</b><span>Результаты</span>
        </button>}
        <button aria-pressed={currentGw === activeGw} onClick={() => setCurrentGw(activeGw)}>
          <b>Тур {activeGw}</b><span>Текущий</span>
        </button>
        <a href="#pred-choice"><b>Мой выбор</b><span>Выбрано {selectedCount}/3</span></a>
        <div>
          <select aria-label="Выбрать тур" value={currentGw} onChange={event => setCurrentGw(Number(event.target.value))}>
            {gameweeks.map(gw => <option key={gw} value={gw}>Тур {gw}{gw === activeGw ? ' · текущий' : ''}</option>)}
          </select>
        </div>
      </div>
      <div className="pred-notice" role="status">
        <b>{status}.</b> {isAlreadySaved ? 'Ответы зафиксированы. После подтверждения изменить выбор нельзя.' : isNotYetOpen && openTime ? 'Приём ответов откроется ' + date(openTime) :
          isLocked ? 'Посмотри свои ответы и результаты тура.' : questions.length ? 'Выбери три вопроса и подтверди ответы до дедлайна.' : 'Выбери другой тур.'}
      </div>
      <div className="pred-grid">
        <section id="pred-questions" className="pred-list">
          <div className="pred-heading">
            <div>
              <h2>Вопросы тура</h2>
              <p>{isCardsDisabled ? 'Ответы зафиксированы или приём закрыт.' : 'Выбери любые три вопроса.'}</p>
            </div>
            <span>{questions.length} вопросов</span>
          </div>
          {isLoading ? <p>Загрузка…</p> : !questions.length ? <p className="squad-panel">Вопросы для {currentGw} тура ещё не добавлены.</p> :
            questions.map((question, index) => (
              <PredictionCard
                key={question.id}
                id={question.id}
                number={index + 1}
                text={question.question_text}
                selectedAnswer={predictions[question.id] ?? null}
                isLocked={isCardsDisabled || (!(question.id in predictions) && selectedCount >= 3)}
                onSelect={handleSelect}
                result={question.correct_answer}
                saved={isAlreadySaved}
              />
            ))}
        </section>
        <aside>
          <section id="pred-choice" className="squad-panel pred-choice">
            <div className="pred-heading"><h2>Мой выбор</h2><span>Макс. +3</span></div>
            <div className="pred-tally"><strong>{selectedCount}</strong> из 3 вопросов</div>
            <div className="pred-progress" aria-hidden="true">
              {[1, 2, 3].map(step => <i key={step} data-filled={step <= selectedCount} />)}
            </div>
            {chosen.map(q => (
              <div className="pred-slot" key={q.id}>
                <span>{String(questions.indexOf(q) + 1).padStart(2, '0')}</span>
                <div>{q.question_text}<small>{predictions[q.id] ? 'Да' : 'Нет'}</small></div>
                <b>{q.correct_answer == null || predictions[q.id] === q.correct_answer ? '✓' : '×'}</b>
              </div>
            ))}
            {Array.from({ length: 3 - chosen.length }, (_, index) => (
              <div key={index} className="pred-slot empty">Выбери вопрос</div>
            ))}
            <button className="squad-button primary" disabled={selectedCount !== 3 || isSaving || isCardsDisabled || isLoading}
              onClick={() => setIsConfirmModalOpen(true)}>
              {isSaving ? 'Сохранение…' : isAlreadySaved ? 'Предикты сохранены' : isCardsDisabled ? status :
                selectedCount === 3 ? 'Подтвердить предикты' : `Выбери ещё ${3 - selectedCount}`}
            </button>
            <a className="squad-button" href="#pred-questions">Проверить выбор ↑</a>
          </section>
          <section className="squad-panel pred-rules">
            <h2>Правила</h2>
            <ol>
              <li><b>5 вопросов</b>Каждый с ответом «Да» или «Нет».</li>
              <li><b>Выбери любые 3</b>За каждый верный ответ +1 очко.</li>
              <li><b>Подтверди до дедлайна</b>После этого изменить выбор нельзя.</li>
            </ol>
          </section>
        </aside>
      </div>
      <footer className="squad-footer">FANTASY &amp; FRIENDS · 26/27</footer>
      {/* Модальное окно подтверждения */}
      {isConfirmModalOpen && !isCardsDisabled && (
        <div className="pred-confirm-backdrop">
          <motion.div
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            role="dialog" aria-modal="true" aria-label="Подтвердить выбор" tabIndex={-1}
            ref={node => node?.focus()} onKeyDown={event => {
              if (event.key === 'Escape') setIsConfirmModalOpen(false);
              if (event.key === 'Tab') {
                const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
                const first = buttons[0], last = buttons[buttons.length - 1];
                if (event.shiftKey && (document.activeElement === first || document.activeElement === event.currentTarget)) { event.preventDefault(); last?.focus(); }
                else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
              }
            }}
            className="pred-confirm"
          >
            <div className="flex justify-center mb-5 relative">
              <div className={`w-16 h-16 rounded-full flex items-center justify-center border ${isUcl ? 'bg-[#2182ff]/10 border-[#2182ff]/20' : 'bg-[#00e676]/10 border-[#00e676]/20'}`}>
                <Shield className={`w-8 h-8 ${isUcl ? 'text-[#2182ff]' : 'text-[#00e676]'}`} />
              </div>
              <button
                onClick={() => setIsConfirmModalOpen(false)} aria-label="Закрыть"
                className="absolute top-0 right-0 text-zinc-400 hover:text-white transition-colors p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <h2 className="text-xl md:text-2xl font-bold text-white mb-3">Подтвердить выбор?</h2>
            <p className="text-sm text-zinc-300 mb-8 leading-relaxed px-2">
              После подтверждения изменить выбранные предикты в этом туре будет нельзя.
            </p>

            <div className="pred-confirm-choices" aria-label="Выбранные ответы">
              {chosen.map(question => <div key={question.id}><span>{question.question_text}</span><strong>{predictions[question.id] ? 'Да' : 'Нет'}</strong></div>)}
            </div>
            <div className="flex flex-col sm:flex-row gap-3">
              <button
                onClick={() => setIsConfirmModalOpen(false)}
                className="flex-1 py-3.5 rounded-xl font-bold text-sm text-white bg-zinc-900 border border-zinc-700 hover:bg-zinc-800 transition-colors"
              >
                Вернуться к выбору
              </button>
              <button
                disabled={isSaving || isCardsDisabled}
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
