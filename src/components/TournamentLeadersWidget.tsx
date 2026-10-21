'use client';

import { useState, useMemo } from 'react';
import PlayerAvatar from '@/components/PlayerAvatar';

// Типы для наших данных
interface PlayerStat {
  id: number;
  name: string;
  team_name: string;
  logo_url?: string;
  position: string;
  value: number; // Значение метрики (сколько голов, пасов и т.д.)
}

interface TournamentLeadersWidgetProps {
  league?: 'epl' | 'ucl';
  players: any[]; // Сюда передаем полный список игроков из БД
}

const STAT_CATEGORIES = [
  { id: 'goals', label: 'Голы', field: 'goals', icon: '⚽️' },
  { id: 'assists', label: 'Ассисты', field: 'assists', icon: '👟' },
  { id: 'clean_sheets', label: 'Сухие матчи', field: 'clean_sheets', icon: '🧤' },
  { id: 'yellow_cards', label: 'Желтые', field: 'yellow_cards', icon: '🟨' },
  { id: 'red_cards', label: 'Красные', field: 'red_cards', icon: '🟥' },
];

export default function TournamentLeadersWidget({ league = 'epl', players }: TournamentLeadersWidgetProps) {
  const accentColor = league === 'ucl' ? '#2182ff' : '#00e676';
  const accentGlow = league === 'ucl' ? 'rgba(33, 130, 255, 0.15)' : 'rgba(0, 230, 118, 0.15)';

  // Функция для получения топ-5 по конкретному полю
  const getTop5 = (field: string, isCleanSheet = false): PlayerStat[] => {
    let filtered = [...players];
    
    // Для сухих матчей фильтруем только вратарей (G)
    if (isCleanSheet) {
      filtered = filtered.filter(p => p.position === 'G');
    }

    return filtered
      .filter(p => p[field] !== undefined && p[field] > 0)
      .sort((a, b) => b[field] - a[field])
      .slice(0, 5)
      .map(p => ({
        id: p.id,
        name: p.name,
        team_name: p.teams?.name || 'Нет клуба',
        logo_url: p.teams?.logo_url,
        position: p.position,
        value: p[field]
      }));
  };

  return (
    <div className="relative w-full bg-[#12141a]/80 backdrop-blur-xl p-5 rounded-2xl border border-white/[0.06] shadow-2xl mt-6 overflow-hidden group">
      
      {/* 👇 ПЛАШКА "В РАЗРАБОТКЕ" 👇 */}
      <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-[#12141a]/60 backdrop-blur-sm cursor-not-allowed">
        <div className="bg-[#0a0b0d]/90 border border-white/[0.08] px-6 py-5 rounded-2xl flex flex-col items-center gap-3 shadow-[0_0_30px_rgba(0,0,0,0.5)] transform transition-transform group-hover:scale-105">
          <div className="w-12 h-12 rounded-full bg-white/[0.03] border border-white/[0.05] flex items-center justify-center">
            <svg className="w-5 h-5 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <div className="text-center">
            <span className="block text-sm font-black uppercase tracking-widest text-white mb-1">В разработке</span>
            <span className="block text-[10px] font-bold text-zinc-500 uppercase tracking-wider">
              Собираем статистику<br/>игроков турнира
            </span>
          </div>
        </div>
      </div>
      {/* 👆 КОНЕЦ ПЛАШКИ 👆 */}

      {/* Содержимое виджета: тусклое и некликабельное */}
      <div className="opacity-40 pointer-events-none select-none">
        <div className="flex items-center gap-3 mb-6 border-b border-white/[0.05] pb-3">
          <div 
            className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border"
            style={{ backgroundColor: `${accentColor}1A`, borderColor: `${accentColor}4D`, color: accentColor }}
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M16 8v8m-4-5v5m-4-2v2m-2 4h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
          </div>
          <div>
            <h2 className="text-lg font-black uppercase tracking-wider text-white">Лидеры турнира</h2>
            <p className="text-[11px] text-zinc-500 font-medium mt-0.5">Топ-5 игроков по ключевым показателям</p>
          </div>
        </div>

        {/* Сетка колонок для десктопа, скролл для мобилок */}
        <div className="flex overflow-x-auto gap-4 pb-4 snap-x hide-scrollbar">
          {STAT_CATEGORIES.map((category) => {
            const topPlayers = getTop5(category.field, category.id === 'clean_sheets');

            return (
              <div key={category.id} className="min-w-[240px] flex-1 bg-[#060709] rounded-xl border border-white/[0.04] p-4 snap-center">
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs font-black uppercase text-zinc-400 tracking-widest">{category.label}</span>
                  <span className="text-lg">{category.icon}</span>
                </div>

                {topPlayers.length > 0 ? (
                  <div className="space-y-3">
                    {topPlayers.map((player, idx) => (
                      <div key={player.id} className="flex items-center justify-between group">
                        <div className="flex items-center gap-3">
                          <span className="text-xs font-black text-zinc-600 w-3">{idx + 1}</span>
                          <PlayerAvatar 
                            id={player.id} 
                            name={player.name} 
                            className="w-8 h-8 rounded-full bg-[#12141a] border border-white/10 shrink-0"
                          />
                          <div className="flex flex-col">
                            <span className="text-xs font-bold text-white group-hover:text-zinc-300 transition truncate max-w-[100px]" title={player.name}>
                              {player.name}
                            </span>
                            <span className="text-[9px] text-zinc-500 font-medium uppercase">{player.team_name}</span>
                          </div>
                        </div>
                        <div 
                          className="text-sm font-black"
                          style={{ color: idx === 0 ? accentColor : '#ffffff' }}
                        >
                          {player.value}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="flex h-32 items-center justify-center text-[10px] text-zinc-600 font-bold uppercase text-center">
                    Данные <br/>собираются
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      
      <style dangerouslySetInnerHTML={{__html: `
        .hide-scrollbar::-webkit-scrollbar { display: none; }
        .hide-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
      `}} />
    </div>
  );
}