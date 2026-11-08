'use client';

import PlayerAvatar from '@/components/PlayerAvatar';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface EplRankingPlayer {
  id: number;
  name: string;
  position: string;
  price?: number;
  total_points?: number;
  matches_played?: number;
  teams?: {
    id: number;
    name: string;
    logo_url?: string;
  };
}

type PositionFilter = 'ALL' | 'G' | 'D' | 'M' | 'F';
type SortMode = 'points-desc' | 'price-desc';

const POSITION_LABELS: Record<string, string> = {
  G: 'ВР',
  D: 'ЗЩ',
  M: 'ПЗ',
  F: 'НП',
};

const FILTERS: Array<{ id: PositionFilter; label: string }> = [
  { id: 'ALL', label: 'Все' },
  { id: 'G', label: 'ВР' },
  { id: 'D', label: 'ЗЩ' },
  { id: 'M', label: 'ПЗ' },
  { id: 'F', label: 'НП' },
];

function pointsOf(player: EplRankingPlayer) {
  return Number(player.total_points || 0);
}

function priceOf(player: EplRankingPlayer) {
  return Number(player.price || 0);
}

function rankTone(rank: number) {
  if (rank === 1) {
    return {
      badge: 'border-[#ffd75a]/55 bg-[#ffd75a]/12 text-[#ffe78f] shadow-[0_0_18px_rgba(255,201,66,0.14)]',
      row: 'border-[#ffd75a]/22 bg-[linear-gradient(90deg,rgba(255,200,54,0.09),rgba(12,40,22,0.28)_36%,rgba(8,28,15,0.18))]',
    };
  }
  if (rank === 2) {
    return {
      badge: 'border-[#b9c9de]/45 bg-[#c9d8ea]/10 text-[#dce8f7]',
      row: 'border-[#a8bdd8]/16 bg-[linear-gradient(90deg,rgba(174,196,224,0.055),rgba(12,38,20,0.22)_36%,rgba(8,28,15,0.16))]',
    };
  }
  if (rank === 3) {
    return {
      badge: 'border-[#e49a4a]/50 bg-[#d77e2d]/10 text-[#f3b36e]',
      row: 'border-[#d77e2d]/18 bg-[linear-gradient(90deg,rgba(196,112,34,0.055),rgba(12,38,20,0.22)_36%,rgba(8,28,15,0.16))]',
    };
  }
  return {
    badge: 'border-[#00e676]/45 bg-[#10271a] text-[#a7f3d0]',
    row: 'border-[#1e6039]/28 bg-[#0d1d13]/55',
  };
}

function ClubCrest({ player, size = 'small' }: { player: EplRankingPlayer; size?: 'small' | 'medium' }) {
  const cls = size === 'medium' ? 'h-6 w-6' : 'h-4 w-4';

  if (player.teams?.logo_url) {
    return (
      <img
        src={player.teams.logo_url}
        alt={player.teams.name}
        className={`${cls} shrink-0 object-contain`}
      />
    );
  }

  return (
    <span className={`${cls} flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[7px] font-black text-[#9ab5a0]`}>
      {(player.teams?.name || '?').slice(0, 1).toUpperCase()}
    </span>
  );
}

function CompetitionMark({ compact = false }: { compact?: boolean }) {
  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-[18px] border border-[#39b765]/45 bg-[radial-gradient(circle_at_50%_18%,rgba(57,183,101,0.24),rgba(10,25,14,0.96)_72%)] shadow-[0_8px_24px_rgba(0,0,0,0.24)] ${compact ? 'h-11 w-11' : 'h-14 w-14'}`}
      aria-label="Эмблема рейтинга АПЛ"
    >
      <svg viewBox="0 0 48 48" className={`${compact ? 'h-8 w-8' : 'h-10 w-10'} relative z-10`} fill="none" aria-hidden="true">
        <path d="M24 3.5 40 9v13.2c0 10.1-6.6 17.4-16 22.3C14.6 39.6 8 32.3 8 22.2V9l16-5.5Z" fill="#0d1d12" stroke="#64d889" strokeWidth="1.5"/>
        <path d="m14 12 4-5 5 3 5-3 6 5-3 3H17l-3-3Z" fill="#b8f3c8" stroke="#64d889" strokeWidth="1"/>
        <path d="M17 18.5c1.8-2.3 4.1-3.5 7-3.5s5.2 1.2 7 3.5l-2 2.2 1.2 4.1-3.4 1.5-2.8-1.5-2.8 1.5-3.4-1.5 1.2-4.1-2-2.2Z" fill="#49c875"/>
        <path d="m20 21 2.4 1.1M28 21l-2.4 1.1M21 29.5c1.8 1.3 4.2 1.3 6 0M24 19v8" stroke="#0b170e" strokeWidth="1.4" strokeLinecap="round"/>
        <path d="m14 34 10 5 10-5" stroke="#b8f3c8" strokeWidth="1" strokeLinecap="round" opacity=".8"/>
      </svg>
      <span className="absolute inset-x-2 bottom-1 h-px bg-[#64d889]/50" />
    </div>
  );
}

