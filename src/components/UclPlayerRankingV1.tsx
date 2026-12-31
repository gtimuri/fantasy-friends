'use client';

import PlayerAvatar from '@/components/PlayerAvatar';
import { ChevronDown, ChevronRight, X } from 'lucide-react';
import { useMemo, useState } from 'react';

export interface UclRankingPlayer {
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

function pointsOf(player: UclRankingPlayer) {
  return Number(player.total_points || 0);
}

function priceOf(player: UclRankingPlayer) {
  return Number(player.price || 0);
}

function rankTone(rank: number) {
  if (rank === 1) {
    return {
      badge: 'border-[#ffd75a]/55 bg-[#ffd75a]/12 text-[#ffe78f] shadow-[0_0_18px_rgba(255,201,66,0.14)]',
      row: 'border-[#ffd75a]/22 bg-[linear-gradient(90deg,rgba(255,200,54,0.09),rgba(0,31,67,0.28)_36%,rgba(0,18,42,0.18))]',
    };
  }
  if (rank === 2) {
    return {
      badge: 'border-[#b9c9de]/45 bg-[#c9d8ea]/10 text-[#dce8f7]',
      row: 'border-[#a8bdd8]/16 bg-[linear-gradient(90deg,rgba(174,196,224,0.055),rgba(0,24,54,0.22)_36%,rgba(0,18,42,0.16))]',
    };
  }
  if (rank === 3) {
    return {
      badge: 'border-[#e49a4a]/50 bg-[#d77e2d]/10 text-[#f3b36e]',
      row: 'border-[#d77e2d]/18 bg-[linear-gradient(90deg,rgba(196,112,34,0.055),rgba(0,24,54,0.22)_36%,rgba(0,18,42,0.16))]',
    };
  }
  return {
    badge: 'border-[#247fd1]/45 bg-[#071b34] text-[#b6cff1]',
    row: 'border-[#14558e]/28 bg-[#02162e]/55',
  };
}

function ClubCrest({ player, size = 'small' }: { player: UclRankingPlayer; size?: 'small' | 'medium' }) {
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
    <span className={`${cls} flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/[0.04] text-[7px] font-black text-[#8ea9c9]`}>
      {(player.teams?.name || '?').slice(0, 1).toUpperCase()}
    </span>
  );
}

function CompetitionMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`relative flex shrink-0 items-center justify-center ${compact ? 'h-10 w-10' : 'h-12 w-12'}`}>
      <img
        src="/icons/ucl-ranking-trophy.png"
        alt=""
        aria-hidden="true"
        className={`${compact ? 'h-10 w-10' : 'h-12 w-12'} object-contain drop-shadow-[0_0_10px_rgba(53,139,255,0.28)]`}
      />
    </div>
  );
}

function UclHeaderAtmosphere() {
  return (
    <div className="pointer-events-none absolute inset-y-0 right-0 w-[58%] overflow-hidden opacity-80">
      <div className="absolute -right-12 -top-16 h-44 w-44 rounded-full border border-[#1d7dff]/28" />
      <div className="absolute -right-3 -top-8 h-36 w-36 rounded-full border border-[#57a8ff]/16" />
      <svg className="absolute inset-0 h-full w-full text-[#287dff]/25" viewBox="0 0 260 90" preserveAspectRatio="none" fill="none">
        <path d="M12 82 C84 12, 168 6, 260 44" stroke="currentColor" strokeWidth="1.2" />
        <path d="M68 90 C136 35, 194 28, 260 60" stroke="currentColor" strokeWidth="0.8" opacity="0.72" />
      </svg>
    </div>
  );
}

