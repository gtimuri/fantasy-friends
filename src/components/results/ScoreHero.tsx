'use client';

import { fmtPoints } from './format';

interface Props {
  nickname: string;
  isMe: boolean;
  rank: number;
  participants: number;
  total: number;
  squad: number;
  predictions: number;
  event: number;
  leaderTotal: number;
  secondTotal: number | null;
  averageTotal: number | null;
  live: boolean;
  accent: string;
  onBackToMe?: () => void;
}

const SEGMENTS = [
  { key: 'squad', label: 'Состав', color: 'var(--accent)' },
  { key: 'predictions', label: 'Предикты', color: '#4cb3ff' },
  { key: 'event', label: 'Ивент', color: '#ffc53d' },
] as const;

/** Главное «табло» тура: очки менеджера, из чего они состоят и где он в таблице. */
export default function ScoreHero({
  nickname, isMe, rank, participants, total, squad, predictions, event,
  leaderTotal, secondTotal, averageTotal, live, onBackToMe,
}: Props) {
  const parts = { squad, predictions, event };
  const segments = event ? SEGMENTS : SEGMENTS.filter(segment => segment.key !== 'event');
  const sum = Math.max(squad + predictions + event, 0.0001);
  const gapToLeader = leaderTotal - total;
  const leadOver = rank === 1 && secondTotal !== null ? total - secondTotal : null;
  const delta = averageTotal !== null ? total - averageTotal : null;

  return (
    <section className="round-score">
      <div className="round-score-head">
        <div>
          <b className="squad-kicker">{isMe ? 'Твои очки за тур' : 'Очки менеджера'}</b>
          <h2>{nickname}</h2>
        </div>
        <span>{live ? 'LIVE' : 'Итог'}</span>
      </div>
      <div className="round-total">
        <strong>{fmtPoints(total)}</strong>
        <div>очков
          {delta !== null && <small>{delta > 0 ? '+' : ''}{fmtPoints(delta)} к среднему</small>}
        </div>
        <div className="round-position"><strong>{rank}</strong> / {participants}<small>Место в рейтинге</small></div>
      </div>
      <div className="round-meter">
        {segments.map(s => (
          <span key={s.key} style={{ width: Math.max(parts[s.key], 0) / sum * 100 + '%', background: s.color }} />
        ))}
      </div>
      <div className="round-segments">
        {segments.map(s => (
          <div key={s.key}>
            <span><i style={{ background: s.color }} />{s.label}</span>
            <strong>{fmtPoints(parts[s.key])}</strong>
          </div>
        ))}
      </div>
      <div className="round-score-foot">
        <span>{rank === 1 ? leadOver !== null && '+' + fmtPoints(leadOver) + ' над вторым' : 'До лидера ' + fmtPoints(gapToLeader) + ' очк.'}</span>
        {!isMe && onBackToMe && <button onClick={onBackToMe}>К моим очкам</button>}
        <a href="#round-squad">К составу ↓</a>
      </div>
    </section>
  );
}
