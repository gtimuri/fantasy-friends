'use client';

import { useEffect, useState, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import Loader from '@/components/ui/loader';
import { getRussianTeamName, getTeamLogoUrl } from '@/lib/team-names';
import { useParams } from 'next/navigation';
import { getLeagueConfig } from '@/lib/league-config';
import TournamentLeadersWidget from '@/components/TournamentLeadersWidget';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Fixture {
  id: number;
  round: number;
  homeTeam: string;
  awayTeam: string;
  homeTeamLogo?: string;
  awayTeamLogo?: string;
  kickoff: string;
  homeScore?: number;
  awayScore?: number;
  status: string;
  isTopMatch?: boolean;
}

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

const TeamLogo = ({
  src,
  name,
  className = 'w-full h-full',
}: {
  src?: string;
  name: string;
  className?: string;
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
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
      onError={() => setFailed(true)}
    />
  );
};

export default function MatchesPage() {
  const params = useParams();
  const leagueConfig = getLeagueConfig(params.league as string);
  const isUcl = params.league === 'ucl';

  const accent = isUcl ? '#3985ff' : '#00e676';

  const [allFixtures, setAllFixtures] = useState<Fixture[]>([]);
  const [rounds, setRounds] = useState<number[]>([]);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [standings, setStandings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [players, setPlayers] = useState<any[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      setLoading(true);

      try {
        // 1. Загрузка матчей
        const { data: fixData, error: fixturesError } = await supabase
          .from('fixtures')
          .select(
            'id, round, start_time, home_score, away_score, status, finished, is_top_match, home_team_id, away_team_id'
          )
          .eq('season_id', leagueConfig.seasonId)
          .order('start_time', { ascending: true });

        if (fixturesError) {
          console.error('Ошибка загрузки матчей:', fixturesError);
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
          const mapped: Fixture[] = fixData.map((f: any) => {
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

          setSelectedRound((previous) =>
            previous !== null && uniqueRounds.includes(previous)
              ? previous
              : uniqueRounds[0] ?? null
          );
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

        // 4. Агрегируем статистику игроков по всем завершённым матчам сезона.
        const finishedFixtureIds = (fixData || [])
          .filter((fixture: any) => fixture.finished === true)
          .map((fixture: any) => fixture.id);

        if (finishedFixtureIds.length > 0) {
          const statsRows: any[] = [];
          const pageSize = 1000;

          // Читаем постранично, чтобы не упереться в лимит Supabase в 1000 строк.
          for (let offset = 0; ; offset += pageSize) {
            const { data: batch, error: statsError } = await supabase
              .from('player_match_stats')
              .select(`
                player_id, fixture_id, minutes_played, goals, assists, goals_conceded,
                won_tackle, interception_won, total_clearance, outfielder_block,
                key_pass, big_chance_created,
                players!inner(
                  id, name, position, team_id,
                  teams!inner(name, logo_url)
                )
              `)
              .in('fixture_id', finishedFixtureIds)
              .order('player_id', { ascending: true })
              .order('fixture_id', { ascending: true })
              .range(offset, offset + pageSize - 1);

            if (statsError) {
              console.error('Ошибка загрузки статистики игроков:', statsError);
              break;
            }

            if (!batch || batch.length === 0) break;
            statsRows.push(...batch);
            if (batch.length < pageSize) break;
          }

          if (cancelled) return;

          const aggregated = new Map<number, any>();

          for (const row of statsRows) {
            const player = row.players;
            const minutes = Number(row.minutes_played || 0);
            if (!player || minutes <= 0) continue;

            let item = aggregated.get(player.id);
            if (!item) {
              item = {
                id: player.id,
                name: player.name,
                position: player.position,
                team_id: player.team_id,
                teams: player.teams,
                goals: 0,
                assists: 0,
                clean_sheets: 0,
                defensive_actions: 0,
                tackles_won: 0,
                interceptions: 0,
                clearances: 0,
                blocks: 0,
                key_passes: 0,
                big_chances_created: 0,
                minutes: 0,
              };
              aggregated.set(player.id, item);
            }

            const goals = Number(row.goals || 0);
            const assists = Number(row.assists || 0);
            const tackles = Number(row.won_tackle || 0);
            const interceptions = Number(row.interception_won || 0);
            const clearances = Number(row.total_clearance || 0);
            const blocks = Number(row.outfielder_block || 0);
            const keyPasses = Number(row.key_pass || 0);
            const bigChances = Number(row.big_chance_created || 0);

            item.minutes += minutes;
            item.goals += goals;
            item.assists += assists;

            if (
              player.position === 'G' &&
              minutes >= 60 &&
              Number(row.goals_conceded || 0) === 0
            ) {
              item.clean_sheets += 1;
            }

            if (player.position === 'D') {
              item.tackles_won += tackles;
              item.interceptions += interceptions;
              item.clearances += clearances;
              item.blocks += blocks;
              item.key_passes += keyPasses;
              item.big_chances_created += bigChances;
              item.defensive_actions +=
                tackles + interceptions + clearances + blocks +
                keyPasses + bigChances + goals + assists;
            }
          }

          setPlayers(Array.from(aggregated.values()));
        } else {
          setPlayers([]);
        }

      } catch (error) {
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
  }, [leagueConfig.seasonId, leagueConfig.slug]);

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
    <main className="relative min-h-screen overflow-hidden bg-transparent px-4 pb-16 pt-6 font-sans text-zinc-200 sm:px-6 lg:px-8">
      {/* Фон страницы */}
      <div
        className="fixed inset-0 bg-cover pointer-events-none z-0"
        style={{
          backgroundImage: isUcl
            ? "url('/ucl-bg-squad.png')"
            : "url('/wallpaper-team-epl.png')",
          backgroundPosition: 'center 15%',
        }}
      />
      <div className="fixed inset-0 bg-black/75 pointer-events-none z-0" />

      {/* Основная сетка */}
      <div className="relative z-10 mx-auto grid w-full max-w-[1400px] grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1.9fr)_minmax(320px,0.9fr)] lg:gap-6 xl:gap-8">

        {/* ЛЕВАЯ КОЛОНКА */}
        <section className="min-w-0 space-y-5">

          {/* Центральный матч */}
          {featuredMatch && (() => {
            const isLive = featuredMatch.status === 'LIVE';
            const isFinished = featuredMatch.status === 'FT';

            const dateStr = formatDate(featuredMatch.kickoff);
            const timeStr = formatTime(featuredMatch.kickoff);

            return (
              <div className="relative overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101216] p-5 sm:p-7">

                {/* Мягкий цветовой акцент */}
                <div
                  className="pointer-events-none absolute -right-20 -top-24 h-56 w-56 rounded-full blur-[110px]"
                  style={{
                    backgroundColor: accent,
                    opacity: 0.09,
                  }}
                />

                {/* Заголовок */}
                <div className="relative mb-8 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span
                      className="h-2 w-2 shrink-0 rounded-full"
                      style={{ backgroundColor: accent }}
                    />

                    <span className="truncate text-[10px] font-bold uppercase tracking-[0.14em] text-zinc-400 sm:text-xs">
                      {leagueConfig.label} · Тур {featuredMatch.round}
                    </span>
                  </div>

                  <span className="shrink-0 rounded-md border border-white/[0.07] bg-white/[0.03] px-2.5 py-1.5 text-[9px] font-semibold uppercase tracking-wider text-zinc-400">
                    Главный матч
                  </span>
                </div>

                {/* Команды и счёт */}
                <div className="relative grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">

                  {/* Хозяева */}
                  <div className="flex min-w-0 flex-col items-center gap-3">
                    <div className="flex h-14 w-14 items-center justify-center sm:h-[72px] sm:w-[72px]">
                      <TeamLogo
                        src={featuredMatch.homeTeamLogo}
                        name={featuredMatch.homeTeam}
                      />
                    </div>

                    <span className="max-w-full text-center text-xs font-semibold leading-snug text-white sm:text-sm">
                      {featuredMatch.homeTeam}
                    </span>
                  </div>

                  {/* Счёт */}
                  <div className="flex min-w-[90px] flex-col items-center gap-2 sm:min-w-[120px]">
                    <div className="flex min-h-[52px] items-center justify-center rounded-xl border border-white/[0.07] bg-[#090a0c] px-3 sm:min-h-[60px] sm:px-5">
                      <span className="whitespace-nowrap font-mono text-2xl font-bold tabular-nums tracking-tight text-white sm:text-3xl">
                        {isLive || isFinished
                          ? `${featuredMatch.homeScore ?? 0} : ${featuredMatch.awayScore ?? 0}`
                          : timeStr}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isLive && (
                        <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                      )}

                      <span
                        className={`text-[9px] font-semibold uppercase tracking-wider ${
                          isLive
                            ? 'text-red-400'
                            : isFinished
                              ? 'text-zinc-500'
                              : 'text-zinc-400'
                        }`}
                      >
                        {isLive
                          ? 'LIVE'
                          : isFinished
                            ? 'Завершён'
                            : dateStr}
                      </span>
                    </div>
                  </div>

                  {/* Гости */}
                  <div className="flex min-w-0 flex-col items-center gap-3">
                    <div className="flex h-14 w-14 items-center justify-center sm:h-[72px] sm:w-[72px]">
                      <TeamLogo
                        src={featuredMatch.awayTeamLogo}
                        name={featuredMatch.awayTeam}
                      />
                    </div>

                    <span className="max-w-full text-center text-xs font-semibold leading-snug text-white sm:text-sm">
                      {featuredMatch.awayTeam}
                    </span>
                  </div>
                </div>
              </div>
            );
          })()}

          {/* Матчи выбранного тура */}
          <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101216]">

            {/* Заголовок и переключение туров */}
            <div className="border-b border-white/[0.07] p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div>
                  <h1 className="text-base font-bold tracking-tight text-white sm:text-lg">
                    Матчи
                  </h1>

                  <p className="mt-1 text-xs text-zinc-500">
                    Результаты и расписание
                  </p>
                </div>

                {selectedRound !== null && (
                  <span className="shrink-0 rounded-lg bg-white/[0.04] px-3 py-2 text-xs font-medium text-zinc-400">
                    Тур {selectedRound}
                  </span>
                )}
              </div>

              {/* Табы туров */}
              <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {rounds.length > 0 ? (
                  rounds.map((round) => {
                    const active = selectedRound === round;

                    return (
                      <button
                        key={round}
                        onClick={() => setSelectedRound(round)}
                        className={`shrink-0 rounded-lg px-3.5 py-2.5 text-xs font-semibold transition-all duration-200 ${
                          active
                            ? 'text-[#070809]'
                            : 'border border-white/[0.06] bg-[#0b0c0f] text-zinc-400 hover:border-white/[0.12] hover:text-white'
                        }`}
                        style={
                          active
                            ? {
                                backgroundColor: accent,
                              }
                            : undefined
                        }
                      >
                        Тур {round}
                      </button>
                    );
                  })
                ) : (
                  <span className="py-2 text-xs text-zinc-500">
                    Нет доступных туров
                  </span>
                )}
              </div>
            </div>

            {/* Список матчей */}
            <div className="px-3 sm:px-4">
              {currentFixtures.length > 0 ? (
                currentFixtures.map((fixture) => {
                  const isLive = fixture.status === 'LIVE';
                  const isFinished = fixture.status === 'FT';

                  const timeStr = formatTime(fixture.kickoff);
                  const dateStr = formatDate(fixture.kickoff);

                  return (
                    <div
                      key={fixture.id}
                      className="group grid grid-cols-[minmax(0,1fr)_76px_minmax(0,1fr)] items-center gap-2 border-b border-white/[0.055] px-1 py-4 transition-colors duration-200 last:border-b-0 hover:bg-white/[0.02] sm:grid-cols-[minmax(0,1fr)_100px_minmax(0,1fr)] sm:gap-4 sm:px-2"
                    >
                      {/* Хозяева */}
                      <div className="flex min-w-0 items-center justify-end gap-2 sm:gap-3">
                        <span className="min-w-0 truncate text-right text-xs font-medium text-zinc-200 transition-colors group-hover:text-white sm:text-sm">
                          {fixture.homeTeam}
                        </span>

                        <div className="h-7 w-7 shrink-0 sm:h-8 sm:w-8">
                          <TeamLogo
                            src={fixture.homeTeamLogo}
                            name={fixture.homeTeam}
                          />
                        </div>
                      </div>

                      {/* Счёт и статус */}
                      <div className="flex min-w-0 flex-col items-center gap-1.5">
                        <span className="whitespace-nowrap font-mono text-sm font-bold tabular-nums tracking-tight text-white sm:text-base">
                          {isLive || isFinished
                            ? `${fixture.homeScore ?? 0} : ${fixture.awayScore ?? 0}`
                            : timeStr}
                        </span>

                        <div className="flex items-center gap-1">
                          {isLive && (
                            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" />
                          )}

                          <span
                            className={`whitespace-nowrap text-[8px] font-semibold uppercase tracking-wide sm:text-[9px] ${
                              isLive
                                ? 'text-red-400'
                                : isFinished
                                  ? 'text-zinc-600'
                                  : 'text-zinc-500'
                            }`}
                          >
                            {isLive
                              ? 'LIVE'
                              : isFinished
                                ? 'Завершён'
                                : dateStr}
                          </span>
                        </div>
                      </div>

                      {/* Гости */}
                      <div className="flex min-w-0 items-center justify-start gap-2 sm:gap-3">
                        <div className="h-7 w-7 shrink-0 sm:h-8 sm:w-8">
                          <TeamLogo
                            src={fixture.awayTeamLogo}
                            name={fixture.awayTeam}
                          />
                        </div>

                        <span className="min-w-0 truncate text-left text-xs font-medium text-zinc-200 transition-colors group-hover:text-white sm:text-sm">
                          {fixture.awayTeam}
                        </span>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="py-16 text-center">
                  <div className="mb-2 text-sm font-medium text-zinc-300">
                    Матчей пока нет
                  </div>

                  <p className="text-xs text-zinc-500">
                    В выбранном туре матчи не найдены
                  </p>
                </div>
              )}
            </div>

            {/* Нижняя подпись */}
            {currentFixtures.length > 0 && (
              <div className="border-t border-white/[0.05] px-5 py-3">
                <p className="text-[10px] text-zinc-600">
                  Всего матчей: {currentFixtures.length}
                </p>
              </div>
            )}
          </div>

          {/* ВИДЖЕТ ТУРНИРА */}
          <TournamentLeadersWidget 
            league={params.league as 'epl' | 'ucl'} 
            players={players} 
          />

        </section>

        {/* ПРАВАЯ КОЛОНКА — ТУРНИРНАЯ ТАБЛИЦА */}
        <aside className="min-w-0 lg:block mt-6 lg:mt-0">
          <div className="sticky top-6 overflow-hidden rounded-2xl border border-white/[0.08] bg-[#101216]">

            {/* Заголовок таблицы */}
            <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-5">
              <div>
                <h2 className="text-sm font-bold tracking-tight text-white">
                  {isUcl ? 'Таблица группы' : 'Таблица АПЛ'}
                </h2>

                <p className="mt-1 text-[10px] text-zinc-500">
                  Турнирное положение
                </p>
              </div>

              <span
                className="h-2 w-2 shrink-0 rounded-full"
                style={{ backgroundColor: accent }}
              />
            </div>

            {standings.length > 0 ? (
              <div className="px-3 pb-2 pt-2 overflow-x-auto">
                <table className="w-full table-fixed min-w-[280px] border-collapse text-left">
                  <colgroup>
                    <col className="w-7" />
                    <col />
                    <col className="w-8" />
                    <col className="w-10" />
                    <col className="w-9" />
                  </colgroup>

                  <thead>
                    <tr className="text-[9px] font-semibold uppercase tracking-wider text-zinc-500">
                      <th className="px-1 py-3 font-medium">#</th>
                      <th className="px-1 py-3 font-medium">Команда</th>
                      <th className="px-1 py-3 text-center font-medium">
                        И
                      </th>
                      <th className="px-1 py-3 text-center font-medium">
                        РМ
                      </th>
                      <th
                        className="px-1 py-3 text-center font-semibold"
                        style={{ color: accent }}
                      >
                        О
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {standings.map((row) => {
                      const goalDifference =
                        Number(row.goals_for || 0) -
                        Number(row.goals_against || 0);

                      return (
                        <tr
                          key={row.team_id}
                          className="group border-t border-white/[0.055] transition-colors hover:bg-white/[0.025]"
                        >
                          {/* Позиция */}
                          <td className="px-1 py-3 text-[11px] font-medium tabular-nums text-zinc-500">
                            {row.position}
                          </td>

                          {/* Команда */}
                          <td className="overflow-hidden px-1 py-3">
                            <div className="flex min-w-0 items-center gap-2">
                              <div className="flex h-5 w-5 shrink-0 items-center justify-center">
                                <TeamLogo
                                  src={getTeamLogoUrl(row.team_id)}
                                  name={row.team_name}
                                />
                              </div>

                              <span className="truncate text-[10px] font-medium text-zinc-300 transition-colors group-hover:text-white xl:text-[11px]">
                              {getRussianTeamName(row.team_id, row.team_name)}
                              </span>
                            </div>
                          </td>

                          {/* Сыграно */}
                          <td className="px-1 py-3 text-center text-[10px] tabular-nums text-zinc-500">
                            {row.played}
                          </td>

                          {/* Разница мячей */}
                          <td className="px-1 py-3 text-center text-[10px] tabular-nums text-zinc-500">
                            {goalDifference > 0 ? '+' : ''}
                            {goalDifference}
                          </td>

                          {/* Очки */}
                          <td className="px-1 py-3 text-center">
                            <span
                              className="inline-flex min-w-7 items-center justify-center rounded-md px-1.5 py-1 text-[10px] font-bold tabular-nums"
                              style={{
                                color: accent,
                                backgroundColor: `${accent}12`,
                              }}
                            >
                              {row.points}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="px-5 py-14 text-center">
                <p className="text-sm font-medium text-zinc-400">
                  Таблица недоступна
                </p>

                <p className="mt-1 text-xs text-zinc-600">
                  Данные появятся позже
                </p>
              </div>
            )}

            {/* Подвал таблицы */}
            {standings.length > 0 && (
              <div className="border-t border-white/[0.06] px-5 py-3">
                <p className="text-[10px] text-zinc-600">
                  Команд в таблице: {standings.length}
                </p>
              </div>
            )}
          </div>
        </aside>
      </div>
    </main>
  );
}