'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import { useRouter, useSearchParams } from 'next/navigation';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type LeagueKey = 'epl' | 'ucl';
type LeaderboardMode = 'overall' | LeagueKey;
type LeaderboardTab = 'global' | 'private';

interface TeamRow {
  user_id: string;
  league: string;
  total_points: number | string | null;
  team_name?: string | null;
}

interface SquadRow {
  user_id: string;
  league: string;
  gameweek_id: number | string;
  total_points: number | string | null;
  prediction_points?: number | string | null;
}

interface ProfileRow {
  id: string;
  nickname?: string | null;
  avatar_url?: string | null;
}

interface PrivateLeague {
  id: string;
  name: string;
  code?: string | null;
  owner_id?: string | null;
}

interface RankingRow {
  userId: string;
  userName: string;
  avatarUrl: string | null;
  eplPoints: number;
  uclPoints: number;
  roundPoints: number;
  totalPoints: number;
  rank: number;
  hasBallonDorBonus: boolean;
}

interface RankingDataset {
  teams: TeamRow[];
  squads: SquadRow[];
  profiles: Record<string, ProfileRow>;
  ballonDorWinners: Set<string>;
}

interface CurrentGameweeks {
  epl: number | null;
  ucl: number | null;
}

interface GameweekRow {
  id: number | string;
  league?: string | null;
  season_id?: number | string | null;
  is_current?: boolean | null;
}

const ICON_ROOT = '/icons/leaderboard-v2';
const PAGE_SIZE = 20;

const MODE_META: Record<
  LeaderboardMode,
  {
    title: string;
    subtitle: string;
    icon: string;
    accent: string;
    accentSoft: string;
  }
> = {
  overall: {
    title: 'Общий рейтинг',
    subtitle: 'Сумма очков АПЛ + ЛЧ',
    icon: `${ICON_ROOT}/overall-rating-v4.svg`,
    accent: '#31e58b',
    accentSoft: 'rgba(49,229,139,.18)',
  },
  epl: {
    title: 'АПЛ 26/27',
    subtitle: 'Англия',
    icon: '/icons/navigation/competition-epl.png',
    accent: '#31e58b',
    accentSoft: 'rgba(49,229,139,.18)',
  },
  ucl: {
    title: 'Лига чемпионов 26/27',
    subtitle: 'Европа',
    icon: '/icons/navigation/competition-ucl.png',
    accent: '#3b82f6',
    accentSoft: 'rgba(59,130,246,.18)',
  },
};

function LockedIcon({
  src,
  className = 'h-5 w-5',
}: {
  src: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{
        maskImage: `url(${src})`,
        WebkitMaskImage: `url(${src})`,
        maskRepeat: 'no-repeat',
        WebkitMaskRepeat: 'no-repeat',
        maskPosition: 'center',
        WebkitMaskPosition: 'center',
        maskSize: 'contain',
        WebkitMaskSize: 'contain',
      }}
    />
  );
}

function toNumber(value: number | string | null | undefined) {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
}

function formatPoints(value: number) {
  return new Intl.NumberFormat('ru-RU', {
    maximumFractionDigits: 1,
  }).format(value);
}

function normalizePrivateLeague(value: unknown): PrivateLeague | null {
  if (!value) return null;
  if (Array.isArray(value)) {
    const first = value[0];
    return first && typeof first === 'object' ? (first as PrivateLeague) : null;
  }
  return typeof value === 'object' ? (value as PrivateLeague) : null;
}

function profileName(
  userId: string,
  profiles: Record<string, ProfileRow>,
  teamNameFallback: Map<string, string>
) {
  return (
    profiles[userId]?.nickname?.trim() ||
    teamNameFallback.get(userId) ||
    'Менеджер'
  );
}

