'use client';

import { supabase } from '@/lib/supabase';
import { Fragment, useEffect, useMemo, useState } from 'react';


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
          supabase.from('public_user_teams').select('user_id, league, total_points, team_name').in('league', ['epl', 'ucl']).limit(1000),
          supabase.from('public_profiles').select('id, nickname, avatar_url').limit(2000),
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
    <section className="panel overflow-hidden profile-rivalry">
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

      <div className="profile-rivalry-main">
        <label htmlFor="rival-search">Выбери соперника</label>
        <div className="profile-rivalry-search">
          <input id="rival-search" aria-label="Поиск соперника" value={search} onChange={event => setSearch(event.target.value)} placeholder="Поиск по нику..." />
          <select aria-label="Выбери соперника" value={visibleManagers.some(manager => manager.id === selectedId) ? selectedId : ''} onChange={event => setSelectedId(event.target.value)}>
            <option value="">Выбери соперника</option>
            {visibleManagers.map(manager => <option key={manager.id} value={manager.id}>{manager.name}</option>)}
          </select>
        </div>
        {loading ? <p>Загружаем статистику...</p> : error ? <p role="alert">{error}</p> : !opponent || !myManager || !stats ? (
          <p>Пока не с кем сравнить результаты</p>
        ) : (
          <>
            <div className="profile-duel-board">
              {[myManager, opponent].map((manager, index) => (
                <Fragment key={manager.id}>
                  {index === 1 && <div className="profile-duel-difference"><b>VS</b><strong>{stats.seasonDiff > 0 ? '+' : ''}{fmt(stats.seasonDiff)}</strong><small>разница очков</small></div>}
                  <div><Avatar src={manager.avatar} name={manager.name} size="lg" /><b>{manager.name}</b><small>{index ? 'Соперник' : 'Ты'}</small><strong>{fmt(index ? stats.opponentSeason : stats.mySeason)}</strong></div>
                </Fragment>
              ))}
            </div>
            <div className="profile-duel-records">
              {[[stats.mineWins, 'Победы'], [stats.draws, 'Ничьи'], [stats.theirWins, 'Поражения']].map(([value, label]) => (
                <div key={label}><strong>{value}</strong><small>{label}</small></div>
              ))}
            </div>
            <div className="profile-duel-chart">
              <div><b>Общие туры</b><small>Ты · {opponent.name}</small></div>
              {stats.sharedRounds.length ? <div className="profile-duel-bars">{stats.sharedRounds.slice(-8).map(round => {
                const max = Math.max(round.mine, round.theirs, 1);
                return <div key={round.gameweek + round.league}>
                  <span><i title={`Ты: ${fmt(round.mine)}`} style={{ height: `${Math.max(5,round.mine/max*100)}%`, background: accent }} /><i title={`${opponent.name}: ${fmt(round.theirs)}`} style={{ height: `${Math.max(5,round.theirs/max*100)}%` }} /></span>
                  <small>{round.league === 'ucl' ? 'ЛЧ' : 'АПЛ'} {round.league === 'ucl' ? round.gameweek - 100 : round.gameweek}</small>
                </div>;
              })}</div> : <p>Пока нет общих завершённых туров</p>}
            </div>
            <div className="profile-duel-details">
              <div><small>Лучший общий результат</small><b>{stats.sharedRounds.length ? fmt(Math.max(stats.myBest, stats.theirBest)) + ' очков' : '—'}</b></div>
              <div><small>Общие туры</small><b>{stats.sharedRounds.length}</b></div>
              <div><small>Текущая серия</small><b>{stats.currentStreak ? `${stats.currentStreak.owner === 'mine' ? 'Ты' : opponent.name} · ${stats.currentStreak.count}` : '—'}</b></div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}
