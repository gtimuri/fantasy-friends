'use client';

import React from 'react';
// Импортируй свой тип игрока, если он у тебя в отдельном файле
// import { Player } from '@/types'; 

interface PitchProps {
  starters: any[]; // Замени any на Player, если есть интерфейс
  mode: 'edit' | 'readonly';
  captainId?: number | null;
  viceCaptainId?: number | null;
  playerPoints?: Record<number, number>; // Объект { playerId: points }
  onPlayerClick?: (playerId: number) => void;
}

export default function Pitch({ 
  starters, 
  mode, 
  captainId, 
  viceCaptainId, 
  playerPoints, 
  onPlayerClick 
}: PitchProps) {
  
  // Функция для группировки игроков по позициям (Вратарь, Защитники, Полузащитники, Нападающие)
  const getPlayersByPosition = (position: string) => {
    return starters.filter(p => p.position === position);
  };

  const rows = [
    { role: 'GK', players: getPlayersByPosition('GK') },
    { role: 'DEF', players: getPlayersByPosition('DEF') },
    { role: 'MID', players: getPlayersByPosition('MID') },
    { role: 'FWD', players: getPlayersByPosition('FWD') },
  ];

  return (
    <div className="relative w-full aspect-[4/3] max-w-4xl mx-auto bg-green-800 rounded-xl border-4 border-green-900 overflow-hidden shadow-2xl flex flex-col justify-between py-4">
      {/* Рисунок разметки поля (фоном) */}
      <div className="absolute inset-0 pointer-events-none opacity-30">
        <div className="w-full h-1/2 border-b-2 border-white/50" />
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 border-2 border-white/50 rounded-full" />
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-1/2 h-1/4 border-2 border-b-0 border-white/50" />
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1/2 h-1/4 border-2 border-t-0 border-white/50" />
      </div>

      {/* Отрисовка рядов с игроками */}
      {rows.map((row, index) => (
        <div key={index} className="flex justify-center items-center gap-2 sm:gap-6 z-10 w-full px-2">
          {row.players.map((player) => {
            const isCaptain = player.id === captainId;
            const isVice = player.id === viceCaptainId;
            // Достаем очки игрока, если они переданы. Если нет — 0.
            const points = playerPoints?.[player.id] ?? 0;

            return (
              <div 
                key={player.id} 
                className={`relative flex flex-col items-center group ${mode === 'edit' ? 'cursor-pointer' : ''}`}
                onClick={() => mode === 'edit' && onPlayerClick?.(player.id)}
              >
                {/* Бейджи капитана/вице-капитана */}
                {isCaptain && (
                  <div className="absolute -top-2 -right-2 bg-yellow-500 text-black text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center z-20 shadow-md">
                    C
                  </div>
                )}
                {isVice && !isCaptain && (
                  <div className="absolute -top-2 -right-2 bg-gray-300 text-black text-[10px] font-black w-4 h-4 rounded-full flex items-center justify-center z-20 shadow-md">
                    V
                  </div>
                )}

                {/* Футболка (можно заменить на твою картинку/SVG) */}
                <div className="w-10 h-12 sm:w-12 sm:h-14 bg-blue-500 rounded-t-lg mb-1 relative transition-transform duration-300 group-hover:scale-110 shadow-lg border-2 border-blue-400/50" />

                {/* Плашка с именем */}
                <div className="bg-[#1a1a1a] text-white text-[9px] sm:text-[11px] font-bold px-2 py-0.5 rounded-sm whitespace-nowrap z-10 shadow-md max-w-[70px] truncate text-center">
                  {player.short_name}
                </div>

                {/* ДИНАМИЧЕСКИЙ БЛОК: Очки (для туров) ИЛИ кнопки (для редактора) */}
                <div className="h-6 mt-1 flex items-center justify-center w-full">
                  {mode === 'readonly' ? (
                    <div className="bg-[#00e676] text-black text-[10px] sm:text-xs font-black px-2 py-0.5 rounded-full shadow-[0_0_10px_rgba(0,230,118,0.3)]">
                      {points} pts
                    </div>
                  ) : (
                    <div className="opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 text-white text-[10px] px-2 py-0.5 rounded backdrop-blur-sm">
                      Инфо / Замена
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}