function buildRankings(
  dataset: RankingDataset,
  mode: LeaderboardMode,
  currentGameweeks: CurrentGameweeks
): RankingRow[] {
  const totals = new Map<string, { epl: number; ucl: number }>();
  const fallbackNames = new Map<string, string>();

  for (const team of dataset.teams) {
    if (team.league !== 'epl' && team.league !== 'ucl') continue;

    const current = totals.get(team.user_id) || { epl: 0, ucl: 0 };
    current[team.league] = toNumber(team.total_points);
    totals.set(team.user_id, current);

    if (team.team_name?.trim()) {
      fallbackNames.set(team.user_id, team.team_name.trim());
    }
  }

  const latestSnapshotGameweek: Record<LeagueKey, number> = {
    epl: 0,
    ucl: 0,
  };

  for (const squad of dataset.squads) {
    if (squad.league !== 'epl' && squad.league !== 'ucl') continue;
    const gw = toNumber(squad.gameweek_id);
    if (gw > latestSnapshotGameweek[squad.league]) {
      latestSnapshotGameweek[squad.league] = gw;
    }
  }

  const latestScoredGameweek: Record<LeagueKey, number> = {
    epl: 0,
    ucl: 0,
  };

  for (const squad of dataset.squads) {
    if (squad.league !== 'epl' && squad.league !== 'ucl') continue;
    const roundTotal =
      toNumber(squad.total_points) + toNumber(squad.prediction_points);

    if (roundTotal === 0) continue;

    const gw = toNumber(squad.gameweek_id);
    if (gw > latestScoredGameweek[squad.league]) {
      latestScoredGameweek[squad.league] = gw;
    }
  }

  const targetGameweek: Record<LeagueKey, number> = {
    epl:
      latestScoredGameweek.epl ||
      currentGameweeks.epl ||
      latestSnapshotGameweek.epl,
    ucl:
      latestScoredGameweek.ucl ||
      currentGameweeks.ucl ||
      latestSnapshotGameweek.ucl,
  };

  const latestRoundPoints: Record<LeagueKey, Map<string, number>> = {
    epl: new Map(),
    ucl: new Map(),
  };

  for (const squad of dataset.squads) {
    if (squad.league !== 'epl' && squad.league !== 'ucl') continue;
    const gw = toNumber(squad.gameweek_id);
    if (gw !== targetGameweek[squad.league]) continue;

    const roundTotal =
      toNumber(squad.total_points) + toNumber(squad.prediction_points);
    latestRoundPoints[squad.league].set(
      squad.user_id,
      (latestRoundPoints[squad.league].get(squad.user_id) || 0) + roundTotal
    );
  }

  const hasLeagueRow = (userId: string, league: LeagueKey) =>
    dataset.teams.some(
      (team) => team.user_id === userId && team.league === league
    );

  const eligibleUserIds = Array.from(totals.keys()).filter((userId) => {
    if (mode === 'overall') return true;
    return hasLeagueRow(userId, mode);
  });

  const rows = eligibleUserIds.map((userId) => {
      const points = totals.get(userId) || { epl: 0, ucl: 0 };
      const totalPoints =
        mode === 'overall'
          ? points.epl + points.ucl
          : mode === 'epl'
            ? points.epl
            : points.ucl;

      const roundPoints =
        mode === 'overall'
          ? 0
          : latestRoundPoints[mode].get(userId) || 0;

      return {
        userId,
        userName: profileName(userId, dataset.profiles, fallbackNames),
        avatarUrl: dataset.profiles[userId]?.avatar_url || null,
        eplPoints: points.epl,
        uclPoints: points.ucl,
        roundPoints,
        totalPoints,
        rank: 0,
        hasBallonDorBonus: dataset.ballonDorWinners.has(userId),
      };
    })
    .sort((a, b) => {
      if (b.totalPoints !== a.totalPoints) return b.totalPoints - a.totalPoints;
      if (b.eplPoints !== a.eplPoints) return b.eplPoints - a.eplPoints;
      if (b.uclPoints !== a.uclPoints) return b.uclPoints - a.uclPoints;
      return a.userName.localeCompare(b.userName, 'ru');
    });

  return rows.map((row, index) => ({ ...row, rank: index + 1 }));
}

function Avatar({
  row,
  size = 'md',
}: {
  row: RankingRow;
  size?: 'sm' | 'md' | 'lg';
}) {
  const sizeClass =
    size === 'lg'
      ? 'h-16 w-16 sm:h-[72px] sm:w-[72px]'
      : size === 'md'
        ? 'h-10 w-10'
        : 'h-8 w-8';

  return (
    <div
      className={`${sizeClass} flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/15 bg-[#111b28] font-black text-white shadow-lg`}
    >
      {row.avatarUrl ? (
        <img
          src={row.avatarUrl}
          alt=""
          className="h-full w-full object-cover"
        />
      ) : (
        <span className={size === 'lg' ? 'text-lg' : 'text-xs'}>
          {row.userName.slice(0, 1).toUpperCase()}
        </span>
      )}
    </div>
  );
}

function ModeCards({
  mode,
  onChange,
}: {
  mode: LeaderboardMode;
  onChange: (mode: LeaderboardMode) => void;
}) {
  return (
    <div className="-mx-3 flex gap-3 overflow-x-auto px-3 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0">
      {(['overall', 'epl', 'ucl'] as LeaderboardMode[]).map((itemMode) => {
        const meta = MODE_META[itemMode];
        const active = mode === itemMode;

        const background =
          itemMode === 'overall'
            ? 'linear-gradient(110deg, rgba(8,30,25,.98), rgba(6,16,31,.98) 55%, rgba(8,20,43,.98))'
            : itemMode === 'epl'
              ? 'linear-gradient(110deg, rgba(6,22,15,.98), rgba(8,42,26,.98))'
              : 'linear-gradient(110deg, rgba(7,17,34,.98), rgba(10,27,62,.98))';

        return (
          <button
            key={itemMode}
            type="button"
            onClick={() => onChange(itemMode)}
            className="relative min-h-[104px] min-w-[286px] overflow-hidden rounded-2xl border p-4 text-left transition duration-200 hover:-translate-y-0.5 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/20 sm:min-w-0"
            style={{
              background,
              borderColor: active ? `${meta.accent}99` : 'rgba(255,255,255,.08)',
              boxShadow: active
                ? `0 0 0 1px ${meta.accent}33, 0 16px 36px ${meta.accentSoft}`
                : '0 12px 30px rgba(0,0,0,.22)',
            }}
          >
            <span
              className="absolute -bottom-8 right-4 h-20 w-32 rounded-full blur-3xl"
              style={{ backgroundColor: meta.accentSoft }}
            />
            <div className="relative flex items-center gap-3">
              <div
                className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border bg-black/20"
                style={{
                  color: meta.accent,
                  borderColor: active
                    ? `${meta.accent}66`
                    : 'rgba(255,255,255,.08)',
                }}
              >
                <LockedIcon src={meta.icon} className="h-7 w-7" />
              </div>
              <div className="min-w-0">
                <div className="line-clamp-2 text-sm font-black uppercase leading-5 tracking-wide text-white sm:truncate">
                  {meta.title}
                </div>
                <div className="mt-1 text-xs font-semibold text-slate-400">
                  {meta.subtitle}
                </div>
              </div>
              {active && (
                <div
                  className="ml-auto flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
                  style={{ color: meta.accent }}
                >
                  <LockedIcon
                    src={`${ICON_ROOT}/league-card-check.svg`}
                    className="h-7 w-7"
                  />
                </div>
              )}
            </div>
          </button>
        );
      })}
    </div>
  );
}

