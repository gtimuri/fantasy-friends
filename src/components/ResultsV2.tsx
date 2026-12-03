'use client';

import { useState, useEffect } from 'react';
import { createClient } from '@supabase/supabase-js';
import EplPlayerCardV1 from '@/components/EplPlayerCardV1';
import UclPlayerCardV1 from '@/components/UclPlayerCardV1';
import { ScoringEngine } from '@/lib/scoring';
import { getRussianTeamName } from '@/lib/team-names';
import { getLeagueConfig } from '@/lib/league-config';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// --- ВСТРОЕННЫЕ ТИПЫ ---
export type ResultsLeague = 'epl' | 'ucl';
export type ResultsRoundStatus = 'finished' | 'live' | 'upcoming';
export type ResultsPosition = 'G' | 'GK' | 'D' | 'DEF' | 'M' | 'MID' | 'F' | 'FWD';

export interface ResultsPlayer {
  id: number;
  name: string;
  position: ResultsPosition;
  teamId: number;
  team?: string;
  points: number | null;
  captain?: boolean;
  viceCaptain?: boolean;
  injuryStatus?: string | null;
}

export interface ResultsBenchPlayer {
  id: number;
  name: string;
  position: ResultsPosition;
  teamId?: number;
  team?: string;
  rawPoints: number | null;
  countedPoints: number | null;
  injuryStatus?: string | null;
}

export interface ResultsSquadBreakdown {
  startersRawPoints: number;
  captainBonus: number;
  benchContribution: number;
}

export interface ResultsManager {
  nickname: string;
  rank?: number;
  provisionalRank?: number;
  participants: number;
  totalPoints: number;
  squadPoints: number;
  predictionPoints: number;
  eventPoints: number | null;
  averageDelta: number | null;
  squadBreakdown: ResultsSquadBreakdown;
}

export interface ResultsRound {
  id: number;
  fixtureRound?: number;
  name: string;
  status: ResultsRoundStatus;
  dateLabel: string;
  matchesFinished: number;
  matchesTotal: number;
}

export interface ResultsKeyPlayers {
  bestPlayerId: number;
  captainId: number;
  captainRaw: number | null;
  captainContribution: number | null;
  benchContribution: number;
}

export interface ResultsRankingRow {
  rank: number;
  nickname: string;
  squad: number;
  predictions: number;
  event: number | null;
  total: number;
  currentUser?: boolean;
}

export interface ResultsPlayedMatch {
  home: string;
  away: string;
  homeLogo?: string; 
  awayLogo?: string; 
  score: string;
  date: string;
}

export interface ResultsUiRules {
  showProvisionalLabel?: boolean;
  rankingTitle?: string;
  unfinishedPlayerPoints?: string;
  hideFinalAverage?: boolean;
  hideFinalPlaceLabel?: boolean;
}

export interface ResultsSquadSnapshot {
  nickname: string;
  rank: number;
  totalPoints: number;
  squadPoints: number;
  predictionPoints: number;
  eventPoints: number | null;
  starters: ResultsPlayer[];
  bench: ResultsBenchPlayer[];
}

export interface ResultsFixture {
  _meta: any;
  league: ResultsLeague;
  round: ResultsRound;
  manager: ResultsManager;
  starters: ResultsPlayer[];
  bench: ResultsBenchPlayer[];
  keyPlayers: ResultsKeyPlayers;
  ranking: ResultsRankingRow[];
  playedMatches: ResultsPlayedMatch[];
  uiRules?: ResultsUiRules;
  participantSquads?: Record<string, ResultsSquadSnapshot>;
}
// --- КОНЕЦ ТИПОВ ---

type ResultsV2Props = {
  fixture: ResultsFixture;
};

function normalizePosition(position: ResultsPosition) {
  if (position === 'G' || position === 'GK') return 'GK';
  if (position === 'D' || position === 'DEF') return 'DEF';
  if (position === 'M' || position === 'MID') return 'MID';
  return 'FWD';
}

function getRuPosition(position: ResultsPosition) {
  const norm = normalizePosition(position);
  if (norm === 'GK') return 'ВР';
  if (norm === 'DEF') return 'ЗЩ';
  if (norm === 'MID') return 'ПЗ';
  return 'НП';
}

