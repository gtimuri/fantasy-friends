'use client';

import { currentGameweek } from '@/lib/current-gameweek';
import { supabase } from '@/lib/supabase';
import { useEffect, useState, useMemo } from 'react';
import Loader from '@/components/ui/loader';
import { getRussianTeamName, getTeamLogoUrl } from '@/lib/team-names';
import { useParams } from 'next/navigation';
import { getLeagueConfig } from '@/lib/league-config';
import PlayerAvatar from '@/components/PlayerAvatar';
import Link from 'next/link';
import '../squad/squad.css';
import './matches.css';


interface Fixture {
  id: number;
  round: number;
  homeTeam: string;
  homeTeamId: number;
  awayTeamId: number;
  awayTeam: string;
  homeTeamLogo?: string;
  awayTeamLogo?: string;
  kickoff: string;
  homeScore?: number;
  awayScore?: number;
  status: string;
  isTopMatch?: boolean;
}

interface Player {
  id: number;
  name: string;
  position: string;
  team_id: number;
  teams?: { name: string; logo_url?: string };
  total_points?: number;
  goals?: number;
  assists?: number;
  clean_sheets?: number;
  yellow_cards?: number;
  red_cards?: number;
}

interface Squad {
  starters: number[];
  bench: number[];
  captain_id: number;
  vice_captain_id: number;
}

interface Standing {
  team_id: number;
  team_name: string;
  position: number;
  played: number;
  goals_for: number;
  goals_against: number;
  points: number;
}

const filters = ['Все', 'Мои игроки', 'Расписание', 'LIVE', 'Завершены'];
const categories = [
  ['total_points', 'Фэнтези'], ['goals', 'Голы'], ['assists', 'Ассисты'],
  ['clean_sheets', 'Сухие'], ['yellow_cards', 'ЖК'], ['red_cards', 'КК'],
] as const;

// Словарь "весов" команд для автоматического определения центрального матча
const TEAM_RATINGS: Record<string, number> = {
  'Реал Мадрид': 10,
  'Манчестер Сити': 10,
  'Бавария': 9,
  'Барселона': 9,
  'Арсенал': 9,
  'Ливерпуль': 9,
  'ПСЖ': 8,
  'Интер': 8,
  'Милан': 7,
  'Ювентус': 7,
  'Байер': 7,
  'Манчестер Юнайтед': 7,
  'Атлетико Мадрид': 7,
  'Боруссия Д': 7,
  'Челси': 7,
  'Тоттенхэм': 6,
  'Астон Вилла': 6,
  'Лейпциг': 6,
  'Спортинг': 5,
  'Бенфика': 5,
  'Порту': 5,
};

const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('ru-RU', {
      day: '2-digit',
      month: 'short',
    });
  };

