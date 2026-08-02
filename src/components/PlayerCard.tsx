'use client';

import { X } from 'lucide-react';
import { motion } from 'framer-motion';

// Типы для наших данных
interface MatchResult {
  id: string;
  opponent: string;
  result: 'W' | 'L' | 'D'; // Победа, Поражение, Ничья
  score: string;
  goals: number;
  assists: number;
}

interface PlayerStats {
  firstName: string;
  lastName: string;
  team: string;
  jerseyNumber: string;
  imageUrl: string;
  points: number;
  games: number;
  wins: number;
  recentMatches: MatchResult[];
}

interface PlayerCardProps {
  player: PlayerStats;
  onClose?: () => void;
}

export default function PlayerCard({ player, onClose }: PlayerCardProps) {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 20, scale: 0.95 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      className="relative w-full max-w-md mx-auto bg-white rounded-[2rem] overflow-hidden shadow-2xl flex flex-col"
    >
      {/* Кнопка закрытия (если используется как модалка) */}
      {onClose && (
        <button 
          onClick={onClose}
          className="absolute top-4 right-4 z-50 p-2 bg-black/5 rounded-full hover:bg-black/10 transition-colors"
        >
          <X className="w-5 h-5 text-black" />
        </button>
      )}

      {/* ВЕРХНЯЯ ЧАСТЬ: ФОН, ИМЯ И ФОТО */}
      <div className="relative pt-8 px-8 flex flex-col items-center bg-gradient-to-b from-gray-50 to-white">
        
        {/* Огромный номер на фоне */}
        <div className="absolute top-10 left-0 right-0 flex justify-center pointer-events-none select-none z-0">
          <span className="text-[200px] font-black text-gray-100 leading-none tracking-tighter">
            {player.jerseyNumber}
          </span>
        </div>

        {/* Текстовая информация */}
        <div className="relative z-10 w-full text-left mb-2">
          <h4 className="text-gray-400 font-bold uppercase tracking-widest text-[10px] mb-1">
            {player.team}
          </h4>
          <h2 className="text-[2.5rem] font-black uppercase leading-[0.85] tracking-tighter">
            <span className="text-black block">{player.firstName}</span>
            <span className="text-gray-300 block">{player.lastName}</span>
          </h2>
        </div>

        {/* Фотография игрока */}
        <div className="relative z-10 w-full flex justify-center -mb-8 mt-2">
          {/* Градиент снизу для плавного растворения фото */}
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-white via-white/80 to-transparent z-20" />
          <img 
            src={player.imageUrl} 
            alt={`${player.firstName} ${player.lastName}`} 
            className="w-[85%] object-contain relative z-10 drop-shadow-xl"
            onError={(e) => {
              // Если фото не найдено, ставим заглушку
              e.currentTarget.src = 'https://ui-avatars.com/api/?name=' + player.firstName + '+' + player.lastName + '&background=f3f4f6&color=9ca3af&size=256';
            }}
          />
        </div>
      </div>

      {/* НИЖНЯЯ ЧАСТЬ: СТАТИСТИКА И МАТЧИ */}
      <div className="relative z-30 bg-white px-8 pb-8 pt-4">
        
        {/* Главные цифры (Очки, Игры, Победы) */}
        <div className="flex justify-between items-end border-b border-gray-100 pb-6 mb-6">
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-black leading-none">{player.points}</span>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Points</span>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-black leading-none">{player.games}</span>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Games</span>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-black leading-none">{player.wins}</span>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Win</span>
          </div>
        </div>

        {/* Последние 3 матча */}
        <div>
          <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">
            Последние матчи
          </h3>
          <div className="flex flex-col gap-3">
            {player.recentMatches.map((match) => (
              <div key={match.id} className="flex items-center justify-between p-3 rounded-2xl bg-gray-50 border border-gray-100 hover:bg-gray-100 transition-colors">
                
                {/* Результат и соперник */}
                <div className="flex items-center gap-3">
                  <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black text-white ${
                    match.result === 'W' ? 'bg-[#00e676]' : match.result === 'L' ? 'bg-red-400' : 'bg-gray-400'
                  }`}>
                    {match.result}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-black uppercase">{match.opponent}</p>
                    <p className="text-[10px] font-bold text-gray-400 tracking-wider">{match.score}</p>
                  </div>
                </div>

                {/* Действия игрока */}
                <div className="flex items-center gap-4 text-right">
                  <div className="flex flex-col items-end">
                    <span className="text-sm font-black text-black">{match.goals}</span>
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Голы</span>
                  </div>
                  <div className="flex flex-col items-end">
                    <span className="text-sm font-black text-black">{match.assists}</span>
                    <span className="text-[9px] font-bold text-gray-400 uppercase tracking-widest">Пасы</span>
                  </div>
                </div>

              </div>
            ))}
          </div>
        </div>
      </div>
    </motion.div>
  );
}