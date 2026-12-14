'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { animate, motion } from 'framer-motion';
import { Crown, Download, Flame, Share2, Sparkles, Trophy } from 'lucide-react';
import { Medal, TitleIcon } from './icons';
import type { StorySlide } from './Stories';
import type { WPlayer, WrappedData, WUser } from '@/lib/wrapped/types';
import {
  RARITY, assignLookalikes, assignTitles, fmt, getMe, initials, lastRank, nick, plural, pts, type Lookalike, type Title,
} from '@/lib/wrapped/derive';

const MINT = '#00e5a0';
const GOLD = '#ffc53d';

/* ───────────────────────── Базовые кирпичики ───────────────────────── */

function Frame({ bg, glow, children }: { bg: string; glow: string; children: ReactNode }) {
  return (
    <div className="relative h-full w-full overflow-hidden text-white" style={{ background: bg }}>
      <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full opacity-45 blur-3xl" style={{ background: glow }} />
      <div className="pointer-events-none absolute -bottom-32 -left-24 h-80 w-80 rounded-full opacity-25 blur-3xl" style={{ background: glow }} />
      <div className="relative z-10 flex h-full flex-col px-5 pb-6 pt-14">{children}</div>
    </div>
  );
}

function Kicker({ children, color = 'rgba(255,255,255,0.7)' }: { children: ReactNode; color?: string }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.05, duration: 0.4 }}
      className="text-[12px] font-bold uppercase tracking-[0.22em]"
      style={{ color }}
    >
      {children}
    </motion.p>
  );
}

function Reveal({ delay = 0, className, children }: { delay?: number; className?: string; children: ReactNode }) {
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay, duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
    >
      {children}
    </motion.div>
  );
}

function CountUp({ to, decimals = 0, prefix = '', delay = 0.15, className, style }: {
  to: number; decimals?: number; prefix?: string; delay?: number; className?: string; style?: React.CSSProperties;
}) {
  const [value, setValue] = useState(0);
  useEffect(() => {
    const controls = animate(0, to, { duration: 1.1, delay, ease: 'easeOut', onUpdate: setValue });
    return () => controls.stop();
  }, [to, delay]);
  return <span className={className} style={style}>{prefix}{fmt(value, decimals)}</span>;
}

function Avatar({ name, url, size = 56, ring }: { name: string; url?: string | null; size?: number; ring?: string }) {
  const [failed, setFailed] = useState(false);
  const common = { width: size, height: size, boxShadow: ring ? `0 0 0 3px ${ring}` : undefined };
  if (url && !failed) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={url} alt="" onError={() => setFailed(true)} className="rounded-full object-cover" style={common} />;
  }
  return (
    <div className="flex items-center justify-center rounded-full bg-white/15 font-black" style={{ ...common, fontSize: size * 0.36 }}>
      {initials(name)}
    </div>
  );
}

