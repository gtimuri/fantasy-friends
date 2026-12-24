'use client';

import { Swords } from 'lucide-react';
import { Medal } from '@/components/wrapped/icons';
import { fmtPoints, initials } from './format';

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
export default function Standings({ rows, selectedNickname, onSelect, accent, live, eventTitle }: Props) {
  const leader = Math.max(...rows.map((r) => r.total), 1);

  return (
    <section className="h-full rounded-[28px] border border-white/10 bg-[#0c110f]/90 p-4 sm:p-6">
      <div className="mb-4 flex items-end justify-between gap-3 px-1">
        <div>
          <p className="text-[11px] font-extrabold uppercase tracking-[0.2em]" style={{ color: accent }}>Рейтинг тура</p>
          <h2 className="mt-1 text-[22px] font-black text-white">Участники</h2>
        </div>
        <p className="text-xs font-semibold text-white/45">{live ? 'по ходу тура' : 'итог'} · нажми, чтобы открыть состав</p>
      </div>

      <ol className="space-y-2">
        {rows.map((r) => {
          const selected = r.nickname === selectedNickname;
          const barWidth = Math.max((r.total / leader) * 100, 3);
          const squadPart = r.total > 0 ? (Math.max(r.squad, 0) / r.total) * 100 : 0;
          const predPart = r.total > 0 ? (Math.max(r.predictions, 0) / r.total) * 100 : 0;
          const evPart = r.total > 0 ? (Math.max(r.event, 0) / r.total) * 100 : 0;
          return (
            <li key={r.nickname}>
              <button
                type="button"
                onClick={() => onSelect(r.nickname)}
                className={`group relative flex w-full items-center gap-3 rounded-2xl border px-3 py-3 text-left transition sm:gap-4 sm:px-4 ${
                  selected ? 'border-white/30 bg-white/[0.08]' : 'border-white/[0.07] bg-white/[0.03] hover:border-white/20 hover:bg-white/[0.06]'
                }`}
                style={selected ? { boxShadow: `inset 3px 0 0 ${accent}` } : undefined}
              >
                <span className="flex w-9 shrink-0 justify-center">
                  {r.rank <= 3 ? <Medal place={r.rank as 1 | 2 | 3} size={34} /> : <span className="text-lg font-black text-white/40">{r.rank}</span>}
                </span>

                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/10 text-[13px] font-black text-white/80">
                  {initials(r.nickname)}
                </span>

                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate text-[15px] font-extrabold text-white">{r.nickname}</span>
                    {r.currentUser && <span className="shrink-0 rounded-md bg-sky-400/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">ты</span>}
                    {r.event > 0 && (
                      <span title={eventTitle ?? 'Бонус события'} className="flex shrink-0 items-center gap-0.5 rounded-md bg-amber-300/15 px-1.5 py-0.5 text-[10px] font-extrabold text-amber-300">
                        <Swords className="h-3 w-3" />+{fmtPoints(r.event)}
                      </span>
                    )}
                  </span>
                  <span className="mt-1.5 flex h-1.5 w-full overflow-hidden rounded-full bg-white/[0.06]">
                    <span className="flex h-full gap-px overflow-hidden rounded-full" style={{ width: `${barWidth}%` }}>
                      <span style={{ width: `${squadPart}%`, background: '#00e676' }} />
                      <span style={{ width: `${predPart}%`, background: '#4cb3ff' }} />
                      <span style={{ width: `${evPart}%`, background: '#ffc53d' }} />
                    </span>
                  </span>
                  <span className="mt-1 hidden text-[11px] text-white/45 sm:block">
                    состав {fmtPoints(r.squad)} · предикты {fmtPoints(r.predictions)}{r.event > 0 ? ` · ивент +${fmtPoints(r.event)}` : ''}
                  </span>
                </span>

                <span className="shrink-0 text-right">
                  <span className="block text-[24px] font-black leading-none text-white sm:text-[28px]">{fmtPoints(r.total)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>

      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1 px-1 text-[11px] font-semibold text-white/45">
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#00e676]" /> состав</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#4cb3ff]" /> предикты</span>
        <span className="flex items-center gap-1.5"><i className="h-2 w-2 rounded-full bg-[#ffc53d]" /> ивент</span>
      </div>
    </section>
  );
}
