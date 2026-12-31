'use client';

import './results/leagues.css';
import '../app/[league]/squad/squad.css';
import { supabase } from '@/lib/supabase';
import { useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';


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
  gap: number;
  movement: number | null;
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

  // Изменение места можно восстановить только при полном срезе одного турнира.
  const previous = mode === 'overall' ? [] : rows.map(row => ({
    ...row,
    totalPoints: row.totalPoints - row.roundPoints,
  }));
  const hasHistory = mode !== 'overall' && rows.every(row =>
    latestRoundPoints[mode].has(row.userId) && dataset.squads.some(squad =>
      squad.league === mode && squad.user_id === row.userId && toNumber(squad.gameweek_id) < targetGameweek[mode]
    )
  );
  if (hasHistory) previous.sort((a, b) => b.totalPoints - a.totalPoints);
  return rows.map((row, index) => ({
    ...row,
    rank: index + 1,
    gap: rows[0].totalPoints - row.totalPoints,
    movement: hasHistory && !previous.some(other => other.userId !== row.userId && other.totalPoints === row.totalPoints - row.roundPoints)
      ? previous.findIndex(other => other.userId === row.userId) - index
      : null,
  }));
}

function PositionChange({ row }: { row: RankingRow }) {
  return (
    <span className="text-xs font-bold text-[var(--muted)]">
      {row.movement === null ? '—' : row.movement > 0 ? `↑${row.movement}` : row.movement < 0 ? `↓${-row.movement}` : '0'}
    </span>
  );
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

function ModeCards({ mode, onChange }: { mode: LeaderboardMode; onChange: (mode: LeaderboardMode) => void }) {
  return <div className="league-modes">{(['overall', 'epl', 'ucl'] as LeaderboardMode[]).map(item => (
    <button key={item} aria-pressed={mode === item} onClick={() => onChange(item)}>
      <LockedIcon src={MODE_META[item].icon} className="league-mode-icon" />
      <strong>{item === 'epl' ? 'АПЛ' : item === 'ucl' ? 'Лига чемпионов' : 'Общий рейтинг'}</strong>
      <small>{MODE_META[item].subtitle}</small>
    </button>
  ))}</div>;
}

function TopHero({ rows, mode }: { rows: RankingRow[]; mode: LeaderboardMode }) {
  const top = rows.slice(0, 3);
  const ordered = top.length === 3 ? [top[1], top[0], top[2]] : top;
  return <div className="league-podium">{ordered.map(row => (
    <div key={row.userId} className="league-podium-card" data-rank={row.rank}>
      <div className="league-podium-head"><b>{row.rank}</b>{row.movement !== null && <PositionChange row={row} />}</div>
      <Avatar row={row} size="md" />
      <strong>{row.userName}</strong>
      <b>{formatPoints(row.totalPoints)} <small>очк.</small></b>
      <small>{mode === 'overall' ? `АПЛ ${formatPoints(row.eplPoints)} · ЛЧ ${formatPoints(row.uclPoints)}` : `За тур ${formatPoints(row.roundPoints)}`}</small>
      {row.hasBallonDorBonus && <span>Бонус Золотого мяча</span>}
    </div>
  ))}</div>;
}

function MyPosition({ row, mode, rows }: { row: RankingRow | null; mode: LeaderboardMode; rows: RankingRow[] }) {
  if (!row) return null;
  return <div className="league-my-position">
    <small>Твоя позиция</small>
    <div><strong>{row.rank}</strong><Avatar row={row} size="sm" /><b>{row.userName}</b><span>{formatPoints(row.totalPoints)} очк.</span></div>
    <small>{row.gap > 0 ? `До лидера ${formatPoints(row.gap)} очк.` : 'Лидер рейтинга'} {mode !== 'overall' && ` · За тур ${formatPoints(row.roundPoints)}`}</small>
    <div className="league-neighbors">{[rows[row.rank - 2], rows[row.rank]].map((neighbor, index) => neighbor && (
      <div key={neighbor.userId}><small>{index ? 'Ближайший позади' : 'Ближайший впереди'}</small><b>{neighbor.userName}</b><span>{formatPoints(Math.abs(neighbor.totalPoints - row.totalPoints))} очк.</span></div>
    ))}</div>
  </div>;
}

function RankingItem({ row, mode, currentUserId }: { row: RankingRow; mode: LeaderboardMode; currentUserId: string | null }) {
  return <div className="league-row" data-mine={row.userId === currentUserId}>
    <span>{row.rank}</span><PositionChange row={row} /><Avatar row={row} size="sm" />
    <strong>{row.userName}{row.hasBallonDorBonus && <small> · Золотой мяч</small>}</strong>
    {mode === 'overall' ? <><span>{formatPoints(row.eplPoints)}</span><span>{formatPoints(row.uclPoints)}</span></> : <span>{formatPoints(row.roundPoints)}</span>}
    <b>{formatPoints(row.totalPoints)}</b>
  </div>;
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
    <section className="league-panel">
      <div className="league-panel-head">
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
        <div className="league-panel-content">
          <TopHero rows={rows} mode={mode} />
          <MyPosition row={myRow} mode={mode} rows={rows} />

          {tableRows.length > 0 && (
            <div className="space-y-2">
              <h3 className="league-list-title">Рейтинг участников</h3>
              <p className="league-list-note">Первые три участника показаны выше</p>
              <div className="league-row-head"># · Менеджер <span>{mode === 'overall' ? 'АПЛ · ЛЧ · Всего' : 'За тур · Всего'}</span></div>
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
  return (
    <section className="league-private">
      <h2>Мои лиги</h2>
      <p>Выбери приватную лигу, чтобы открыть рейтинг друзей.</p>
      {leagues.length === 0 ? <p className="league-private-empty">Приватных лиг пока нет</p> : leagues.map(league => (
        <button key={league.id} onClick={() => onSelect(league)}>
          <LockedIcon src={`${ICON_ROOT}/tab-private.svg`} className="h-7 w-7" />
          <span><strong>{league.name}</strong><small>Открыть рейтинг</small></span><b>›</b>
        </button>
      ))}
    </section>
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
              .from('public_user_teams')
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
                .from('public_profiles')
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
          .from('public_user_teams')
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
          .from('public_profiles')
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
    <div className="leagues-screen" data-league={mode === 'ucl' ? 'ucl' : 'epl'}>


      <main className="squad-shell">
        <div className="squad-title league-title">
          <b className="squad-kicker">Fantasy &amp; Friends · Сезон 26/27</b>
          <h1>Лиги</h1>
          <p className="mt-2 max-w-2xl text-xs font-medium leading-5 text-slate-400 sm:text-sm">
            Сравни очки, найди своё место и посмотри, кто впереди.
          </p>
        </div>

        <div className="league-tabs">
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
                aria-pressed={active}
              >
                <LockedIcon src={item.icon} className="h-5 w-5" />
                <span>{item.label}</span>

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
              <div className="panel px-5 py-16 text-center text-sm font-semibold text-slate-500 backdrop-blur-2xl">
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