function PlayerPhoto({ player, size = 96 }: { player: WPlayer | null; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!player || failed) {
    return (
      <div className="flex items-center justify-center rounded-2xl bg-white/10" style={{ width: size, height: size }}>
        <TitleIcon id="rookie" rarity="common" size={Math.round(size * 0.7)} />
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/players/${player.id}.png`} alt="" onError={() => setFailed(true)} className="rounded-2xl object-cover object-top" style={{ width: size, height: size, background: 'rgba(255,255,255,0.08)' }} />;
}

const place = (n: number) => `${n}-е место`;
const lastName = (name?: string | null) => (name ? name.split(' ').slice(-1)[0] : '—');

/* ───────────────────────── Слайды ───────────────────────── */

function RankChart({ data, me }: { data: WrappedData; me: WUser }) {
  const W = 340, H = 400, padX = 28, padY = 26;
  const toursCount = data.tours.length;
  const maxRank = Math.max(data.users.length, 2);
  const x = (n: number) => (toursCount <= 1 ? W / 2 : padX + ((n - 1) * (W - 2 * padX)) / (toursCount - 1));
  const y = (rank: number) => padY + ((rank - 1) * (H - 2 * padY)) / (maxRank - 1);
  const path = (u: WUser) => u.per_tour.map((t, i) => `${i === 0 ? 'M' : 'L'}${x(t.n)},${y(t.rank)}`).join(' ');

  return (
    <svg viewBox={`0 0 ${W} ${H + 22}`} className="w-full" role="img" aria-label="Место в таблице по турам">
      {Array.from({ length: maxRank }, (_, i) => (
        <g key={i}>
          <line x1={padX - 8} x2={W - padX + 8} y1={y(i + 1)} y2={y(i + 1)} stroke="rgba(255,255,255,0.08)" />
          <text x={6} y={y(i + 1) + 4} fontSize="11" fill="rgba(255,255,255,0.4)">{i + 1}</text>
        </g>
      ))}
      {data.users.filter((u) => u.user_id !== me.user_id).map((u) => (
        <path key={u.user_id} d={path(u)} fill="none" stroke="rgba(255,255,255,0.22)" strokeWidth={2} strokeLinejoin="round" />
      ))}
      <motion.path
        d={path(me)} fill="none" stroke={MINT} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round"
        initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 1.6, delay: 0.3, ease: 'easeInOut' }}
      />
      {me.per_tour.map((t, i) => (
        <motion.g key={t.n} initial={{ opacity: 0, scale: 0.4 }} animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 + (1.6 * i) / Math.max(toursCount - 1, 1), duration: 0.3 }}
          style={{ transformOrigin: `${x(t.n)}px ${y(t.rank)}px` }}>
          <circle cx={x(t.n)} cy={y(t.rank)} r={11} fill="#06122e" stroke={MINT} strokeWidth={3} />
          <text x={x(t.n)} y={y(t.rank) + 4} fontSize="11" fontWeight="800" textAnchor="middle" fill="#fff">{t.rank}</text>
        </motion.g>
      ))}
      {data.tours.map((t) => (
        <text key={t.n} x={x(t.n)} y={H + 14} fontSize="11" textAnchor="middle" fill="rgba(255,255,255,0.5)">Т{t.n}</text>
      ))}
    </svg>
  );
}

function PathSlide({ data, me }: { data: WrappedData; me: WUser }) {
  const ranks = me.per_tour.map((t) => t.rank);
  const best = Math.min(...ranks);
  const worst = Math.max(...ranks);
  const bestTour = me.per_tour.find((t) => t.rank === best)!.n;
  const worstTour = me.per_tour.find((t) => t.rank === worst)!.n;
  return (
    <Frame bg="linear-gradient(170deg,#06122e 0%,#0b2a6b 100%)" glow="#1f6bff">
      <Kicker>Твой путь</Kicker>
      <Reveal delay={0.1}><h2 className="mt-2 text-[34px] font-black leading-[1.05] tracking-tight">Как ты шёл по таблице</h2></Reveal>
      <div className="mt-6"><RankChart data={data} me={me} /></div>
      <Reveal delay={1.4} className="mt-auto space-y-2 text-[15px]">
        {best === worst ? (
          <p className="font-semibold">Все {me.per_tour.length} тура ты провёл на {place(best)}. Стабильность!</p>
        ) : (
          <>
            <p><span style={{ color: MINT }} className="font-extrabold">Пик:</span> {place(best)} после тура {bestTour}</p>
            <p><span className="font-extrabold text-rose-300">Дно:</span> {place(worst)} после тура {worstTour}</p>
          </>
        )}
      </Reveal>
    </Frame>
  );
}

function FinalPlaceSlide({ data, me }: { data: WrappedData; me: WUser }) {
  const sorted = [...data.users].sort((a, b) => b.total - a.total);
  const idx = sorted.findIndex((u) => u.user_id === me.user_id);
  const rank = lastRank(me) || idx + 1;
  const leader = sorted[0];
  const below = sorted[idx + 1];
  const tagline =
    rank === 1
      ? { text: 'Ты возглавляешь Лигу', Icon: Crown }
      : rank <= 3
        ? { text: 'Ты на подиуме', Icon: Trophy }
        : { text: 'Борьба ещё не окончена', Icon: Flame };
  return (
    <Frame bg="linear-gradient(165deg,#2a0a4a 0%,#6a1b9a 55%,#c2255c 100%)" glow="#ff4fa3">
      <Kicker>Итог первой половины сезона</Kicker>
      <div className="flex flex-1 flex-col justify-center">
        <Reveal delay={0.1}>
          <p className="text-[150px] font-black leading-[0.85] tracking-tighter" style={{ textShadow: '0 8px 40px rgba(0,0,0,0.35)' }}>
            <span className="text-[60px] align-top opacity-70">#</span>
            <CountUp to={rank} />
          </p>
        </Reveal>
        <Reveal delay={0.5} className="mt-5">
          <p className="text-[36px] font-black leading-none">
            <CountUp to={me.total} decimals={1} delay={0.6} /> <span className="text-[22px] font-bold text-white/70">{pts(me.total)}</span>
          </p>
          <p className="mt-2 flex items-center gap-2 text-lg font-semibold text-white/90">
            <tagline.Icon className="h-5 w-5 text-amber-300" />
            {tagline.text}
          </p>
        </Reveal>
        <Reveal delay={0.9} className="mt-8 space-y-2 text-[15px] text-white/85">
          {rank === 1 && sorted[1] ? (
            <p>Отрыв от {nick(sorted[1])}: <b>+{fmt(me.total - sorted[1].total)}</b></p>
          ) : (
            leader && <p>До лидера ({nick(leader)}): <b>−{fmt(leader.total - me.total)}</b></p>
          )}
          {rank !== 1 && below && <p>Отрыв от {nick(below)}: <b>+{fmt(me.total - below.total)}</b></p>}
        </Reveal>
      </div>
    </Frame>
  );
}

function BestWorstSlide({ me }: { me: WUser }) {
  const best = me.per_tour.reduce((a, b) => (b.pts > a.pts ? b : a));
  const worst = me.per_tour.reduce((a, b) => (b.pts < a.pts ? b : a));
  const avg = me.total / me.per_tour.length;
  return (
    <Frame bg="linear-gradient(170deg,#04150f 0%,#0a3d2c 100%)" glow={MINT}>
      <Kicker color={MINT}>Взлёт и падение</Kicker>
      <div className="mt-6 flex flex-1 flex-col gap-4">
        <Reveal delay={0.1} className="rounded-3xl border border-emerald-300/25 bg-emerald-400/10 p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-emerald-300">Лучший тур · тур {best.n}</p>
          <p className="mt-1 text-[72px] font-black leading-none"><CountUp to={best.pts} decimals={1} delay={0.2} /></p>
          <p className="text-sm text-white/65">{pts(best.pts)} за один тур</p>
        </Reveal>
        <Reveal delay={0.5} className="rounded-3xl border border-rose-300/25 bg-rose-400/10 p-5">
          <p className="text-xs font-bold uppercase tracking-widest text-rose-300">Худший тур · тур {worst.n}</p>
          <p className="mt-1 text-[72px] font-black leading-none"><CountUp to={worst.pts} decimals={1} delay={0.6} /></p>
          <p className="text-sm text-white/65">{pts(worst.pts)} — бывает</p>
        </Reveal>
        <Reveal delay={0.9} className="mt-auto text-[15px] text-white/80">
          В среднем <b>{fmt(avg)}</b> {pts(avg)} за тур. Разница между лучшим и худшим — <b>{fmt(best.pts - worst.pts)}</b>.
        </Reveal>
      </div>
    </Frame>
  );
}

function CaptainsSlide({ data, me }: { data: WrappedData; me: WUser }) {
  const caps = data.my.captains;
  const regret = caps.reduce((s, c) => s + Math.max(0, (c.best?.raw ?? c.raw) - c.raw), 0);
  const worstMiss = caps.reduce<(typeof caps)[number] | null>((a, c) => {
    const miss = (c.best?.raw ?? c.raw) - c.raw;
    return miss > 0 && (!a || miss > (a.best!.raw - a.raw)) ? c : a;
  }, null);
  return (
    <Frame bg="linear-gradient(170deg,#2b1d00 0%,#7a5200 100%)" glow={GOLD}>
      <Kicker color={GOLD}>Капитанская повязка</Kicker>
      <Reveal delay={0.1} className="mt-3">
        <p className="text-[84px] font-black leading-none" style={{ color: GOLD }}>+<CountUp to={me.cap_bonus} delay={0.2} /></p>
        <p className="mt-1 text-lg font-semibold">{plural(me.cap_bonus, ['очко', 'очка', 'очков'])} принесли твои капитаны</p>
      </Reveal>
      <div className="mt-5 space-y-1.5">
        {caps.map((c, i) => (
          <Reveal key={c.n} delay={0.5 + i * 0.1} className="flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2">
            <span className="w-7 text-xs font-bold text-white/55">Т{c.n}</span>
            <span className="flex-1 truncate text-[15px] font-semibold">{c.player?.name ?? '—'}</span>
            <span className="text-sm font-bold" style={{ color: GOLD }}>{fmt(c.raw)}×2</span>
          </Reveal>
        ))}
      </div>
      <Reveal delay={1.3} className="mt-auto text-[14px] leading-snug text-white/85">
        {regret > 0 && worstMiss?.best?.player ? (
          <>Идеальные капитаны добавили бы ещё <b>+{fmt(regret)}</b>. Главный промах — тур {worstMiss.n}: {lastName(worstMiss.player?.name)} ({fmt(worstMiss.raw)}) вместо {lastName(worstMiss.best.player.name)} ({fmt(worstMiss.best.raw)}).</>
        ) : (
          <>Ты каждый раз угадывал лучшего капитана — идеальный нюх!</>
        )}
      </Reveal>
    </Frame>
  );
}

function PlayerCard({ label, color, stat, caption, delay }: {
  label: string; color: string; stat: { total: number; starts: number; player: WPlayer | null }; caption: string; delay: number;
}) {
  return (
    <Reveal delay={delay} className="flex items-center gap-4 p-4">
      <PlayerPhoto player={stat.player} size={104} />
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-bold uppercase tracking-widest" style={{ color }}>{label}</p>
        <p className="mt-1 text-[22px] font-black leading-tight">{stat.player?.name ?? '—'}</p>
        <p className="text-sm text-white/60">{stat.player?.team ?? ''}</p>
        <p className="mt-2 text-[15px] font-semibold">{caption}</p>
      </div>
    </Reveal>
  );
}

function PlayersSlide({ data }: { data: WrappedData }) {
  const { favorite, traitor } = data.my;
  return (
    <Frame bg="linear-gradient(170deg,#0b1020 0%,#1b2340 100%)" glow="#6b7cff">
      <Kicker>Герои и злодеи</Kicker>
      <div className="mt-5 flex flex-1 flex-col justify-center gap-4">
        {favorite && (
          <div className="rounded-3xl border border-emerald-300/30 bg-emerald-400/10">
            <PlayerCard label="Твой любимчик" color="#5eead4" stat={favorite} delay={0.15}
              caption={`${fmt(favorite.total)} ${pts(favorite.total)} за ${favorite.starts} ${plural(favorite.starts, ['тур', 'тура', 'туров'])} в старте`} />
          </div>
        )}
        {traitor && (
          <div className="rounded-3xl border border-rose-300/30 bg-rose-400/10">
            <PlayerCard label="Главный предатель" color="#fda4af" stat={traitor} delay={0.6}
              caption={`Всего ${fmt(traitor.total)} ${pts(traitor.total)} за ${traitor.starts} ${plural(traitor.starts, ['выход', 'выхода', 'выходов'])} в старте`} />
          </div>
        )}
      </div>
    </Frame>
  );
}

function BenchSlide({ data, me }: { data: WrappedData; me: WUser }) {
  const { best_bench: bench, unique_picks: unique } = data.my;
  return (
    <Frame bg="linear-gradient(170deg,#031a1f 0%,#07424d 100%)" glow="#22d3ee">
      <Kicker color="#67e8f9">Скамейка и смелые решения</Kicker>
      <div className="mt-5 flex flex-1 flex-col justify-center gap-5">
        {bench && (
          <Reveal delay={0.1} className="rounded-3xl border border-cyan-300/25 bg-cyan-400/10 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-cyan-200">Скамейка работала</p>
            <p className="mt-2 text-[44px] font-black leading-none">+<CountUp to={me.bench_counted} decimals={1} delay={0.2} /></p>
            <p className="mt-1 text-sm text-white/70">{pts(me.bench_counted)} от запасных (идут за половину)</p>
            {bench.player && (
              <p className="mt-3 text-[14px] text-white/85">
                Лучший запасной — <b>{bench.player.name}</b>: {fmt(bench.raw)} {pts(bench.raw)} в туре {bench.n}, засчитали {fmt(bench.raw / 2)}.
              </p>
            )}
          </Reveal>
        )}
        {unique && unique.count > 0 && (
          <Reveal delay={0.6} className="rounded-3xl border border-fuchsia-300/25 bg-fuchsia-400/10 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-fuchsia-200">Только у тебя</p>
            <p className="mt-2 text-[44px] font-black leading-none"><CountUp to={unique.count} delay={0.7} /></p>
            <p className="mt-1 text-sm text-white/70">
              {plural(unique.count, ['игрок', 'игрока', 'игроков'])} в старте, которых не было ни у одного друга
            </p>
            {unique.best?.player && (
              <p className="mt-3 text-[14px] text-white/85">
                Лучший дифференциал — <b>{unique.best.player.name}</b> (тур {unique.best.n}): {fmt(unique.best.counted)} {pts(unique.best.counted)}.
              </p>
            )}
          </Reveal>
        )}
      </div>
    </Frame>
  );
}

function PredictionsSlide({ me }: { me: WUser }) {
  const pct = me.pred_answered ? Math.round((me.pred_correct / me.pred_answered) * 100) : 0;
  const R = 70, C = 2 * Math.PI * R;
  return (
    <Frame bg="linear-gradient(170deg,#12102e 0%,#2b2a8c 100%)" glow="#7c7cff">
      <Kicker>Прогнозы и чутьё</Kicker>
      <div className="flex flex-1 flex-col justify-center gap-8">
        {me.pred_answered > 0 && (
          <Reveal delay={0.1} className="flex items-center gap-6">
            <svg width="170" height="170" viewBox="0 0 170 170" className="shrink-0">
              <circle cx="85" cy="85" r={R} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="14" />
              <motion.circle cx="85" cy="85" r={R} fill="none" stroke="#a5b4fc" strokeWidth="14" strokeLinecap="round"
                strokeDasharray={C} initial={{ strokeDashoffset: C }} animate={{ strokeDashoffset: C * (1 - pct / 100) }}
                transition={{ duration: 1.3, delay: 0.3, ease: 'easeOut' }} transform="rotate(-90 85 85)" />
              <text x="85" y="97" textAnchor="middle" fontSize="38" fontWeight="900" fill="#fff">{pct}%</text>
            </svg>
            <div>
              <p className="text-[26px] font-black leading-tight">{me.pred_correct} из {me.pred_answered}</p>
              <p className="text-sm text-white/70">прогнозов угадано, +{fmt(me.pred_pts)} {pts(me.pred_pts)}</p>
            </div>
          </Reveal>
        )}
        {me.event_picked > 0 && (
          <Reveal delay={0.7} className="rounded-3xl border border-white/15 bg-white/10 p-5">
            <p className="text-xs font-bold uppercase tracking-widest text-indigo-200">Секретные события</p>
            <p className="mt-2 text-[40px] font-black leading-none">{me.event_success} из {me.event_picked}</p>
            <p className="mt-1 text-sm text-white/70">
              {me.event_success === 0 ? 'Пока не повезло — всё впереди' : 'сработало — отличная интуиция'}
            </p>
          </Reveal>
        )}
      </div>
    </Frame>
  );
}

function LookalikePhoto({ id, size = 60 }: { id: number; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <TitleIcon id="rookie" rarity="common" size={size} />;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/players/${id}.png`} alt="" onError={() => setFailed(true)} className="shrink-0 rounded-xl object-cover object-top" style={{ width: size, height: size, background: 'rgba(255,255,255,0.1)' }} />;
}

function TitleBadge({ title, size = 52 }: { title: Title; size?: number }) {
  return <TitleIcon id={title.id} rarity={title.rarity} size={size} />;
}

function TitlesSlide({ data, me, titles }: { data: WrappedData; me: WUser; titles: Map<string, Title> }) {
  const users = [...data.users].sort((a, b) => b.total - a.total);
  return (
    <Frame bg="linear-gradient(170deg,#0e141b 0%,#1b2838 100%)" glow="#66c0f4">
      <Kicker color="#66c0f4">Достижения компании</Kicker>
      <Reveal delay={0.05}><h2 className="mt-2 text-[28px] font-black leading-tight">Кому какой титул достался</h2></Reveal>
      <div className="mt-4 flex flex-col gap-2">
        {users.map((u, i) => {
          const t = titles.get(u.user_id)!;
          const color = RARITY[t.rarity].color;
          const mine = u.user_id === me.user_id;
          return (
            <Reveal key={u.user_id} delay={0.2 + i * 0.12}
              className={`flex items-center gap-3 rounded-2xl px-3 py-2 ${mine ? 'bg-sky-400/15 ring-1 ring-sky-300/40' : ''}`}
            >
              <TitleBadge title={t} />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <p className="truncate text-[15px] font-extrabold leading-tight" style={{ color }}>{t.name}</p>
                  <p className="shrink-0 text-[9px] font-bold uppercase tracking-wider" style={{ color }}>{RARITY[t.rarity].label}</p>
                </div>
                <p className="truncate text-[15px] font-black leading-tight text-white">
                  {nick(u)}
                  {mine && <span className="ml-1.5 rounded-md bg-sky-400/25 px-1.5 py-0.5 align-middle text-[10px] font-bold text-sky-200">ты</span>}
                </p>
                <p className="truncate text-[12px] leading-snug text-white/60">{t.desc}</p>
              </div>
            </Reveal>
          );
        })}
      </div>
    </Frame>
  );
}

function PodiumSlide({ data, me }: { data: WrappedData; me: WUser }) {
  const sorted = [...data.users].sort((a, b) => b.total - a.total);
  const order = [sorted[1], sorted[0], sorted[2]].filter(Boolean) as WUser[];
  const heights: Record<number, number> = { 0: 150, 1: 110, 2: 80 };
  return (
    <Frame bg="linear-gradient(170deg,#1a0f00 0%,#4a2f00 100%)" glow={GOLD}>
      <Kicker color={GOLD}>Подиум Лиги</Kicker>
      <div className="mt-4 flex flex-1 flex-col">
        <div className="flex items-end justify-center gap-3 pt-6">
          {order.map((u) => {
            const pos = sorted.indexOf(u);
            const mine = u.user_id === me.user_id;
            return (
              <Reveal key={u.user_id} delay={0.2 + (2 - pos) * 0.25} className="flex w-[30%] flex-col items-center">
                {pos < 3 && <Medal place={(pos + 1) as 1 | 2 | 3} size={44} />}
                <Avatar name={nick(u)} size={52} ring={mine ? MINT : undefined} />
                <p className="mt-1 line-clamp-2 min-h-[2.1em] w-full break-words text-center text-[12px] font-bold leading-tight">{mine ? 'Ты' : nick(u)}</p>
                <div className="mt-2 flex w-full flex-col items-center justify-start rounded-t-2xl pt-3"
                  style={{ height: heights[pos], background: 'linear-gradient(180deg,#ffc53d,#a9740a)' }}>
                  <p className="text-[22px] font-black text-black/85">{fmt(u.total, 1)}</p>
                </div>
              </Reveal>
            );
          })}
        </div>
        <div className="mt-5 space-y-1.5">
          {sorted.slice(3).map((u, i) => (
            <Reveal key={u.user_id} delay={1.1 + i * 0.1}
              className="flex items-center gap-3 rounded-xl bg-black/25 px-3 py-2">
              <span className="w-6 text-sm font-bold text-white/55">{i + 4}</span>
              <span className="flex-1 truncate text-[15px] font-semibold">{u.user_id === me.user_id ? 'Ты' : nick(u)}</span>
              <span className="text-sm font-bold">{fmt(u.total)}</span>
            </Reveal>
          ))}
        </div>
      </div>
    </Frame>
  );
}

function InterludeSlide({ data, me }: { data: WrappedData; me: WUser }) {
  const friends = data.users.filter((u) => u.user_id !== me.user_id).slice(0, 5);
  return (
    <Frame bg="linear-gradient(170deg,#1a0b3a 0%,#3b1c8c 55%,#0b3d91 100%)" glow="#a78bfa">
      <Kicker color="#c4b5fd">Последняя карточка</Kicker>
      <div className="flex flex-1 flex-col items-center justify-center text-center">
        <Reveal delay={0.1}>
          <h2 className="text-[40px] font-black leading-[1.02] tracking-tight">А теперь<br />твои итоги</h2>
        </Reveal>
        <motion.div
          className="relative my-7 flex h-[190px] w-[132px] items-center justify-center rounded-[22px] border border-white/30"
          style={{ background: 'linear-gradient(160deg,#143aa6 0%,#07123a 100%)', boxShadow: '0 0 50px rgba(167,139,250,0.55), 0 18px 40px rgba(0,0,0,0.5)' }}
          initial={{ opacity: 0, scale: 0.7, rotate: -8 }}
          animate={{ opacity: 1, scale: 1, rotate: [-4, 4, -4], y: [0, -8, 0] }}
          transition={{ opacity: { delay: 0.3, duration: 0.5 }, scale: { delay: 0.3, type: 'spring', damping: 14 }, rotate: { delay: 0.8, duration: 4, repeat: Infinity, ease: 'easeInOut' }, y: { delay: 0.8, duration: 3, repeat: Infinity, ease: 'easeInOut' } }}
        >
          <div className="absolute inset-2 rounded-[16px] border border-white/20" />
          <Sparkles className="h-12 w-12 text-white" />
          <motion.div className="absolute inset-0 rounded-[22px]" style={{ background: 'linear-gradient(105deg, transparent 30%, rgba(255,255,255,0.35) 50%, transparent 70%)' }}
            initial={{ x: '-120%' }} animate={{ x: '120%' }} transition={{ duration: 1.6, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }} />
        </motion.div>
        <Reveal delay={0.6} className="max-w-[300px] text-[16px] leading-snug text-white/85">
          В ней твоё место, титул и футболист, на которого ты похож. Сохрани карточку и <b>не забудь поделиться с друзьями</b>: пусть знают, кто тут чемпион.
        </Reveal>
        {friends.length > 0 && (
          <Reveal delay={0.9} className="mt-5 flex max-w-[330px] flex-wrap justify-center gap-1.5">
            {friends.map((f) => (
              <span key={f.user_id} className="max-w-[170px] truncate rounded-full bg-white/12 px-3 py-1 text-[12px] font-bold text-white/85">{nick(f)}</span>
            ))}
          </Reveal>
        )}
      </div>
      <p className="text-center text-xs text-white/55">Нажми справа, чтобы открыть →</p>
    </Frame>
  );
}

function FinaleSlide({ data, me, title, lookalike, onClose }: { data: WrappedData; me: WUser; title: Title; lookalike: Lookalike; onClose: () => void }) {
  const cardRef = useRef<HTMLDivElement>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const rank = lastRank(me);
  const pct = me.pred_answered ? Math.round((me.pred_correct / me.pred_answered) * 100) : null;

  const share = async () => {
    if (!cardRef.current || busy) return;
    setBusy(true);
    setNote(null);
    try {
      const { toBlob } = await import('html-to-image');
      const blob = await toBlob(cardRef.current, { pixelRatio: 3.6, cacheBust: true, backgroundColor: '#05070d' });
      if (!blob) throw new Error('empty');
      const file = new File([blob], 'ucl-wrapped.png', { type: 'image/png' });
      if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: 'UCL Wrapped' });
      } else {
        const href = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = href;
        a.download = 'ucl-wrapped.png';
        a.click();
        URL.revokeObjectURL(href);
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === 'AbortError')) setNote('Не получилось сохранить картинку, сделай скриншот');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Frame bg="linear-gradient(170deg,#050a1f 0%,#0a1f66 100%)" glow="#2f6bff">
      <Kicker color={MINT}>Твоя карточка</Kicker>
      <div className="mt-4 flex flex-1 items-center justify-center">
        <Reveal delay={0.1}>
          <div ref={cardRef} className="w-[300px] rounded-[28px] p-5"
            style={{ background: 'linear-gradient(160deg,#0a1f66 0%,#06122e 60%,#0b3d91 100%)', border: '1px solid rgba(0,229,160,0.45)' }}>
            <div className="flex items-center justify-between">
              <p className="text-[11px] font-black uppercase tracking-[0.2em]" style={{ color: MINT }}>UCL Wrapped 26/27</p>
              <p className="text-[10px] font-semibold text-white/50">Fantasy &amp; Friends</p>
            </div>
            <div className="mt-4 flex items-center gap-3">
              <Avatar name={nick(me)} url={data.me?.avatar_url} size={52} ring={MINT} />
              <div className="min-w-0">
                <p className="line-clamp-2 break-words text-[18px] font-black leading-tight">{nick(me)}</p>
                <p className="text-xs text-white/60">{data.tours.length} {plural(data.tours.length, ['тур', 'тура', 'туров'])} сыграно</p>
              </div>
            </div>
            <div className="mt-4 flex items-end justify-between">
              <p className="text-[84px] font-black leading-[0.85] tracking-tighter"><span className="text-[34px] opacity-60">#</span>{rank}</p>
              <p className="pb-1 text-right text-[26px] font-black leading-none">{fmt(me.total)}<span className="block text-xs font-semibold text-white/60">{pts(me.total)}</span></p>
            </div>
            <div className="mt-4 flex items-center gap-3 rounded-2xl p-3" style={{ background: 'rgba(255,255,255,0.07)' }}>
              <TitleBadge title={title} size={44} />
              <div className="min-w-0">
                <p className="truncate text-[14px] font-extrabold" style={{ color: RARITY[title.rarity].color }}>{title.name}</p>
                <p className="truncate text-[11px] text-white/60">{title.desc}</p>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3 rounded-2xl p-3" style={{ background: 'rgba(255,255,255,0.07)' }}>
              <LookalikePhoto id={lookalike.playerId} size={62} />
              <div className="min-w-0">
                <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-white/55">Ты как</p>
                <p className="text-[16px] font-black leading-tight">{lookalike.name}</p>
                <p className="mt-0.5 text-[10.5px] leading-snug text-white/70">{lookalike.short}</p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-3 gap-2 text-center">
              {[
                ['Лучший тур', fmt(me.best)],
                ['Капитаны', `+${fmt(me.cap_bonus)}`],
                ['Прогнозы', pct === null ? '—' : `${pct}%`],
              ].map(([label, value]) => (
                <div key={label} className="rounded-xl py-2" style={{ background: 'rgba(255,255,255,0.07)' }}>
                  <p className="text-[17px] font-black leading-none">{value}</p>
                  <p className="mt-1 text-[9px] font-bold uppercase tracking-wider text-white/55">{label}</p>
                </div>
              ))}
            </div>
          </div>
        </Reveal>
      </div>
      <div data-no-nav className="flex flex-col gap-2">
        <button type="button" onClick={share} disabled={busy}
          className="flex h-12 items-center justify-center gap-2 rounded-2xl text-[15px] font-extrabold text-black transition active:scale-[0.98] disabled:opacity-60"
          style={{ background: MINT }}>
          {typeof navigator !== 'undefined' && typeof navigator.canShare === 'function' ? <Share2 className="h-5 w-5" /> : <Download className="h-5 w-5" />}
          {busy ? 'Готовлю…' : 'Поделиться карточкой'}
        </button>
        <button type="button" onClick={onClose} className="h-11 rounded-2xl text-sm font-bold text-white/80 transition hover:bg-white/10">Закрыть</button>
        {note && <p className="text-center text-xs text-rose-300">{note}</p>}
      </div>
    </Frame>
  );
}