function EplHeaderAtmosphere() {
  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      <div className="absolute -right-10 -top-24 h-64 w-64 rounded-full border border-[#4acb78]/15" />
      <div className="absolute -right-1 -top-16 h-48 w-48 rounded-full border border-[#4acb78]/10" />
      <div className="absolute right-8 top-0 h-full w-px rotate-[24deg] bg-gradient-to-b from-transparent via-[#4acb78]/20 to-transparent" />
      <div className="absolute inset-y-0 right-0 w-[62%] opacity-70">
        <svg className="h-full w-full text-[#4acb78]/20" viewBox="0 0 300 120" preserveAspectRatio="none" fill="none">
          <path d="M120 0v120M160 0v120M200 0v120M240 0v120M280 0v120" stroke="currentColor" strokeWidth=".7" strokeDasharray="3 8"/>
          <path d="M105 60h195M205 0v120M205 36a24 24 0 0 0 0 48" stroke="currentColor" strokeWidth="1"/>
          <path d="M0 108C70 76 130 83 190 48S270 18 300 25" stroke="#83e6a2" strokeWidth="1.3" opacity=".8"/>
        </svg>
      </div>
      <div className="absolute right-12 top-7 h-24 w-24 rounded-full bg-[#36b765]/10 blur-3xl" />
    </div>
  );
}

