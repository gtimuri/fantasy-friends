'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type League = 'epl' | 'ucl';
type TeamRow = {
  id: string;
  user_id: string;
  league: League;
  competition_id: string | null;
  total_points: number | string | null;
  created_at: string | null;
};
type RankingRow = { user_id: string; competition_id: string | null; total_points: number | string | null };
type CompetitionRow = {
  id: string;
  slug: string;
  name: string;
  season: string;
  is_active: boolean;
};
type SquadRow = {
  league: League;
  gameweek_id: number;
  starters: (number | string)[] | null;
  bench: (number | string)[] | null;
  captain_id: number | string | null;
  total_points: number | string | null;
  prediction_points: number | null;
};
type GameweekRow = {
  id: number;
  league: League;
  round: number | null;
  season_id: number | null;
};
type PlayerRow = {
  id: number;
  name: string;
  team_id: number | null;
  photo: string | null;
  photo_url: string | null;
};
type ClubRow = { id: number; name: string; logo_url: string | null };

const toNumber = (value: number | string | null | undefined) => {
  const parsed = Number(value ?? 0);
  return Number.isFinite(parsed) ? parsed : 0;
};
const toId = (value: number | string | null | undefined) => String(value ?? '');
const format = (value: number) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value);

function Portrait({ src, name, size = 'h-14 w-14' }: { src: string | null; name: string; size?: string }) {
  return (
    <div className={`${size} flex shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#202a38] text-lg font-black text-white`}>
      {src ? <img src={src} alt="" className="h-full w-full object-cover" /> : name.slice(0, 1).toUpperCase()}
    </div>
  );
}

function FavoriteCard({
  label, name, detail, image, accent,
}: {
  label: string; name: string; detail: string; image: string | null; accent?: string;
}) {
  return (
    <div className="flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.06] bg-black/20 p-3">
      <Portrait src={image} name={name} />
      <div className="min-w-0 flex-1">
        <div className="text-[9px] font-black uppercase tracking-[.16em] text-slate-500">{label}</div>
        <div className="mt-1 truncate text-sm font-black text-white">{name}</div>
        <div className="mt-0.5 text-[10px] font-semibold" style={accent ? { color: accent } : undefined}>{detail}</div>
      </div>
    </div>
  );
}

