'use client';

import { useState } from 'react';
import { Lock, Swords, Trophy } from 'lucide-react';
import type { ResultsDuel, ResultsEvent, ResultsEventEntry, ResultsEventPlayer } from './types';
import { fmtPoints, initials, surname } from './format';

const POS: Record<string, string> = { G: 'ВР', D: 'ЗЩ', M: 'ПЗ', F: 'НП' };

function Portrait({ id, name, size = 56, responsive = false }: { id: number; name: string; size?: number; responsive?: boolean }) {
  const [failed, setFailed] = useState(false);
  const sizeClass = responsive ? 'h-11 w-11 sm:h-14 sm:w-14' : '';
  const style = responsive ? undefined : { width: size, height: size };
  if (failed) {
    return (
      <span className={`flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-white/10 text-sm font-black text-white/70 ${sizeClass}`} style={style}>
        {initials(name)}
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/players/${id}.png`} alt="" onError={() => setFailed(true)} className={`shrink-0 rounded-full border border-white/10 bg-[#060B14] object-cover object-top ${sizeClass}`} style={style} />;
}

/** Одна сторона дуэли: менеджер, его игрок и очки. */
function DuelSide({ nickname, me, role, player, points, state, badge }: {
  nickname: string; me: boolean; role: 'вызывает' | 'соперник'; player: ResultsEventPlayer | null; points: number;
  state: 'win' | 'lose' | 'draw' | 'none'; badge: string | null;
}) {
  const ring = state === 'win' ? 'border-emerald-300/60 bg-emerald-400/[0.09]' : state === 'lose' ? 'border-white/[0.07] bg-white/[0.025] opacity-80' : 'border-white/10 bg-white/[0.04]';
  return (
    <div className={`relative flex min-w-0 flex-1 flex-col items-center rounded-2xl border px-2 py-2.5 text-center sm:px-3 sm:py-3 ${ring}`}>
      {badge && (
        <span className="absolute -top-2.5 flex items-center gap-1 rounded-full bg-emerald-400 px-2.5 py-0.5 text-[11px] font-black text-black">
          <Trophy className="h-3 w-3" />{badge}
        </span>
      )}
      <p className="flex max-w-full items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-white/60">
        <span className="truncate">{nickname}</span>
        {me && <span className="rounded bg-sky-400/25 px-1 py-px text-[9px] text-sky-200">ты</span>}
      </p>
      <p className="text-[9px] font-bold uppercase tracking-[0.16em] text-white/30">{role}</p>
      <div className="mt-1.5">
        {player ? <Portrait id={player.id} name={player.name} responsive /> : <span className="flex h-11 w-11 items-center justify-center rounded-full border border-dashed border-white/20 text-white/30 sm:h-14 sm:w-14">?</span>}
      </div>
      <p className="mt-1.5 w-full truncate text-[14px] font-black text-white">{player ? surname(player.name) : 'Нет выбора'}</p>
      <p className="w-full truncate text-[11px] text-white/45">{player ? `${POS[player.position ?? ''] ?? ''} · ${player.team ?? ''}` : ' '}</p>
      <p className={`mt-1 text-[30px] font-black leading-none sm:text-[34px] ${state === 'win' ? 'text-emerald-300' : 'text-white'}`}>{fmtPoints(points)}</p>
    </div>
  );
}

function DuelCard({ duel, reward, final }: { duel: ResultsDuel; reward: number; final: boolean }) {
  const { outcome } = duel;
  const cState = outcome === 'win' ? 'win' : outcome === 'loss' ? 'lose' : outcome === 'draw' ? 'draw' : 'none';
  const oState = outcome === 'loss' ? 'win' : outcome === 'win' ? 'lose' : outcome === 'draw' ? 'draw' : 'none';
  const mine = duel.challenger.currentUser || duel.opponent.currentUser;
  const verdict =
    outcome === 'win' ? `${duel.challenger.nickname} выигрывает дуэль: +${fmtPoints(reward)}` :
    outcome === 'loss' ? `${duel.opponent.nickname} впереди: ${duel.challenger.nickname} без бонуса` :
    outcome === 'draw' ? 'Ничья: бонуса нет' : 'Выбор не засчитан';
  return (
    <article className={`rounded-3xl border p-3 sm:p-4 ${mine ? 'border-sky-300/30 bg-sky-400/[0.05]' : 'border-white/[0.08] bg-white/[0.025]'}`}>
      <div className="flex items-stretch gap-2 pt-2 sm:gap-3">
        <DuelSide nickname={duel.challenger.nickname} me={duel.challenger.currentUser} role="вызывает" player={duel.challengerPlayer} points={duel.challengerPoints} state={cState} badge={outcome === 'win' ? `+${fmtPoints(reward)}` : null} />
        <div className="flex shrink-0 items-center text-[13px] font-black text-white/30">VS</div>
        <DuelSide nickname={duel.opponent.nickname} me={duel.opponent.currentUser} role="соперник" player={duel.opponentPlayer} points={duel.opponentPoints} state={oState} badge={outcome === 'loss' ? 'впереди' : null} />
      </div>
      <p className="mt-2.5 text-center text-[12px] font-bold text-white/60">
        {verdict}{!final && outcome !== 'forfeit' ? ' · тур идёт' : ''}
      </p>
    </article>
  );
}

function EntryRow({ entry }: { entry: ResultsEventEntry }) {
  return (
    <li className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border px-4 py-3 ${entry.currentUser ? 'border-sky-300/30 bg-sky-400/[0.05]' : 'border-white/[0.07] bg-white/[0.025]'}`}>
      <p className="min-w-[110px] flex-1 truncate text-[15px] font-extrabold text-white">
        {entry.nickname}
        {entry.currentUser && <span className="ml-2 rounded bg-sky-400/25 px-1.5 py-0.5 text-[10px] font-bold text-sky-200">ты</span>}
      </p>
      <div className="flex flex-wrap gap-2">
        {entry.picks.length === 0 && <span className="text-xs text-white/40">не делал выбор</span>}
        {entry.picks.map((p) => (
          <span key={p.id} className={`flex items-center gap-2 rounded-xl border px-2 py-1 ${p.success === false ? 'border-white/10 bg-white/[0.03]' : 'border-emerald-300/30 bg-emerald-400/[0.08]'}`}>
            <Portrait id={p.id} name={p.name} size={28} />
            <span className="text-[13px] font-bold text-white">{surname(p.name)}</span>
            <span className="text-[13px] font-black text-white/80">{p.points === null ? '—' : fmtPoints(p.points)}</span>
          </span>
        ))}
      </div>
      <span className={`ml-auto rounded-full px-3 py-1 text-[13px] font-black ${entry.bonus > 0 ? 'bg-amber-300/20 text-amber-200' : 'bg-white/[0.06] text-white/40'}`}>
        {entry.bonus > 0 ? `+${fmtPoints(entry.bonus)}` : '0'}
      </span>
    </li>
  );
}

/** Панель секретного события тура: правила, выборы и результаты всех менеджеров. */
export default function EventPanel({ event, accent }: { event: ResultsEvent; accent: string }) {
  const duels = event.duels ?? [];
  const entries = event.entries ?? [];
  const status = !event.revealed ? 'Выборы скрыты до дедлайна' : event.final ? 'Итоги события' : 'Тур идёт';

  return (
    <section
      className="relative overflow-hidden rounded-[28px] border border-amber-200/15 p-4 sm:p-7"
      style={{ background: 'linear-gradient(135deg,#1a1405 0%,#0d1411 42%,#0a0f0d 100%)' }}
    >
      <div className="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full bg-amber-300/10 blur-3xl" />
      <header className="relative flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-200/25 bg-amber-300/10">
            <Swords className="h-6 w-6 text-amber-300" />
          </span>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-amber-300/90">Секретное событие тура</p>
            <h2 className="text-[24px] font-black leading-tight text-white sm:text-[28px]">{event.title}</h2>
          </div>
        </div>
        <span className="flex items-center gap-1.5 rounded-full border border-white/12 bg-white/[0.06] px-3 py-1.5 text-[12px] font-bold text-white/70">
          {!event.revealed && <Lock className="h-3.5 w-3.5" />}
          {status}
        </span>
      </header>

      {event.description && <p className="relative mt-3 max-w-3xl text-[14px] leading-snug text-white/65">{event.description}</p>}

      <div className="relative mt-5">
        {!event.revealed ? (
          <p className="rounded-2xl border border-white/10 bg-black/25 px-4 py-6 text-center text-sm text-white/55">
            Выборы всех участников откроются после дедлайна тура. До этого их не видит никто.
          </p>
        ) : duels.length > 0 ? (
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {duels.map((d) => (
              <DuelCard key={`${d.challenger.nickname}-${d.opponent.nickname}`} duel={d} reward={event.reward} final={event.final} />
            ))}
          </div>
        ) : entries.length > 0 ? (
          <ul className="space-y-2">
            {entries.map((e) => <EntryRow key={e.nickname} entry={e} />)}
          </ul>
        ) : (
          <p className="rounded-2xl border border-white/10 bg-black/25 px-4 py-6 text-center text-sm text-white/55">В этом событии никто не делал выбор.</p>
        )}
      </div>

      {duels.length > 0 && (
        <p className="relative mt-4 text-[12px] text-white/40" style={{ color: `${accent}99` }}>
          Каждый вызывает следующего по кругу, поэтому у каждого менеджера ровно одна своя дуэль. Бонус +{fmtPoints(event.reward)} получает тот, кто вызывает и побеждает.
        </p>
      )}
    </section>
  );
}
