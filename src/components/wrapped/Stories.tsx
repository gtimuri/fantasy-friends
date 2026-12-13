'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { X } from 'lucide-react';

export interface StorySlide {
  id: string;
  /** Длительность показа, мс. 0 — слайд не листается сам (финальный). */
  duration: number;
  render: () => ReactNode;
}

interface StoriesProps {
  slides: StorySlide[];
  onClose: () => void;
}

const TAP_MAX_MS = 220;

/**
 * Полноэкранные «сторис»: тап справа — дальше, слева — назад,
 * удержание — пауза, стрелки и Esc на клавиатуре.
 * Элементы с атрибутом data-no-nav (кнопки на слайдах) тапы не перехватываются.
 */
export default function Stories({ slides, onClose }: StoriesProps) {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const pressStart = useRef(0);
  const total = slides.length;
  const current = slides[index];

  const next = useCallback(() => setIndex((i) => Math.min(i + 1, total - 1)), [total]);
  const prev = useCallback(() => setIndex((i) => Math.max(i - 1, 0)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === ' ') next();
      else if (e.key === 'ArrowLeft') prev();
      else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [next, prev, onClose]);

  // Автопауза, когда вкладка скрыта (телефон в кармане) — иначе сторис «пролистаются» сами.
  useEffect(() => {
    const onVisibility = () => setPaused(document.hidden);
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const isNoNav = (target: EventTarget | null) =>
    target instanceof Element && target.closest('[data-no-nav]') !== null;

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isNoNav(e.target)) return;
    pressStart.current = Date.now();
    setPaused(true);
  };

  const onPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (isNoNav(e.target)) return;
    setPaused(false);
    if (Date.now() - pressStart.current > TAP_MAX_MS) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    if (x < rect.width * 0.3) prev();
    else next();
  };

  return (
    <div
      className="relative h-full w-full select-none overflow-hidden bg-black"
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerLeave={() => setPaused(false)}
      onPointerCancel={() => setPaused(false)}
      style={{ touchAction: 'manipulation' }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={current.id}
          className="absolute inset-0"
          initial={{ opacity: 0, scale: 1.03 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
        >
          {current.render()}
        </motion.div>
      </AnimatePresence>

      {/* Полоски прогресса */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 z-30 flex gap-1.5 px-4"
        style={{ paddingTop: 'calc(env(safe-area-inset-top) + 12px)' }}
      >
        {slides.map((slide, i) => (
          <div key={slide.id} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
            {i < index || (i === index && current.duration === 0) ? (
              <div className="h-full w-full bg-white" />
            ) : i === index ? (
              <div
                key={`${slide.id}-bar`}
                className="h-full w-full origin-left bg-white"
                style={{
                  animation: `wrapped-fill ${current.duration}ms linear forwards`,
                  animationPlayState: paused ? 'paused' : 'running',
                }}
                onAnimationEnd={next}
              />
            ) : null}
          </div>
        ))}
      </div>

      <button
        type="button"
        data-no-nav
        aria-label="Закрыть"
        onClick={onClose}
        className="absolute right-3 z-40 flex h-10 w-10 items-center justify-center rounded-full bg-black/35 text-white/90 transition hover:bg-black/55"
        style={{ top: 'calc(env(safe-area-inset-top) + 24px)' }}
      >
        <X className="h-5 w-5" />
      </button>

      <style>{`@keyframes wrapped-fill { from { transform: scaleX(0); } to { transform: scaleX(1); } }`}</style>
    </div>
  );
}