export default function ManagerCareerSection() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [teams, setTeams] = useState<TeamRow[]>([]);
  const [rankingRows, setRankingRows] = useState<RankingRow[]>([]);
  const [competitions, setCompetitions] = useState<CompetitionRow[]>([]);
  const [squads, setSquads] = useState<SquadRow[]>([]);
  const [gameweeks, setGameweeks] = useState<GameweekRow[]>([]);
  const [players, setPlayers] = useState<PlayerRow[]>([]);
  const [clubs, setClubs] = useState<ClubRow[]>([]);

  useEffect(() => {
    let active = true;
    async function loadCareer() {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session) return;

        const [teamsResult, rankingResult, competitionsResult, squadsResult, gameweeksResult] = await Promise.all([
          supabase.from('user_teams')
            .select('id, user_id, league, competition_id, total_points, created_at')
            .eq('user_id', session.user.id)
            .in('league', ['epl', 'ucl'])
            .limit(1000),
          supabase.from('user_teams')
            .select('user_id, competition_id, total_points')
            .in('league', ['epl', 'ucl'])
            .limit(5000),
          supabase.from('competitions')
            .select('id, slug, name, season, is_active')
            .limit(1000),
          supabase.from('user_squads')
            .select('league, gameweek_id, starters, bench, captain_id, total_points, prediction_points')
            .eq('user_id', session.user.id)
            .in('league', ['epl', 'ucl'])
            .order('gameweek_id', { ascending: true })
            .limit(5000),
          supabase.from('gameweeks')
            .select('id, league, round, season_id')
            .limit(1000),
        ]);

        if (teamsResult.error) throw teamsResult.error;
        if (rankingResult.error) throw rankingResult.error;
        if (competitionsResult.error) throw competitionsResult.error;
        if (squadsResult.error) throw squadsResult.error;
        if (gameweeksResult.error) throw gameweeksResult.error;

        const teamRows = (teamsResult.data || []) as TeamRow[];
        const allRankingRows = (rankingResult.data || []) as RankingRow[];
        const competitionRows = (competitionsResult.data || []) as CompetitionRow[];
        const squadRows = (squadsResult.data || []) as SquadRow[];
        const gameweekRows = (gameweeksResult.data || []) as GameweekRow[];

        const playerIds = Array.from(new Set(squadRows.flatMap((row) => [
          ...(row.starters || []).map(toId),
          ...(row.bench || []).map(toId),
          ...(row.captain_id != null ? [toId(row.captain_id)] : []),
        ]).filter(Boolean)));

        let playerRows: PlayerRow[] = [];
        let clubRows: ClubRow[] = [];
        if (playerIds.length) {
          const [playersResult, clubsResult] = await Promise.all([
            supabase.from('players').select('id, name, team_id, photo, photo_url').in('id', playerIds.map(Number)).limit(2000),
            supabase.from('teams').select('id, name, logo_url').limit(500),
          ]);
          if (playersResult.error) throw playersResult.error;
          if (clubsResult.error) throw clubsResult.error;
          playerRows = (playersResult.data || []) as PlayerRow[];
          clubRows = (clubsResult.data || []) as ClubRow[];
        }

        if (!active) return;
        setTeams(teamRows);
        setRankingRows(allRankingRows);
        setCompetitions(competitionRows);
        setSquads(squadRows);
        setGameweeks(gameweekRows);
        setPlayers(playerRows);
        setClubs(clubRows);
      } catch (e: any) {
        if (active) setError(e?.message || 'Не удалось загрузить карьеру менеджера.');
      } finally {
        if (active) setLoading(false);
      }
    }
    void loadCareer();
    return () => { active = false; };
  }, []);

  const career = useMemo(() => {
    const competitionMap = new Map(competitions.map((item) => [item.id, item]));
    const gameweekMap = new Map(gameweeks.map((item) => [item.id, item]));
    const playerMap = new Map(players.map((item) => [String(item.id), item]));
    const clubMap = new Map(clubs.map((item) => [item.id, item]));

    const tournaments = new Map<string, TeamRow>();
    for (const team of teams) {
      const key = team.competition_id || `${team.league}:${team.created_at || team.id}`;
      tournaments.set(key, team);
    }

    const archivedCompetitionIds = new Set(
      competitions.filter((competition) => !competition.is_active).map((competition) => competition.id)
    );
    let titles = 0;
    let podiums = 0;
    for (const competitionId of archivedCompetitionIds) {
      const entries = rankingRows.filter((row) => row.competition_id === competitionId);
      const myEntry = entries.find((row) => row.user_id === teams[0]?.user_id);
      if (!myEntry || entries.length === 0) continue;
      const sortedScores = entries.map((row) => toNumber(row.total_points)).sort((a, b) => b - a);
      const myScore = toNumber(myEntry.total_points);
      const rank = sortedScores.findIndex((score) => score === myScore) + 1;
      if (rank === 1) titles += 1;
      if (rank > 0 && rank <= 3) podiums += 1;
    }

    const hasArchivedResults = teams.some((team) => Boolean(team.competition_id && archivedCompetitionIds.has(team.competition_id)));
    const bestTournament = [...teams].sort((a, b) => toNumber(b.total_points) - toNumber(a.total_points))[0] || null;
    const bestCompetition = bestTournament?.competition_id ? competitionMap.get(bestTournament.competition_id) : null;

    const appearances = new Map<string, number>();
    const captainCounts = new Map<string, number>();
    const benchCounts = new Map<string, number>();
    const clubPlayers = new Map<number, Set<string>>();
    const clubAppearances = new Map<number, number>();
    let bestRound: { league: League; round: number; points: number } | null = null;
    const validSquads = squads.filter((squad) => {
      const gameweek = gameweekMap.get(squad.gameweek_id);
      return !gameweek || gameweek.league === squad.league;
    });

    for (const squad of validSquads) {
      const starterIds = (squad.starters || []).map(toId).filter(Boolean);
      const benchIds = (squad.bench || []).map(toId).filter(Boolean);
      for (const id of [...starterIds, ...benchIds]) {
        appearances.set(id, (appearances.get(id) || 0) + 1);
        const player = playerMap.get(id);
        if (player?.team_id != null) {
          if (!clubPlayers.has(player.team_id)) clubPlayers.set(player.team_id, new Set());
          clubPlayers.get(player.team_id)!.add(id);
          clubAppearances.set(player.team_id, (clubAppearances.get(player.team_id) || 0) + 1);
        }
      }
      const captainId = toId(squad.captain_id);
      if (captainId) captainCounts.set(captainId, (captainCounts.get(captainId) || 0) + 1);
      for (const id of benchIds) benchCounts.set(id, (benchCounts.get(id) || 0) + 1);

      const points = toNumber(squad.total_points) + toNumber(squad.prediction_points);
      const gameweek = gameweekMap.get(squad.gameweek_id);
      const round = gameweek?.round ?? (squad.league === 'ucl' && squad.gameweek_id >= 101 ? squad.gameweek_id - 100 : squad.gameweek_id);
      if (!bestRound || points > bestRound.points) bestRound = { league: squad.league, round, points };
    }

    const favorite = (counts: Map<string, number>) => {
      const entry = [...counts.entries()].sort((a, b) => b[1] - a[1])[0];
      if (!entry) return null;
      const player = playerMap.get(entry[0]);
      return player ? { ...player, count: entry[1] } : null;
    };
    const favoritePlayer = favorite(appearances);
    const favoriteCaptain = favorite(captainCounts);
    const favoriteBench = favorite(benchCounts);
    const favoriteClubEntry = [...clubPlayers.entries()].sort((a, b) =>
      b[1].size - a[1].size || (clubAppearances.get(b[0]) || 0) - (clubAppearances.get(a[0]) || 0)
    )[0];
    const favoriteClub = favoriteClubEntry ? {
      ...clubMap.get(favoriteClubEntry[0]),
      count: favoriteClubEntry[1].size,
    } : null;

    const tournamentCount = tournaments.size;
    return {
      tournamentCount,
      titles,
      podiums,
      hasArchivedResults,
      bestTournament: bestTournament ? {
        points: toNumber(bestTournament.total_points),
        name: bestCompetition?.slug === 'ucl' || bestTournament.league === 'ucl' ? 'Лига чемпионов' : 'АПЛ',
        season: bestCompetition?.season || '',
      } : null,
      favoritePlayer,
      favoriteCaptain,
      favoriteBench,
      favoriteClub,
      bestRound,
      totalRounds: validSquads.length,
    };
  }, [teams, rankingRows, competitions, squads, gameweeks, players, clubs]);

  if (loading) {
    return (
      <section className="rounded-2xl border border-white/[0.07] bg-[#101720]/90 p-6 shadow-2xl">
        <div className="text-[10px] font-black uppercase tracking-[.2em] text-slate-500">История и рекорды</div>
        <div className="mt-3 text-sm text-slate-400">Собираем карьеру менеджера...</div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="rounded-2xl border border-white/[0.07] bg-[#101720]/90 p-6 shadow-2xl">
        <div className="text-lg font-black text-white">Карьера менеджера</div>
        <p className="mt-2 text-xs text-red-300">{error}</p>
      </section>
    );
  }

  const playerPhoto = (player: PlayerRow | null | undefined) => player?.photo_url || player?.photo || null;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101720]/90 shadow-2xl">
      <div className="border-b border-white/[0.06] px-5 py-5 sm:px-6">
        <div className="text-[10px] font-black uppercase tracking-[.2em] text-slate-500">История и рекорды</div>
        <div className="mt-1 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-xl font-black text-white sm:text-2xl">Карьера менеджера</h2>
            <p className="mt-1 text-xs text-slate-400">Твоя история в Fantasy Friends — турнир за турниром</p>
          </div>
          <div className="rounded-lg border border-white/10 bg-black/20 px-3 py-2 text-[10px] font-bold text-slate-400">
            {career.totalRounds} сохранённых туров
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 p-4 sm:grid-cols-4 sm:p-6">
        <div className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">Участия</div>
          <div className="mt-1 text-2xl font-black tabular-nums text-white">{career.tournamentCount}</div>
          <div className="text-[10px] text-slate-500">турниров</div>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">Победы</div>
          <div className="mt-1 text-2xl font-black tabular-nums text-white">{career.hasArchivedResults ? career.titles : '—'}</div>
          <div className="text-[10px] text-slate-500">титулов</div>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">Топ-3</div>
          <div className="mt-1 text-2xl font-black tabular-nums text-white">{career.hasArchivedResults ? career.podiums : '—'}</div>
          <div className="text-[10px] text-slate-500">призовых мест</div>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-black/20 p-3">
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">Рекорд турнира</div>
          <div className="mt-1 text-2xl font-black tabular-nums text-white">{career.bestTournament ? format(career.bestTournament.points) : '—'}</div>
          <div className="truncate text-[10px] text-slate-500">{career.bestTournament ? `${career.bestTournament.name} ${career.bestTournament.season}` : 'Нет данных'}</div>
        </div>
      </div>

      <div className="border-t border-white/[0.06] px-4 py-5 sm:px-6">
        <div className="mb-3 flex items-center justify-between gap-2">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[.18em] text-slate-500">Твой футбольный почерк</div>
            <h3 className="mt-1 text-base font-black text-white">Любимчики менеджера</h3>
          </div>
          <span className="text-[10px] text-slate-500">по сохранённым составам</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          <FavoriteCard label="Любимый игрок" name={career.favoritePlayer?.name || 'Пока нет данных'} detail={career.favoritePlayer ? `В составе ${career.favoritePlayer.count} раз` : 'Сначала сыграй несколько туров'} image={playerPhoto(career.favoritePlayer)} accent="#f8fafc" />
          <FavoriteCard label="Любимый капитан" name={career.favoriteCaptain?.name || 'Пока нет данных'} detail={career.favoriteCaptain ? `Капитан ${career.favoriteCaptain.count} раз` : 'История капитанов появится после туров'} image={playerPhoto(career.favoriteCaptain)} accent="#fbbf24" />
          <FavoriteCard label="Любимый запасной" name={career.favoriteBench?.name || 'Пока нет данных'} detail={career.favoriteBench ? `На скамейке ${career.favoriteBench.count} раз` : 'История скамейки появится после туров'} image={playerPhoto(career.favoriteBench)} />
          <FavoriteCard label="Любимая команда" name={career.favoriteClub?.name || 'Пока нет данных'} detail={career.favoriteClub ? `Использовано ${career.favoriteClub.count} разных игроков клуба` : 'Нет данных о клубах игроков'} image={career.favoriteClub?.logo_url || null} />
        </div>
      </div>

      <div className="grid gap-3 border-t border-white/[0.06] p-4 sm:grid-cols-2 sm:p-6">
        <div className="rounded-xl border border-white/[0.06] bg-black/20 p-4">
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">Лучший игровой тур</div>
          <div className="mt-1 text-2xl font-black text-white">{career.bestRound ? format(career.bestRound.points) : '—'} <span className="text-xs font-bold text-slate-500">очков</span></div>
          <div className="mt-1 text-xs text-slate-400">{career.bestRound ? `${career.bestRound.league === 'ucl' ? 'Лига чемпионов' : 'АПЛ'} · Тур ${career.bestRound.round}` : 'Пока нет сохранённых результатов'}</div>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-black/20 p-4">
          <div className="text-[9px] font-black uppercase tracking-wider text-slate-500">Турнирный архив</div>
          <div className="mt-1 text-sm font-black text-white">{career.hasArchivedResults ? 'Есть завершённые соревнования' : 'История только начинается'}</div>
          <div className="mt-1 text-xs leading-5 text-slate-400">
            {career.hasArchivedResults
              ? 'Титулы и призовые места будут учитываться только по завершённым турнирам.'
              : 'Победы и топ-3 появятся после завершения первых турниров. Текущие результаты не выдаются за титулы.'}
          </div>
        </div>
      </div>
    </section>
  );
}
