'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const MINT = '#00e5a0';
const PACK_W = 220;
const PACK_H = 340;
/** Линия разрыва (доля высоты пака). */
const CUT = 0.15;
const TEETH = 11;

/** Детерминированный «рандом» — без Math.random в рендере. */
const rnd = (i: number, k: number) => {
  const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/** Зубчатая линия разрыва в процентах: [x%, y%]. */
function zigzag(): Array<[number, number]> {
  const pts: Array<[number, number]> = [];
  for (let i = 0; i <= TEETH * 2; i++) {
    pts.push([(i / (TEETH * 2)) * 100, CUT * 100 + (i % 2 === 0 ? -1.1 : 1.1)]);
  }
  return pts;
}
const fmtPts = (pts: Array<[number, number]>) => pts.map(([x, y]) => `${x}% ${y}%`).join(', ');
const CAP_CLIP = `polygon(0% 0%, 100% 0%, ${fmtPts([...zigzag()].reverse())})`;
const BODY_CLIP = `polygon(${fmtPts(zigzag())}, 100% 100%, 0% 100%)`;

/** Контур пака с «обжатыми» зубчатыми краями сверху и снизу. */
function packPath(): string {
  const step = PACK_W / (TEETH * 2);
  let top = `M0 7`;
  for (let i = 1; i <= TEETH * 2; i++) top += ` L${(i * step).toFixed(1)} ${i % 2 === 0 ? 7 : 0}`;
  let bottom = ` L${PACK_W} ${PACK_H - 7}`;
  for (let i = TEETH * 2 - 1; i >= 0; i--) bottom += ` L${(i * step).toFixed(1)} ${i % 2 === 0 ? PACK_H - 7 : PACK_H}`;
  return `${top}${bottom} Z`;
}

function sparkle(cx: number, cy: number, r: number): string {
  const k = r * 0.28;
  return `M${cx} ${cy - r} Q${cx + k} ${cy - k} ${cx + r} ${cy} Q${cx + k} ${cy + k} ${cx} ${cy + r} Q${cx - k} ${cy + k} ${cx - r} ${cy} Q${cx - k} ${cy - k} ${cx} ${cy - r} Z`;
}

function PackArt({ nickname }: { nickname: string }) {
  const name = nickname.length > 18 ? `${nickname.slice(0, 17)}…` : nickname;
  return (
    <svg viewBox={`0 0 ${PACK_W} ${PACK_H}`} className="absolute inset-0 h-full w-full" aria-hidden="true">
      <defs>
        <linearGradient id="pk-foil" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#0b2a8a" />
          <stop offset=".38" stopColor="#2f6bff" />
          <stop offset=".62" stopColor="#0b3d91" />
          <stop offset="1" stopColor="#050a1f" />
        </linearGradient>
        <radialGradient id="pk-glow" cx=".5" cy=".5" r=".5">
          <stop offset="0" stopColor={MINT} stopOpacity=".75" />
          <stop offset="1" stopColor={MINT} stopOpacity="0" />
        </radialGradient>
        <clipPath id="pk-shape"><path d={packPath()} /></clipPath>
      </defs>
      <path d={packPath()} fill="url(#pk-foil)" />
      <g clipPath="url(#pk-shape)">
        <polygon points="-30,150 70,0 110,0 10,190" fill="#fff" opacity=".07" />
        <polygon points="40,340 180,60 215,60 75,340" fill="#fff" opacity=".06" />
        <polygon points="150,340 230,170 240,170 190,340" fill="#fff" opacity=".05" />
        <circle cx="110" cy="140" r="86" fill="url(#pk-glow)" />
        {[16, 21].map((y) => <line key={y} x1="0" x2={PACK_W} y1={y} y2={y} stroke="#fff" strokeOpacity=".14" />)}
        {[PACK_H - 21, PACK_H - 16].map((y) => <line key={y} x1="0" x2={PACK_W} y1={y} y2={y} stroke="#fff" strokeOpacity=".14" />)}
        <line x1="0" x2={PACK_W} y1={PACK_H * CUT} y2={PACK_H * CUT} stroke="#fff" strokeOpacity=".4" strokeDasharray="4 4" />
        <text x="110" y="37" textAnchor="middle" fontSize="8.5" fontWeight="800" letterSpacing="3" fill={MINT} fontFamily="system-ui, Arial, sans-serif">FANTASY &amp; FRIENDS</text>
        <circle cx="110" cy="138" r="48" fill="none" stroke={MINT} strokeOpacity=".55" strokeWidth="1.5" />
        <circle cx="110" cy="138" r="40" fill="none" stroke="#fff" strokeOpacity=".2" strokeWidth="1" />
        <path d={sparkle(110, 138, 36)} fill="#fff" />
        <path d={sparkle(110, 138, 36)} fill={MINT} opacity=".35" />
        <path d={sparkle(152, 98, 9)} fill="#fff" opacity=".9" />
        <path d={sparkle(66, 178, 6)} fill="#fff" opacity=".8" />
        <text x="110" y="236" textAnchor="middle" fontSize="46" fontWeight="900" letterSpacing="-1" fill="#fff" fontFamily="system-ui, Arial, sans-serif">UCL</text>
        <text x="110" y="259" textAnchor="middle" fontSize="21" fontWeight="800" letterSpacing="3.5" fill={MINT} fontFamily="system-ui, Arial, sans-serif">WRAPPED</text>
        <text x="110" y="279" textAnchor="middle" fontSize="8.5" fontWeight="700" letterSpacing="1.4" fill="#fff" fillOpacity=".75" fontFamily="system-ui, Arial, sans-serif">ПЕРВАЯ ПОЛОВИНА · 26/27</text>
        <rect x="40" y="291" width="140" height="21" rx="10.5" fill="#fff" fillOpacity=".14" />
        <text x="110" y="305.5" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" fontFamily="system-ui, Arial, sans-serif">{name}</text>
      </g>
      <path d={packPath()} fill="none" stroke="#fff" strokeOpacity=".4" strokeWidth="1.5" />
    </svg>
  );
}

/** Полоса «фольгового блика», бегущая по паку. */
function Shine() {
  return (
    <motion.div
      className="pointer-events-none absolute inset-y-0 w-1/2"
      style={{ background: 'linear-gradient(105deg, transparent 20%, rgba(255,255,255,0.38) 50%, transparent 80%)', mixBlendMode: 'overlay' }}
      initial={{ x: '-120%' }}
      animate={{ x: '260%' }}
      transition={{ duration: 1.8, repeat: Infinity, repeatDelay: 1.6, ease: 'easeInOut' }}
    />
  );
}

/** Взрыв искр из центра. Используется и при открытии пака, и при показе редких карточек. */
export function SparkBurst({ count = 26, radius = 170, colors = [MINT, '#ffffff', '#ffc53d', '#4cb3ff'] }: {
  count?: number; radius?: number; colors?: string[];
}) {
  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 h-0 w-0" aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const angle = rnd(i, 1) * Math.PI * 2;
        const dist = radius * (0.4 + rnd(i, 2) * 0.8);
        const size = 4 + rnd(i, 3) * 6;
        const color = colors[i % colors.length];
        return (
          <motion.span
            key={i}
            className="absolute rounded-[2px]"
            style={{ width: size, height: size, left: -size / 2, top: -size / 2, background: color, boxShadow: `0 0 10px ${color}` }}
            initial={{ x: 0, y: 0, opacity: 1, scale: 1, rotate: 0 }}
            animate={{ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, opacity: 0, scale: 0.2, rotate: rnd(i, 5) * 360 }}
            transition={{ duration: 1.1, delay: rnd(i, 4) * 0.12, ease: [0.16, 1, 0.3, 1] }}
          />
        );
      })}
    </div>
  );
}

