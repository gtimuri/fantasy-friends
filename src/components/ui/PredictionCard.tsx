'use client';

interface PredictionCardProps {
  id: string;
  number: number;
  text: string;
  selectedAnswer: boolean | null; 
  isLocked: boolean;
  onSelect: (id: string, answer: boolean | null) => void;
}

export function PredictionCard({ id, number, text, selectedAnswer, isLocked, onSelect }: PredictionCardProps) {
  return (
    <div className={`group flex flex-col md:flex-row md:items-center justify-between p-5 rounded-2xl border transition-all duration-500 gap-5 ${
      selectedAnswer !== null 
        ? 'border-[#00e676]/40 bg-gradient-to-r from-[#00e676]/10 via-[#00e676]/5 to-transparent' 
        : 'border-zinc-800/80 bg-zinc-900/40 hover:bg-zinc-800/40 hover:border-zinc-700/80'
    }`}>
      
      <div className="flex items-center gap-4 flex-1">
        {/* Анимированный кружок с номером */}
        <div className={`flex-shrink-0 flex items-center justify-center w-9 h-9 rounded-full text-sm font-black transition-all duration-300 ${
          selectedAnswer !== null 
            ? 'bg-[#00e676] text-black shadow-[0_0_15px_rgba(0,230,118,0.4)]'
            : 'bg-zinc-950 text-zinc-500 border border-zinc-800 group-hover:bg-zinc-800 group-hover:text-zinc-300 group-hover:border-zinc-600'
        }`}>
          {number}
        </div>
        
        {/* Улучшенная типографика текста вопроса */}
        <p className={`text-base md:text-[17px] font-semibold leading-snug tracking-tight pr-4 transition-colors duration-300 ${
          selectedAnswer !== null ? 'text-white' : 'text-zinc-300 group-hover:text-zinc-100'
        }`}>
          {text}
        </p>
      </div>

      <div className="flex gap-2 shrink-0">
        <button
          disabled={isLocked && selectedAnswer !== true}
          onClick={() => onSelect(id, selectedAnswer === true ? null : true)}
          className={`flex-1 md:flex-none px-7 py-3 md:py-2.5 rounded-xl text-sm font-black transition-all duration-300 ${
            selectedAnswer === true
              ? 'bg-[#00e676] text-black shadow-[0_0_20px_rgba(0,230,118,0.4)] scale-[1.02]'
              : 'bg-zinc-950 border border-zinc-800 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-30 disabled:hover:scale-100 disabled:cursor-not-allowed'
          }`}
        >
          ДА
        </button>
        <button
          disabled={isLocked && selectedAnswer !== false}
          onClick={() => onSelect(id, selectedAnswer === false ? null : false)}
          className={`flex-1 md:flex-none px-7 py-3 md:py-2.5 rounded-xl text-sm font-black transition-all duration-300 ${
            selectedAnswer === false
              ? 'bg-[#00e676] text-black shadow-[0_0_20px_rgba(0,230,118,0.4)] scale-[1.02]'
              : 'bg-zinc-950 border border-zinc-800 text-zinc-500 hover:bg-zinc-800 hover:text-white disabled:opacity-30 disabled:hover:scale-100 disabled:cursor-not-allowed'
          }`}
        >
          НЕТ
        </button>
      </div>
      
    </div>
  );
}