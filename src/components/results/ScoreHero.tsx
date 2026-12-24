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
  { key: 'squad', label: 'Состав', color: '#00e676' },
  { key: 'predictions', label: 'Предикты', color: '#4cb3ff' },
  { key: 'event', label: 'Ивент', color: '#ffc53d' },
] as const;

/** Главное «табло» тура: очки менеджера, из чего они состоят и где он в таблице. */
export default function ScoreHero({
  nickname, isMe, rank, participants, total, squad, predictions, event,
  leaderTotal, secondTotal, averageTotal, live, accent, onBackToMe,
}: Props) {
  const parts = { squad, predictions, event };
  const sum = Math.max(squad + predictions + event, 0.0001);
  const gapToLeader = leaderTotal - total;
  const leadOver = rank === 1 && secondTotal !== null ? total - secondTotal : null;
  const delta = averageTotal !== null ? total - averageTotal : null;

  return (
    <section
      className="relative h-full overflow-hidden rounded-[28px] border border-white/10 p-5 sm:p-7"
      style={{ background: `linear-gradient(145deg, ${accent}1f 0%, #0d1411 45%, #0a0f0d 100%)` }}
    >
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full blur-3xl" style={{ background: `${accent}2e` }} />

      <div className="relative flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-white/50">
            {isMe ? 'Твои очки за тур' : 'Очки менеджера'}
          </p>
          <h2 className="mt-1 truncate text-[20px] font-black text-white sm:text-[22px]">{nickname}</h2>
        </div>
        {live ? (
          <span className="flex shrink-0 items-center gap-1.5 rounded-full border border-emerald-300/30 bg-emerald-400/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-emerald-300">
            <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-300" /> Live
          </span>
        ) : (
          <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.06] px-3 py-1 text-[11px] font-extrabold uppercase tracking-wider text-white/70">Итог</span>
        )}
      </div>

      <div className="relative mt-4 flex items-end gap-3">
        <p className="text-[76px] font-black leading-[0.9] tracking-tighter text-white sm:text-[92px]">{fmtPoints(total)}</p>
        <div className="pb-2">
          <p className="text-sm font-bold text-white/60">очков</p>
          {delta !== null && (
            <p className={`text-sm font-extrabold ${delta >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>
              {delta >= 0 ? '+' : '−'}{fmtPoints(Math.abs(delta))} к среднему
            </p>
          )}
        </div>
      </div>

      {/* из чего состоят очки */}
      <div className="relative mt-5">
        <div className="flex h-3 w-full gap-0.5 overflow-hidden rounded-full bg-white/[0.06]">
          {SEGMENTS.map((s) => {
            const v = Math.max(parts[s.key], 0);
            return v > 0 ? <div key={s.key} style={{ width: `${(v / sum) * 100}%`, background: s.color }} /> : null;
          })}
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {SEGMENTS.map((s) => (
            <div key={s.key} className="rounded-2xl border border-white/[0.07] bg-black/25 px-3 py-2.5">
              <p className="flex items-center gap-1.5 text-[11px] font-bold text-white/50">
                <span className="h-2 w-2 rounded-full" style={{ background: s.color }} />
                {s.label}
              </p>
              <p className="mt-0.5 text-[20px] font-black text-white">
                {s.key === 'event' && parts.event > 0 ? '+' : ''}{fmtPoints(parts[s.key])}
              </p>
            </div>
          ))}
        </div>
      </div>

      <div className="relative mt-4 flex flex-wrap items-center gap-2 text-[13px] font-bold">
        <span className="rounded-full px-3 py-1.5 text-black" style={{ background: accent }}>
          {rank}-е место из {participants}
        </span>
        {rank === 1 && leadOver !== null && (
          <span className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-white/80">+{fmtPoints(leadOver)} над вторым</span>
        )}
        {rank !== 1 && (
          <span className="rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-white/80">до лидера −{fmtPoints(gapToLeader)}</span>
        )}
        {live && <span className="rounded-full border border-amber-300/25 bg-amber-300/10 px-3 py-1.5 text-amber-200">предварительно</span>}
      </div>

      {!isMe && onBackToMe && (
        <button type="button" onClick={onBackToMe} className="relative mt-4 text-sm font-bold text-white/60 underline-offset-4 transition hover:text-white hover:underline">
          ← К моим очкам
        </button>
      )}
    </section>
  );
}
