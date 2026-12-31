'use client';

interface PredictionCardProps {
  id: string;
  number: number;
  text: string;
  selectedAnswer: boolean | null;
  isLocked: boolean;
  onSelect: (id: string, answer: boolean | null) => void;
  result?: boolean | null;
  saved: boolean;
}

export function PredictionCard({ id, number, text, selectedAnswer, isLocked, onSelect, result, saved }: PredictionCardProps) {
  const picked = selectedAnswer !== null;
  const answered = result != null;
  const correct = picked && result === selectedAnswer;
  return (
    <article className="pred-question" data-picked={picked} data-wrong={answered && picked && !correct}>
      <div className="pred-question-head">
        <b>{String(number).padStart(2, '0')}</b>
        {picked && <span>{answered ? (correct ? '+1 очко' : 'Мимо') : saved ? 'Ответ сохранён' : 'Выбрано'}</span>}
      </div>
      <div className="pred-question-body">
        <h3>{text}</h3>
        <div className="pred-answers" role="group" aria-label={text}>
          {[true, false].map(answer => (
            <button
              key={String(answer)}
              aria-pressed={selectedAnswer === answer}
              disabled={isLocked}
              onClick={() => onSelect(id, selectedAnswer === answer ? null : answer)}
            >
              {selectedAnswer === answer && '✓ '}{answer ? 'Да' : 'Нет'}
            </button>
          ))}
        </div>
      </div>
      {(answered || (picked && isLocked)) && (
        <div className="pred-answer-status">
          {picked && <span>Твой ответ <b>{selectedAnswer ? 'Да' : 'Нет'}</b></span>}
          {answered ? <span>Правильный ответ <b>{result ? 'Да' : 'Нет'}</b></span> : <span>Результат ожидается</span>}
        </div>
      )}
    </article>
  );
}