function TopHero({
  rows,
  mode,
}: {
  rows: RankingRow[];
  mode: LeaderboardMode;
}) {
  if (rows.length === 0) return null;

  const topRows = rows.slice(0, 3);

  const renderCard = (
    row: RankingRow,
    {
      compact = false,
      winner = false,
    }: {
      compact?: boolean;
      winner?: boolean;
    } = {}
  ) => {
    const accent =
      row.rank === 1
        ? '#f6c84c'
        : row.rank === 2
          ? '#c7d2e0'
          : '#e58a58';

    return (
      <div
        key={row.userId}
        className={`relative flex min-w-0 flex-col items-center rounded-2xl border text-center ${
          compact ? 'px-2 py-3.5' : 'px-3 py-5'
        } ${winner ? 'sm:-translate-y-2' : ''}`}
        style={{
          borderColor: `${accent}4d`,
          background:
            row.rank === 1
              ? 'linear-gradient(180deg, rgba(245,195,64,.13), rgba(8,15,25,.68))'
              : 'linear-gradient(180deg, rgba(255,255,255,.035), rgba(8,15,25,.64))',
          boxShadow:
            row.rank === 1
              ? '0 18px 40px rgba(212,164,44,.12)'
              : '0 12px 28px rgba(0,0,0,.18)',
        }}
      >
        {row.rank === 1 && (
          <div className="mb-2 text-[#f6c84c]">
            <LockedIcon
              src={`${ICON_ROOT}/leader-crown-v2.svg`}
              className={compact ? 'h-5 w-5' : 'h-6 w-6'}
            />
          </div>
        )}

        <div className="flex items-center justify-center gap-3">
          <span
            className={`font-black ${
              compact ? 'text-2xl' : 'text-3xl sm:text-4xl'
            }`}
            style={{ color: accent }}
          >
            {row.rank}
          </span>
          <Avatar row={row} size={compact ? 'md' : 'lg'} />
        </div>

        <div className={`mt-3 max-w-full font-black text-white flex items-center justify-center gap-1.5 ${compact ? 'text-xs' : 'text-sm'}`}>
          <span className="truncate">{row.userName}</span>
          {row.hasBallonDorBonus && (
            <img src="/ballon-dor.png" alt="Золотой мяч" className="w-3.5 h-3.5 object-contain shrink-0 drop-shadow-[0_0_5px_rgba(245,158,11,0.6)]" title="Угадал обладателя Золотого мяча (+5 очков)" />
          )}
        </div>

        <div
          className={`mt-1 font-black ${compact ? 'text-base' : 'text-lg'}`}
          style={{ color: accent }}
        >
          {formatPoints(row.totalPoints)} очков
        </div>

        {mode === 'overall' ? (
          <div className="mt-3 flex flex-wrap justify-center gap-1.5">
            <span className="rounded-full border border-emerald-400/30 bg-emerald-400/10 px-2 py-1 text-[10px] font-black text-emerald-300">
              АПЛ {formatPoints(row.eplPoints)}
            </span>
            <span className="rounded-full border border-blue-400/30 bg-blue-400/10 px-2 py-1 text-[10px] font-black text-blue-300">
              ЛЧ {formatPoints(row.uclPoints)}
            </span>
          </div>
        ) : (
          <div className="mt-3 text-[10px] font-bold uppercase tracking-wider text-slate-500">
            За тур {formatPoints(row.roundPoints)}
          </div>
        )}
      </div>
    );
  };

  const desktopRows =
    topRows.length >= 3 ? [topRows[1], topRows[0], topRows[2]] : topRows;

  return (
    <>
      <div
        className={`hidden items-end gap-5 px-4 py-5 sm:grid ${
          desktopRows.length === 1
            ? 'mx-auto max-w-sm grid-cols-1'
            : desktopRows.length === 2
              ? 'mx-auto max-w-2xl grid-cols-2'
              : 'grid-cols-3'
        }`}
      >
        {desktopRows.map((row) =>
          renderCard(row, { winner: row.rank === 1 })
        )}
      </div>

      <div className="space-y-3 px-1 py-2 sm:hidden">
        {topRows[0] && renderCard(topRows[0], { winner: true, compact: true })}
        {topRows.length > 1 && (
          <div className="grid grid-cols-2 gap-3">
            {topRows.slice(1, 3).map((row) =>
              renderCard(row, { compact: true })
            )}
          </div>
        )}
      </div>
    </>
  );
}

