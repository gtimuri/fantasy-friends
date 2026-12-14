'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';
import PackScene, { SparkBurst } from './Pack';
import { RARITY, type Rarity } from '@/lib/wrapped/derive';

export interface StorySlide {
  id: string;
  rarity: Rarity;
  render: () => ReactNode;
}

interface StoriesProps {
  slides: StorySlide[];
  nickname: string;
  onClose: () => void;
}

/** Логический размер карточки: внутри всё верстается под него, а потом масштабируется под экран. */
export const CARD_W = 380;
export const CARD_H = 760;

const CARD_RARITY_LABEL: Record<Rarity, string> = {
  legendary: 'Легендарная',
  epic: 'Эпическая',
  rare: 'Редкая',
  common: 'Обычная',
};

const TAP_MAX_MS = 250;
const SWIPE_MIN_PX = 50;

interface Nav {
  index: number;
  dir: 1 | -1;
  first: boolean;
}

interface Custom {
  dir: 1 | -1;
  first: boolean;
}

const cardVariants = {
  enter: ({ dir, first }: Custom) =>
    first
      ? { scale: 0.35, y: 180, rotate: 8, opacity: 0 }
      : dir > 0
        ? { scale: 0.9, y: 50, x: 0, rotate: 0, opacity: 0 }
        : { x: -420, y: 0, rotate: -10, scale: 1, opacity: 0 },
  center: { x: 0, y: 0, scale: 1, rotate: 0, opacity: 1, zIndex: 2 },
  exit: ({ dir }: Custom) => ({ x: dir > 0 ? -440 : 440, rotate: dir > 0 ? -12 : 12, opacity: 0, zIndex: 5 }),
};

/**
 * Колода карточек: сначала открывается пак, затем карточки листаются тапом,
 * свайпом или стрелками. Каждая карточка вылетает «из колоды» со вспышкой цвета её редкости.
 */