export function UclPlayerRankingCompact({
  players,
  onOpenFull,
  onPlayerClick,
}: {
  players: UclRankingPlayer[];
  onOpenFull: () => void;
  onPlayerClick: (playerId: number) => void;
}) {
  return (
    <div className="relative z-10">
      <div className="relative mb-4 overflow-hidden border-b border-[#1a5c96]/28 pb-4">
        <UclHeaderAtmosphere />
        <div className="relative z-10 flex items-center gap-3">
          <CompetitionMark compact />
          <div className="min-w-0">
            <h3 className="text-[17px] font-black uppercase tracking-[0.02em] text-white sm:text-xl">
              Топ игроков ЛЧ
            </h3>
            <p className="mt-0.5 text-[11px] font-medium text-[#7898bc]">
              Лидеры по очкам за все туры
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
              className={`group flex w-full items-center gap-3 rounded-xl border px-2.5 py-2.5 text-left transition hover:border-[#2f8cff]/55 hover:bg-[#07203f]/75 ${tone.row}`}
            >
              <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-sm font-black ${tone.badge}`}>
                {rank}
              </div>

              <PlayerAvatar
                id={player.id}
                name={player.name}
                className="h-11 w-11 shrink-0 rounded-full border border-[#3778b6]/30 bg-[#031126] object-cover"
              />

              <div className="min-w-0 flex-1">
                <div className="truncate text-[13px] font-extrabold tracking-[0.01em] text-white">
                  {player.name}
                </div>
                <div className="mt-1 flex min-w-0 items-center gap-2">
                  <span className="shrink-0 rounded-md border border-[#285f92]/35 bg-[#09213d] px-1.5 py-0.5 text-[9px] font-black text-[#aac9ef]">
                    {POSITION_LABELS[player.position] || player.position}
                  </span>

                  <div className="flex min-w-0 items-center gap-1.5">
                    <ClubCrest player={player} />
                    <span className="truncate text-[10px] font-medium text-[#7898bc]">
                      {player.teams?.name || 'Клуб не указан'}
                    </span>
                  </div>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="text-xl font-black tabular-nums leading-none text-white">
                  {pointsOf(player)}
                </div>
                <div className="mt-1 text-[9px] font-bold uppercase tracking-wide text-[#7898bc]">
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
        className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl border border-[#2182ff]/70 bg-[linear-gradient(180deg,rgba(12,50,101,0.7),rgba(4,24,55,0.88))] px-4 py-3.5 text-[11px] font-black uppercase tracking-[0.08em] text-white shadow-[0_0_22px_rgba(20,106,255,0.12)] transition hover:border-[#57a6ff] hover:bg-[#0b3263]"
      >
        Смотреть полный рейтинг
        <ChevronRight className="h-4 w-4 text-[#58a9ff]" strokeWidth={2.2} />
      </button>
    </div>
  );
}

export function UclPlayerRankingModal({
  players,
  isOpen,
  onClose,
  onPlayerClick,
}: {
  players: UclRankingPlayer[];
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#000817]/88 p-0 backdrop-blur-md sm:p-4"
      role="dialog" aria-modal="true" aria-label="Лучшие игроки ЛЧ" tabIndex={-1}
      ref={node => { if (node && !node.contains(document.activeElement)) node.focus(); }}
      onKeyDown={event => { if (event.key === 'Escape') onClose(); }}>
      <div className="flex h-[100dvh] w-full max-w-[1180px] flex-col overflow-hidden border-[#1b5d99]/45 bg-[#011126] shadow-[0_28px_90px_rgba(0,0,0,0.58)] sm:h-[92vh] sm:rounded-[28px] sm:border">
        <div className="relative shrink-0 overflow-hidden border-b border-[#19578d]/28 bg-[#03162e] px-4 pb-4 pt-4 sm:px-6 sm:pb-5 sm:pt-5">
          <UclHeaderAtmosphere />

          <div className="relative z-10 flex items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-3">
              <CompetitionMark />
              <div className="min-w-0">
                <h2 className="text-[19px] font-black uppercase tracking-[0.02em] text-white sm:text-2xl">
                  Топ-100 игроков ЛЧ
                </h2>
                <p className="mt-1 text-[11px] font-medium text-[#7d9dc2] sm:text-xs">
                  Рейтинг игроков по набранным очкам
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#1f578d]/45 bg-[#061a34]/75 text-[#a7c3e4] transition hover:border-[#438fd7] hover:text-white"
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
                      ? 'border-[#2e8cff] bg-[#126cff]/25 text-white shadow-[0_0_16px_rgba(25,115,255,0.28)]'
                      : 'border-[#164875]/45 bg-[#04172e]/70 text-[#a5bddb] hover:border-[#2b6da8] hover:text-white'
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
                className="w-full appearance-none rounded-xl border border-[#1c588f]/55 bg-[#04172e]/90 py-2.5 pl-3 pr-9 text-[11px] font-bold text-[#c3d8f0] outline-none transition focus:border-[#318cff] sm:w-[190px]"
              >
                <option value="points-desc">Сортировка: Очки ↓</option>
                <option value="price-desc">Сортировка: Цена ↓</option>
              </select>
              <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-[#6fa7e0]" />
            </label>
          </div>
        </div>

        <div className="hidden shrink-0 grid-cols-[48px_minmax(210px,1.6fr)_minmax(135px,1fr)_80px_70px_70px_65px_26px] items-center gap-3 border-b border-[#164978]/32 px-5 py-2.5 text-[9px] font-black uppercase tracking-[0.09em] text-[#6686aa] md:grid">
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
            <div className="divide-y divide-[#10436f]/30">
              {visiblePlayers.map((player, idx) => {
                const rank = idx + 1;
                const tone = rankTone(rank);

                return (
                  <button
                    key={player.id}
                    type="button"
                    onClick={() => onPlayerClick(player.id)}
                    className={`group w-full rounded-xl border border-transparent px-2 py-2.5 text-left transition hover:border-[#1d6bb0]/40 hover:bg-[#06203e]/65 sm:px-3 ${rank <= 3 ? tone.row : ''}`}
                  >
                    <div className="grid grid-cols-[34px_44px_minmax(0,1fr)_54px] items-center gap-2 md:hidden">
                      <div className={`flex h-7 w-7 items-center justify-center rounded-lg border text-[12px] font-black ${tone.badge}`}>
                        {rank}
                      </div>

                      <PlayerAvatar
                        id={player.id}
                        name={player.name}
                        className="h-10 w-10 rounded-full border border-[#3778b6]/30 bg-[#031126] object-cover"
                      />

                      <div className="min-w-0">
                        <div className="truncate text-[12px] font-extrabold text-white">{player.name}</div>
                        <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[9px] text-[#7898bc]">
                          <ClubCrest player={player} />
                          <span className="max-w-[42%] truncate">{player.teams?.name || '—'}</span>
                          <span className="text-[#315f90]">•</span>
                          <span className="font-bold text-[#9fc3ed]">{POSITION_LABELS[player.position] || player.position}</span>
                          <span className="text-[#315f90]">•</span>
                          <span>{priceOf(player).toFixed(1)}</span>
                          <span className="text-[#315f90]">•</span>
                          <span>{player.matches_played || 0} мат.</span>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-lg font-black tabular-nums text-white">{pointsOf(player)}</div>
                        <ChevronRight className="ml-auto mt-1 h-3.5 w-3.5 text-[#3e8bd4] transition group-hover:translate-x-0.5" />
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
                          className="h-10 w-10 shrink-0 rounded-full border border-[#3778b6]/30 bg-[#031126] object-cover"
                        />
                        <span className="truncate text-[12px] font-extrabold text-white">{player.name}</span>
                      </div>

                      <div className="flex min-w-0 items-center gap-2">
                        <ClubCrest player={player} size="medium" />
                        <span className="truncate text-[10px] font-medium text-[#8aa7c8]">
                          {player.teams?.name || 'Клуб не указан'}
                        </span>
                      </div>

                      <span className="text-[10px] font-bold text-[#a9c6e9]">
                        {POSITION_LABELS[player.position] || player.position}
                      </span>

                      <span className="text-right text-base font-black tabular-nums text-white">
                        {pointsOf(player)}
                      </span>

                      <span className="text-right text-[11px] font-medium tabular-nums text-[#aac0db]">
                        {priceOf(player).toFixed(1)}
                      </span>

                      <span className="text-right text-[11px] font-medium tabular-nums text-[#aac0db]">
                        {player.matches_played || 0}
                      </span>

                      <ChevronRight className="h-4 w-4 text-[#367fc6] transition group-hover:translate-x-0.5 group-hover:text-[#68b0ff]" />
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="flex h-full min-h-56 items-center justify-center text-center text-xs font-bold uppercase tracking-wider text-[#6382a6]">
              Нет игроков для выбранного фильтра
            </div>
          )}
        </div>

        <div className="shrink-0 border-t border-[#174a77]/32 bg-[#021126] px-4 py-3 text-right text-[10px] font-medium text-[#7595b8] sm:px-6">
          Показано {visiblePlayers.length} из {filteredPlayers.length}
        </div>
      </div>
    </div>
  );
}