/* ───────────────────────── Сборка колоды ───────────────────────── */

export function buildSlides(data: WrappedData, onClose: () => void): StorySlide[] {
  const me = getMe(data);
  if (!me || me.per_tour.length === 0) return [];
  const titles = assignTitles(data.users);
  const myTitle = titles.get(me.user_id)!;
  const myLookalike = assignLookalikes(data.users).get(me.user_id)!;
  const { favorite, traitor, best_bench, unique_picks, captains } = data.my;
  const rank = lastRank(me);

  const slides: StorySlide[] = [
    { id: 'path', rarity: 'rare', render: () => <PathSlide data={data} me={me} /> },
    { id: 'place', rarity: rank === 1 ? 'legendary' : rank <= 3 ? 'epic' : 'rare', render: () => <FinalPlaceSlide data={data} me={me} /> },
    { id: 'bestworst', rarity: 'epic', render: () => <BestWorstSlide me={me} /> },
  ];
  if (captains.length > 0) slides.push({ id: 'captains', rarity: 'legendary', render: () => <CaptainsSlide data={data} me={me} /> });
  if (favorite || traitor) slides.push({ id: 'players', rarity: 'epic', render: () => <PlayersSlide data={data} /> });
  if (best_bench || (unique_picks && unique_picks.count > 0)) slides.push({ id: 'bench', rarity: 'rare', render: () => <BenchSlide data={data} me={me} /> });
  if (me.pred_answered > 0 || me.event_picked > 0) slides.push({ id: 'predictions', rarity: 'rare', render: () => <PredictionsSlide me={me} /> });
  slides.push({ id: 'titles', rarity: myTitle.rarity, render: () => <TitlesSlide data={data} me={me} titles={titles} /> });
  slides.push({ id: 'podium', rarity: 'epic', render: () => <PodiumSlide data={data} me={me} /> });
  slides.push({ id: 'interlude', rarity: 'epic', render: () => <InterludeSlide data={data} me={me} /> });
  slides.push({ id: 'finale', rarity: 'legendary', render: () => <FinaleSlide data={data} me={me} title={myTitle} lookalike={myLookalike} onClose={onClose} /> });
  return slides;
}