export function EplPlayerRankingCompact({
  players,
  onOpenFull,
  onPlayerClick,
}: {
  players: EplRankingPlayer[];
  onOpenFull: () => void;
  onPlayerClick: (playerId: number) => void;
}) {
  return (
    <div className="relative z-10">
      <div className="relative mb-4 overflow-hidden border-b border-[#245b38]/28 pb-4">
        <EplHeaderAtmosphere />
        <div className="relative z-10 flex items-center gap-3">
          <CompetitionMark compact />
          <div className="min-w-0">
            <div className="mb-1 flex items-center gap-2">
              <span className="h-px w-5 bg-[#4acb78]" />
              <span className="text-[9px] font-black uppercase tracking-[0.22em] text-[#73d995]">Fantasy Friends · Англия</span>
            </div>
            <h3 className="text-[17px] font-black uppercase tracking-[0.025em] text-white sm:text-xl">
              Рейтинг АПЛ
            </h3>
            <p className="mt-0.5 text-[11px] font-medium text-[#91a995]">
              Главные игроки сезона по очкам
            </p>
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {players.slice(0, 5).map((player, idx) => {
          const rank = idx + 1;
          const tone = rankTone(rank);

          return (
            <button
              key={player.id}
              type="button"
              onClick={() => onPlayerClick(player.id)}
              className={`group flex w-full items-center gap-3 rounded-xl border px-2.5 py-2.5 text-left transition hover:border-[#54d987]/55 hover:bg-[#14271a]/75 ${tone.row}`}
            >
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-black ${tone.badge}`}>
                {rank}
              </div>

              <PlayerAvatar
                id={player.id}
                name={player.name}
                className="h-11 w-11 shrink-0 rounded-full border border-[#27794b]/30 bg-[#101a13] object-cover"
              />

              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-extrabold tracking-[0.01em] text-white">
                  {player.name}
                </div>
                <div className="mt-1 flex min-w-0 items-center gap-2">
                  <span className="shrink-0 rounded-md border border-[#236b43]/35 bg-[#14271a] px-1.5 py-0.5 text-[9px] font-black text-[#a7f3d0]">
                    {POSITION_LABELS[player.position] || player.position}
                  </span>

                  <div className="flex min-w-0 items-center gap-1.5">
                    <ClubCrest player={player} />
                    <span className="truncate text-[10px] font-medium text-[#8db69a]">
                      {player.teams?.name || 'Клуб не указан'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="text-xl font-black tabular-nums leading-none text-white">
                  {pointsOf(player)}
                </div>
                <div className="mt-1 text-[9px] font-bold uppercase tracking-wide text-[#8db69a]">
                  очков
                </div>
              </div>
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onOpenFull}
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#00e676]/70 bg-[linear-gradient(180deg,rgba(18,65,34,0.7),rgba(8,30,16,0.88))] px-4 py-3.5 text-[11px] font-black uppercase tracking-[0.08em] text-white shadow-[0_0_22px_rgba(34,197,94,0.10)] transition hover:border-[#74e6a0] hover:bg-[#17452b]"
      >
        Смотреть полный рейтинг
        <ChevronRight className="h-4 w-4 text-[#74e6a0]" strokeWidth={2.2} />
      </button>
    </div>
  );
}

export function EplPlayerRankingModal({
  players,
  isOpen,
  onClose,
  onPlayerClick,
}: {
  players: EplRankingPlayer[];
  isOpen: boolean;
  onClose: () => void;
  onPlayerClick: (playerId: number) => void;
}) {
  const [position, setPosition] = useState<PositionFilter>('ALL');
  const [sortMode, setSortMode] = useState<SortMode>('points-desc');

  const filteredPlayers = useMemo(() => {
    const source = players.filter((player) => position === 'ALL' || player.position === position);

    if (sortMode === 'points-desc') {
      return source;
    }

    const originalIndex = new Map(players.map((player, index) => [player.id, index]));

    return [...source].sort((a, b) => {
      const priceDelta = priceOf(b) - priceOf(a);
      if (priceDelta !== 0) return priceDelta;
      return (originalIndex.get(a.id) || 0) - (originalIndex.get(b.id) || 0);
    });
  }, [players, position, sortMode]);

  const visiblePlayers = useMemo(() => filteredPlayers.slice(0, 100), [filteredPlayers]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#030704]/88 p-0 backdrop-blur-md sm:p-4">
      <div className="flex h-[100dvh] w-full max-w-[1180px] flex-col overflow-hidden border-[#285b3b]/45 bg-[#0b110d] shadow-[0_28px_90px_rgba(0,0,0,0.58)] sm:h-[92vh] sm:rounded-[28px] sm:border">
        <div className="relative shrink-0 overflow-hidden border-b border-[#245b38]/28 bg-[#101a13] px-4 pb-4 pt-4 sm:px-6 sm:pb-5 sm:pt-5">
          <EplHeaderAtmosphere />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <CompetitionMark />
              <div className="min-w-0">
                <div className="mb-1 flex items-center gap-2">
                  <span className="h-px w-6 bg-[#4acb78]" />
                  <span className="text-[9px] font-black uppercase tracking-[0.24em] text-[#73d995]">Fantasy Friends · Premier League</span>
                </div>
                <h2 className="text-[19px] font-black uppercase tracking-[0.025em] text-white sm:text-2xl">
                  Лучшие игроки АПЛ
                </h2>
                <p className="mt-1 text-[11px] font-medium text-[#91a995] sm:text-xs">
                  Топ-100 по набранным очкам за сезон
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#245b38]/45 bg-[#101a13]/75 text-[#b7d7bf] transition hover:border-[#55d982] hover:text-white"
              aria-label="Закрыть рейтинг"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="relative z-10 mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex gap-2 overflow-x-auto pb-1 sm:pb-0">
              {FILTERS.map((filter) => (
                <button
                  key={filter.id}
                  type="button"
                  onClick={() => setPosition(filter.id)}
                  className={`shrink-0 rounded-xl border px-4 py-2 text-[11px] font-bold transition ${
                    position === filter.id
                      ? 'border-[#00e676] bg-[#00a85a]/25 text-white shadow-[0_0_16px_rgba(34,197,94,0.20)]'
                      : 'border-[#1e6039]/45 bg-[#101a13]/70 text-[#b7d7bf] hover:border-[#16804d] hover:text-white'
                  }`}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            <label className="relative flex w-full items-center sm:w-auto">
              <span className="sr-only">Сортировка рейтинга</span>
              <select
                value={sortMode}
                onChange={(event) => setSortMode(event.target.value as SortMode)}
                className="w-full appearance-none rounded-xl border border-[#267548]/55 bg-[#101a13]/90 py-2.5 pl-3 pr-9 text-[11px] font-bold text-[#c8ddcc] outline-none transition focus:border-[#00e676] sm:w-[190px]"
              >
                <option value="points-desc">Сортировка: Очки ↓</option>
                <option value="price-desc">Сортировка: Цена ↓</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-[#a7f3d0]" />
            </label>
          </div>
        </div>

        <div className="hidden shrink-0 grid-cols-[48px_minmax(210px,1.6fr)_minmax(135px,1fr)_80px_70px_70px_65px_26px] items-center gap-3 border-b border-[#245b38]/32 px-5 py-2.5 text-[9px] font-black uppercase tracking-[0.09em] text-[#789c7d] md:grid">
          <span>#</span>
          <span>Игрок</span>
          <span>Клуб</span>
          <span>Позиция</span>
          <span className="text-right">Очки</span>
          <span className="text-right">Цена</span>
          <span className="text-right">Матчи</span>
          <span />
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto px-2 py-2 sm:px-4">
          {visiblePlayers.length > 0 ? (
            <div className="divide-y divide-[#1d4b2e]/30">
              {visiblePlayers.map((player, idx) => {
                const rank = idx + 1;
                const tone = rankTone(rank);

                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => onPlayerClick(player.id)}
                    className={`group w-full rounded-xl border border-transparent px-2 py-2.5 text-left transition hover:border-[#2b8b50]/40 hover:bg-[#14271a]/65 sm:px-3 ${rank <= 3 ? tone.row : ''}`}
                  >
                    <div className="grid grid-cols-[34px_44px_minmax(0,1fr)_54px] items-center gap-2 md:hidden">
                      <div className={`flex h-7 w-7 items-center justify-center rounded-lg border text-[12px] font-black ${tone.badge}`}>
                        {rank}
                      </div>

                      <PlayerAvatar
                        id={player.id}
                        name={player.name}
                        className="h-10 w-10 rounded-full border border-[#27794b]/30 bg-[#101a13] object-cover"
                      />

                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-extrabold text-white">{player.name}</div>
                        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[9px] text-[#8db69a]">
                          <ClubCrest player={player} />
                          <span className="max-w-[42%] truncate">{player.teams?.name || '—'}</span>
                          <span className="text-[#315d3d]">•</span>
                          <span className="font-bold text-[#a7f3d0]">{POSITION_LABELS[player.position] || player.position}</span>
                          <span className="text-[#315d3d]">•</span>
                          <span>{priceOf(player).toFixed(1)}</span>
                          <span className="text-[#315d3d]">•</span>
                          <span>{player.matches_played || 0} мат.</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-black tabular-nums text-white">{pointsOf(player)}</div>
                        <ChevronRight className="ml-auto mt-1 h-3.5 w-3.5 text-[#55d982] transition group-hover:translate-x-0.5" />
                      </div>
                    </div>

                    <div className="hidden grid-cols-[48px_minmax(210px,1.6fr)_minmax(135px,1fr)_80px_70px_70px_65px_26px] items-center gap-3 md:grid">
                      <div className={`flex h-8 w-8 items-center justify-center rounded-lg border text-[12px] font-black ${tone.badge}`}>
                        {rank}
                      </div>

                      <div className="flex min-w-0 items-center gap-3">
                        <PlayerAvatar
                          id={player.id}
                          name={player.name}
                          className="h-10 w-10 shrink-0 rounded-full border border-[#27794b]/30 bg-[#101a13] object-cover"
                        />
                        <span className="truncate text-[12px] font-extrabold text-white">{player.name}</span>
                      </div>

                      <div className="flex min-w-0 items-center gap-2">
                        <ClubCrest player={player} size="medium" />
                        <span className="truncate text-[10px] font-medium text-[#9ab5a0]">
                          {player.teams?.name || 'Клуб не указан'}
                        </span>
                      </div>

                      <span className="text-[10px] font-bold text-[#b7d7bf]">
                        {POSITION_LABELS[player.position] || player.position}
                      </span>

                      <span className="text-right text-base font-black tabular-nums text-white">
                        {pointsOf(player)}
                      </span>

                      <span className="text-right text-[11px] font-medium tabular-nums text-[#b7d7bf]">
                        {priceOf(player).toFixed(1)}
                      </span>

                      <span className="text-right text-[11px] font-medium tabular-nums text-[#b7d7bf]">
                        {player.matches_played || 0}
                      </span>

                      <ChevronRight className="h-4 w-4 text-[#398f57] transition group-hover:translate-x-0.5 group-hover:text-[#a7f3d0]" />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex h-full min-h-56 items-center justify-center text-center text-xs font-bold uppercase tracking-wider text-[#789c7d]">
              Нет игроков для выбранного фильтра
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-[#245b38]/32 bg-[#0b110d] px-4 py-3 text-right text-[10px] font-medium text-[#789c7d] sm:px-6">
          Показано {visiblePlayers.length} из {filteredPlayers.length}
        </div>
      </div>
    </div>
  );
}
