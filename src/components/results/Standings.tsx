'use client';

import { fmtPoints } from './format';

export interface StandingRow {
  rank: number;
  nickname: string;
  squad: number;
  predictions: number;
  event: number;
  total: number;
  currentUser?: boolean;
}

interface Props {
  rows: StandingRow[];
  selectedNickname: string;
  onSelect: (nickname: string) => void;
  accent: string;
  live: boolean;
  eventTitle?: string | null;
}

/** Рейтинг тура: нажми на менеджера, чтобы посмотреть его состав и очки. */
export default function Standings({ rows, selectedNickname, onSelect, accent, live }: Props) {
  const leader = Math.max(...rows.map((r) => r.total), 1);

  return (
    <section className="round-ranking">
      <div className="round-score-head">
        <div><b className="squad-kicker">Рейтинг</b><h2>Рейтинг тура</h2></div>
        <span>{live ? 'LIVE' : 'Итог'}</span>
      </div>
      <p>Нажми на участника, чтобы открыть его состав.</p>
      <ol>
        {rows.map(r => {
          const selected = r.nickname === selectedNickname;
          const barWidth = Math.max((r.total / leader) * 100, 3);
          const squadPart = r.total > 0 ? (Math.max(r.squad, 0) / r.total) * 100 : 0;
          const predPart = r.total > 0 ? (Math.max(r.predictions, 0) / r.total) * 100 : 0;
          const evPart = r.total > 0 ? (Math.max(r.event, 0) / r.total) * 100 : 0;
          return (
            <li key={r.nickname}>
              <button type="button" onClick={() => onSelect(r.nickname)} aria-pressed={selected}>
                <b>{r.rank}</b>
                <span>
                  <strong>{r.nickname} {r.currentUser && <small>Ты</small>}</strong>
                  <span className="round-meter" style={{ width: barWidth + '%' }}>
                    <span style={{ width: squadPart + '%', background: accent }} />
                    <span style={{ width: predPart + '%', background: '#4cb3ff' }} />
                    <span style={{ width: evPart + '%', background: '#ffc53d' }} />
                  </span>
                  <small>Состав {fmtPoints(r.squad)} · предикты {fmtPoints(r.predictions)}{r.event > 0 && ' · ивент +' + fmtPoints(r.event)}</small>
                </span>
                <strong>{fmtPoints(r.total)} ›</strong>
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