export default function Stories({ slides, nickname, onClose }: StoriesProps) {
  const [opened, setOpened] = useState(false);
  const [nav, setNav] = useState<Nav>({ index: 0, dir: 1, first: true });
  const [scale, setScale] = useState<number | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const press = useRef({ x: 0, y: 0, t: 0, active: false });
  const total = slides.length;
  const current = slides[nav.index];
  const color = RARITY[current.rarity].color;

  const go = useCallback(
    (delta: 1 | -1) => {
      setNav((n) => {
        const next = Math.min(Math.max(n.index + delta, 0), total - 1);
        return next === n.index ? n : { index: next, dir: delta, first: false };
      });
    },
    [total],
  );

  useEffect(() => {
    if (!opened) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [opened, go, onClose]);

  // Подгоняем размер карточки под доступное место
  useEffect(() => {
    const el = stageRef.current;
    if (!el || !opened) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w && h) setScale(Math.min(w / CARD_W, h / CARD_H, 1.15));
    };
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [opened]);

  const isNoNav = (target: EventTarget | null) =>
    target instanceof Element && target.closest('[data-no-nav]') !== null;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isNoNav(e.target)) return;
    press.current = { x: e.clientX, y: e.clientY, t: Date.now(), active: true };
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!press.current.active || isNoNav(e.target)) return;
    press.current.active = false;
    const dx = e.clientX - press.current.x;
    const dy = e.clientY - press.current.y;
    if (Math.abs(dx) >= SWIPE_MIN_PX && Math.abs(dx) > Math.abs(dy)) {
      go(dx < 0 ? 1 : -1);
      return;
    }
    if (Date.now() - press.current.t > TAP_MAX_MS) return;
    const rect = e.currentTarget.getBoundingClientRect();
    go(e.clientX - rect.left < rect.width * 0.3 ? -1 : 1);
  };

  const closeButton = (
    <button
      type="button"
      data-no-nav
      aria-label="Закрыть"
      onClick={onClose}
      className="absolute right-3 z-40 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white/90 transition hover:bg-black/55"
      style={{ top: 'calc(env(safe-area-inset-top) + 8px)' }}
    >
      <X className="h-5 w-5" />
    </button>
  );

  if (!opened) {
    return (
      <div className="relative h-full w-full select-none bg-black">
        <PackScene nickname={nickname} onOpened={() => setOpened(true)} />
        {closeButton}
      </div>
    );
  }

  const remaining = total - nav.index - 1;
  const cw = CARD_W * (scale ?? 1);
  const ch = CARD_H * (scale ?? 1);

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden"
      style={{ background: 'radial-gradient(circle at 50% 40%, #0e2a6e 0%, #060d26 55%, #02040a 100%)', touchAction: 'manipulation' }}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => { press.current.active = false; }}
    >
      {/* Индикатор: сколько карточек открыто */}
      <div className="pointer-events-none absolute left-4 right-16 z-30 flex gap-1.5" style={{ top: 'calc(env(safe-area-inset-top) + 24px)' }}>
        {slides.map((slide, i) => (
          <div key={slide.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/20">
            <div className="h-full w-full origin-left rounded-full transition-all duration-300"
              style={{ background: i === nav.index ? color : '#fff', transform: `scaleX(${i <= nav.index ? 1 : 0})` }} />
          </div>
        ))}
      </div>
      {closeButton}

      <div
        ref={stageRef}
        className="absolute left-4 right-4"
        style={{ top: 'calc(env(safe-area-inset-top) + 56px)', bottom: 'calc(env(safe-area-inset-bottom) + 60px)' }}
      >
        {scale !== null && (
          <div className="absolute inset-0 flex items-center justify-center">
            {/* карточки, оставшиеся в колоде */}
            {[2, 1].map((depth) =>
              remaining >= depth ? (
                <div key={depth} className="absolute rounded-[28px] border border-white/20"
                  style={{
                    width: cw, height: ch,
                    background: 'linear-gradient(160deg,#143aa6 0%,#07123a 100%)',
                    transform: `translateY(${depth === 1 ? 24 : 42}px) scale(${depth === 1 ? 0.97 : 0.94}) rotate(${depth === 1 ? -2 : 2.4}deg)`,
                    opacity: depth === 1 ? 0.95 : 0.75,
                    boxShadow: '0 12px 30px rgba(0,0,0,0.45)',
                  }}>
                  <div className="absolute inset-0 flex items-center justify-center opacity-25">
                    <div className="h-24 w-24 rotate-45 rounded-2xl border-2 border-white/60" />
                  </div>
                </div>
              ) : null,
            )}

            <AnimatePresence initial={false} custom={{ dir: nav.dir, first: nav.first }}>
              <motion.div
                key={current.id}
                custom={{ dir: nav.dir, first: nav.first }}
                variants={cardVariants}
                initial="enter"
                animate="center"
                exit="exit"
                transition={nav.first ? { type: 'spring', damping: 16, stiffness: 150 } : { type: 'spring', damping: 24, stiffness: 240 }}
                className="absolute overflow-hidden rounded-[28px]"
                style={{
                  width: cw, height: ch,
                  boxShadow: `0 0 0 2px ${color}, 0 0 46px ${color}66, 0 26px 60px rgba(0,0,0,0.6)`,
                }}
              >
                <div style={{ width: CARD_W, height: CARD_H, transform: `scale(${scale})`, transformOrigin: 'top left' }}>
                  {current.render()}
                </div>

                {/* шапка карточки */}
                <div className="pointer-events-none absolute inset-x-0 top-0 z-20 flex items-center justify-between px-5 pt-3.5" style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: CARD_W }}>
                  <span className="text-[10px] font-extrabold uppercase tracking-[0.2em] text-white/65">
                    Карточка {nav.index + 1} / {total}
                  </span>
                  <span className="flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider"
                    style={{ color, background: `${color}26`, border: `1px solid ${color}88` }}>
                    <span className="h-1.5 w-1.5 rotate-45" style={{ background: color }} />
                    {CARD_RARITY_LABEL[current.rarity]}
                  </span>
                </div>

                {/* фольговый блик */}
                <motion.div
                  className="pointer-events-none absolute inset-y-0 z-20 w-1/2"
                  style={{ background: 'linear-gradient(105deg, transparent 25%, rgba(255,255,255,0.16) 50%, transparent 75%)' }}
                  initial={{ x: '-130%' }}
                  animate={{ x: '280%' }}
                  transition={{ duration: 2.2, delay: 0.6, repeat: Infinity, repeatDelay: 3.2, ease: 'easeInOut' }}
                />

                {/* вспышка цвета редкости при появлении */}
                <motion.div
                  className="pointer-events-none absolute inset-0 z-30"
                  style={{ background: `radial-gradient(circle at 50% 40%, ${color}, transparent 72%)` }}
                  initial={{ opacity: current.rarity === 'legendary' ? 0.95 : 0.7 }}
                  animate={{ opacity: 0 }}
                  transition={{ duration: 0.9, ease: 'easeOut' }}
                />
              </motion.div>
            </AnimatePresence>

            {/* искры для редких карточек */}
            {(current.rarity === 'legendary' || current.rarity === 'epic') && (
              <div key={`fx-${current.id}-${nav.index}`} className="pointer-events-none absolute inset-0 z-10">
                <SparkBurst count={current.rarity === 'legendary' ? 30 : 16} radius={current.rarity === 'legendary' ? 210 : 160}
                  colors={current.rarity === 'legendary' ? ['#ffc53d', '#fff2b8', '#ffffff', '#ff9f1a'] : ['#b86bff', '#e3c2ff', '#ffffff']} />
              </div>
            )}
          </div>
        )}
      </div>

      <AnimatePresence>
        {nav.index === 0 && (
          <motion.p key="hint" className="pointer-events-none absolute inset-x-0 z-30 text-center text-[12px] font-semibold text-white/55"
            style={{ bottom: 'calc(env(safe-area-inset-bottom) + 12px)' }}
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ delay: 1 }}>
            Нажми справа или свайпни — следующая карточка
          </motion.p>
        )}
      </AnimatePresence>
    </div>
  );
}
