'use client';

import { supabase } from '@/lib/supabase';
import './results/results.css';
import PlayerAvatar from '@/components/PlayerAvatar';
import { useState, useEffect } from 'react';
import EplPlayerCardV1 from '@/components/EplPlayerCardV1';
import UclPlayerCardV1 from '@/components/UclPlayerCardV1';
import { ScoringEngine } from '@/lib/scoring';
import { getRussianTeamName } from '@/lib/team-names';
import ScoreHero from '@/components/results/ScoreHero';
import Standings from '@/components/results/Standings';
import EventPanel from '@/components/results/EventPanel';
import type { ResultsEvent } from '@/components/results/types';
import { getLeagueConfig } from '@/lib/league-config';


function MatchTeamLogo({ src, name }: { src?: string; name: string }) {
  const [failedSrc, setFailedSrc] = useState<string>();
  const initials = name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  if (!src || src === failedSrc) {
    return <span aria-hidden="true" className="teamLogoMini teamLogoFallback">{initials || '—'}</span>;
  }
  return <img src={src} alt="" className="teamLogoMini" onError={() => setFailedSrc(src)} />;
}

// --- ВСТРОЕННЫЕ ТИПЫ ---
export type ResultsLeague = 'epl' | 'ucl';
export type ResultsRoundStatus = 'finished' | 'live';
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
  doublePoints?: boolean;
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
  /** Секретное событие тура (если было) */
  event?: ResultsEvent | null;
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
      : player.doublePoints
        ? `${formatPoints(player.points)} ×2`
        : formatPoints(player.points);

  return (
    <button
      type="button"
      className="playerChip"
      title={player.team ? `${player.name} · ${player.team}` : player.name}
      onClick={() => onClick?.(player)}
    >
      {player.injuryStatus === 'out' && (
        <img src="/icons/injury-badge.png" alt="Травма" className="injuryBadgePitch" />
      )}
      <div className="playerBadge">
        <div className="playerPhotoWrapper">
          <img
            src={`/players/${player.id}.png`}
            alt={player.name}
            className="playerPhoto"
            onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/players/default.png'; }}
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
            <PlayerAvatar id={player.id} name={player.name} className="w-10 h-10" />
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
    <section className="rankingSection">
      <div className="rankingSectionHeader">
        <div><span className="sectionEyebrow">Лучшие игроки</span><strong>Герои тура</strong></div>
      </div>
      <div className="rankingRows">
        {players.map((player, index) => (
          <button 
            type="button" 
            key={`top-${player.id}`} 
            className="rankingRow" 
            onClick={() => onPlayerClick?.(player)}
          >
            <span className="rankingPlace" style={{ color: '#00e676' }}>{index + 1}</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
              <img 
                src={`/players/${player.id}.png`} 
                alt={player.name} 
                style={{ width: '28px', height: '28px', borderRadius: '50%', objectFit: 'cover', background: 'rgba(255,255,255,0.05)', flexShrink: 0 }}
                onError={(e) => { e.currentTarget.onerror = null; e.currentTarget.src = '/players/default.png'; }}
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
  squadPoints,
}: {
  starters: ResultsPlayer[];
  bench: ResultsBenchPlayer[];
  squadPoints: number;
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
  const captain = starters.find((player) => player.doublePoints);
  const captainRaw = captain?.points ?? null;
  const captainContribution = captainRaw === null ? null : captainRaw * 2;
  const benchContribution = bench.reduce(
    (sum, player) => sum + (player.countedPoints ?? 0),
    0,
  );
  const startersRaw = starters.reduce((sum, player) => sum + (player.points ?? 0), 0);
  const visibleTotal = startersRaw + (captainRaw ?? 0) + benchContribution;
  const discrepancy = Math.abs(visibleTotal - squadPoints) > 0.05;

  return (
    <section className="keyPlayersSection">
      <div className="sectionHeading">
        <div>
          <span className="sectionEyebrow">Ключевые игроки</span>
          <strong>Кто сделал тур</strong>
        </div>
      </div>
      <div className="keyPlayersGrid">
        <div className="keyPlayerCard">
          <span className="keyPlayerLabel">Лучший игрок</span>
          {bestPlayer && <PlayerAvatar id={bestPlayer.id} name={bestPlayer.name} className="w-12 h-12" />}
          <strong>{bestPlayer?.name.split(" ").pop() ?? '—'}</strong>
          <span className="keyPlayerValue">
            {formatPoints(bestPlayer?.points ?? null)} очк.
          </span>
        </div>
        <div className="keyPlayerCard">
          <span className="keyPlayerLabel">{captain?.viceCaptain ? "Вице-капитан ×2" : "Капитан"}</span>
          {captain && <PlayerAvatar id={captain.id} name={captain.name} className="w-12 h-12" />}
          <strong>{captain?.name.split(" ").pop() ?? '—'}</strong>
          <span className="keyPlayerValue">
            {captainRaw === null ? '—' : formatPoints(captainRaw) + ' ×2 = ' + formatPoints(captainContribution)}
          </span>
        </div>
        <div className="keyPlayerCard">
          <span className="keyPlayerLabel">Скамейка</span>
          <strong>{formatSignedPoints(benchContribution)}</strong>
          <span className="keyPlayerValue">в зачёт</span>
        </div>
      </div>
      <div className="round-breakdown">
        <div>Стартовый состав <b>{formatPoints(startersRaw)}</b></div>
        <div>Доп. очки {captain?.viceCaptain ? "вице-капитана" : "капитана"} <b>{formatSignedPoints(captainRaw)}</b></div>
        <div>Запасные ×0,5 <b>{formatSignedPoints(benchContribution)}</b></div>
        {discrepancy && <div>По доступной статистике <b>{formatPoints(visibleTotal)}</b></div>}
        <div>{discrepancy ? "Сохранённые очки состава" : "Очки состава"} <b>{formatPoints(squadPoints)}</b></div>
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
                <MatchTeamLogo src={match.homeLogo} name={match.home} />
                <span>{match.home}</span>
              </div>
              <div className="matchTeamRow">
                <MatchTeamLogo src={match.awayLogo} name={match.away} />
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

export default function ResultsV2({ fixture }: ResultsV2Props) {
  const [selectedNickname, setSelectedNickname] = useState(fixture.manager.nickname);
  const [selectedCardPlayer, setSelectedCardPlayer] = useState<ResultsPlayer | null>(null);
  const [fullPlayerData, setFullPlayerData] = useState<any>(null);

  // --- НОВОЕ СОСТОЯНИЕ: Топ-5 игроков всего тура ---
  const [topOverallPlayers, setTopOverallPlayers] = useState<ResultsPlayer[]>([]);

  // --- НОВЫЙ ЭФФЕКТ: Загружаем топ-5 со всех матчей тура ---
  useEffect(() => {
    async function fetchTopOverall() {
      const leagueConfig = getLeagueConfig(fixture.league);
      
      // КОСТЫЛЬ ДЛЯ ЛЧ: Если ID тура > 100 (например, 101), превращаем его в реальный тур (1)
      const actualRound = fixture.league === 'ucl' && fixture.round.id > 100 
        ? fixture.round.id % 100 
        : fixture.round.id;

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

  const accent = fixture.league === 'ucl' ? '#bbd7ff' : '#b7f467';
  const standingRows = fixture.ranking.map((row) => ({ ...row, event: row.event ?? 0, predictions: row.predictions ?? 0 }));
  const selectedRow = standingRows.find((row) => row.nickname === selectedNickname);
  const sortedTotals = standingRows.map((row) => row.total).sort((a, b) => b - a);
  const leaderTotal = sortedTotals[0] ?? 0;
  const secondTotal = sortedTotals.length > 1 ? sortedTotals[1] : null;
  const averageTotal = standingRows.length > 1 ? standingRows.reduce((sum, row) => sum + row.total, 0) / standingRows.length : null;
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
    <div className="resultsPage">
      <div className="mx-auto w-full max-w-[1500px]">
        <div className="round-layout">
          <div className="round-overview">
            <div >
              <ScoreHero
                nickname={selectedRow?.nickname ?? selectedNickname}
                isMe={Boolean(selectedRow?.currentUser)}
                rank={selectedRow?.rank ?? fixture.manager.rank ?? 0}
                participants={standingRows.length}
                total={selectedRow?.total ?? fixture.manager.totalPoints}
                squad={selectedRow?.squad ?? fixture.manager.squadPoints ?? 0}
                predictions={selectedRow?.predictions ?? fixture.manager.predictionPoints ?? 0}
                event={selectedRow?.event ?? fixture.manager.eventPoints ?? 0}
                leaderTotal={leaderTotal}
                secondTotal={secondTotal}
                averageTotal={averageTotal}
                live={fixture.round.status === 'live'}
                accent={accent}
                onBackToMe={() => setSelectedNickname(fixture.manager.nickname)}
              />
            </div>
            <div >
              <Standings
                rows={standingRows}
                selectedNickname={selectedNickname}
                onSelect={setSelectedNickname}
                accent={accent}
                live={fixture.round.status === 'live'}
                eventTitle={fixture.event?.title ?? null}
              />
            </div>
          </div>

          {fixture.event && <EventPanel event={fixture.event} accent={accent} />}

          <div className="round-body">
            <div className="round-team" id="round-squad">
              <div className="selectedSquadBar">
                <div><span>{selectedRow?.currentUser ? 'Мой состав' : 'Состав'}</span><strong>{selectedNickname}</strong></div>
                <span>Только просмотр</span>
              </div>
              <ResultsPitch players={activeStarters} onPlayerClick={setSelectedCardPlayer} />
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
            </div>
            <div className="round-side">
              <RoundKeyPlayers starters={activeStarters} bench={activeBench} squadPoints={selectedRow?.squad ?? fixture.manager.squadPoints} />
              <RoundMatches matches={fixture.playedMatches} />
              <RoundTopPerformers players={topOverallPlayers} onPlayerClick={setSelectedCardPlayer} />
            </div>
          </div>
        </div>
      </div>

      {selectedCardData ? (
        <div
          className="playerCardOverlay"
          tabIndex={-1}
          ref={node => { if (node && !node.contains(document.activeElement)) node.focus(); }}
          onKeyDown={event => { if (event.key === "Escape") setSelectedCardPlayer(null); }}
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

    </div>
  );
}