function formatPoints(value: number | null) {
  if (value === null) return '—';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

function formatSignedPoints(value: number | null) {
  if (value === null) return '—';
  const formatted = formatPoints(value);
  return value > 0 ? `+${formatted}` : formatted;
}

function getPointsColorClass(points: number | null) {
  if (points === null) return 'pts-null';
  if (points <= 0) return 'pts-negative'; 
  if (points >= 10) return 'pts-epic';    
  return ''; 
}

function PlayerChip({
  player,
  onClick,
}: {
  player: ResultsPlayer;
  onClick?: (player: ResultsPlayer) => void;
}) {
  const points =
    player.points === null
      ? '—'
      : player.captain
        ? `${formatPoints(player.points)} ×2`
        : formatPoints(player.points);

  return (
    <button
      type="button"
      className="playerChip"
      title={player.team ? `${player.name} · ${player.team}` : player.name}
      onClick={() => onClick?.(player)}
    >
      {player.captain ? <span className="roleMark captain">C</span> : null}
      {player.viceCaptain ? <span className="roleMark vice">V</span> : null}
      {player.injuryStatus === 'out' && (
        <img src="/icons/injury-badge.png" alt="Травма" className="injuryBadgePitch" />
      )}
      <div className="playerBadge">
        <div className="playerPhotoWrapper">
          <img
            src={`/players/${player.id}.png`}
            alt={player.name}
            className="playerPhoto"
            onError={(e) => { e.currentTarget.src = '/players/default.png'; }}
          />
          <div className="playerPhotoGradient" />
        </div>
        {player.captain ? <span className="roleMark captain">C</span> : null}
        {player.viceCaptain ? <span className="roleMark vice">V</span> : null}
        <span className="shirtIcon" aria-hidden="true">{getRuPosition(player.position)}</span>
      </div>
      <div className="playerName">{player.name.split(' ').pop()}</div>
      <div className="playerMeta">
        {player.team ? <span>{player.team}</span> : null}
        <strong className={getPointsColorClass(player.points)}>{points}</strong>
      </div>
    </button>
  );
}

function PitchLine({ players, className, onPlayerClick, lineIndex = 0 }: { players: ResultsPlayer[]; className: string; onPlayerClick?: (player: ResultsPlayer) => void; lineIndex?: number; }) {
  if (!players.length) return null;
  return (
    <div className={`pitchLine ${className}`}>
      {players.map((player, idx) => (
        <div 
          key={player.id} 
        >
          <PlayerChip player={player} onClick={onPlayerClick} />
        </div>
      ))}
    </div>
  );
}

function ResultsBench({ bench, onPlayerClick }: { bench: ResultsFixture['bench']; onPlayerClick?: (player: ResultsBenchPlayer) => void; }) {
  return (
    <section className="benchSection">
      <div className="benchHeader">
        <div>
          <span className="benchEyebrow">Скамейка</span>
          <strong>Запасные</strong>
        </div>
        <span className="benchContributionLabel">
          В зачёт: {formatPoints(bench.reduce((sum, player) => sum + (player.countedPoints ?? 0), 0))}
        </span>
      </div>
      <div className="benchGrid">
        {bench.map((player, index) => (
          <button 
            type="button" 
            className="benchCard" 
            key={player.id} 
            title={player.team ? `${player.name} · ${player.team}` : player.name} 
            onClick={() => onPlayerClick?.(player)}
          >
            <div className="benchPosition">{getRuPosition(player.position)}</div>
            <div className="benchPlayer">
              <div className="benchPlayerNameRow">
                <strong>{player.name.split(' ').pop()}</strong>
                {player.injuryStatus === 'out' && <img src="/icons/injury-badge.png" alt="Травма" className="injuryBadgeBench" />}
              </div>
              {player.team ? <span>{player.team}</span> : null}
            </div>
            <div className="benchPoints">
              <span className={getPointsColorClass(player.rawPoints)}>{formatPoints(player.rawPoints)}</span>
              {player.countedPoints !== null && player.countedPoints !== 0 ? (
                <strong>{formatSignedPoints(player.countedPoints)} в зачёт</strong>
              ) : <small>не в зачёт</small>}
            </div>
          </button>
        ))}
      </div>
    </section>
  );
}

// НОВЫЙ КОМПОНЕНТ ДЛЯ ТОП ИГРОКОВ (в стиле таблицы рейтинга)
function RoundTopPerformers({ players, onPlayerClick }: { players: ResultsPlayer[]; onPlayerClick?: (player: ResultsPlayer) => void; }) {
  if (!players || !players.length) return null;

  return (
    <section className="rankingSection topPerformersSection mt-4">
      <div className="rankingSectionHeader">
        <div><span className="sectionEyebrow">Герои тура</span></div>
      </div>
      <div className="rankingRows">
        {players.map((player, index) => (
          <button 
            type="button" 
            key={`top-${player.id}`} 
            className="rankingRow" 
            onClick={() => onPlayerClick?.(player)}
          >
            <span className="rankingPlace" style={{ color: 'var(--accent)' }}>{index + 1}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <img 
                src={`/players/${player.id}.png`} 
                alt={player.name} 
                style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover', background: 'rgba(255,255,255,0.05)', flexShrink: 0 }}
                onError={(e) => { e.currentTarget.src = '/players/default.png'; }} 
              />
              <span className="rankingName" style={{ flex: 1 }}>
                <span className="rankingNameLine"><strong>{player.name.split(' ').pop()}</strong></span>
                <span className="rankingMeta">{player.team || getRuPosition(player.position)}</span>
              </span>
            </div>
            <strong className="rankingTotal">{formatPoints(player.points)}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}

function RoundKeyPlayers({
  starters,
  bench,
}: {
  starters: ResultsPlayer[];
  bench: ResultsBenchPlayer[];
}) {
  const playersWithPoints = starters.filter((player) => player.points !== null);
  const bestPlayer = playersWithPoints.reduce<ResultsPlayer | null>(
    (best, player) => {
      if (!best) return player;
      return (player.points ?? -Infinity) > (best.points ?? -Infinity)
        ? player
        : best;
    },
    null,
  );
  const captain = starters.find((player) => player.captain);
  const captainRaw = captain?.points ?? null;
  const captainContribution = captainRaw === null ? null : captainRaw * 2;
  const benchContribution = bench.reduce(
    (sum, player) => sum + (player.countedPoints ?? 0),
    0,
  );

  return (
    <section className="keyPlayersSection">
      <div className="sectionHeading">
        <div>
          <span className="sectionEyebrow">Ключевые игроки</span>
          <strong>Главные события состава</strong>
        </div>
      </div>
      <div className="keyPlayersGrid">
        <div className="keyPlayerCard">
          <span className="keyPlayerLabel">Лучший игрок</span>
          <strong>{bestPlayer?.name ?? '—'}</strong>
          <span className="keyPlayerValue">
            {formatPoints(bestPlayer?.points ?? null)} очк.
          </span>
        </div>
        <div className="keyPlayerCard">
          <span className="keyPlayerLabel">Капитан</span>
          <strong>{captain?.name ?? '—'}</strong>
          <span className="keyPlayerValue">
            {formatPoints(captain?.points ?? null)} очк.
          </span>
        </div>
        <div className="keyPlayerCard">
          <span className="keyPlayerLabel">Вклад скамейки</span>
          <strong>{formatSignedPoints(benchContribution)}</strong>
          <span className="keyPlayerValue">в зачёт</span>
        </div>
      </div>
    </section>
  );
}

function RoundMatches({ matches }: { matches: ResultsPlayedMatch[] }) {
  if (!matches.length) return null;

  return (
    <section className="matchesSection">
      <div className="sectionHeading">
        <div>
          <span className="sectionEyebrow">Матчи тура</span>
          <strong>Сыгранные матчи</strong>
        </div>
        <span className="matchesCount">{matches.length}</span>
      </div>
      <div className="matchesGrid">
        {matches.map((match, index) => (
          <div className="matchCard" key={`${match.home}-${match.away}-${match.date}-${index}`}>
            <div className="matchTeams">
              <div className="matchTeamRow">
                {match.homeLogo && (
                  <img src={match.homeLogo} alt="" className="teamLogoMini" />
                )}
                <span>{match.home}</span>
              </div>
              <div className="matchTeamRow">
                {match.awayLogo && (
                  <img src={match.awayLogo} alt="" className="teamLogoMini" />
                )}
                <span>{match.away}</span>
              </div>
            </div>
            <strong className="matchScore">{match.score}</strong>
            <span className="matchDate">{match.date}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function RoundRanking({ fixture, selectedNickname, onSelectNickname }: { fixture: ResultsFixture; selectedNickname: string; onSelectNickname: (nickname: string) => void; }) {
  const topRows = fixture.ranking.slice(0, 5);
  const currentUserRow = fixture.ranking.find((row) => row.currentUser);
  const visibleRows = currentUserRow && !topRows.some((row) => row.currentUser)
    ? [...topRows, currentUserRow]
    : topRows;

  return (
    <section className="rankingSection">
      <div className="rankingSectionHeader">
        <div><span className="sectionEyebrow">Рейтинг тура</span><strong>{fixture.uiRules?.rankingTitle ?? 'Топ участников'}</strong></div>
        <span className="rankingCount">{fixture.manager.participants}</span>
      </div>
      <div className="rankingRows">
        {visibleRows.map((row) => (
          <button type="button" key={`${row.rank}-${row.nickname}`} className={`rankingRow${row.currentUser ? ' current' : ''}${selectedNickname === row.nickname ? ' selected' : ''}`} onClick={() => onSelectNickname(row.nickname)}>
            <span className="rankingPlace">{row.rank}</span>
            <span className="rankingName">
              <span className="rankingNameLine"><strong>{row.nickname}</strong>{row.currentUser ? <small>Вы</small> : null}</span>
              <span className="rankingMeta">{formatPoints(row.squad)} состав · {formatPoints(row.predictions)} предикты {row.event !== null && row.event !== 0 ? ` · ${formatSignedPoints(row.event)} ивент` : ''}</span>
            </span>
            <strong className="rankingTotal">{formatPoints(row.total)}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}

function RoundOtherUsers({ fixture, selectedNickname, onSelectNickname }: { fixture: ResultsFixture; selectedNickname: string; onSelectNickname: (nickname: string) => void; }) {
  const otherRows = fixture.ranking.filter((row) => !row.currentUser && row.rank > 5);
  if (!otherRows.length) return null;

  return (
    <section className="rankingSection otherUsersSection">
      <div className="rankingSectionHeader">
        <div>
          <span className="sectionEyebrow">Остальные менеджеры</span>
          <strong>Другие пользователи</strong>
        </div>
        <span className="rankingCount">{otherRows.length}</span>
      </div>
      <div className="rankingRows otherUsersRows">
        {otherRows.map((row) => (
          <button
            type="button"
            key={`other-${row.rank}-${row.nickname}`}
            className={`rankingRow${selectedNickname === row.nickname ? ' selected' : ''}`}
            onClick={() => onSelectNickname(row.nickname)}
          >
            <span className="rankingPlace">{row.rank}</span>
            <span className="rankingName">
              <span className="rankingNameLine"><strong>{row.nickname}</strong></span>
              <span className="rankingMeta">{formatPoints(row.squad)} состав · {formatPoints(row.predictions)} предикты</span>
            </span>
            <strong className="rankingTotal">{formatPoints(row.total)}</strong>
          </button>
        ))}
      </div>
    </section>
  );
}

function ResultsPitch({ players, onPlayerClick }: { players: ResultsPlayer[]; onPlayerClick?: (player: ResultsPlayer) => void; }) {
  const goalkeepers = players.filter(p => normalizePosition(p.position) === 'GK');
  const defenders = players.filter(p => normalizePosition(p.position) === 'DEF');
  const midfielders = players.filter(p => normalizePosition(p.position) === 'MID');
  const forwards = players.filter(p => normalizePosition(p.position) === 'FWD');

  return (
    <section className="pitchShell">
      <div className="pitch">
        <div className="pitchHalfLine" />
        <div className="centerCircle" />
        <div className="topBox" />
        <div className="bottomBox" />
        <div className="formation">
          <PitchLine players={forwards} className="forwards" onPlayerClick={onPlayerClick} lineIndex={0} />
          <PitchLine players={midfielders} className="midfielders" onPlayerClick={onPlayerClick} lineIndex={1} />
          <PitchLine players={defenders} className="defenders" onPlayerClick={onPlayerClick} lineIndex={2} />
          <PitchLine players={goalkeepers} className="goalkeepers" onPlayerClick={onPlayerClick} lineIndex={3} />
        </div>
      </div>
    </section>
  );
}

function RoundSummary({ fixture, selectedSnapshot }: { fixture: ResultsFixture; selectedSnapshot?: NonNullable<ResultsFixture['participantSquads']>[string]; }) {
  const { manager, round, uiRules } = fixture;
  const isLive = round.status === 'live';
  const isUpcoming = round.status === 'upcoming';
  const isCurrentUser = !selectedSnapshot || selectedSnapshot.nickname === fixture.manager.nickname;
  const nickname = selectedSnapshot?.nickname ?? manager.nickname;
  const totalPoints = selectedSnapshot?.totalPoints ?? manager.totalPoints;
  const squadPoints = selectedSnapshot?.squadPoints ?? manager.squadPoints;
  const predictionPoints = selectedSnapshot?.predictionPoints ?? manager.predictionPoints;
  const eventPoints = selectedSnapshot?.eventPoints ?? manager.eventPoints;
  const rank = selectedSnapshot ? selectedSnapshot.rank : isLive ? manager.provisionalRank ?? manager.rank : manager.rank ?? manager.provisionalRank;

  return (
    <aside className="summary">
      <div className="summaryEyebrow"><span>{fixture.league === 'epl' ? 'АПЛ' : 'ЛЧ'}</span><span className={`status ${isLive ? 'live' : isUpcoming ? 'upcoming' : 'finished'}`}>{isLive ? 'LIVE' : isUpcoming ? 'СКОРО' : 'ЗАВЕРШЁН'}</span></div>
      <div className="roundBlock">
        <div><p className="roundName">{round.name}</p><p className="roundDate">{round.dateLabel}</p></div>
        <div className="matchesProgress"><strong>{round.matchesFinished}/{round.matchesTotal}</strong><span>матчей</span></div>
      </div>
      <div className="managerBlock"><span className="muted">{isCurrentUser ? 'Менеджер' : 'Участник'}</span><strong className="managerName">{nickname}</strong></div>
      <div className="totalBlock">
        <span className="muted">{isLive ? 'Очки сейчас' : 'Итого тура'}</span><strong className="totalPoints">{formatPoints(totalPoints)}</strong>
        <span className="totalBreakdown">{formatPoints(squadPoints)} состав {' + '} {formatPoints(predictionPoints)} предикты {eventPoints !== null && eventPoints !== 0 ? ` + ${formatPoints(eventPoints)} ивент` : ''}</span>
      </div>
      <div className="summaryGrid">
        <div className="summaryStat"><span>Состав</span><strong>{formatPoints(squadPoints)}</strong></div>
        <div className="summaryStat"><span>Предикты</span><strong>{formatPoints(predictionPoints)}</strong></div>
        <div className="summaryStat"><span>Ивент</span><strong>{formatPoints(eventPoints)}</strong></div>
        <div className="summaryStat"><span>{isLive ? 'Место сейчас' : 'Место'}</span><strong>{rank ? `${rank}/${manager.participants}` : '—'}</strong></div>
      </div>
      {isCurrentUser ? (
        <div className="squadBreakdown">
          <div className="breakdownHeader"><span>Состав</span><strong>{formatPoints(manager.squadPoints)}</strong></div>
          <div className="breakdownRows">
            <div><span>Игроки</span><strong>{formatPoints(manager.squadBreakdown.startersRawPoints)}</strong></div>
            <div><span>Капитан</span><strong>{formatSignedPoints(manager.squadBreakdown.captainBonus)}</strong></div>
            <div><span>Скамейка</span><strong>{formatSignedPoints(manager.squadBreakdown.benchContribution)}</strong></div>
          </div>
        </div>
      ) : null}
      {isLive && uiRules?.showProvisionalLabel ? <div className="provisional">Предварительный результат. Тур ещё продолжается.</div> : null}
    </aside>
  );
}

export default function ResultsV2({ fixture }: ResultsV2Props) {
  const [selectedNickname, setSelectedNickname] = useState(fixture.manager.nickname);

  useEffect(() => {
    setSelectedNickname(fixture.manager.nickname);
  }, [fixture.manager.nickname, fixture.round.id]);
  const [selectedCardPlayer, setSelectedCardPlayer] = useState<ResultsPlayer | null>(null);
  const [fullPlayerData, setFullPlayerData] = useState<any>(null);

  // --- НОВОЕ СОСТОЯНИЕ: Топ-5 игроков всего тура ---
  const [topOverallPlayers, setTopOverallPlayers] = useState<ResultsPlayer[]>([]);

  // --- НОВЫЙ ЭФФЕКТ: Загружаем топ-5 со всех матчей тура ---
  useEffect(() => {
    async function fetchTopOverall() {
      const leagueConfig = getLeagueConfig(fixture.league);
      
      const actualRound = fixture.round.fixtureRound ?? fixture.round.id;

      // 1. Ищем ID матчей (fixtures) для текущего тура
      const { data: roundFixtures } = await supabase
        .from('fixtures')
        .select('id')
        .eq('season_id', leagueConfig.seasonId)
        .eq('round', actualRound); // <-- ТЕПЕРЬ ИЩЕМ ПО ПРАВИЛЬНОМУ НОМЕРУ

      if (!roundFixtures || roundFixtures.length === 0) return;
      const fixtureIds = roundFixtures.map(f => f.id);

      // 2. Достаем 5 лучших игроков по очкам за эти матчи
      const { data: topStats } = await supabase
        .from('player_match_stats')
        .select(`
          player_id,
          points_earned,
          players (
            id, name, position, team_id,
            teams (name)
          )
        `)
        .in('fixture_id', fixtureIds)
        .order('points_earned', { ascending: false })
        .limit(5);

      if (topStats) {
        const mapped: ResultsPlayer[] = topStats.map((s: any) => {
          // Защита от разных структур вложенности Supabase
          const p = Array.isArray(s.players) ? s.players[0] : s.players;
          const t = p?.teams;
          const teamName = Array.isArray(t) ? t[0]?.name : t?.name;

          return {
            id: p?.id || s.player_id,
            name: p?.name || 'Неизвестно',
            position: p?.position || 'MID',
            teamId: p?.team_id || 0,
            team: teamName,
            points: s.points_earned,
          };
        });
        setTopOverallPlayers(mapped);
      }
    }
    
    fetchTopOverall();
  }, [fixture.round.id, fixture.league]);

  useEffect(() => {
    let cancelled = false;

    async function fetchPlayer() {
      if (!selectedCardPlayer) {
        setFullPlayerData(null);
        return;
      }

      const { data: pData } = await supabase
        .from('players')
        .select('*, teams(id, name)')
        .eq('id', selectedCardPlayer.id)
        .single();

      const { data: playerStats } = await supabase
        .from('player_match_stats')
        .select(`
          fixture_id, minutes_played, goals, assists, goals_conceded, saves,
          penalties_saved, yellow_cards, red_cards, own_goals, missed_penalties,
          error_lead_to_goal, won_tackle, interception_won, total_clearance,
          outfielder_block, key_pass, big_chance_created, points_earned
        `)
        .eq('player_id', selectedCardPlayer.id);

      let recentMatches: any[] = [];
      let computedSeasonStats: Record<string, number | null> = {
        saves: null, cleanSheets: null, penaltiesSaved: null, goalsConceded: null,
        tackles: null, interceptions: null, blocks: null, clearances: null,
        goals: null, assists: null, defence: null, creativity: null,
      };
      let computedMinutes = 0;
      let averagePoints = pData?.average_points ?? pData?.total_points ?? 0;
      let computedTotalPoints = pData?.total_points ?? 0;

      if (playerStats && playerStats.length > 0 && pData) {
        const fixtureIds = playerStats.map(stat => Number(stat.fixture_id)).filter(Number.isInteger);
        const leagueConfig = getLeagueConfig(fixture.league);

        const { data: fixtures } = await supabase
          .from('fixtures')
          .select('id, start_time, home_team_id, away_team_id, home_score, away_score')
          .eq('season_id', leagueConfig.seasonId)
          .in('id', fixtureIds);

        const fixturesMap = new Map((fixtures || []).map(f => [Number(f.id), f]));
        const validStats = playerStats.filter(stat => fixturesMap.has(Number(stat.fixture_id)));

        recentMatches = validStats.map(stat => {
          const f = fixturesMap.get(Number(stat.fixture_id))!;
          const isHome = f.home_team_id === pData.team_id;
          const teamScore = isHome ? f.home_score : f.away_score;
          const opponentScore = isHome ? f.away_score : f.home_score;
          const opponentId = isHome ? f.away_team_id : f.home_team_id;
          const opponent = getRussianTeamName(opponentId, 'Соперник');
          const result = teamScore > opponentScore ? 'W' : teamScore < opponentScore ? 'L' : 'D';

          const matchStats = {
            minutesPlayed: Number(stat.minutes_played || 0),
            goals: Number(stat.goals || 0),
            assists: Number(stat.assists || 0),
            goalsConcededWhilePlaying: Number(stat.goals_conceded || 0),
            saves: Number(stat.saves || 0),
            penaltiesSaved: Number(stat.penalties_saved || 0),
            yellowCards: Number(stat.yellow_cards || 0),
            redCards: Number(stat.red_cards || 0),
            ownGoals: Number(stat.own_goals || 0),
            missedPenalties: Number(stat.missed_penalties || 0),
            errorLeadToAGoal: Number(stat.error_lead_to_goal || 0),
            wonTackle: Number(stat.won_tackle || 0),
            interceptionWon: Number(stat.interception_won || 0),
            totalClearance: Number(stat.total_clearance || 0),
            outfielderBlock: Number(stat.outfielder_block || 0),
            keyPass: Number(stat.key_pass || 0),
            bigChanceCreated: Number(stat.big_chance_created || 0),
          };

          return {
            id: String(stat.fixture_id),
            opponent,
            opponentTeamId: Number(opponentId),
            date: f.start_time || '',
            result,
            score: `${teamScore ?? 0}:${opponentScore ?? 0}`,
            goals: Number(stat.goals || 0),
            assists: Number(stat.assists || 0),
            points: Number(stat.points_earned || 0),
            minutes: Number(stat.minutes_played || 0),
            pointsBreakdown: ScoringEngine.buildBreakdown(selectedCardPlayer.position, matchStats),
          };
        }).filter(m => m.minutes > 0).sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        computedMinutes = recentMatches.reduce((sum, m) => sum + m.minutes, 0);
        computedTotalPoints = recentMatches.reduce((sum, m) => sum + m.points, 0);
        averagePoints = recentMatches.length > 0 ? Math.round((computedTotalPoints / recentMatches.length) * 10) / 10 : 0;

        const normPos = normalizePosition(selectedCardPlayer.position);
        const sumField = (field: string) => validStats.reduce((sum, s) => sum + Number((s as any)[field] || 0), 0);

        computedSeasonStats = {
          saves: normPos === 'GK' ? sumField('saves') : null,
          cleanSheets: normPos === 'GK' ? validStats.filter(s => Number((s as any).minutes_played || 0) >= 60 && Number((s as any).goals_conceded || 0) === 0).length : null,
          penaltiesSaved: normPos === 'GK' ? sumField('penalties_saved') : null,
          goalsConceded: normPos === 'GK' ? sumField('goals_conceded') : null,
          tackles: normPos === 'DEF' ? sumField('won_tackle') : null,
          interceptions: normPos === 'DEF' ? sumField('interception_won') : null,
          blocks: normPos === 'DEF' ? sumField('outfielder_block') : null,
          clearances: normPos === 'DEF' ? sumField('total_clearance') : null,
          goals: (normPos === 'MID' || normPos === 'FWD') ? sumField('goals') : null,
          assists: (normPos === 'MID' || normPos === 'FWD') ? sumField('assists') : null,
          defence: null,
          creativity: null,
        };
      }

      if (!cancelled && pData) {
        setFullPlayerData({
          ...pData,
          computedRecentMatches: recentMatches,
          computedSeasonStats,
          computedMinutes,
          computedAveragePoints: averagePoints,
          computedTotalPoints
        });
      }
    }
    
    fetchPlayer();
    return () => { cancelled = true; };
  }, [selectedCardPlayer, fixture.league]);

  const selectedSnapshot = fixture.participantSquads?.[selectedNickname];
  const activeStarters = selectedSnapshot?.starters ?? fixture.starters;
  const activeBench = selectedSnapshot?.bench ?? fixture.bench;

  // Формируем флаг травмы для красивой передачи в карточку
  const isInjured = fullPlayerData?.injury_status && !['fit', 'none', ''].includes(fullPlayerData.injury_status.toLowerCase());

  const selectedCardData = selectedCardPlayer
    ? {
        id: selectedCardPlayer.id,
        name: selectedCardPlayer.name,
        team: fullPlayerData?.teams?.name ?? selectedCardPlayer.team ?? `Команда ${selectedCardPlayer.teamId}`,
        teamId: selectedCardPlayer.teamId,
        position: selectedCardPlayer.position,
        imageUrl: `/players/${selectedCardPlayer.id}.png`,
        points: fullPlayerData?.computedTotalPoints ?? fullPlayerData?.total_points ?? 0,
        minutes: fullPlayerData?.computedMinutes ?? 0,
        price: fullPlayerData?.price ?? (selectedCardPlayer as any).price ?? null,
        averagePoints: fullPlayerData?.computedAveragePoints ?? selectedCardPlayer.points ?? 0,
        recentMatches: fullPlayerData?.computedRecentMatches ?? [],
        seasonStats: fullPlayerData?.computedSeasonStats ?? ({
          saves: null, cleanSheets: null, penaltiesSaved: null, goalsConceded: null,
          tackles: null, interceptions: null, blocks: null, clearances: null,
          goals: null, assists: null, defence: null, creativity: null,
        } as Record<string, number | null>),
        
        // Теперь передаем корректный ОБЪЕКТ, чтобы карточка смогла отрисовать причину
        injury: isInjured ? {
          reason: fullPlayerData?.injury_reason || 'Причина неизвестна',
          returnDate: fullPlayerData?.injury_return_date || undefined,
        } : null,
      }
    : null;

  return (
    <main className={`resultsPage league-${fixture.league}`}>
      <header className="pageHeader">
        <div>
          <p className="eyebrow">Fantasy & Friends</p>
          <h1>Итоги тура</h1>
        </div>

        <div className="headerRound">
          <span>{fixture.round.name}</span>
          <strong>
            {fixture.round.status === 'live'
              ? `${fixture.round.matchesFinished}/${fixture.round.matchesTotal}`
              : fixture.round.status === 'upcoming' ? 'Ещё не начался' : 'Завершен'}
          </strong>
        </div>
      </header>

      <div className="mainGrid">
        <div className="leftColumn">
          <div className="selectedSquadBar">
            <span>Состав</span>
            <strong>{selectedNickname}</strong>
          </div>

          <ResultsPitch
            players={activeStarters}
            onPlayerClick={setSelectedCardPlayer}
          />

          <div className="detailsMain">
            <ResultsBench
              bench={activeBench}
              onPlayerClick={(benchPlayer) =>
                setSelectedCardPlayer({
                  id: benchPlayer.id,
                  name: benchPlayer.name,
                  position: benchPlayer.position,
                  teamId: benchPlayer.teamId ?? 0,
                  team: benchPlayer.team,
                  points: benchPlayer.rawPoints,
                })
              }
            />
            <RoundKeyPlayers starters={activeStarters} bench={activeBench} />
            <RoundMatches matches={fixture.playedMatches} />
          </div>
        </div>

        <div className="rightColumn">
          <RoundSummary
            fixture={fixture}
            selectedSnapshot={selectedSnapshot}
          />
          <RoundRanking
            fixture={fixture}
            selectedNickname={selectedNickname}
            onSelectNickname={setSelectedNickname}
          />
          
          <RoundTopPerformers
            players={topOverallPlayers}
            onPlayerClick={setSelectedCardPlayer}
          />
          <RoundOtherUsers
            fixture={fixture}
            selectedNickname={selectedNickname}
            onSelectNickname={setSelectedNickname}
          />
        </div>
      </div>

      {selectedCardData ? (
        <div
          className="playerCardOverlay"
          role="dialog"
          aria-modal="true"
          aria-label={`Карточка игрока ${selectedCardData.name}`}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setSelectedCardPlayer(null);
            }
          }}
        >
          {fixture.league === 'epl' ? (
            <EplPlayerCardV1
              player={selectedCardData}
              onClose={() => setSelectedCardPlayer(null)}
              isCaptain={Boolean(selectedCardPlayer?.captain)}
              isViceCaptain={Boolean(selectedCardPlayer?.viceCaptain)}
              canAssignLeadership={false}
              onCaptain={() => {}}
              onViceCaptain={() => {}}
            />
          ) : (
            <UclPlayerCardV1
              player={selectedCardData}
              onClose={() => setSelectedCardPlayer(null)}
              isCaptain={Boolean(selectedCardPlayer?.captain)}
              isViceCaptain={Boolean(selectedCardPlayer?.viceCaptain)}
              canAssignLeadership={false}
              onCaptain={() => {}}
              onViceCaptain={() => {}}
            />
          )}
        </div>
      ) : null}

      <style jsx global>{`
        * {
          box-sizing: border-box;
        }

        body {
          margin: 0;
          background: #05080a;
          color: #f6f7f6;
        }
          
        /* ЦВЕТА И СВЕЧЕНИЕ ДЛЯ ОЧКОВ */
        .pts-null {
          color: #65716b !important; 
          font-weight: 600; 
          text-shadow: none !important; 
        }

        .pts-negative {
          color: #ff4d4d !important;
          text-shadow: 0 0 10px rgba(255, 77, 77, 0.7);
        }

        .pts-epic {
          color: #fbbf24 !important;
          text-shadow: 0 0 15px rgba(251, 191, 36, 0.8);
          animation: pulse-epic 2s infinite ease-in-out;
        }

        @keyframes pulse-epic {
          0%, 100% { text-shadow: 0 0 10px rgba(251, 191, 36, 0.5); }
          50% { text-shadow: 0 0 22px rgba(251, 191, 36, 1); }
        }

        .playerCardOverlay {
          position: fixed;
          inset: 0;
          z-index: 1000;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 8px;
          background: rgba(0, 0, 0, 0.72);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          animation: overlayFadeIn 0.2s ease-out forwards;
        }

        @keyframes overlayFadeIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        .resultsPage {
          --accent: #00e676;
          --accent-rgb: 0, 230, 118;
          --accent-soft: rgba(0, 230, 118, 0.1);
          min-height: 100vh;
          padding: 34px;
          border-radius: 30px 30px 0 0;
          background:
            radial-gradient(ellipse at 12% 0%, rgba(var(--accent-rgb), 0.13), transparent 34rem),
            linear-gradient(180deg, rgba(7, 14, 12, 0.96), rgba(4, 8, 10, 0.98));
          font-family:
            Inter, ui-sans-serif, system-ui, -apple-system, BlinkMacSystemFont,
            'Segoe UI', sans-serif;
        }

        .pageHeader {
          width: min(1500px, 100%);
          margin: 0 auto 24px;
          display: flex;
          justify-content: space-between;
          align-items: flex-end;
          gap: 24px;
        }

        .league-ucl {
          --accent: #42a5ff;
          --accent-rgb: 66, 165, 255;
          --accent-soft: rgba(66, 165, 255, 0.12);
          background:
            radial-gradient(ellipse at 12% 0%, rgba(var(--accent-rgb), 0.16), transparent 34rem),
            linear-gradient(180deg, rgba(5, 11, 24, 0.97), rgba(3, 7, 17, 0.99));
        }

        .eyebrow {
          margin: 0 0 7px;
          color: var(--accent);
          font-size: 12px;
          font-weight: 800;
          letter-spacing: 0.16em;
          text-transform: uppercase;
        }

        h1 {
          margin: 0;
          font-size: clamp(32px, 4vw, 58px);
          line-height: 0.95;
          letter-spacing: -0.045em;
        }

        .headerRound {
          display: flex;
          align-items: center;
          gap: 12px;
          color: #a7b0ab;
          font-size: 14px;
        }

        .headerRound strong {
          color: #fff;
          font-size: 15px;
        }

        .mainGrid {
          width: min(1500px, 100%);
          margin: 0 auto;
          display: grid;
          grid-template-columns: minmax(0, 1fr) 390px;
          gap: 20px;
          align-items: start;
        }

        .pageHeader {
          padding: 20px 22px;
          border: 1px solid rgba(var(--accent-rgb), 0.2);
          border-radius: 22px;
          background: linear-gradient(110deg, rgba(var(--accent-rgb), 0.09), rgba(255,255,255,0.018) 58%, transparent);
        }

        .otherUsersSection {
          border-color: rgba(var(--accent-rgb), 0.2);
          background:
            linear-gradient(155deg, rgba(var(--accent-rgb), 0.075), rgba(255,255,255,0.012) 62%),
            #080e12;
        }

        .otherUsersRows {
          max-height: 390px;
          overflow-y: auto;
          scrollbar-width: thin;
        }

        .league-ucl .rankingSection,
        .league-ucl .summary,
        .league-ucl .benchSection,
        .league-ucl .keyPlayersSection,
        .league-ucl .matchesSection,
        .league-ucl .pitchShell {
          border-color: rgba(var(--accent-rgb), 0.18);
        }

        .league-ucl .pitch {
          background:
            radial-gradient(ellipse at 50% 50%, rgba(66,165,255,0.12), transparent 60%),
            linear-gradient(90deg, rgba(255,255,255,0.025) 50%, transparent 50%),
            linear-gradient(180deg, #102d54 0%, #0b2142 48%, #102d54 100%);
        }

        .league-ucl .playerBadge {
          background: linear-gradient(145deg, rgba(var(--accent-rgb), 0.2), rgba(255,255,255,0.035));
        }

        .league-ucl .shirtIcon {
          background: #10233e;
        }

        .league-ucl .totalBlock {
          border-color: rgba(var(--accent-rgb), 0.22);
          background: rgba(var(--accent-rgb), 0.075);
        }

        .league-ucl .rankingRow.current,
        .league-ucl .rankingRow.selected {
          background: rgba(var(--accent-rgb), 0.1);
          box-shadow: inset 3px 0 0 var(--accent), inset 0 0 0 1px rgba(var(--accent-rgb), 0.16);
        }

        .leftColumn {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .selectedSquadBar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 12px 16px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.025);
        }

        .selectedSquadBar span {
          color: #7f8a84;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.1em;
          text-transform: uppercase;
        }

        .selectedSquadBar strong {
          color: var(--accent);
          font-size: 13px;
        }

        .rightColumn {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .benchSection {
          padding: 18px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 22px;
          background: rgba(255, 255, 255, 0.025);
        }

        .benchHeader {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 18px;
          margin-bottom: 14px;
        }

        .benchHeader > div {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .benchEyebrow {
          color: #7f8a84;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }

        .benchHeader strong {
          font-size: 17px;
        }

        .benchContributionLabel {
          color: var(--accent);
          font-size: 11px;
          font-weight: 800;
        }

        .benchGrid {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 10px;
        }

        .benchCard {
          min-width: 0;
          display: grid;
          grid-template-columns: 38px minmax(0, 1fr) auto;
          align-items: center;
          gap: 10px;
          padding: 12px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 14px;
          color: #fff;
          background: rgba(7, 16, 13, 0.82);
          text-align: left;
          cursor: pointer;
          transition:
            transform 140ms ease,
            border-color 140ms ease;
        }

        .benchCard:hover {
          transform: translateY(-2px);
          border-color: rgba(var(--accent-rgb), 0.35);
        }

        .benchPosition {
          display: grid;
          place-items: center;
          width: 38px;
          height: 38px;
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 11px;
          color: #8fa098;
          background: rgba(255, 255, 255, 0.035);
          font-size: 9px;
          font-weight: 900;
          letter-spacing: 0.06em;
        }

        .benchPlayer {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .benchPlayer strong,
        .benchPlayer span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .benchPlayer strong {
          font-size: 12px;
        }

        .benchPlayer span {
          color: #7f8a84;
          font-size: 9px;
        }

        .benchPoints {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
        }

        .benchPoints > span {
          color: #fff;
          font-size: 15px;
          font-weight: 900;
        }

        .benchPoints strong {
          color: var(--accent);
          font-size: 8px;
          white-space: nowrap;
        }

        .benchPoints small {
          color: #65716b;
          font-size: 8px;
          white-space: nowrap;
        }

        .keyPlayersSection {
          padding: 18px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 22px;
          background: rgba(255, 255, 255, 0.025);
        }

        .sectionHeading {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          margin-bottom: 14px;
        }

        .sectionHeading > div {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .sectionEyebrow {
          color: #7f8a84;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.12em;
          text-transform: uppercase;
        }

        .sectionHeading strong {
          font-size: 17px;
        }

        .keyPlayersGrid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 10px;
        }

        .keyPlayerCard {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 6px;
          padding: 16px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 14px;
          background: rgba(7, 16, 13, 0.82);
        }

        .keyPlayerLabel {
          color: #7f8a84;
          font-size: 9px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.08em;
        }

        .keyPlayerCard strong {
          overflow: hidden;
          color: #fff;
          font-size: 15px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .keyPlayerValue {
          color: var(--accent);
          font-size: 11px;
          font-weight: 800;
        }

        .matchesSection {
          padding: 18px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 22px;
          background: rgba(255, 255, 255, 0.025);
        }

        .matchesCount {
          display: grid;
          place-items: center;
          min-width: 30px;
          height: 30px;
          padding: 0 8px;
          border-radius: 999px;
          color: #a6b0ab;
          background: rgba(255, 255, 255, 0.06);
          font-size: 10px;
          font-weight: 800;
        }

        .matchesGrid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        .matchCard {
          min-width: 0;
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          gap: 8px 14px;
          padding: 14px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 14px;
          background: rgba(7, 16, 13, 0.82);
        }

        .matchTeams {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .matchTeams span {
          overflow: hidden;
          color: #fff;
          font-size: 11px;
          font-weight: 750;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .matchTeamRow {
          display: flex;
          align-items: center;
          gap: 8px;
        }

        .teamLogoMini {
          width: 16px;
          height: 16px;
          object-fit: contain;
          flex-shrink: 0;
        }

        .matchScore {
          align-self: center;
          color: var(--accent);
          font-size: 17px;
          white-space: nowrap;
        }

        .matchDate {
          grid-column: 1 / -1;
          color: #65716b;
          font-size: 8px;
          font-weight: 700;
        }

        .rankingSection {
          padding: 20px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 22px;
          background:
            linear-gradient(
              180deg,
              rgba(255, 255, 255, 0.035),
              rgba(255, 255, 255, 0.012)
            ),
            #0b100e;
        }

        .rankingSectionHeader {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px;
          margin-bottom: 14px;
        }

        .rankingSectionHeader > div {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .rankingSectionHeader strong {
          font-size: 17px;
        }

        .rankingCount {
          display: grid;
          place-items: center;
          min-width: 30px;
          height: 30px;
          padding: 0 8px;
          border-radius: 999px;
          color: #a6b0ab;
          background: rgba(255, 255, 255, 0.06);
          font-size: 10px;
          font-weight: 800;
        }

        .rankingRows {
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.065);
          border-radius: 14px;
          background: rgba(7, 16, 13, 0.72);
        }

        .rankingRow {
          width: 100%;
          display: grid;
          grid-template-columns: 28px minmax(0, 1fr) auto;
          align-items: center;
          gap: 10px;
          padding: 13px 12px;
          border: 0;
          border-top: 1px solid rgba(255, 255, 255, 0.055);
          color: #cbd2ce;
          background: transparent;
          text-align: left;
          cursor: pointer;
          transition:
            background 140ms ease,
            transform 140ms ease;
        }

        .rankingRow:first-child {
          border-top: 0;
        }

        .rankingRow:hover {
          background: rgba(255, 255, 255, 0.035);
        }

        .rankingRow.current {
          background: rgba(var(--accent-rgb), 0.065);
          box-shadow: inset 3px 0 0 var(--accent);
        }

        .rankingRow.selected {
          background: rgba(var(--accent-rgb), 0.1);
          box-shadow:
            inset 3px 0 0 var(--accent),
            inset 0 0 0 1px rgba(var(--accent-rgb), 0.14);
        }

        .rankingPlace {
          color: #7f8a84;
          font-size: 12px;
          font-weight: 900;
          text-align: center;
        }

        .rankingName {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 3px;
        }

        .rankingNameLine {
          min-width: 0;
          display: flex;
          align-items: center;
          gap: 7px;
        }

        .rankingNameLine strong {
          overflow: hidden;
          color: #fff;
          font-size: 11px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .rankingNameLine small {
          flex: none;
          padding: 3px 6px;
          border-radius: 999px;
          color: #07100d;
          background: var(--accent);
          font-size: 7px;
          font-weight: 900;
          text-transform: uppercase;
        }

        .rankingMeta {
          overflow: hidden;
          color: #66736c;
          font-size: 8px;
          font-weight: 650;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .rankingTotal {
          color: var(--accent);
          font-size: 14px;
          text-align: right;
        }

        .pitchShell {
          min-width: 0;
          padding: 12px;
          border: 1px solid rgba(255, 255, 255, 0.08);
          border-radius: 26px;
          background: rgba(255, 255, 255, 0.025);
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.3);
        }

        .pitch {
          position: relative;
          min-height: 720px;
          overflow: hidden;
          border-radius: 18px;
          border: 2px solid rgba(255, 255, 255, 0.34);
          background:
            linear-gradient(
              90deg,
              rgba(255, 255, 255, 0.025) 50%,
              transparent 50%
            ),
            linear-gradient(
              180deg,
              #17462c 0%,
              #0e3924 48%,
              #17462c 100%
            );
          background-size: 16.666% 100%, 100% 100%;
        }

        .pitch::before {
          content: '';
          position: absolute;
          inset: 0;
          background: repeating-linear-gradient(
            90deg,
            rgba(255, 255, 255, 0.028) 0,
            rgba(255, 255, 255, 0.028) 90px,
            transparent 90px,
            transparent 180px
          );
          pointer-events: none;
        }

        .pitchHalfLine {
          position: absolute;
          top: 50%;
          left: 0;
          right: 0;
          border-top: 2px solid rgba(255, 255, 255, 0.28);
        }

        .centerCircle {
          position: absolute;
          top: 50%;
          left: 50%;
          width: 142px;
          height: 142px;
          border: 2px solid rgba(255, 255, 255, 0.28);
          border-radius: 50%;
          transform: translate(-50%, -50%);
        }

        .centerCircle::after {
          content: '';
          position: absolute;
          top: 50%;
          left: 50%;
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: rgba(255, 255, 255, 0.42);
          transform: translate(-50%, -50%);
        }

        .topBox,
        .bottomBox {
          position: absolute;
          left: 50%;
          width: 42%;
          height: 16%;
          border: 2px solid rgba(255, 255, 255, 0.28);
          transform: translateX(-50%);
        }

        .topBox {
          top: -2px;
          border-top: 0;
        }

        .bottomBox {
          bottom: -2px;
          border-bottom: 0;
        }

        .formation {
          position: absolute;
          inset: 28px 34px;
          z-index: 2;
          display: grid;
          grid-template-rows: repeat(4, 1fr);
          align-items: center;
        }

        .pitchLine {
          display: flex;
          justify-content: space-evenly;
          align-items: center;
          gap: 10px;
        }

        .playerChip {
          position: relative;
          width: clamp(110px, 12vw, 160px);
          padding: 0;
          border: 0;
          border-radius: 15px;
          color: #fff;
          background: rgba(7, 16, 13, 0.9);
          box-shadow:
            0 12px 28px rgba(0, 0, 0, 0.24),
            0 0 0 1px rgba(255, 255, 255, 0.08);
          cursor: pointer;
          overflow: visible;
          transition:
            transform 140ms ease,
            box-shadow 140ms ease;
        }

        .playerChip:hover {
          transform: translateY(-3px);
          box-shadow:
            0 15px 34px rgba(0, 0, 0, 0.34),
            0 0 0 1px rgba(var(--accent-rgb), 0.42);
        }

        .playerBadge {
          position: relative;
          min-height: 64px; 
          display: flex;
          align-items: center;
          justify-content: flex-start; 
          padding-left: 10px;
          border-radius: 15px 15px 0 0;
          background: linear-gradient(
            145deg,
            rgba(var(--accent-rgb), 0.18),
            rgba(255, 255, 255, 0.035)
          );
          overflow: hidden; 
        }

        .injuryBadgePitch {
          position: absolute;
          top: -6px;
          right: 18px; 
          z-index: 20;
          width: 22px;
          height: 22px;
          object-fit: contain;
          filter: drop-shadow(0 0 7px rgba(255, 45, 65, 0.72));
          pointer-events: none;
        }

        .benchPlayerNameRow {
          display: flex;
          align-items: center;
          gap: 5px;
        }

        .injuryBadgeBench {
          width: 14px;
          height: 14px;
          object-fit: contain;
          filter: drop-shadow(0 0 4px rgba(255, 45, 65, 0.6));
        }

        .playerPhotoWrapper {
          position: absolute;
          right: 5px; 
          bottom: 0;
          width: 70%; 
          height: 115%; 
          z-index: 1;
          pointer-events: none;
        }

        .playerPhoto {
          width: 100%;
          height: 100%;
          object-fit: contain;
          object-position: bottom right;
        }

        .playerPhotoGradient {
          position: absolute;
          top: 0;
          bottom: 0;
          left: -100%; 
          right: -20%; 
          background: linear-gradient(
            to top,
            rgba(7, 16, 13, 1) 0%,
            rgba(7, 16, 13, 0.7) 30%,
            transparent 95%
          );
        }

        .shirtIcon {
          display: grid;
          place-items: center;
          width: 42px;
          height: 42px;
          border: 1px solid rgba(255, 255, 255, 0.16);
          border-radius: 13px;
          background: #122019;
          color: #8fa098;
          font-size: 10px;
          font-weight: 900;
          letter-spacing: 0.08em;
        }

        .roleMark {
          position: absolute;
          top: -8px; 
          z-index: 10;
          display: grid;
          place-items: center;
          width: 24px;
          height: 24px;
          border-radius: 50%;
          font-size: 11px;
          font-weight: 900;
          box-shadow: 0 4px 10px rgba(0, 0, 0, 0.4); 
        }

        .captain {
          right: -6px; 
          background: var(--accent);
          color: #07100d;
        }

        .vice {
          left: -6px; 
          background: rgba(255, 255, 255, 0.15);
          backdrop-filter: blur(4px); 
          border: 1px solid rgba(255, 255, 255, 0.1);
          color: #fff;
        }

        .playerName {
          overflow: hidden;
          padding: 8px 9px 4px;
          font-size: 13px;
          font-weight: 800;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .playerMeta {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          padding: 0 9px 9px;
          color: #8fa098;
          font-size: 10px;
        }

        .playerMeta span {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .playerMeta strong {
          flex: none;
          color: var(--accent);
          font-size: 13px;
        }

        .summary {
          display: flex;
          flex-direction: column;
          gap: 18px;
          padding: 24px;
          border: 1px solid rgba(255, 255, 255, 0.09);
          border-radius: 26px;
          background:
            linear-gradient(
              180deg,
              rgba(255, 255, 255, 0.045),
              rgba(255, 255, 255, 0.015)
            ),
            #0b100e;
          box-shadow: 0 24px 80px rgba(0, 0, 0, 0.26);
        }

        .summaryEyebrow,
        .roundBlock,
        .breakdownHeader,
        .breakdownRows > div {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 14px;
        }

        .summaryEyebrow {
          color: var(--accent);
          font-size: 12px;
          font-weight: 900;
          letter-spacing: 0.12em;
        }

        .status {
          padding: 7px 10px;
          border-radius: 999px;
          font-size: 10px;
          letter-spacing: 0.1em;
        }

        .status.finished {
          background: rgba(255, 255, 255, 0.08);
          color: #c3ccc7;
        }

        .status.upcoming {
          background: rgba(255, 255, 255, 0.07);
          color: #b6c2bc;
        }

        .status.live {
          background: rgba(var(--accent-rgb), 0.14);
          color: var(--accent);
        }

        .roundBlock {
          padding-bottom: 18px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.08);
        }

        .roundName {
          margin: 0 0 4px;
          font-size: 24px;
          font-weight: 850;
          letter-spacing: -0.03em;
        }

        .roundDate {
          margin: 0;
          color: #7f8a84;
          font-size: 12px;
        }

        .matchesProgress {
          display: flex;
          flex-direction: column;
          align-items: flex-end;
          gap: 2px;
        }

        .matchesProgress strong {
          font-size: 18px;
        }

        .matchesProgress span,
        .muted {
          color: #7f8a84;
          font-size: 11px;
        }

        .managerBlock {
          display: flex;
          flex-direction: column;
          gap: 5px;
        }

        .managerName {
          overflow: hidden;
          font-size: 19px;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .totalBlock {
          padding: 22px;
          border: 1px solid rgba(var(--accent-rgb), 0.17);
          border-radius: 20px;
          background: rgba(var(--accent-rgb), 0.055);
        }

        .totalPoints {
          display: block;
          margin: 5px 0 3px;
          color: #fff;
          font-size: clamp(54px, 6vw, 78px);
          line-height: 0.92;
          letter-spacing: -0.06em;
        }

        .totalBreakdown {
          color: #8fa098;
          font-size: 11px;
        }

        .summaryGrid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }

        .summaryStat {
          padding: 14px;
          border: 1px solid rgba(255, 255, 255, 0.07);
          border-radius: 14px;
          background: rgba(255, 255, 255, 0.025);
        }

        .summaryStat span {
          display: block;
          margin-bottom: 5px;
          color: #7f8a84;
          font-size: 10px;
        }

        .summaryStat strong {
          font-size: 21px;
        }

        .squadBreakdown {
          padding: 17px;
          border-radius: 16px;
          background: rgba(255, 255, 255, 0.025);
        }

        .breakdownHeader {
          padding-bottom: 12px;
          border-bottom: 1px solid rgba(255, 255, 255, 0.07);
        }

        .breakdownHeader span {
          color: #c3ccc7;
          font-size: 12px;
          font-weight: 700;
        }

        .breakdownHeader strong {
          color: var(--accent);
          font-size: 18px;
        }

        .breakdownRows {
          padding-top: 7px;
        }

        .breakdownRows > div {
          padding: 7px 0;
          color: #89958f;
          font-size: 11px;
        }

        .breakdownRows strong {
          color: #fff;
          font-size: 12px;
        }

        .provisional {
          margin-top: auto;
          padding: 12px 14px;
          border: 1px solid rgba(var(--accent-rgb), 0.12);
          border-radius: 12px;
          color: #91a29a;
          background: rgba(var(--accent-rgb), 0.035);
          font-size: 11px;
          line-height: 1.5;
        }

        @media (max-width: 1200px) {
          .benchGrid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (max-width: 700px) {
          .keyPlayersGrid {
            grid-template-columns: 1fr;
          }

          .matchesGrid {
            grid-template-columns: 1fr;
          }

          .benchGrid {
            grid-template-columns: 1fr;
          }

          .benchCard {
            grid-template-columns: 38px minmax(0, 1fr) auto;
          }
        }

        @media (max-width: 1050px) {
          .mainGrid {
            grid-template-columns: minmax(0, 1fr) 320px;
          }

          .pitch {
            min-height: 660px;
          }

          .resultsPage {
            padding: 24px;
          }
        }

        @media (max-width: 820px) {
          .resultsPage {
            padding: 14px;
            border-radius: 18px 18px 0 0;
          }

          .pageHeader {
            padding: 16px;
            align-items: flex-start;
          }

          .pageHeader h1 {
            font-size: clamp(28px, 8vw, 40px);
          }

          .headerRound {
            flex-direction: column;
            align-items: flex-end;
            gap: 4px;
            font-size: 11px;
          }

          .mainGrid {
            grid-template-columns: 1fr;
          }

          .rightColumn {
            display: contents;
          }

          .summary {
            order: -2;
          }

          .leftColumn {
            order: 0;
          }

          .rankingSection {
            order: 1;
          }

          .otherUsersSection {
            order: 4;
          }

          .otherUsersRows {
            max-height: 320px;
          }

          .pitch {
            min-height: 620px;
          }

          .formation {
            inset: 18px 8px;
          }

          .pitchLine {
            gap: 4px;
          }

          .playerChip {
            width: clamp(64px, 18vw, 74px);
            border-radius: 12px;
          }

          .playerBadge {
            min-height: 52px; 
            padding-left: 6px; 
            border-radius: 12px 12px 0 0;
          }

          .shirtIcon {
            width: 34px;
            height: 34px;
            border-radius: 10px;
            font-size: 8px;
          }

          .roleMark {
            top: -5px;
            width: 20px;
            height: 20px;
            font-size: 9px;
          }

          .captain {
            right: -5px;
          }

          .vice {
            left: -5px;
          }

          .playerName {
            padding: 7px 5px 3px;
            font-size: 10px;
          }

          .playerMeta {
            padding: 0 5px 7px;
            font-size: 8px;
          }

          .playerMeta strong {
            font-size: 11px;
          }
        }

        /* Results redesign: editorial matchday layout */
        .resultsPage {
          width: 100%;
          max-width: none;
          padding: clamp(18px, 2.8vw, 42px);
          background:
            radial-gradient(ellipse at 82% 4%, rgba(var(--accent-rgb), 0.10), transparent 34rem),
            linear-gradient(180deg, #090e0d 0%, #06090b 52%, #080c10 100%);
        }

        .league-ucl {
          background:
            radial-gradient(ellipse at 82% 4%, rgba(66, 165, 255, 0.16), transparent 36rem),
            linear-gradient(180deg, #080f1c 0%, #060a14 55%, #080d18 100%);
        }

        .pageHeader {
          position: relative;
          overflow: hidden;
          min-height: 132px;
          padding: clamp(20px, 2.4vw, 32px);
          margin-bottom: 22px;
          border: 1px solid rgba(var(--accent-rgb), 0.24);
          border-radius: 24px;
          background:
            linear-gradient(105deg, rgba(var(--accent-rgb), 0.12), rgba(11, 17, 18, 0.86) 52%, rgba(11, 17, 18, 0.45)),
            #0b1112;
          box-shadow: 0 22px 65px rgba(0,0,0,0.22);
        }

        .pageHeader::after {
          content: '';
          position: absolute;
          right: -42px;
          top: -110px;
          width: 310px;
          height: 310px;
          border: 1px solid rgba(var(--accent-rgb), 0.16);
          border-radius: 50%;
          box-shadow: 0 0 0 28px rgba(var(--accent-rgb), 0.025), 0 0 0 58px rgba(var(--accent-rgb), 0.018);
          pointer-events: none;
        }

        .pageHeader > div,
        .headerRound {
          position: relative;
          z-index: 1;
        }

        .pageHeader h1 {
          font-size: clamp(34px, 4.2vw, 60px);
          letter-spacing: -0.055em;
        }

        .headerRound {
          padding: 11px 15px;
          border: 1px solid rgba(var(--accent-rgb), 0.24);
          border-radius: 14px;
          background: rgba(3, 8, 10, 0.42);
          font-weight: 750;
        }

        .headerRound strong {
          color: var(--accent);
        }

        .mainGrid {
          align-items: stretch;
          grid-template-columns: minmax(0, 1fr) minmax(320px, 370px);
          gap: clamp(16px, 2vw, 26px);
        }

        .leftColumn,
        .rightColumn {
          gap: 18px;
        }

        .rightColumn {
          height: 100%;
        }

        .selectedSquadBar {
          padding: 13px 18px;
          border: 0;
          border-left: 3px solid var(--accent);
          border-radius: 0 12px 12px 0;
          background: linear-gradient(90deg, rgba(var(--accent-rgb), 0.10), rgba(255,255,255,0.018) 72%, transparent);
        }

        .pitchShell {
          padding: 10px;
          border-radius: 24px;
          border-color: rgba(var(--accent-rgb), 0.22);
          background: linear-gradient(145deg, rgba(var(--accent-rgb), 0.055), rgba(255,255,255,0.018));
          box-shadow: 0 26px 70px rgba(0,0,0,0.28);
        }

        .league-epl .pitch {
          background:
            radial-gradient(ellipse at 50% 50%, rgba(0, 230, 118, 0.11), transparent 62%),
            linear-gradient(90deg, rgba(255,255,255,0.026) 50%, transparent 50%),
            linear-gradient(180deg, #12442b 0%, #0b3020 50%, #12442b 100%);
        }

        .league-ucl .pitch {
          background:
            radial-gradient(ellipse at 50% 50%, rgba(66,165,255,0.16), transparent 62%),
            linear-gradient(90deg, rgba(255,255,255,0.026) 50%, transparent 50%),
            linear-gradient(180deg, #12345f 0%, #0a2143 50%, #12345f 100%);
        }

        .summary {
          position: relative;
          overflow: hidden;
          padding: 24px;
          border-color: rgba(var(--accent-rgb), 0.22);
          border-radius: 24px;
          background:
            linear-gradient(150deg, rgba(var(--accent-rgb), 0.075), transparent 48%),
            #0b1114;
          box-shadow: 0 24px 70px rgba(0,0,0,0.24);
        }

        .summary::before {
          content: '';
          position: absolute;
          top: 0;
          left: 24px;
          right: 24px;
          height: 2px;
          background: linear-gradient(90deg, var(--accent), transparent);
          opacity: 0.8;
        }

        .totalBlock {
          border-radius: 18px;
          background: linear-gradient(125deg, rgba(var(--accent-rgb), 0.16), rgba(var(--accent-rgb), 0.035));
        }

        .totalPoints {
          font-size: clamp(62px, 6vw, 84px);
          letter-spacing: -0.075em;
        }

        .rankingSection,
        .benchSection,
        .keyPlayersSection,
        .matchesSection {
          border-radius: 20px;
          border-color: rgba(255,255,255,0.075);
          background: linear-gradient(160deg, rgba(255,255,255,0.035), rgba(255,255,255,0.012));
        }

        .rankingSection {
          padding: 18px;
        }

        .rankingSectionHeader {
          padding-bottom: 12px;
          border-bottom: 1px solid rgba(255,255,255,0.07);
        }

        .rankingSectionHeader strong,
        .sectionHeading strong,
        .benchHeader strong {
          letter-spacing: -0.025em;
        }

        .rankingRows {
          border: 0;
          border-radius: 0;
          background: transparent;
        }

        .rankingRow {
          padding: 14px 10px;
          border-top-color: rgba(255,255,255,0.065);
        }

        .rankingPlace {
          font-variant-numeric: tabular-nums;
        }

        .rankingTotal {
          font-size: 16px;
          font-variant-numeric: tabular-nums;
        }

        .otherUsersSection {
          margin-top: auto;
          border-color: rgba(var(--accent-rgb), 0.22);
          background:
            linear-gradient(145deg, rgba(var(--accent-rgb), 0.085), rgba(255,255,255,0.012) 62%),
            #0a1013;
        }

        .otherUsersRows {
          border: 0;
          background: transparent;
        }

        .benchCard,
        .keyPlayerCard,
        .matchCard {
          border-color: rgba(var(--accent-rgb), 0.11);
          background: rgba(5, 11, 13, 0.68);
        }

        .league-ucl .benchCard,
        .league-ucl .keyPlayerCard,
        .league-ucl .matchCard {
          background: rgba(5, 12, 24, 0.72);
        }

        .league-ucl .otherUsersSection {
          background:
            linear-gradient(145deg, rgba(66,165,255,0.12), rgba(255,255,255,0.012) 62%),
            #080f1c;
        }

        @media (max-width: 1050px) {
          .mainGrid {
            grid-template-columns: minmax(0, 1fr) 320px;
          }
        }

        @media (max-width: 820px) {
          .resultsPage {
            padding: 12px;
            border-radius: 16px 16px 0 0;
          }

          .pageHeader {
            min-height: 108px;
            padding: 17px;
            border-radius: 18px;
          }

          .pageHeader::after {
            right: -160px;
            top: -145px;
          }

          .headerRound {
            padding: 8px 10px;
            border-radius: 11px;
          }

          .mainGrid {
            display: flex;
            flex-direction: column;
            gap: 16px;
          }

          .rightColumn {
            display: contents;
          }

          .summary {
            order: -2;
            width: 100%;
            padding: 19px;
          }

          .leftColumn {
            order: 0;
            width: 100%;
          }

          .rankingSection {
            order: 1;
            width: 100%;
          }

          .topPerformersSection {
            order: 2;
          }

          .otherUsersSection {
            order: 3;
            margin-top: 0;
          }

          .pitchShell {
            padding: 7px;
            border-radius: 18px;
          }

          .pitch {
            min-height: clamp(500px, 150vw, 620px);
            border-radius: 14px;
          }

          .summaryGrid {
            gap: 8px;
          }

          .summaryStat {
            padding: 11px;
          }

          .totalBlock {
            padding: 18px;
          }

          .totalPoints {
            font-size: clamp(58px, 17vw, 76px);
          }

          .otherUsersRows {
            max-height: 360px;
          }
        }


        /* Matchday dashboard: new hierarchy and content flow */
        .resultsPage {
          max-width: 1540px;
          margin: 0 auto;
          padding: clamp(18px, 2.4vw, 36px);
          background:
            radial-gradient(ellipse at 12% 0%, rgba(var(--accent-rgb), .10), transparent 34rem),
            linear-gradient(180deg, #080d0c 0%, #050809 70%);
        }
        .pageHeader {
          min-height: 112px;
          display: flex;
          align-items: end;
          margin-bottom: 18px;
          padding: 22px 28px;
          border: 0;
          border-bottom: 1px solid rgba(var(--accent-rgb), .38);
          border-radius: 0;
          background: linear-gradient(100deg, rgba(var(--accent-rgb), .13), rgba(8,14,14,.82) 62%, transparent);
          box-shadow: none;
        }
        .pageHeader::after { right: 3%; top: -190px; opacity: .55; }
        .pageHeader h1 { font-size: clamp(38px, 4.6vw, 66px); font-weight: 650; }
        .eyebrow { letter-spacing: .24em; }
        .headerRound {
          border-radius: 4px;
          border: 0;
          border-left: 2px solid var(--accent);
          background: rgba(0,0,0,.24);
          padding: 12px 18px;
          text-transform: uppercase;
          letter-spacing: .08em;
        }
        .mainGrid {
          display: grid;
          grid-template-columns: minmax(0, 1.65fr) minmax(300px, .75fr);
          gap: clamp(18px, 2.2vw, 30px);
          align-items: start;
        }
        .leftColumn { min-width: 0; gap: 12px; }
        .rightColumn { min-width: 0; height: auto; gap: 14px; }
        .selectedSquadBar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 2px 10px;
          border: 0;
          border-bottom: 1px solid rgba(255,255,255,.09);
          border-radius: 0;
          background: transparent;
          color: #788780;
          font-size: 10px;
          letter-spacing: .18em;
          text-transform: uppercase;
        }
        .selectedSquadBar strong {
          color: var(--accent);
          font-size: 12px;
          letter-spacing: .04em;
        }
        .pitchShell {
          padding: 8px;
          border: 1px solid rgba(var(--accent-rgb), .42);
          border-radius: 8px;
          background: rgba(var(--accent-rgb), .035);
          box-shadow: 0 24px 70px rgba(0,0,0,.3);
        }
        .pitch { min-height: clamp(580px, 58vw, 760px); border-radius: 4px; }
        .summary {
          gap: 14px;
          padding: 22px;
          border-radius: 8px;
          border: 1px solid rgba(var(--accent-rgb), .3);
          background: linear-gradient(155deg, rgba(var(--accent-rgb), .11), rgba(10,15,17,.97) 48%);
          box-shadow: none;
        }
        .summary::before { left: 0; right: 0; height: 3px; }
        .roundName { font-size: 28px; }
        .totalBlock {
          padding: 20px 18px;
          border: 0;
          border-left: 3px solid var(--accent);
          border-radius: 0 8px 8px 0;
          background: linear-gradient(100deg, rgba(var(--accent-rgb), .19), rgba(var(--accent-rgb), .025));
        }
        .totalPoints { font-size: clamp(64px, 6vw, 88px); }
        .summaryStat { border-radius: 5px; background: rgba(255,255,255,.035); }
        .squadBreakdown { padding: 14px 0 0; border-top: 1px solid rgba(255,255,255,.09); border-radius: 0; background: transparent; }
        .rankingSection {
          padding: 16px 18px;
          border-radius: 8px;
          background: rgba(255,255,255,.025);
          border: 1px solid rgba(255,255,255,.09);
        }
        .rankingSectionHeader { padding-bottom: 10px; }
        .rankingRow { padding: 12px 6px; }
        .rankingRow.current { background: rgba(var(--accent-rgb), .075); }
        .topPerformersSection .rankingRow { padding-top: 10px; padding-bottom: 10px; }
        .detailsGrid {
          display: grid;
          grid-template-columns: minmax(0, 1.65fr) minmax(300px, .75fr);
          gap: clamp(18px, 2.2vw, 30px);
          margin-top: 22px;
          align-items: start;
        }
        .detailsMain { display: grid; gap: 16px; min-width: 0; }
        .detailsAside { min-width: 0; }
        .benchSection, .keyPlayersSection, .matchesSection {
          border-radius: 8px;
          border: 1px solid rgba(255,255,255,.09);
          background: linear-gradient(145deg, rgba(255,255,255,.035), rgba(255,255,255,.012));
        }
        .benchSection { padding: 18px; }
        .benchCard, .keyPlayerCard, .matchCard { border-radius: 6px; }
        .keyPlayersGrid { gap: 10px; }
        .keyPlayerCard { min-height: 112px; padding: 16px; }
        .matchesSection { padding: 18px; }
        .matchesGrid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; }
        .matchCard {
          display: grid;
          grid-template-columns: minmax(0,1fr) auto;
          align-items: center;
          gap: 8px 14px;
          padding: 13px 15px;
        }
        .matchTeams { gap: 5px; }
        .matchScore { grid-column: 2; grid-row: 1; font-size: 20px; color: var(--accent); }
        .matchDate { grid-column: 1 / -1; }
        .otherUsersSection { margin-top: 0; }
        .otherUsersRows { max-height: 620px; overflow: auto; }
        .league-ucl .pageHeader { background: linear-gradient(100deg, rgba(66,165,255,.15), rgba(8,14,25,.82) 62%, transparent); }
        @media (max-width: 1050px) {
          .mainGrid, .detailsGrid { grid-template-columns: minmax(0, 1fr) 300px; }
          .pitch { min-height: 620px; }
        }
        @media (max-width: 820px) {
          .resultsPage { padding: 12px; }
          .pageHeader { min-height: 96px; padding: 15px 4px; border-radius: 0; }
          .pageHeader h1 { font-size: clamp(32px, 9vw, 44px); }
          .mainGrid, .detailsGrid { display: flex; flex-direction: column; gap: 16px; }
          .leftColumn, .rightColumn, .detailsMain, .detailsAside { width: 100%; }
          .rightColumn { display: flex; }
          .summary { order: 0; width: 100%; }
          .leftColumn { order: 1; }
          .detailsGrid { margin-top: 16px; }
          .detailsMain { display: grid; }
          .detailsAside { order: 1; }
          .pitch { min-height: clamp(490px, 142vw, 620px); }
          .matchesGrid { grid-template-columns: 1fr; }
          .otherUsersRows { max-height: 420px; }
        }
        @media (max-width: 420px) {
          .summary { padding: 16px; }
          .totalPoints { font-size: 58px; }
          .keyPlayersGrid { grid-template-columns: 1fr; }
        }

        /* Full matchday redesign: one continuous editorial dashboard */
        .resultsPage {
          width: 100%;
          max-width: 1480px;
          padding: clamp(16px, 2.2vw, 32px);
          border-radius: 0;
          background:
            radial-gradient(ellipse at 10% 0%, rgba(var(--accent-rgb), .12), transparent 38rem),
            #060a0b;
        }
        .pageHeader {
          min-height: 150px;
          margin-bottom: 22px;
          padding: clamp(22px, 3vw, 42px);
          border: 1px solid rgba(var(--accent-rgb), .28);
          border-radius: 18px;
          background:
            linear-gradient(110deg, rgba(var(--accent-rgb), .18), rgba(7,14,15,.88) 58%),
            #0a1111;
        }
        .pageHeader h1 { font-size: clamp(42px, 5vw, 72px); letter-spacing: -.065em; }
        .headerRound {
          min-width: 132px;
          justify-content: center;
          padding: 14px 18px;
          border: 1px solid rgba(var(--accent-rgb), .3);
          border-radius: 10px;
          background: rgba(0,0,0,.24);
        }
        .mainGrid {
          display: grid;
          grid-template-columns: minmax(0, 1.65fr) minmax(310px, .72fr);
          gap: clamp(18px, 2vw, 28px);
          align-items: start;
        }
        .leftColumn { gap: 18px; }
        .rightColumn { height: auto; gap: 16px; }
        .selectedSquadBar {
          padding: 0 0 12px;
          border: 0;
          border-bottom: 1px solid rgba(255,255,255,.1);
          border-radius: 0;
          background: transparent;
        }
        .pitchShell {
          padding: 10px;
          border: 1px solid rgba(var(--accent-rgb), .38);
          border-radius: 14px;
          background: rgba(var(--accent-rgb), .045);
          box-shadow: 0 24px 70px rgba(0,0,0,.32);
        }
        .pitch { min-height: clamp(540px, 54vw, 700px); border-radius: 8px; }
        .summary {
          padding: 22px;
          border: 1px solid rgba(var(--accent-rgb), .32);
          border-radius: 14px;
          background: linear-gradient(155deg, rgba(var(--accent-rgb), .14), #0a1113 55%);
        }
        .summary::before { left: 0; right: 0; height: 3px; }
        .roundName { font-size: 30px; }
        .totalBlock {
          padding: 22px;
          border: 0;
          border-left: 3px solid var(--accent);
          border-radius: 0 10px 10px 0;
          background: linear-gradient(100deg, rgba(var(--accent-rgb), .2), rgba(var(--accent-rgb), .025));
        }
        .totalPoints { font-size: clamp(66px, 6vw, 92px); }
        .summaryStat { border-radius: 8px; background: rgba(255,255,255,.035); }
        .rankingSection, .benchSection, .keyPlayersSection, .matchesSection {
          border-radius: 12px;
          border-color: rgba(255,255,255,.09);
          background: linear-gradient(150deg, rgba(255,255,255,.04), rgba(255,255,255,.012));
        }
        .rankingSection { padding: 18px; }
        .rankingRows { border: 0; border-radius: 0; background: transparent; }
        .rankingRow { padding: 13px 8px; }
        .rankingRow.current, .rankingRow.selected { background: rgba(var(--accent-rgb), .1); }
        .topPerformersSection { margin-top: 0 !important; }
        .otherUsersSection { margin-top: 0; border-color: rgba(var(--accent-rgb), .25); }
        .otherUsersRows { max-height: 440px; overflow-y: auto; }
        .detailsMain { display: grid; gap: 16px; min-width: 0; }
        .benchSection, .keyPlayersSection, .matchesSection { padding: 18px; }
        .benchCard, .keyPlayerCard, .matchCard { border-radius: 8px; }
        .matchesGrid { grid-template-columns: repeat(2, minmax(0,1fr)); gap: 10px; }
        .matchCard { padding: 14px; }
        .league-ucl .pageHeader {
          background: linear-gradient(110deg, rgba(66,165,255,.2), rgba(7,13,25,.9) 58%);
          border-color: rgba(66,165,255,.34);
        }
        .league-ucl .pitchShell { border-color: rgba(66,165,255,.4); }
        @media (max-width: 1050px) {
          .mainGrid { grid-template-columns: minmax(0,1fr) 300px; }
          .pitch { min-height: 580px; }
          .benchGrid { grid-template-columns: repeat(2,minmax(0,1fr)); }
        }
        @media (max-width: 820px) {
          .resultsPage { padding: 12px; }
          .pageHeader { min-height: 110px; padding: 18px; border-radius: 14px; }
          .pageHeader h1 { font-size: clamp(34px, 9vw, 48px); }
          .mainGrid { display: flex; flex-direction: column; gap: 18px; }
          .rightColumn { display: flex; width: 100%; }
          .leftColumn { width: 100%; }
          .summary { order: 0; width: 100%; }
          .leftColumn { order: 1; }
          .rightColumn > .rankingSection { order: 2; }
          .rightColumn > .topPerformersSection { order: 3; }
          .rightColumn > .otherUsersSection { order: 4; }
          .pitch { min-height: clamp(470px, 135vw, 600px); }
          .matchesGrid { grid-template-columns: 1fr; }
          .benchGrid { grid-template-columns: repeat(2,minmax(0,1fr)); }
          .otherUsersRows { max-height: 380px; }
        }
        @media (max-width: 480px) {
          .pageHeader { align-items: flex-start; }
          .headerRound { min-width: 0; padding: 9px 10px; font-size: 10px; }
          .benchGrid, .keyPlayersGrid { grid-template-columns: 1fr; }
          .pitch { min-height: 490px; }
          .formation { inset: 18px 6px; }
          .playerChip { width: clamp(62px, 18vw, 78px); }
        }

        @media (max-width: 420px) {
          .pageHeader {
            gap: 10px;
          }

          .pageHeader h1 {
            font-size: 29px;
          }

          .headerRound {
            font-size: 10px;
          }

          .summaryGrid {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }

          .rankingRow {
            grid-template-columns: 24px minmax(0, 1fr) auto;
            gap: 7px;
            padding: 12px 7px;
          }

          .rankingNameLine strong {
            font-size: 10px;
          }
        }
      `}</style>
    </main>
  );
}