type Stage = 'idle' | 'shake' | 'tear' | 'burst';

interface PackSceneProps {
  nickname: string;
  /** Пак открыт, можно показывать карточки. */
  onOpened: () => void;
}

/** Сцена открытия пака: нажми → пак трясётся → верх отрывается → вспышка и карточки. */
export default function PackScene({ nickname, onOpened }: PackSceneProps) {
  const [stage, setStage] = useState<Stage>('idle');
  const reduceMotion = useReducedMotion();
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const pending = timers.current;
    return () => pending.forEach((id) => window.clearTimeout(id));
  }, []);

  const later = (fn: () => void, ms: number) => {
    timers.current.push(window.setTimeout(fn, ms));
  };

  const open = () => {
    if (stage !== 'idle') return;
    if (reduceMotion) {
      onOpened();
      return;
    }
    try {
      navigator.vibrate?.([25, 40, 70]);
    } catch {
      // вибрация поддерживается не везде
    }
    setStage('shake');
    later(() => setStage('tear'), 750);
    later(() => setStage('burst'), 1250);
    later(onOpened, 2150);
  };

  const groupVariants = {
    idle: { y: [0, -9, 0], rotate: 0, scale: 1, opacity: 1, transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' as const } },
    shake: { y: 0, rotate: [0, -4, 4, -5, 5, -3, 3, 0], scale: 1.05, opacity: 1, transition: { duration: 0.75 } },
    tear: { y: 0, rotate: 0, scale: 1.08, opacity: 1, transition: { duration: 0.3 } },
    burst: { y: 70, rotate: 0, scale: 1.25, opacity: 0, transition: { duration: 0.85, ease: 'easeIn' as const } },
  };
  const capVariants = {
    idle: { x: 0, y: 0, rotate: 0, opacity: 1 },
    shake: { x: 0, y: 0, rotate: 0, opacity: 1 },
    tear: { x: -80, y: -130, rotate: -38, opacity: 0, transition: { duration: 0.65, ease: 'easeOut' as const } },
    burst: { x: -80, y: -130, rotate: -38, opacity: 0 },
  };

  return (
    <div className="relative flex h-full w-full flex-col items-center overflow-hidden text-white"
      style={{ background: 'radial-gradient(circle at 50% 42%, #123a9c 0%, #07123a 48%, #02040a 100%)' }}>
      {/* вращающиеся лучи за паком */}
      <motion.div
        className="pointer-events-none absolute left-1/2 top-[44%] h-[160vmax] w-[160vmax] -translate-x-1/2 -translate-y-1/2 opacity-30"
        style={{ background: 'repeating-conic-gradient(from 0deg, rgba(120,170,255,0) 0deg 12deg, rgba(120,170,255,0.5) 12deg 15deg)', maskImage: 'radial-gradient(circle, #000 0%, transparent 38%)', WebkitMaskImage: 'radial-gradient(circle, #000 0%, transparent 38%)' }}
        animate={{ rotate: 360 }}
        transition={{ duration: 80, repeat: Infinity, ease: 'linear' }}
      />
      {/* пылинки */}
      {Array.from({ length: 16 }, (_, i) => (
        <motion.span key={i} className="pointer-events-none absolute rounded-full bg-white"
          style={{ left: `${rnd(i, 7) * 100}%`, bottom: -10, width: 2 + rnd(i, 8) * 3, height: 2 + rnd(i, 8) * 3, opacity: 0.35 }}
          animate={{ y: [0, -900], opacity: [0, 0.5, 0] }}
          transition={{ duration: 7 + rnd(i, 9) * 6, repeat: Infinity, delay: rnd(i, 10) * 6, ease: 'linear' }} />
      ))}

      <p className="relative z-10 text-[12px] font-extrabold uppercase tracking-[0.24em]"
        style={{ color: MINT, paddingTop: 'calc(env(safe-area-inset-top) + 64px)' }}>
        Первая половина сезона
      </p>

      <div className="relative z-10 flex flex-1 items-center justify-center">
        <div className="relative" style={{ width: 'min(60vw, 240px)', aspectRatio: `${PACK_W} / ${PACK_H}` }}>
          {stage === 'burst' && (
            <>
              <motion.div className="pointer-events-none absolute left-1/2 top-1/2 h-[140vmax] w-[140vmax] -translate-x-1/2 -translate-y-1/2 rounded-full"
                style={{ background: 'radial-gradient(circle, #fff 0%, rgba(255,255,255,0.85) 12%, rgba(0,229,160,0.35) 30%, transparent 55%)' }}
                initial={{ scale: 0, opacity: 1 }} animate={{ scale: 1, opacity: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }} />
              <SparkBurst count={34} radius={190} />
            </>
          )}
          <motion.button
            type="button"
            onClick={open}
            aria-label="Открыть пак"
            className="absolute inset-0 cursor-pointer"
            style={{ filter: 'drop-shadow(0 22px 40px rgba(0,0,0,0.55)) drop-shadow(0 0 40px rgba(47,107,255,0.45))' }}
            variants={groupVariants}
            animate={stage}
            whileHover={stage === 'idle' ? { scale: 1.03 } : undefined}
          >
            <motion.div className="absolute inset-0" style={{ clipPath: BODY_CLIP }} animate={stage} variants={{ idle: { y: 0 }, shake: { y: 0 }, tear: { y: 5 }, burst: { y: 5 } }}>
              <PackArt nickname={nickname} />
              <Shine />
            </motion.div>
            <motion.div className="absolute inset-0" style={{ clipPath: CAP_CLIP, transformOrigin: '0% 15%' }} variants={capVariants} animate={stage}>
              <PackArt nickname={nickname} />
              <Shine />
            </motion.div>
          </motion.button>
        </div>
      </div>

      <div className="relative z-10 flex flex-col items-center gap-2" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + 28px)' }}>
        <motion.p
          className="text-[17px] font-extrabold"
          animate={stage === 'idle' ? { opacity: [0.55, 1, 0.55] } : { opacity: 0 }}
          transition={stage === 'idle' ? { duration: 1.8, repeat: Infinity } : { duration: 0.2 }}
        >
          Нажми на пак, чтобы открыть
        </motion.p>
        <button type="button" data-no-nav onClick={onOpened}
          className={`h-9 rounded-xl px-4 text-xs font-bold text-white/55 transition hover:text-white ${stage === 'idle' ? '' : 'invisible'}`}>
          Пропустить анимацию
        </button>
      </div>
    </div>
  );
}
