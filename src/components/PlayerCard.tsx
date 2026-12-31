'use client';

import './player-card-premium.css';

import { X } from 'lucide-react';
import { motion } from 'framer-motion';
import { useState } from 'react';
import { ClubCardArt, clubCardStyle } from './ClubCardArt';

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
  teamId?: number;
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
      style={clubCardStyle(player.teamId)}
      className="premium-card premium-card-legacy relative w-full max-w-md mx-auto bg-[#101e31] rounded-xl overflow-y-auto flex flex-col"
    >
      {/* Кнопка закрытия (если используется как модалка) */}
      {onClose && (
        <button 
          onClick={onClose}
          aria-label="Закрыть карточку"
          className="premium-card-close absolute top-4 right-4 z-50 p-2 bg-white/10 rounded-full hover:bg-white/20 transition-colors"
        >
          <X className="w-5 h-5 text-white" />
        </button>
      )}

      {/* ВЕРХНЯЯ ЧАСТЬ: ФОН, ИМЯ И ФОТО */}
      <div className="premium-card-hero relative shrink-0 bg-gradient-to-b from-[#25466c] to-[#101e31] overflow-hidden">

        {/* Имя и команда — чётко сверху, поверх всего */}
        <ClubCardArt key={player.teamId} teamId={player.teamId} team={player.team} />
        <div className="premium-card-score"><span>ОЧКИ</span><strong>{player.points}</strong></div>
        <div className="premium-card-legacy-identity relative z-30 pt-6 pl-6 pr-14 pb-2">
          <h4 className="premium-card-position">ЛЧ · {{G:'ВР',D:'ЗЩ',M:'ПЗ',F:'НП'}[player.position ?? ''] ?? player.position ?? 'Игрок'}</h4>
          <h2 className="text-[clamp(20px,6vw,32px)] uppercase leading-tight break-words">
            {player.firstName} <span>{player.lastName}</span>
          </h2>

        </div>

        {/* Номер — позади фото, по центру зоны фото */}
        <div className="premium-card-legacy-number absolute bottom-0 left-0 right-0 flex justify-center items-end pointer-events-none select-none z-0">
          <span
            className="font-black leading-none tracking-tighter"
            style={{
              fontSize: 'clamp(220px, 70vw, 360px)',
              color: 'rgba(255,255,255,0.07)',
              lineHeight: 0.82,
            }}
          >
            {player.jerseyNumber}
          </span>
        </div>

        {/* Фотография — поверх номера */}
        <div className="premium-card-legacy-portrait relative flex justify-center z-10">
          {/* Градиент снизу — лёгкое растворение */}
          <div className="absolute inset-x-0 bottom-0 h-1/3 bg-gradient-to-t from-[#101e31] to-transparent z-20" />
          <img
            src={player.imageUrl}
            alt={`${player.firstName} ${player.lastName}`}
            className="w-[80%] object-contain relative z-10"
            style={{ height: 'clamp(140px, 26dvh, 230px)' }}
            onError={(e) => {
              e.currentTarget.src = '/players/default.png';
            }}
          />
        </div>

      </div>


      {/* НИЖНЯЯ ЧАСТЬ: СТАТИСТИКА И МАТЧИ */}
      <div className="relative z-30 bg-[#101e31] px-5 pb-5 pt-2">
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
        <div className="mb-4 flex flex-wrap justify-between gap-2 text-sm text-blue-100">
          {player.nextMatch && <span>Следующий матч · {player.nextMatch}</span>}
        </div>
        <div className="premium-card-legacy-metrics flex justify-between items-end border-b border-white/10 pb-6 mb-6">
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-white leading-none">{player.price != null ? player.price.toFixed(1) : '—'}</span>
            <span className="text-[9px] font-black text-[#b8c8dd] uppercase tracking-widest">Цена, млн</span>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-white leading-none">{player.games}</span>
            <span className="text-[9px] font-black text-[#b8c8dd] uppercase tracking-widest">Игр</span>
          </div>
          
          <div className="flex items-baseline gap-1.5">
            <span className="text-4xl font-black text-white leading-none">{player.wins}</span>
            <span className="text-[9px] font-black text-[#b8c8dd] uppercase tracking-widest">Побед</span>
          </div>
        </div>

        {/* Последние 3 матча */}
        <div>
          <h3 className="text-[10px] font-black text-[#b8c8dd] uppercase tracking-widest mb-4">
            Последние матчи
          </h3>
          <div className="flex flex-col gap-3">
            {player.recentMatches.map((match) => {
              const isExpanded = expandedMatchId === match.id;

              return (
                <div key={match.id} className="premium-card-legacy-match rounded-2xl bg-white/5 border border-white/10 overflow-hidden transition-colors hover:bg-white/10">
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
                        <p className="text-xs font-bold text-white uppercase truncate">{match.opponent}</p>
                        <p className="text-[10px] font-bold text-[#b8c8dd] tracking-wider">{match.score}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="flex items-center gap-4 text-right">
                        <div className="flex flex-col items-end">
                          <span className="text-sm font-black text-white">{match.goals}</span>
                          <span className="text-[9px] font-bold text-[#b8c8dd] uppercase tracking-widest">Голы</span>
                        </div>
                        <div className="flex flex-col items-end">
                          <span className="text-sm font-black text-white">{match.assists}</span>
                          <span className="text-[9px] font-bold text-[#b8c8dd] uppercase tracking-widest">Пасы</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className={`text-xs font-black ${match.points >= 0 ? 'text-white' : 'text-red-500'}`}>
                          {match.points >= 0 ? '+' : ''}{match.points}
                        </span>
                        <span className="text-lg leading-none text-[#b8c8dd]">{isExpanded ? '−' : '+'}</span>
                      </div>
                    </div>
                  </button>

                  {isExpanded && (
                    <div className="border-t border-white/10 bg-[#101e31] px-3 py-2">
                      <div className="mb-2 text-[9px] font-black uppercase tracking-widest text-[#b8c8dd]">
                        Что принесло очки
                      </div>
                      <div className="space-y-1.5">
                        {match.pointsBreakdown.length > 0 ? (
                          match.pointsBreakdown.map((item, index) => (
                            <div key={`${match.id}-${item.label}-${index}`} className="flex items-center justify-between gap-2 text-[11px]">
                              <span className="text-[#dae4f1]">{item.label}</span>
                              <span className={`font-black ${item.value >= 0 ? 'text-emerald-600' : 'text-red-500'}`}>
                                {item.value > 0 ? '+' : ''}{item.value}
                              </span>
                            </div>
                          ))
                        ) : (
                          <div className="text-[11px] text-[#b8c8dd]">Детализация по этому матчу пока недоступна.</div>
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