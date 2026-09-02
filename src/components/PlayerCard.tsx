'use client';

import { X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState } from 'react';

// Типы для наших данных
interface MatchResult {
  id: string;
  opponent: string;
  result: 'W' | 'L' | 'D'; // Победа, Поражение, Ничья
  score: string;
  goals: number;
  assists: number;
  points: number;
  pointsBreakdown: Array<{ label: string; value: number }>;
}

interface PlayerStats {
  firstName: string;
  lastName: string;
  team: string;
  position?: string;
  jerseyNumber: string;
  imageUrl: string;
  points: number;
  games: number;
  wins: number;
  price?: number;
  minutes?: number;
  form?: number;
  nextMatch?: string;
  recentMatches: MatchResult[];
  injury?: {
    status: string;
    reason?: string;
    returnDate?: string;
  } | null;
}

interface PlayerCardProps {
  player: PlayerStats;
  onClose?: () => void;
}

export default function PlayerCard({ player, onClose }: PlayerCardProps) {
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);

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
      <div className="relative bg-gradient-to-b from-gray-50 to-white overflow-hidden" style={{ minHeight: '320px' }}>

        {/* Имя и команда — чётко сверху, поверх всего */}
        <div className="relative z-30 pt-8 px-8 pb-2">
          <h4 className="text-gray-500 font-bold uppercase tracking-widest text-[10px] mb-1"
              style={{ textShadow: '0 1px 4px rgba(255,255,255,0.9)' }}>
            {player.team}
          </h4>
          <h2 className="text-[2.5rem] font-black uppercase leading-[0.85] tracking-tighter">
            <span className="text-black block"
                  style={{ textShadow: '0 2px 8px rgba(255,255,255,0.8), 0 0 20px rgba(255,255,255,0.6)' }}>
              {player.firstName}
            </span>
            <span className="block" style={{ color: '#555', textShadow: '0 2px 12px rgba(255,255,255,1), 0 0 24px rgba(255,255,255,0.9)' }}>
              {player.lastName}
            </span>
          </h2>
        </div>

        {/* Номер — позади фото, по центру зоны фото */}
        <div className="absolute bottom-0 left-0 right-0 flex justify-center items-end pointer-events-none select-none z-0">
          <span
            className="font-black leading-none tracking-tighter"
            style={{
              fontSize: 'clamp(220px, 70vw, 360px)',
              color: 'rgba(0,0,0,0.10)',
              lineHeight: 0.82,
            }}
          >
            {player.jerseyNumber}
          </span>
        </div>

        {/* Фотография — поверх номера */}
        <div className="absolute bottom-0 left-0 right-0 flex justify-center z-10">
          {/* Градиент снизу — лёгкое растворение */}
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-white via-white/50 to-transparent z-20" />
          <img
            src={player.imageUrl}
            alt={`${player.firstName} ${player.lastName}`}
            className="w-[80%] object-contain relative z-10 drop-shadow-xl"
            style={{ maxHeight: '240px' }}
            onError={(e) => {
              e.currentTarget.src = '/players/default.png';
            }}
          />
        </div>

      </div>


      {/* НИЖНЯЯ ЧАСТЬ: СТАТИСТИКА И МАТЧИ */}
      <div className="relative z-30 bg-white px-8 pb-8 pt-4">
        {player.injury && (
          <div className="mb-5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-red-700">
            <div className="text-[10px] font-black uppercase tracking-widest">Травма</div>
            <div className="mt-1 text-sm font-bold">{player.injury.reason || 'Игрок восстанавливается'}</div>
            {player.injury.returnDate && (
              <div className="mt-1 text-[10px] font-semibold text-red-500">
                Ожидаемое возвращение: {new Date(player.injury.returnDate).toLocaleDateString('ru-RU')}
              </div>
            )}
          </div>
        )}
        
        {/* Главные цифры (Очки, Игры, Победы) */}
        <div className="flex justify-between items-end border-b border-gray-100 pb-6 mb-6">
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-black leading-none">{player.points}</span>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Очков</span>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-black leading-none">{player.games}</span>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Игр</span>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-black leading-none">{player.wins}</span>
            <span className="text-[9px] font-black text-gray-400 uppercase tracking-widest">Побед</span>
          </div>
        </div>

        {/* Последние 3 матча */}
        <div>
          <h3 className="text-[10px] font-black text-gray-400 uppercase tracking-widest mb-4">
            Последние матчи
          </h3>
          <div className="flex flex-col gap-3">
            {player.recentMatches.map((match) => {
              const isExpanded = expandedMatchId === match.id;

              return (
                <div key={match.id} className="rounded-2xl bg-gray-50 border border-gray-100 overflow-hidden transition-colors hover:bg-gray-100">
                  <button
                    type="button"
                    onClick={() => setExpandedMatchId(isExpanded ? null : match.id)}
                    className="w-full flex items-center justify-between p-3 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black text-white shrink-0 ${
                        match.result === 'W' ? 'bg-[#00e676]' : match.result === 'L' ? 'bg-red-400' : 'bg-gray-400'
                      }`}>
                        {match.result}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-black uppercase truncate">{match.opponent}</p>
                        <p className="text-[10px] font-bold text-gray-400 tracking-wider">{match.score}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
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

                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-black ${match.points >= 0 ? 'text-black' : 'text-red-500'}`}>
                          {match.points >= 0 ? '+' : ''}{match.points}
                        </span>
                        <span className="text-lg leading-none text-gray-400">{isExpanded ? '−' : '+'}</span>
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-gray-200 bg-white px-3 py-2">
                      <div className="mb-2 text-[9px] font-black uppercase tracking-widest text-gray-400">
                        Что принесло очки
                      </div>
                      <div className="space-y-1.5">
                        {match.pointsBreakdown.length > 0 ? (
                          match.pointsBreakdown.map((item, index) => (
                            <div key={`${match.id}-${item.label}-${index}`} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-gray-600">{item.label}</span>
                              <span className={`font-black ${item.value >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                                {item.value > 0 ? '+' : ''}{item.value}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="text-[11px] text-gray-500">Детализация по этому матчу пока недоступна.</div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </motion.div>
  );
}