function MyPosition({
  row,
  mode,
}: {
  row: RankingRow | null;
  mode: LeaderboardMode;
}) {
  return (
    <div className="rounded-2xl border border-emerald-400/35 bg-emerald-400/[0.08] px-4 py-3 shadow-[0_8px_28px_rgba(0,0,0,.18)]">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="flex shrink-0 items-center gap-2 text-emerald-300">
          <LockedIcon src={`${ICON_ROOT}/my-rank.svg`} className="h-5 w-5" />
          <span className="text-[11px] font-black uppercase tracking-wider">
            Ваша позиция
          </span>
        </div>

        {row ? (
          <>
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <div className="w-8 shrink-0 text-center text-lg font-black text-white">
                {row.rank}
              </div>
              <Avatar row={row} size="sm" />
              <div className="min-w-0 flex items-center gap-1.5 text-sm font-black text-white">
                <span className="truncate">{row.userName}</span>
                {row.hasBallonDorBonus && (
                  <img src="/ballon-dor.png" alt="Золотой мяч" className="w-3.5 h-3.5 object-contain shrink-0 drop-shadow-[0_0_5px_rgba(245,158,11,0.6)]" title="Угадал обладателя Золотого мяча (+5 очков)" />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:justify-end">
              {mode === 'overall' ? (
                <>
                  <span className="rounded-full bg-emerald-400/10 px-2.5 py-1 text-[10px] font-black text-emerald-300">
                    АПЛ {formatPoints(row.eplPoints)}
                  </span>
                  <span className="rounded-full bg-blue-400/10 px-2.5 py-1 text-[10px] font-black text-blue-300">
                    ЛЧ {formatPoints(row.uclPoints)}
                  </span>
                </>
              ) : (
                <span className="text-xs font-bold text-slate-400">
                  За тур {formatPoints(row.roundPoints)}
                </span>
              )}
              <span className="text-sm font-black text-white">
                {formatPoints(row.totalPoints)} очков
              </span>
              <span
                className="text-xs font-bold text-slate-500"
                title="История позиции пока не хранится надёжно"
              >
                —
              </span>
            </div>
          </>
        ) : (
          <div className="text-sm font-semibold text-slate-400">
            Вы пока не участвуете в этом рейтинге.
          </div>
        )}
      </div>
    </div>
  );
}

function DesktopHeader({ mode }: { mode: LeaderboardMode }) {
  return (
    <div
      className={`hidden items-center gap-3 rounded-xl bg-white/[0.025] px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-500 md:grid ${
        mode === 'overall'
          ? 'grid-cols-[56px_minmax(220px,1fr)_120px_120px_120px_120px]'
          : 'grid-cols-[56px_minmax(220px,1fr)_130px_130px_130px]'
      }`}
    >
      <span className="text-center">#</span>
      <span>Менеджер</span>
      {mode === 'overall' ? (
        <>
          <span className="text-right">АПЛ</span>
          <span className="text-right">ЛЧ</span>
          <span className="text-right">Всего</span>
          <span className="text-right">Изменение</span>
        </>
      ) : (
        <>
          <span className="text-right">За тур</span>
          <span className="text-right">Всего</span>
          <span className="text-right">Изменение</span>
        </>
      )}
    </div>
  );
}

function RankingItem({
  row,
  mode,
  currentUserId,
}: {
  row: RankingRow;
  mode: LeaderboardMode;
  currentUserId: string | null;
}) {
  const isMe = row.userId === currentUserId;

  return (
    <>
      <div
        className={`hidden items-center gap-3 rounded-xl border px-4 py-3 transition md:grid ${
          mode === 'overall'
            ? 'grid-cols-[56px_minmax(220px,1fr)_120px_120px_120px_120px]'
            : 'grid-cols-[56px_minmax(220px,1fr)_130px_130px_130px]'
        } ${
          isMe
            ? 'border-emerald-400/20 bg-emerald-400/[0.06]'
            : 'border-white/[0.035] bg-black/20 hover:border-white/[0.08]'
        }`}
      >
        <div className="text-center text-xs font-black text-slate-500">
          {row.rank}
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <Avatar row={row} size="sm" />
          <div className="min-w-0 flex items-center gap-1.5 text-sm font-bold text-white">
            <span className="truncate">{row.userName}</span>
            {row.hasBallonDorBonus && (
              <img src="/ballon-dor.png" alt="Золотой мяч" className="w-3.5 h-3.5 object-contain shrink-0 drop-shadow-[0_0_5px_rgba(245,158,11,0.6)]" title="Угадал обладателя Золотого мяча (+5 очков)" />
            )}
            {isMe && (
              <span className="text-[10px] font-black text-emerald-300 shrink-0">
                (Вы)
              </span>
            )}
          </div>
        </div>

        {mode === 'overall' ? (
          <>
            <div className="text-right text-sm font-black text-emerald-300">
              {formatPoints(row.eplPoints)}
            </div>
            <div className="text-right text-sm font-black text-blue-300">
              {formatPoints(row.uclPoints)}
            </div>
            <div className="text-right text-sm font-black text-white">
              {formatPoints(row.totalPoints)}
            </div>
            <div
              className="text-right text-sm font-bold text-slate-500"
              title="История позиции пока не хранится надёжно"
            >
              —
            </div>
          </>
        ) : (
          <>
            <div className="text-right text-sm font-bold text-slate-300">
              {formatPoints(row.roundPoints)}
            </div>
            <div className="text-right text-sm font-black text-white">
              {formatPoints(row.totalPoints)}
            </div>
            <div
              className="text-right text-sm font-bold text-slate-500"
              title="История позиции пока не хранится надёжно"
            >
              —
            </div>
          </>
        )}
      </div>

      <div
        className={`rounded-xl border p-3 md:hidden ${
          isMe
            ? 'border-emerald-400/25 bg-emerald-400/[0.07]'
            : 'border-white/[0.05] bg-black/20'
        }`}
      >
        <div className="flex items-center gap-3">
          <div className="w-6 shrink-0 text-center text-xs font-black text-slate-500">
            {row.rank}
          </div>
          <Avatar row={row} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 text-sm font-black text-white">
              <span className="truncate">{row.userName}</span>
              {row.hasBallonDorBonus && (
                <img src="/ballon-dor.png" alt="Золотой мяч" className="w-3.5 h-3.5 object-contain shrink-0 drop-shadow-[0_0_5px_rgba(245,158,11,0.6)]" title="Угадал обладателя Золотого мяча (+5 очков)" />
              )}
              {isMe && (
                <span className="text-[10px] text-emerald-300 shrink-0">
                  (Вы)
                </span>
              )}
            </div>

            {mode === 'overall' ? (
              <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-bold">
                <span className="text-emerald-300">
                  АПЛ {formatPoints(row.eplPoints)}
                </span>
                <span className="text-blue-300">
                  ЛЧ {formatPoints(row.uclPoints)}
                </span>
              </div>
            ) : (
              <div className="mt-1 text-[10px] font-bold text-slate-500">
                За тур {formatPoints(row.roundPoints)}
              </div>
            )}
          </div>
          <div className="text-right">
            <div className="text-sm font-black text-white">
              {formatPoints(row.totalPoints)}
            </div>
            <div className="text-[9px] font-bold uppercase tracking-wide text-slate-600">
              всего
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

function Pagination({
  page,
  totalPages,
  onPage,
}: {
  page: number;
  totalPages: number;
  onPage: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  return (
    <div className="flex items-center justify-between gap-3 pt-2">
      <span className="text-xs font-semibold text-slate-500">
        Страница {page} из {totalPages}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPage(page - 1)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-black/25 text-slate-300 transition hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-25"
          aria-label="Предыдущая страница"
        >
          <LockedIcon
            src={`${ICON_ROOT}/pagination-prev.svg`}
            className="h-5 w-5"
          />
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPage(page + 1)}
          className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-black/25 text-slate-300 transition hover:bg-white/[0.05] disabled:cursor-not-allowed disabled:opacity-25"
          aria-label="Следующая страница"
        >
          <LockedIcon
            src={`${ICON_ROOT}/pagination-next.svg`}
            className="h-5 w-5"
          />
        </button>
      </div>
    </div>
  );
}

function LeaderboardPanel({
  title,
  subtitle,
  mode,
  rows,
  currentUserId,
  page,
  onPage,
}: {
  title: string;
  subtitle: string;
  mode: LeaderboardMode;
  rows: RankingRow[];
  currentUserId: string | null;
  page: number;
  onPage: (page: number) => void;
}) {
  const topCount = Math.min(3, rows.length);
  const tableRows = rows.slice(topCount);
  const totalPages = Math.max(1, Math.ceil(tableRows.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = tableRows.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );
  const myRow = rows.find((row) => row.userId === currentUserId) || null;

  useEffect(() => {
    if (page !== safePage) onPage(safePage);
  }, [page, safePage, onPage]);

  return (
    <section className="overflow-hidden rounded-[22px] border border-white/[0.07] bg-[#09111d]/90 shadow-[0_24px_70px_rgba(0,0,0,.38)] backdrop-blur-2xl">
      <div className="border-b border-white/[0.06] px-4 py-5 sm:px-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h2 className="text-xl font-black uppercase tracking-wide text-white sm:text-2xl">
              {title}
            </h2>
            <p className="mt-1 text-xs font-semibold text-slate-400 sm:text-sm">
              {subtitle}
            </p>
          </div>
          <div className="flex items-center gap-2 text-slate-400">
            <LockedIcon
              src={`${ICON_ROOT}/participants.svg`}
              className="h-5 w-5"
            />
            <span className="text-xs font-bold">
              {rows.length} {rows.length === 1 ? 'участник' : 'участников'}
            </span>
          </div>
        </div>
      </div>

      {rows.length > 0 ? (
        <div className="space-y-4 p-3 sm:p-5">
          <TopHero rows={rows} mode={mode} />
          <MyPosition row={myRow} mode={mode} />

          {tableRows.length > 0 && (
            <div className="space-y-2">
              <DesktopHeader mode={mode} />
              {paginated.map((row) => (
                <RankingItem
                  key={row.userId}
                  row={row}
                  mode={mode}
                  currentUserId={currentUserId}
                />
              ))}
            </div>
          )}

          <Pagination page={safePage} totalPages={totalPages} onPage={onPage} />
        </div>
      ) : (
        <div className="px-5 py-16 text-center">
          <div className="text-base font-black text-white">
            Пока нет участников
          </div>
          <div className="mt-2 text-sm text-slate-500">
            Рейтинг появится, когда будут доступны команды и очки.
          </div>
        </div>
      )}
    </section>
  );
}

function PrivateLeagueList({
  leagues,
  onSelect,
}: {
  leagues: PrivateLeague[];
  onSelect: (league: PrivateLeague) => void;
}) {
  if (leagues.length === 0) {
    return (
      <div className="rounded-[22px] border border-white/[0.07] bg-[#09111d]/88 px-5 py-14 text-center backdrop-blur-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.03] text-slate-300">
          <LockedIcon src={`${ICON_ROOT}/tab-private.svg`} className="h-7 w-7" />
        </div>
        <div className="mt-4 text-base font-black text-white">
          Приватных лиг пока нет
        </div>
        <div className="mx-auto mt-2 max-w-md text-sm leading-6 text-slate-500">
          Здесь появятся приватные лиги, в которых вы участвуете.
        </div>
      </div>
    );
  }

  return (
    <div className="rounded-[22px] border border-white/[0.07] bg-[#09111d]/88 p-4 backdrop-blur-2xl sm:p-5">
      <div className="mb-4">
        <h2 className="text-lg font-black uppercase tracking-wide text-white">
          Мои лиги
        </h2>
        <p className="mt-1 text-xs font-semibold text-slate-500">
          Выберите приватную лигу для просмотра рейтинга.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {leagues.map((league) => (
          <button
            type="button"
            key={league.id}
            onClick={() => onSelect(league)}
            className="group rounded-2xl border border-white/[0.07] bg-black/20 p-4 text-left transition hover:border-emerald-400/25 hover:bg-emerald-400/[0.04]"
          >
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.03] text-slate-300 transition group-hover:text-emerald-300">
                <LockedIcon
                  src={`${ICON_ROOT}/tab-private.svg`}
                  className="h-6 w-6"
                />
              </div>
              <div className="min-w-0">
                <div className="truncate text-sm font-black text-white">
                  {league.name}
                </div>
                <div className="mt-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Открыть рейтинг
                </div>
              </div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

export default function LeaderboardSystemV2() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialLeague = searchParams.get('league');
  const [tab, setTab] = useState<LeaderboardTab>('global');
  const [mode, setMode] = useState<LeaderboardMode>(
    initialLeague === 'epl' || initialLeague === 'ucl'
      ? initialLeague
      : 'overall'
  );
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [globalDataset, setGlobalDataset] = useState<RankingDataset>({
    teams: [],
    squads: [],
    profiles: {},
    ballonDorWinners: new Set()
  });
  const [currentGameweeks, setCurrentGameweeks] = useState<CurrentGameweeks>({
    epl: null,
    ucl: null,
  });
  const [privateLeagues, setPrivateLeagues] = useState<PrivateLeague[]>([]);
  const [selectedPrivateLeague, setSelectedPrivateLeague] =
    useState<PrivateLeague | null>(null);
  const [privateDataset, setPrivateDataset] = useState<RankingDataset | null>(
    null
  );
  const [loadingPrivate, setLoadingPrivate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [errorText, setErrorText] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const league = searchParams.get('league');
    if (league === 'epl' || league === 'ucl') {
      setMode(league);
    } else if (tab === 'global') {
      setMode('overall');
    }
  }, [searchParams, tab]);

  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        setLoading(true);
        setErrorText(null);

        const {
          data: { session },
        } = await supabase.auth.getSession();

        if (!session) {
          router.push('/auth');
          return;
        }

        if (!alive) return;
        setCurrentUserId(session.user.id);

        const [teamsResult, squadsResult, membershipsResult, gameweeksResult, bdpResult] =
          await Promise.all([
            supabase
              .from('user_teams')
              .select('user_id, league, total_points, team_name')
              .in('league', ['epl', 'ucl'])
              .limit(1000),
            supabase
              .from('user_squads')
              .select(
                'user_id, league, gameweek_id, total_points, prediction_points'
              )
              .in('league', ['epl', 'ucl'])
              .limit(5000),
            supabase
              .from('league_members')
              .select('league_id, leagues(id, name, code, owner_id)')
              .eq('user_id', session.user.id),
            supabase
              .from('gameweeks')
              .select('id, league, season_id, is_current')
              .eq('is_current', true)
              .limit(20),
            supabase
              .from('ballon_dor_predictions')
              .select('user_id')
              .eq('is_correct', true)
          ]);

        if (teamsResult.error) throw teamsResult.error;
        if (squadsResult.error) throw squadsResult.error;
        if (membershipsResult.error) throw membershipsResult.error;
        if (gameweeksResult.error) throw gameweeksResult.error;

        const teams = (teamsResult.data || []) as TeamRow[];
        const squads = (squadsResult.data || []) as SquadRow[];

        const userIds = Array.from(
          new Set([
            session.user.id,
            ...teams.map((row) => row.user_id),
          ])
        );

        const profilesResult =
          userIds.length > 0
            ? await supabase
                .from('profiles')
                .select('id, nickname, avatar_url')
                .in('id', userIds)
            : { data: [], error: null };

        if (profilesResult.error) throw profilesResult.error;

        const profiles: Record<string, ProfileRow> = {};
        for (const profile of (profilesResult.data || []) as ProfileRow[]) {
          profiles[profile.id] = profile;
        }

        const memberships = (membershipsResult.data || [])
          .map((row: any) => normalizePrivateLeague(row.leagues))
          .filter((league): league is PrivateLeague => Boolean(league));

        const resolvedCurrentGameweeks: CurrentGameweeks = {
          epl: null,
          ucl: null,
        };

        for (const row of (gameweeksResult.data || []) as GameweekRow[]) {
          const id = toNumber(row.id);
          const seasonId = toNumber(row.season_id);

          if (row.league === 'ucl' || seasonId === 96518) {
            resolvedCurrentGameweeks.ucl = Math.max(
              resolvedCurrentGameweeks.ucl || 0,
              id
            );
          }

          if (row.league === 'epl' || seasonId === 96668) {
            resolvedCurrentGameweeks.epl = Math.max(
              resolvedCurrentGameweeks.epl || 0,
              id
            );
          }
        }
        
        const ballonDorWinners = new Set(((bdpResult.data || []) as any[]).map(r => r.user_id));

        if (!alive) return;
        setGlobalDataset({ teams, squads, profiles, ballonDorWinners });
        setCurrentGameweeks(resolvedCurrentGameweeks);
        setPrivateLeagues(memberships);
      } catch (error: any) {
        if (!alive) return;
        setErrorText(error?.message || 'Не удалось загрузить таблицу лидеров.');
      } finally {
        if (alive) setLoading(false);
      }
    }

    void load();

    return () => {
      alive = false;
    };
  }, [router]);

  const globalRows = useMemo(
    () => buildRankings(globalDataset, mode, currentGameweeks),
    [globalDataset, mode, currentGameweeks]
  );

  const privateRows = useMemo(
    () =>
      privateDataset
        ? buildRankings(privateDataset, mode, currentGameweeks)
        : [],
    [privateDataset, mode, currentGameweeks]
  );

  const activeRows =
    tab === 'private' && selectedPrivateLeague ? privateRows : globalRows;

  const changeMode = (nextMode: LeaderboardMode) => {
    setMode(nextMode);
    setPage(1);

    if (tab === 'global') {
      const href =
        nextMode === 'overall' ? '/leagues' : `/leagues?league=${nextMode}`;
      router.replace(href, { scroll: false });
    }
  };

  const selectPrivateLeague = async (league: PrivateLeague) => {
    setSelectedPrivateLeague(league);
    setPrivateDataset(null);
    setLoadingPrivate(true);
    setPage(1);

    try {
      const membersResult = await supabase
        .from('league_members')
        .select('user_id')
        .eq('league_id', league.id);

      if (membersResult.error) throw membersResult.error;

      const memberIds = Array.from(
        new Set((membersResult.data || []).map((row: any) => row.user_id))
      );

      if (memberIds.length === 0) {
        setPrivateDataset({ teams: [], squads: [], profiles: {}, ballonDorWinners: new Set() });
        return;
      }

      const [teamsResult, squadsResult, profilesResult, bdpResult] = await Promise.all([
        supabase
          .from('user_teams')
          .select('user_id, league, total_points, team_name')
          .in('user_id', memberIds)
          .in('league', ['epl', 'ucl'])
          .limit(1000),
        supabase
          .from('user_squads')
          .select(
            'user_id, league, gameweek_id, total_points, prediction_points'
          )
          .in('user_id', memberIds)
          .in('league', ['epl', 'ucl'])
          .limit(5000),
        supabase
          .from('profiles')
          .select('id, nickname, avatar_url')
          .in('id', memberIds),
        supabase
          .from('ballon_dor_predictions')
          .select('user_id')
          .in('user_id', memberIds)
          .eq('is_correct', true)
      ]);

      if (teamsResult.error) throw teamsResult.error;
      if (squadsResult.error) throw squadsResult.error;
      if (profilesResult.error) throw profilesResult.error;

      const profiles: Record<string, ProfileRow> = {};
      for (const profile of (profilesResult.data || []) as ProfileRow[]) {
        profiles[profile.id] = profile;
      }
      
      const ballonDorWinners = new Set(((bdpResult.data || []) as any[]).map(r => r.user_id));

      setPrivateDataset({
        teams: (teamsResult.data || []) as TeamRow[],
        squads: (squadsResult.data || []) as SquadRow[],
        profiles,
        ballonDorWinners
      });
    } catch (error: any) {
      setErrorText(
        error?.message || 'Не удалось загрузить выбранную приватную лигу.'
      );
      setPrivateDataset({ teams: [], squads: [], profiles: {}, ballonDorWinners: new Set() });
    } finally {
      setLoadingPrivate(false);
    }
  };

  const changeTab = (nextTab: LeaderboardTab) => {
    setTab(nextTab);
    setPage(1);
    if (nextTab === 'global') {
      setSelectedPrivateLeague(null);
      setPrivateDataset(null);
    }
  };

  const meta = MODE_META[mode];

  const backgroundImage =
    mode === 'ucl'
      ? "radial-gradient(circle at 78% 18%, rgba(47,112,255,.22), transparent 34%), linear-gradient(rgba(2,8,17,.72), rgba(2,8,17,.88)), url('/ucl-bg-squad.png')"
      : mode === 'epl'
        ? "radial-gradient(circle at 20% 24%, rgba(49,229,139,.18), transparent 34%), linear-gradient(rgba(2,8,12,.72), rgba(2,8,12,.9)), url('/wallpaper-rating-epl.png')"
        : "radial-gradient(circle at 20% 22%, rgba(49,229,139,.18), transparent 30%), radial-gradient(circle at 82% 20%, rgba(59,130,246,.18), transparent 32%), linear-gradient(rgba(3,10,18,.78), rgba(3,10,18,.92)), url('/wallpaper-rating-epl.png')";

  if (loading) {
    return (
      <div className="relative min-h-screen overflow-hidden bg-[#050b14]">
        <div
          className="fixed inset-0 bg-cover bg-center"
          style={{ backgroundImage }}
        />
        <div className="relative z-10 flex min-h-[70vh] items-center justify-center px-4">
          <div className="rounded-2xl border border-white/[0.07] bg-[#09111d]/90 px-8 py-6 text-center backdrop-blur-2xl">
            <div className="text-sm font-black uppercase tracking-wider text-white">
              Таблица лидеров
            </div>
            <div className="mt-2 text-xs text-slate-500">
              Загружаем рейтинг...
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-hidden bg-[#050b14] pb-28 text-white lg:pb-12">
      <div
        className="fixed inset-0 bg-cover bg-center transition-all duration-500"
        style={{ backgroundImage }}
      />
      <div className="fixed inset-0 bg-[#020711]/20" />

      <main className="relative z-10 mx-auto w-full max-w-[1240px] px-3 pb-8 pt-3 sm:px-5 sm:pt-5">
        <div className="mb-6">
          <h1 className="text-2xl font-black uppercase tracking-wide text-white sm:text-3xl">
            Таблица лидеров
          </h1>
          <p className="mt-2 max-w-2xl text-xs font-medium leading-5 text-slate-400 sm:text-sm">
            Сравнивай результаты, поднимайся в рейтинге и следи за прогрессом
            во всех турнирах Fantasy & Friends.
          </p>
        </div>

        <div className="mb-4 flex gap-6 border-b border-white/[0.08]">
          {[
            {
              key: 'global' as const,
              label: 'Глобальная лига',
              icon: `${ICON_ROOT}/tab-global.svg`,
            },
            {
              key: 'private' as const,
              label: 'Приватные лиги',
              icon: `${ICON_ROOT}/tab-private.svg`,
            },
          ].map((item) => {
            const active = tab === item.key;
            return (
              <button
                type="button"
                key={item.key}
                onClick={() => changeTab(item.key)}
                className={`relative flex items-center gap-2 pb-3 text-xs font-black transition focus:outline-none focus-visible:ring-2 focus-visible:ring-white/15 sm:text-sm ${
                  active ? 'text-emerald-300' : 'text-slate-500 hover:text-white'
                }`}
              >
                <LockedIcon src={item.icon} className="h-5 w-5" />
                <span>{item.label}</span>
                {active && (
                  <span className="absolute bottom-0 left-0 h-[2px] w-full rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(49,229,139,.55)]" />
                )}
              </button>
            );
          })}
        </div>

        {errorText && (
          <div className="mb-4 rounded-2xl border border-red-400/20 bg-red-400/[0.06] px-4 py-3 text-sm font-semibold text-red-200">
            {errorText}
          </div>
        )}

        {tab === 'global' ? (
          <>
            <div className="mb-4">
              <ModeCards mode={mode} onChange={changeMode} />
            </div>
            <LeaderboardPanel
              title={meta.title}
              subtitle={meta.subtitle}
              mode={mode}
              rows={globalRows}
              currentUserId={currentUserId}
              page={page}
              onPage={setPage}
            />
          </>
        ) : selectedPrivateLeague ? (
          <>
            <div className="mb-4 flex items-center gap-3">
              <button
                type="button"
                onClick={() => {
                  setSelectedPrivateLeague(null);
                  setPrivateDataset(null);
                  setPage(1);
                }}
                className="flex h-10 w-10 items-center justify-center rounded-xl border border-white/[0.08] bg-black/20 text-slate-300 transition hover:bg-white/[0.05]"
                aria-label="К списку приватных лиг"
              >
                <LockedIcon
                  src={`${ICON_ROOT}/pagination-prev.svg`}
                  className="h-5 w-5"
                />
              </button>
              <div className="min-w-0">
                <div className="truncate text-sm font-black text-white">
                  {selectedPrivateLeague.name}
                </div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  Приватная лига
                </div>
              </div>
            </div>

            <div className="mb-4">
              <ModeCards mode={mode} onChange={changeMode} />
            </div>

            {loadingPrivate ? (
              <div className="rounded-[22px] border border-white/[0.07] bg-[#09111d]/90 px-5 py-16 text-center text-sm font-semibold text-slate-500 backdrop-blur-2xl">
                Загружаем приватный рейтинг...
              </div>
            ) : (
              <LeaderboardPanel
                title={meta.title}
                subtitle={`${selectedPrivateLeague.name} · ${meta.subtitle}`}
                mode={mode}
                rows={privateRows}
                currentUserId={currentUserId}
                page={page}
                onPage={setPage}
              />
            )}
          </>
        ) : (
          <PrivateLeagueList
            leagues={privateLeagues}
            onSelect={(league) => void selectPrivateLeague(league)}
          />
        )}
      </main>
    </div>
  );
}