'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type LeagueKey = 'epl' | 'ucl' | 'overall';
type ProfileRow = { id: string; nickname: string | null; avatar_url: string | null };
type TeamRow = { user_id: string; league: string; total_points: number | string | null; team_name: string | null };
type SquadRow = { user_id: string; league: string; gameweek_id: number; total_points: number | string | null; prediction_points: number | null };

type Manager = {
  id: string;
  name: string;
  avatar: string | null;
  epl: number;
  ucl: number;
  teamNames: Partial<Record<'epl' | 'ucl', string>>;
};

const number = (value: number | string | null | undefined) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};
const fmt = (value: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value);

function Avatar({ src, name, size = 'md' }: { src: string | null; name: string; size?: 'md' | 'lg' }) {
  return (
    <div className={`${size === 'lg' ? 'h-14 w-14 text-lg' : 'h-10 w-10 text-sm'} flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-white/10 bg-[#202735] font-black text-white`}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : name.slice(0, 1).toUpperCase()}
    </div>
  );
}

export default function RivalrySection() {
  const [myId, setMyId] = useState('');
  const [managers, setManagers] = useState<Manager[]>([]);
  const [squads, setSquads] = useState<SquadRow[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [league, setLeague] = useState<LeagueKey>('overall');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;
        const [teamsResult, profilesResult] = await Promise.all([
          supabase.from('user_teams').select('user_id, league, total_points, team_name').in('league', ['epl', 'ucl']).limit(1000),
          supabase.from('profiles').select('id, nickname, avatar_url').limit(2000),
        ]);
        if (teamsResult.error) throw teamsResult.error;
        if (profilesResult.error) throw profilesResult.error;

        const teams = (teamsResult.data || []) as TeamRow[];
        const profiles = (profilesResult.data || []) as ProfileRow[];
        const profileMap = new Map(profiles.map((profile) => [profile.id, profile]));
        const ids = Array.from(new Set([...teams.map((team) => team.user_id), session.user.id]));
        const managerMap = new Map<string, Manager>();

        for (const id of ids) {
          const profile = profileMap.get(id);
          managerMap.set(id, {
            id,
            name: profile?.nickname?.trim() || 'Менеджер',
            avatar: profile?.avatar_url || null,
            epl: 0,
            ucl: 0,
            teamNames: {},
          });
        }
        for (const team of teams) {
          const manager = managerMap.get(team.user_id);
          if (!manager || (team.league !== 'epl' && team.league !== 'ucl')) continue;
          manager[team.league] = number(team.total_points);
          manager.teamNames[team.league] = team.team_name || '';
        }

        const { data: squadData, error: squadError } = await supabase
          .from('user_squads')
          .select('user_id, league, gameweek_id, total_points, prediction_points')
          .in('user_id', ids)
          .in('league', ['epl', 'ucl'])
          .order('gameweek_id', { ascending: true })
          .limit(5000);
        if (squadError) throw squadError;
        if (!active) return;

        setMyId(session.user.id);
        setManagers(Array.from(managerMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ru')));
        setSquads((squadData || []) as SquadRow[]);
        const firstOpponent = Array.from(managerMap.values()).find((manager) => manager.id !== session.user.id);
        setSelectedId(firstOpponent?.id || '');
      } catch (e: any) {
        if (active) setError(e?.message || 'Не удалось загрузить статистику соперничества.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => { active = false; };
  }, []);

  const myManager = managers.find((manager) => manager.id === myId);
  const opponent = managers.find((manager) => manager.id === selectedId);

  const visibleManagers = useMemo(() => managers.filter((manager) =>
    manager.id !== myId && manager.name.toLocaleLowerCase('ru').includes(search.trim().toLocaleLowerCase('ru'))
  ), [managers, myId, search]);

  const stats = useMemo(() => {
    if (!myManager || !opponent) return null;
    const leagues = league === 'overall' ? ['epl', 'ucl'] as const : [league] as const;
    const mySeason = leagues.reduce((sum, key) => sum + myManager[key], 0);
    const opponentSeason = leagues.reduce((sum, key) => sum + opponent[key], 0);

    const rounds = new Map<string, { gameweek: number; league: 'epl' | 'ucl'; mine: number; theirs: number; hasMine: boolean; hasTheirs: boolean }>();
    for (const row of squads) {
      if (!leagues.includes(row.league as 'epl' | 'ucl')) continue;
      if (row.user_id !== myId && row.user_id !== opponent.id) continue;

      const gameweek = Number(row.gameweek_id);
      // UCL snapshots use the 100+ namespace (101, 102, ...).
      // Ignore the legacy UCL gameweek_id=2 rows: they are empty zero-point placeholders
      // and collide with the real EPL gameweek 2.
      if (row.league === 'ucl' && gameweek < 100) continue;

      const key = `${row.league}:${gameweek}`;
      const current = rounds.get(key) || { gameweek, league: row.league as 'epl' | 'ucl', mine: 0, theirs: 0, hasMine: false, hasTheirs: false };
      const points = number(row.total_points) + number(row.prediction_points);
      if (row.user_id === myId) { current.mine += points; current.hasMine = true; }
      else { current.theirs += points; current.hasTheirs = true; }
      rounds.set(key, current);
    }

    const sharedRounds = Array.from(rounds.values())
      .filter((row) => row.hasMine && row.hasTheirs)
      .sort((a, b) => a.gameweek - b.gameweek || a.league.localeCompare(b.league))
      .map(({ gameweek, league, mine, theirs }) => ({ gameweek, league, mine, theirs }));
    let mineWins = 0;
    let theirWins = 0;
    let draws = 0;
    let mineStreak = 0;
    let theirStreak = 0;
    let longestMine = 0;
    let longestTheirs = 0;
    let maxMineMargin = 0;
    let maxTheirMargin = 0;
    for (const round of sharedRounds) {
      if (round.mine > round.theirs) {
        mineWins += 1; mineStreak += 1; theirStreak = 0;
        longestMine = Math.max(longestMine, mineStreak);
        maxMineMargin = Math.max(maxMineMargin, round.mine - round.theirs);
      } else if (round.theirs > round.mine) {
        theirWins += 1; theirStreak += 1; mineStreak = 0;
        longestTheirs = Math.max(longestTheirs, theirStreak);
        maxTheirMargin = Math.max(maxTheirMargin, round.theirs - round.mine);
      } else {
        draws += 1; mineStreak = 0; theirStreak = 0;
      }
    }
    const last = sharedRounds[sharedRounds.length - 1] || null;
    const myBest = sharedRounds.reduce((best, round) => Math.max(best, round.mine), 0);
    const theirBest = sharedRounds.reduce((best, round) => Math.max(best, round.theirs), 0);
    const currentStreak = mineStreak > 0
      ? { owner: 'mine' as const, count: mineStreak }
      : theirStreak > 0
        ? { owner: 'theirs' as const, count: theirStreak }
        : null;

    return {
      mySeason, opponentSeason, seasonDiff: mySeason - opponentSeason,
      sharedRounds, mineWins, theirWins, draws, last,
      myBest, theirBest, maxMineMargin, maxTheirMargin, currentStreak,
    };
  }, [myManager, opponent, squads, myId, league]);

  const accent = league === 'ucl' ? '#3b82f6' : '#22c55e';

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101720]/90 shadow-2xl">
      <div className="border-b border-white/[0.06] px-5 py-5 sm:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[.2em] text-slate-500">Личное противостояние</div>
            <h2 className="mt-1 text-xl font-black text-white sm:text-2xl">Дуэль менеджеров</h2>
            
          </div>
          <div className="flex rounded-xl border border-white/10 bg-black/20 p-1">
            {(['overall', 'epl', 'ucl'] as LeagueKey[]).map((item) => (
              <button key={item} onClick={() => setLeague(item)} className="rounded-lg px-3 py-2 text-[10px] font-black transition" style={league === item ? { background: accent, color: '#07111c' } : { color: '#94a3b8' }}>
                {item === 'overall' ? 'ОБЩИЙ' : item === 'epl' ? 'АПЛ' : 'ЛЧ'}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-4 p-4 sm:grid-cols-[minmax(0,1fr)_minmax(220px,.85fr)] sm:p-6">
        <div className="space-y-3">
          <label className="block text-[10px] font-black uppercase tracking-wider text-slate-500">Выбери соперника</label>
          <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Поиск по нику..." className="w-full rounded-xl border border-white/10 bg-black/25 px-4 py-3 text-sm text-white outline-none placeholder:text-slate-600 focus:border-white/25" />
          <div className="max-h-48 space-y-1 overflow-y-auto pr-1">
            {visibleManagers.map((manager) => (
              <button key={manager.id} onClick={() => setSelectedId(manager.id)} className={`flex w-full items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition ${selectedId === manager.id ? 'border-white/20 bg-white/[0.08]' : 'border-transparent hover:bg-white/[0.04]'}`}>
                <Avatar src={manager.avatar} name={manager.name} />
                <span className="min-w-0 flex-1 truncate text-sm font-bold text-white">{manager.name}</span>
                <span className="text-[10px] font-black text-slate-500">{fmt(league === 'ucl' ? manager.ucl : league === 'epl' ? manager.epl : manager.epl + manager.ucl)} очк.</span>
                {selectedId === manager.id && <span className="text-xs text-emerald-300">✓</span>}
              </button>
            ))}
            {visibleManagers.length === 0 && <p className="rounded-xl bg-white/[0.03] px-3 py-4 text-xs text-slate-500">Соперники не найдены.</p>}
          </div>
        </div>

        {loading ? (
          <div className="flex min-h-48 items-center justify-center text-sm text-slate-400">Загружаем статистику...</div>
        ) : error ? (
          <div className="flex min-h-48 items-center justify-center text-sm text-red-300">{error}</div>
        ) : !opponent || !myManager || !stats ? (
          <div className="flex min-h-48 flex-col items-center justify-center rounded-xl border border-dashed border-white/10 p-5 text-center">
            <div className="text-sm font-bold text-white">Пока не с кем сравнить результаты</div>
            <p className="mt-1 text-xs text-slate-500">Когда другие менеджеры создадут команды, здесь появятся личные дуэли.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              {[myManager, opponent].map((manager, index) => {
                const points = index === 0 ? stats.mySeason : stats.opponentSeason;
                const leading = index === 0 ? stats.seasonDiff > 0 : stats.seasonDiff < 0;
                return (
                  <div key={manager.id} className={`flex min-w-0 flex-1 items-center gap-2 ${index === 1 ? 'justify-end text-right' : ''}`}>
                    {index === 0 && <Avatar src={manager.avatar} name={manager.name} size="lg" />}
                    <div className="min-w-0">
                      <div className="truncate text-xs font-black text-white">{manager.name}{index === 0 ? ' · Вы' : ''}</div>
                      <div className="mt-0.5 text-xl font-black tabular-nums text-white">{fmt(points)}</div>
                      {leading && <div className="text-[9px] font-black uppercase tracking-wider" style={{ color: accent }}>Впереди</div>}
                    </div>
                    {index === 1 && <Avatar src={manager.avatar} name={manager.name} size="lg" />}
                  </div>
                );
              })}
            </div>

            <div className="rounded-xl border border-white/[0.07] bg-white/[0.025] p-4">
              <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-500"><span>Разница</span><span style={{ color: accent }}>{stats.seasonDiff === 0 ? 'Равный счёт' : stats.seasonDiff > 0 ? 'Ты впереди' : 'Соперник впереди'}</span></div>
              <div className="mt-2 text-2xl font-black text-white">{stats.seasonDiff > 0 ? '+' : ''}{fmt(stats.seasonDiff)} <span className="text-xs font-bold text-slate-500">очков</span></div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full" style={{ width: `${stats.mySeason + stats.opponentSeason > 0 ? (stats.mySeason / (stats.mySeason + stats.opponentSeason)) * 100 : 50}%`, background: accent }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {!loading && !error && opponent && myManager && stats && (
        <div className="border-t border-white/[0.07] px-5 py-5 sm:px-6 sm:py-6">
          <div className="grid gap-6 lg:grid-cols-[1fr_1.25fr]">
            <div className="space-y-5">
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-[.17em] text-slate-500">История встреч</span>
                  <span className="text-[10px] font-semibold text-slate-500">{stats.sharedRounds.length} общих туров</span>
                </div>
                <div className="flex h-3 overflow-hidden rounded-full bg-white/[0.06]">
                  {stats.mineWins > 0 && <div style={{ width: `${stats.mineWins / Math.max(1, stats.sharedRounds.length) * 100}%`, background: accent }} />}
                  {stats.draws > 0 && <div style={{ width: `${stats.draws / Math.max(1, stats.sharedRounds.length) * 100}%`, background: '#64748b' }} />}
                  {stats.theirWins > 0 && <div className="bg-slate-300/70" style={{ width: `${stats.theirWins / Math.max(1, stats.sharedRounds.length) * 100}%` }} />}
                </div>
                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-[10px] font-semibold text-slate-400">
                  <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full" style={{ background: accent }} />Твои победы <b className="text-white">{stats.mineWins}</b></span>
                  <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-500" />Ничьи <b className="text-white">{stats.draws}</b></span>
                  <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-slate-300" />Победы соперника <b className="text-white">{stats.theirWins}</b></span>
                </div>
              </div>
              <div className="flex items-end justify-between gap-3 border-t border-white/[0.07] pt-4">
                <div>
                  <div className="text-[9px] font-black uppercase tracking-[.16em] text-slate-500">Текущая серия</div>
                  <div className="mt-1 text-sm font-extrabold text-white">
                    {stats.currentStreak ? (stats.currentStreak.owner === 'mine' ? 'Ты' : opponent.name) + ` выиграл(а) ${stats.currentStreak.count} ${stats.currentStreak.count === 1 ? 'тур подряд' : 'тура подряд'}` : 'Серия пока не сформировалась'}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-1.5">
                  {Array.from({ length: Math.min(stats.currentStreak?.count || 0, 6) }).map((_, i) => (
                    <span key={i} className="h-5 w-1.5 rounded-full" style={{ background: stats.currentStreak?.owner === 'mine' ? accent : '#94a3b8' }} />
                  ))}
                  <span className="ml-1 text-lg font-black tabular-nums text-white">{stats.currentStreak?.count || 0}</span>
                </div>
              </div>
            </div>

            <div className="border-t border-white/[0.07] pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-[.17em] text-slate-500">Форма в последних турах</span>
                <span className="text-[10px] text-slate-500">последние {Math.min(stats.sharedRounds.length, 8)}</span>
              </div>
              {stats.sharedRounds.length > 0 ? (
                <div className="flex h-24 items-end gap-1.5">
                  {stats.sharedRounds.slice(-8).map((round) => {
                    const max = Math.max(round.mine, round.theirs, 1);
                    return (
                      <div key={round.gameweek + round.league} className="flex min-w-0 flex-1 flex-col items-center justify-end gap-1">
                        <div className="flex h-[76px] w-full items-end justify-center gap-0.5">
                          <div className="w-1/2 max-w-4 rounded-t-sm" title={`Ты: ${fmt(round.mine)}`} style={{ height: `${Math.max(5, round.mine / max * 100)}%`, background: accent }} />
                          <div className="w-1/2 max-w-4 rounded-t-sm bg-slate-400/70" title={`${opponent.name}: ${fmt(round.theirs)}`} style={{ height: `${Math.max(5, round.theirs / max * 100)}%` }} />
                        </div>
                        <span className="text-[8px] font-semibold text-slate-500">{round.league === 'ucl' ? round.gameweek - 100 : round.gameweek}</span>
                      </div>
                    );
                  })}
                </div>
              ) : <div className="py-8 text-xs text-slate-500">Пока нет общих завершённых туров</div>}
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[9px] font-semibold text-slate-500">
                <span>Последний тур: {stats.last ? `№${stats.last.league === 'ucl' ? stats.last.gameweek - 100 : stats.last.gameweek} · ${stats.last.league === 'ucl' ? 'ЛЧ' : 'АПЛ'}` : '—'}</span>
                <span>Лучший тур: {fmt(Math.max(stats.myBest, stats.theirBest))} очков</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