const formatTime = (date: string) => {
    return new Date(date).toLocaleTimeString('ru-RU', {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

function scoreOf(match: Fixture) {
  return match.homeScore == null || match.awayScore == null ? '—' : `${match.homeScore} : ${match.awayScore}`;
}

function MatchDetail({ fixture, own, squad, league }: {
  fixture: Fixture;
  own?: Player[];
  squad?: Squad;
  league?: string;
}) {
  const [tab, setTab] = useState('Обзор');
  const [stats, setStats] = useState<{ minutes_played: number; goals: number; assists: number; players: { name: string; team_id: number } }[] | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    supabase.from('player_match_stats')
      .select('minutes_played, goals, assists, players!inner(name, team_id)')
      .eq('fixture_id', fixture.id)
      .then(({ data, error }) => {
        if (!active) return;
        setError(Boolean(error));
        setStats((data ?? []).map(row => ({
          ...row,
          players: Array.isArray(row.players) ? row.players[0] : row.players,
        })));
      });
    return () => { active = false; };
  }, [fixture.id]);

  const protocol = (
    <>
      {error ? <p role="alert">Не удалось загрузить статистику.</p> : !stats ? <p role="status">Загрузка…</p> : !stats.length ? (
        <p className="mt-4 text-sm text-[var(--muted)]">Статистика пока недоступна</p>
      ) : [fixture.homeTeamId, fixture.awayTeamId].map((teamId, index) => {
        const rows = stats.filter(row => row.players?.team_id === teamId);
        if (!rows.length) return null;
        return (
          <section key={teamId} className="mt-5">
            <h3 className="font-bold">{index ? fixture.awayTeam : fixture.homeTeam}</h3>
            <table className="mt-2 w-full text-left text-xs sm:text-sm">
              <thead className="text-[var(--muted)]"><tr><th>Игрок</th><th>Мин.</th><th>Голы</th><th>Пасы</th></tr></thead>
              <tbody>{rows.map((row, i) => <tr key={i} className="border-t border-white/10">
                <td className="py-2">{row.players.name}</td><td>{row.minutes_played ?? '—'}</td>
                <td>{row.goals ?? '—'}</td><td>{row.assists ?? '—'}</td>
              </tr>)}</tbody>
            </table>
          </section>
        );
      })}
    </>
  );

  const scheduled = fixture.status === 'NS';
  return (
    <>
      <div className="match-heading">
        <b className="squad-kicker">Матч · Тур {fixture.round}</b>
        <span>{scheduled ? 'Расписание' : fixture.status === 'LIVE' ? 'LIVE' : 'Завершён'}</span>
      </div>
      <div className="match-hero">
        <div><TeamLogo src={fixture.homeTeamLogo} name={fixture.homeTeam} />{fixture.homeTeam}</div>
        <div><strong>{scheduled ? formatTime(fixture.kickoff) : scoreOf(fixture)}</strong><small>{formatDate(fixture.kickoff)}</small></div>
        <div><TeamLogo src={fixture.awayTeamLogo} name={fixture.awayTeam} />{fixture.awayTeam}</div>
      </div>
      <div className="match-tabs">
        {['Обзор', 'Статистика', 'Игроки', 'Составы'].map(label => (
          <button key={label} aria-pressed={tab === label} onClick={() => setTab(label)}>{label}</button>
        ))}
      </div>
      {tab === 'Обзор' && (
        <section className="match-overview">
          <h3>{scheduled ? 'До матча' : 'О матче'}</h3>
          <div className="match-facts">
            <div>Время начала<strong>{formatTime(fixture.kickoff)}</strong></div>
            <div>Дата<strong>{formatDate(fixture.kickoff)}</strong></div>
            <div>Стадион<strong>—</strong></div>
          </div>
          <p>{stats?.length ? 'Протокол встречи доступен во вкладке «Игроки».' : 'Статистика матча пока недоступна.'}</p>
        </section>
      )}
      {tab === 'Статистика' && (
        stats?.length ? (
          <section className="match-overview">
            <h3>Статистика игроков</h3>
            {(['goals', 'assists'] as const).map(field => (
              <div key={field} className="match-totals">
                {[fixture.homeTeamId, fixture.awayTeamId].map(teamId => {
                  const rows = stats.filter(row => row.players?.team_id === teamId);
                  return <strong key={teamId}>{rows.length && rows.every(row => row[field] != null)
                    ? rows.reduce((sum, row) => sum + row[field], 0) : '—'}</strong>;
                })}
                <span>{field === 'goals' ? 'Голы' : 'Ассисты'}</span>
              </div>
            ))}
          </section>
        ) : protocol
      )}
      {tab === 'Игроки' && protocol}
      {tab === 'Составы' && <p className="match-empty">Стартовые составы клубов недоступны.</p>}
      <div className="match-heading">
        <h3>Твой состав</h3>
        <span>{own?.length ?? 0} в этом матче</span>
      </div>
      {own?.map(player => (
        <div className="match-player" key={player.id}>
          <PlayerAvatar id={player.id} name={player.name} className="w-10 h-10" />
          <div>{player.name}<small>{player.teams?.name} · {player.id === squad?.captain_id ? 'Капитан' : player.id === squad?.vice_captain_id ? 'Вице-капитан' : squad?.starters?.includes(player.id) ? 'Основа' : 'Запас'}</small></div>
          {player.id === squad?.captain_id && <strong>×2</strong>}
        </div>
      ))}
      <Link className="squad-button" href={`/${league || 'epl'}/squad#player-market`}>Открыть рынок игроков →</Link>
    </>
  );
}

const TeamLogo = ({
  src,
  name,
  className = 'w-full h-full',
}: {
  src?: string;
  name: string;
  className?: string;
}) => {
  const [failedSrc, setFailedSrc] = useState<string>();
  if (!src || src === failedSrc) {
    return (
      <span className="flex h-full w-full items-center justify-center text-[9px] font-bold text-zinc-400">
        {name.slice(0, 3).toUpperCase()}
      </span>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      className={`${className} object-contain`}
      onError={() => setFailedSrc(src)}
    />
  );
};

export default function MatchesPage() {
  const params = useParams();
  const leagueConfig = useMemo(() => getLeagueConfig(params.league as string), [params.league]);
  const isUcl = params.league === 'ucl';


  const [allFixtures, setAllFixtures] = useState<Fixture[]>([]);
  const [rounds, setRounds] = useState<number[]>([]);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [standings, setStandings] = useState<Standing[]>([]);
  const [failed, setFailed] = useState(false);
  const [detail, setDetail] = useState<Fixture | null>(null);
  const [loading, setLoading] = useState(true);
  const [players, setPlayers] = useState<Player[]>([]);
  const [activeRound, setActiveRound] = useState<number | null>(null);
  const [squads, setSquads] = useState<Map<number, Squad>>(new Map());
  const [filter, setFilter] = useState('Все');
  const [category, setCategory] = useState<typeof categories[number][0]>('total_points');

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setLoading(true);
      setFailed(false);
      setDetail(null);

      try {
        // 1. Загрузка матчей
        const [{ data: fixData, error: fixturesError }, { data: week }] = await Promise.all([
          supabase
          .from('fixtures')
          .select(
            'id, round, start_time, home_score, away_score, status, is_top_match, home_team_id, away_team_id'
          )
          .eq('season_id', leagueConfig.seasonId)
          .order('start_time', { ascending: true }),
          currentGameweek(leagueConfig),
        ]);

        if (fixturesError) {
          throw fixturesError;
        }

        // 2. Загрузка команд
        const teamIds = Array.from(
          new Set(
            (fixData || []).flatMap((f) => [
              f.home_team_id,
              f.away_team_id,
            ])
          )
        );

        const { data: teamsData, error: teamsError } =
          teamIds.length > 0
            ? await supabase
                .from('teams')
                .select('id, name, logo_url')
                .in('id', teamIds)
            : { data: [], error: null };

        if (teamsError) {
          console.error('Ошибка загрузки команд:', teamsError);
        }

        const teamsMap = new Map(
          (teamsData || []).map((team) => [team.id, team])
        );

        if (cancelled) return;

        if (fixData && fixData.length > 0) {
          const mapped: Fixture[] = fixData.map(f => {
            const rawStatus = String(f.status || '').toLowerCase();

            const status = [
              'finished',
              'ended',
              'ft',
            ].includes(rawStatus)
              ? 'FT'
              : [
                    'inprogress',
                    'in_progress',
                    'in progress',
                    'live',
                  ].includes(rawStatus)
                ? 'LIVE'
                : 'NS';

            const homeTeam = teamsMap.get(f.home_team_id);
            const awayTeam = teamsMap.get(f.away_team_id);

            return {
              id: f.id,
              homeTeamId: f.home_team_id,
              awayTeamId: f.away_team_id,
              round: f.round || 1,
              homeTeam: getRussianTeamName(
                f.home_team_id,
                homeTeam?.name || 'Хозяева'
              ),
              awayTeam: getRussianTeamName(
                f.away_team_id,
                awayTeam?.name || 'Гости'
              ),
              homeTeamLogo: getTeamLogoUrl(f.home_team_id),
              awayTeamLogo: getTeamLogoUrl(f.away_team_id),
              kickoff: f.start_time,
              homeScore: f.home_score,
              awayScore: f.away_score,
              status,
              isTopMatch: f.is_top_match,
            };
          });

          setAllFixtures(mapped);

          const uniqueRounds = Array.from(
            new Set(mapped.map((f) => f.round))
          ).sort((a, b) => a - b);

          setRounds(uniqueRounds);

          const current = week?.round ?? week?.id;
          setActiveRound(current ?? null);
          const upcoming = mapped.find(match => match.status !== 'FT');
          setSelectedRound(uniqueRounds.includes(current) ? current : upcoming?.round ?? uniqueRounds.at(-1) ?? null);
        } else {
          setAllFixtures([]);
          setRounds([]);
          setSelectedRound(null);
        }

        // 3. Загрузка турнирной таблицы
        const { data: stdData, error: standingsError } = await supabase
          .from('league_standings')
          .select('*')
          .eq('league', leagueConfig.slug)
          .order('position', { ascending: true });

        if (standingsError) {
          console.error('Ошибка загрузки таблицы:', standingsError);
        }

        if (cancelled) return;
        setStandings(stdData || []);

        // 4. Загрузка игроков для виджета из player_league_data
        if (teamIds.length > 0) {
          const { data: leagueStats, error: playersError } = await supabase
            .from('player_league_data')
            .select(`
              total_points, goals, assists, clean_sheets, yellow_cards, red_cards,
              players!inner(id, name, position, team_id, teams!inner(name, logo_url))
            `)
            .eq('league', leagueConfig.slug)
            .in('players.team_id', teamIds);

          if (playersError) {
            console.error('Ошибка загрузки статистики игроков:', playersError);
          }

          if (cancelled) return;

          // Переформатируем данные для виджета
          const formattedPlayers = (leagueStats || []).flatMap(stat => {
            const player = Array.isArray(stat.players) ? stat.players[0] : stat.players;
            if (!player) return [];
            const team = Array.isArray(player.teams) ? player.teams[0] : player.teams;
            return [{
              id: player.id,
              name: player.name,
              position: player.position,
              team_id: player.team_id,
              teams: team ? { ...team, name: getRussianTeamName(player.team_id, team.name) } : undefined,
              total_points: stat.total_points,
              goals: stat.goals,
              assists: stat.assists,
              clean_sheets: stat.clean_sheets,
              yellow_cards: stat.yellow_cards,
              red_cards: stat.red_cards
            }];
          });
          setPlayers(formattedPlayers);
          {
            const { data: { session } } = await supabase.auth.getSession();
            if (!session || cancelled) return;
            const [team, history, weeks] = await Promise.all([
              supabase.from('user_teams').select('starters, bench, captain_id, vice_captain_id')
                .eq('user_id', session.user.id).eq('league', leagueConfig.slug).maybeSingle(),
              supabase.from('user_squads').select('gameweek_id, starters, bench, captain_id, vice_captain_id')
                .eq('user_id', session.user.id).eq('league', leagueConfig.slug),
              supabase.from('gameweeks').select('id, round').eq('league', leagueConfig.slug)
                .or(`season_id.eq.${leagueConfig.seasonId},season_id.is.null`),
            ]);
            if (cancelled) return;
            const byRound = new Map<number, Squad>();
            for (const snapshot of history.data ?? []) {
              const gw = weeks.data?.find(row => row.id === snapshot.gameweek_id);
              if (gw) byRound.set(gw.round ?? gw.id, snapshot);
            }
            if (week && team.data && !byRound.has(week.round ?? week.id)) byRound.set(week.round ?? week.id, team.data);
            setSquads(byRound);
          }
        } else {
          setPlayers([]);
        }

      } catch (error) {
        if (!cancelled) setFailed(true);
        console.error('Ошибка загрузки страницы:', error);
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadData();

    return () => {
      cancelled = true;
    };
  }, [leagueConfig]);

  const currentFixtures = useMemo(() => {
    if (selectedRound === null) return [];

    return allFixtures.filter(
      (fixture) => fixture.round === selectedRound
    );
  }, [allFixtures, selectedRound]);

  const featuredMatch = useMemo(() => {
    if (currentFixtures.length === 0) return allFixtures[0];

    const explicitTopMatch = currentFixtures.find(f => f.isTopMatch);
    if (explicitTopMatch) return explicitTopMatch;

    const sortedByRating = [...currentFixtures].sort((a, b) => {
      const ratingA = (TEAM_RATINGS[a.homeTeam] || 1) + (TEAM_RATINGS[a.awayTeam] || 1);
      const ratingB = (TEAM_RATINGS[b.homeTeam] || 1) + (TEAM_RATINGS[b.awayTeam] || 1);
      return ratingB - ratingA;
    });

    return sortedByRating[0] || allFixtures[0];
  }, [currentFixtures, allFixtures]);

  const squad = selectedRound === null ? undefined : squads.get(selectedRound);
  const ownPlayers = players.filter(p => squad?.starters?.includes(p.id) || squad?.bench?.includes(p.id));
  const ownFor = (fixture: Fixture) => ownPlayers.filter(p => p.team_id === fixture.homeTeamId || p.team_id === fixture.awayTeamId);
  const visible = currentFixtures.filter(fixture => {
    if (filter === 'Мои игроки') return ownFor(fixture).length > 0;
    if (filter === 'Расписание') return fixture.status === 'NS';
    if (filter === 'LIVE') return fixture.status === 'LIVE';
    if (filter === 'Завершены') return fixture.status === 'FT';
    return true;
  });
  const selected = visible.find(f => f.id === detail?.id) ?? visible.find(f => f.id === featuredMatch?.id) ?? visible[0];
  const index = selectedRound === null ? -1 : rounds.indexOf(selectedRound);
  const currentIndex = activeRound === null ? -1 : rounds.indexOf(activeRound);
  const leaders = players.filter(p => (p[category] ?? 0) > 0 && (category !== 'clean_sheets' || p.position === 'G'))
    .sort((a, b) => (b[category] ?? 0) - (a[category] ?? 0)).slice(0, 5);
  function chooseRound(round: number) {
    setSelectedRound(round);
    setDetail(null);
    setFilter('Все');
  }

  if (failed) return <p role="alert" className="p-8 text-center">Не удалось загрузить матчи.</p>;

  if (loading) {
    return (
      <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-transparent">
        <div
          className="pointer-events-none fixed inset-0 bg-cover z-0"
          style={{
            backgroundImage: isUcl
              ? "url('/ucl-bg-squad.png')"
              : "url('/wallpaper-team-epl.png')",
            backgroundPosition: 'center 15%',
          }}
        />
        <div className="fixed inset-0 bg-black/75 pointer-events-none z-0" />

        <div className="relative z-10">
          <Loader
            title="Матчи тура"
            subtitle="Загружаем расписание..."
            size="lg"
          />
        </div>
      </div>
    );
  }

  return (
    <div className="squad-shell match-center" data-league={leagueConfig.slug}>
      <div className="squad-title">
        <b className="squad-kicker">{isUcl ? 'Лига чемпионов' : 'Английская Премьер-лига'} · 2026/27</b>
        <h1>Матчи</h1>
        <p>Счёт, составы и статистика каждой встречи.</p>
      </div>
      {selectedRound === null ? <p className="match-empty">Нет доступных туров</p> : (
        <>
          <div className="match-rounds" data-current={currentIndex >= 0}>
            {currentIndex >= 0 && [currentIndex - 1, currentIndex].map((position, i) => {
              const round = rounds[position];
              if (round === undefined) return null;
              const fixtures = allFixtures.filter(f => f.round === round);
              const status = fixtures.every(f => f.status === 'FT') ? 'Завершён' : fixtures.some(f => f.status === 'LIVE') ? 'LIVE' : 'Расписание';
              return (
                <button key={round} aria-pressed={round === selectedRound} onClick={() => chooseRound(round)}>
                  <span>{i ? 'Текущий тур' : 'Предыдущий тур'} <b>{round}</b></span>
                  <small>{status}</small>
                </button>
              );
            })}
            <div className="match-round-nav">
              <button disabled={index <= 0} onClick={() => chooseRound(rounds[index - 1])} aria-label="Предыдущий тур">‹</button>
              <select value={selectedRound} onChange={event => chooseRound(Number(event.target.value))} aria-label="Выбрать тур">
                {rounds.map(r => <option key={r} value={r}>Тур {r}{r === activeRound ? ' · текущий' : ''}</option>)}
              </select>
              <button disabled={index >= rounds.length - 1} onClick={() => chooseRound(rounds[index + 1])} aria-label="Следующий тур">›</button>
            </div>
          </div>
          <div className="match-notice">
            <b>{selectedRound === activeRound ? 'Текущий тур' : 'Тур ' + selectedRound}</b> · {currentFixtures.length} матчей
            {currentFixtures.length > 0 && ' · ' + formatDate(currentFixtures[0].kickoff)}
            {index > 0 && <button onClick={() => chooseRound(rounds[index - 1])}>Статистика предыдущего тура →</button>}
          </div>
          <div className="match-grid">
            <section className="squad-panel match-calendar">
              <div className="match-heading">
                <div><h2>Тур {selectedRound}</h2><small>Выбери матч</small></div>
                <span>{visible.length} / {currentFixtures.length}</span>
              </div>
              <div className="match-filters">
                {filters.map(label => <button key={label} aria-pressed={filter === label} onClick={() => {
                  setFilter(label);
                  setDetail(null);
                }}>{label}</button>)}
              </div>
              {visible.map((fixture, i) => {
                const date = formatDate(fixture.kickoff);
                const count = ownFor(fixture).length;
                const top = fixture.id === featuredMatch?.id;
                return (
                  <div key={fixture.id}>
                    {(i === 0 || date !== formatDate(visible[i - 1].kickoff)) && <h3 className="match-date">{date}</h3>}
                    <button className="match-fixture" aria-pressed={selected?.id === fixture.id} onClick={() => {
                      setDetail(fixture);
                      if (window.matchMedia('(max-width: 900px)').matches) document.getElementById('match-detail')?.focus();
                    }}>
                      <span><TeamLogo src={fixture.homeTeamLogo} name={fixture.homeTeam} />{fixture.homeTeam}</span>
                      <span><b>{fixture.status === 'NS' ? formatTime(fixture.kickoff) : scoreOf(fixture)}</b><small>{fixture.status === 'LIVE' ? 'LIVE' : date}</small></span>
                      <span><TeamLogo src={fixture.awayTeamLogo} name={fixture.awayTeam} />{fixture.awayTeam}</span>
                      <span>{top && <i>★</i>}{count > 0 && <em>{count}</em>}›</span>
                    </button>
                  </div>
                );
              })}
              {!visible.length && <p className="match-empty">Нет матчей по выбранному фильтру</p>}
              <p className="match-legend">★ Главный матч <em>{ownPlayers.length}</em> Мои игроки</p>
            </section>
            <section id="match-detail" className="squad-panel match-detail" tabIndex={-1} aria-label="Детали матча">
              {selected ? <MatchDetail key={selected.id} fixture={selected} own={ownFor(selected)} squad={squad} league={leagueConfig.slug} /> :
                <p className="match-empty">Выбери другой фильтр, чтобы увидеть матчи.</p>}
            </section>
            <section className="squad-panel match-standings">
              <div className="match-heading">
                <div><b className="squad-kicker">Турнир</b><h2>{isUcl ? 'Таблица ЛЧ' : 'Таблица АПЛ'}</h2></div>
                <span>2026/27</span>
              </div>
              <table>
                <thead><tr><th>#</th><th>Команда</th><th>И</th><th>РМ</th><th>О</th></tr></thead>
                <tbody>
                  {standings.map(row => (
                    <tr key={row.team_id}>
                      <td>{row.position}</td><td>{getRussianTeamName(row.team_id, row.team_name)}</td><td>{row.played}</td>
                      <td>{row.goals_for != null && row.goals_against != null ? row.goals_for - row.goals_against : '—'}</td><td>{row.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!standings.length && <p className="match-empty">Таблица пока недоступна.</p>}
            </section>
            <section className="squad-panel match-leaders">
              <div className="match-heading">
                <div><b className="squad-kicker">Сезон 26/27</b><h2>Лидеры турнира</h2></div>
                <span>ТОП 5</span>
              </div>
              <div className="match-filters">
                {categories.map(([key, label]) => <button key={key} aria-pressed={category === key} onClick={() => setCategory(key)}>{label}</button>)}
              </div>
              {leaders.map((p, i) => (
                <div key={p.id} className="match-player">
                  <b>{i + 1}</b><PlayerAvatar id={p.id} name={p.name} className="w-10 h-10" />
                  <div>{p.name}<small>{p.teams?.name}</small></div>
                  <strong>{p[category]}</strong>
                </div>
              ))}
              {!leaders.length && <p className="match-empty">Статистика пока недоступна.</p>}
            </section>
          </div>
        </>
      )}
      <footer className="squad-footer">FANTASY &amp; FRIENDS · 26/27</footer>
    </div>
  );

}
