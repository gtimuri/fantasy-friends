'use client';

import { Check } from 'lucide-react';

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
    <div className={`group flex flex-col md:flex-row md:items-center justify-between p-5 rounded-3xl border transition-all duration-300 gap-5 backdrop-blur-sm ${
      selectedAnswer !== null 
        ? 'border-[#00e676]/40 bg-[#00e676]/5' 
        : 'border-zinc-700/80 bg-zinc-900/60 hover:bg-zinc-800/80 hover:border-zinc-600/80'
    }`}>
      
      <div className="flex items-center gap-4 flex-1">
        {/* Анимированный кружок с номером */}
        <div className={`flex-shrink-0 flex items-center justify-center w-10 h-10 rounded-full text-sm font-black transition-all duration-300 ${
          selectedAnswer !== null 
            ? 'bg-[#00e676] text-black shadow-[0_0_15px_rgba(0,230,118,0.4)]'
            : 'bg-zinc-950 text-zinc-500 border border-zinc-700 group-hover:bg-zinc-800 group-hover:text-zinc-300'
        }`}>
          {number}
        </div>
        
        {/* Улучшенная типографика текста вопроса */}
        <p className={`text-base md:text-[17px] font-bold leading-snug tracking-wide pr-4 transition-colors duration-300 ${
          selectedAnswer !== null ? 'text-white drop-shadow-md' : 'text-zinc-300 group-hover:text-white'
        }`}>
          {text}
        </p>
      </div>

      <div className="flex gap-2 shrink-0 w-full md:w-auto">
        <button
          disabled={isLocked && selectedAnswer !== true}
          onClick={() => onSelect(id, selectedAnswer === true ? null : true)}
          className={`flex-1 md:flex-none flex items-center justify-center gap-1.5 px-8 py-3.5 md:py-3 rounded-xl text-xs md:text-sm font-black uppercase tracking-widest transition-all duration-300 ${
            selectedAnswer === true
              ? 'bg-[#00e676] text-black border border-[#00e676] shadow-[0_0_20px_rgba(0,230,118,0.3)] scale-[1.02]'
              : 'bg-zinc-950/90 border border-zinc-700 text-zinc-500 hover:bg-zinc-800 hover:text-white hover:border-zinc-500 disabled:opacity-40 disabled:hover:scale-100 disabled:hover:bg-zinc-950/90 disabled:hover:text-zinc-500 disabled:cursor-not-allowed disabled:hover:border-zinc-700'
          }`}
        >
          {selectedAnswer === true && <Check className="w-4 h-4 shrink-0" strokeWidth={3} />} ДА
        </button>
        <button
          disabled={isLocked && selectedAnswer !== false}
          onClick={() => onSelect(id, selectedAnswer === false ? null : false)}
          className={`flex-1 md:flex-none flex items-center justify-center gap-1.5 px-8 py-3.5 md:py-3 rounded-xl text-xs md:text-sm font-black uppercase tracking-widest transition-all duration-300 ${
            selectedAnswer === false
              ? 'bg-[#00e676] text-black border border-[#00e676] shadow-[0_0_20px_rgba(0,230,118,0.3)] scale-[1.02]'
              : 'bg-zinc-950/90 border border-zinc-700 text-zinc-500 hover:bg-zinc-800 hover:text-white hover:border-zinc-500 disabled:opacity-40 disabled:hover:scale-100 disabled:hover:bg-zinc-950/90 disabled:hover:text-zinc-500 disabled:cursor-not-allowed disabled:hover:border-zinc-700'
          }`}
        >
          {selectedAnswer === false && <Check className="w-4 h-4 shrink-0" strokeWidth={3} />} НЕТ
        </button>
      </div>
      
    </div>
  );
}