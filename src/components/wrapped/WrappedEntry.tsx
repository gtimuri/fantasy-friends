'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, Gift, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { Medal, TitleIcon } from './icons';
import { YEAR_RECAP_ENABLED,YEAR_RECAP_HREF } from '@/lib/year-recap/config';
import { WRAPPED_ENABLED, WRAPPED_HREF } from '@/lib/wrapped/config';

const BANNER_HIDDEN_KEY = 'wrapped-ucl-26-banner-hidden';
const WELCOME_SEEN_KEY = 'wrapped-ucl-26-welcome-seen';

function readFlag(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === '1';
  } catch {
    return false;
  }
}

function writeFlag(key: string) {
  try {
    window.localStorage.setItem(key, '1');
  } catch {
    // приватный режим — просто покажем снова
  }
}

function useHasSession(): boolean {
  const [hasSession, setHasSession] = useState(false);
  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (active) setHasSession(Boolean(data.session));
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (active) setHasSession(Boolean(session));
    });
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);
  return hasSession;
}

/** Плашка сверху на главной и в разделах Лиги чемпионов. Можно скрыть крестиком. */
function WrappedBanner({ visible }: { visible: boolean }) {
  const [hidden, setHidden] = useState(true); // до чтения localStorage не мигаем
  const [hinted, setHinted] = useState(false); // короткая подсказка после закрытия крестиком

  useEffect(() => {
    // localStorage доступен только в браузере, поэтому читаем после монтирования
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHidden(readFlag(BANNER_HIDDEN_KEY));
  }, []);

  return (
    <AnimatePresence>
      {visible && !hidden && hinted && (
        <motion.p
          key="hint"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="relative z-20 mx-auto mb-4 w-full max-w-[1680px] px-3 text-center text-[13px] font-semibold text-white/70 sm:px-6 xl:px-10"
        >
          Итоги всегда можно найти в меню Лиги чемпионов: пункт «Wrapped»
        </motion.p>
      )}
      {visible && !hidden && !hinted && (
        <motion.div
          key="banner"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginBottom: 0 }}
          transition={{ duration: 0.35 }}
          className="relative z-20 mx-auto mb-4 w-full max-w-[1680px] px-3 sm:px-6 xl:px-10"
        >
          <div className="relative overflow-hidden rounded-3xl border border-emerald-300/30 bg-[linear-gradient(110deg,#050a1f_0%,#0a1f66_60%,#0b3d91_100%)] shadow-[0_12px_40px_rgba(10,31,102,0.45)]">
            <div className="pointer-events-none absolute -right-10 -top-16 h-56 w-56 rounded-full bg-[#00e5a0]/20 blur-3xl" />
            <Link href={WRAPPED_HREF} className="relative flex items-center gap-3 p-3.5 pr-11 sm:gap-4 sm:p-5 sm:pr-14">
              <div className="hidden shrink-0 -space-x-3 sm:flex">
                <TitleIcon id="iron-leader" rarity="legendary" size={46} />
                <TitleIcon id="oracle" rarity="epic" size={46} />
              </div>
              <div className="shrink-0 sm:hidden">
                <TitleIcon id="iron-leader" rarity="legendary" size={44} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="whitespace-nowrap text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#00e5a0] sm:text-[11px] sm:tracking-[0.22em]">UCL Wrapped</p>
                <p className="line-clamp-2 text-[15px] font-black leading-tight text-white sm:text-[19px]">Итоги первой половины сезона готовы</p>
                <p className="hidden truncate text-[13px] text-white/65 sm:block">Открой пак: твой путь, титул среди друзей и карточки, которыми можно поделиться</p>
              </div>
              <span className="flex h-9 w-9 shrink-0 items-center justify-center gap-1 rounded-full bg-[#00e5a0] text-sm font-extrabold text-black sm:h-auto sm:w-auto sm:rounded-2xl sm:px-5 sm:py-2">
                <span className="hidden sm:inline">Смотреть</span> <ChevronRight className="h-5 w-5 sm:h-4 sm:w-4" />
              </span>
            </Link>
            <button
              type="button"
              aria-label="Скрыть"
              onClick={() => {
                writeFlag(BANNER_HIDDEN_KEY);
                setHinted(true);
                window.setTimeout(() => setHidden(true), 4000);
              }}
              className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full text-white/55 transition hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** Одноразовое окошко при первом заходе в Лигу чемпионов. */
function WrappedWelcome({ eligible }: { eligible: boolean }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!eligible || readFlag(WELCOME_SEEN_KEY)) return;
    const timer = window.setTimeout(() => setOpen(true), 900);
    return () => window.clearTimeout(timer);
  }, [eligible]);

  const close = () => {
    writeFlag(WELCOME_SEEN_KEY);
    setOpen(false);
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] flex items-end justify-center bg-black/70 p-4 sm:items-center"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={close}
        >
          <motion.div
            role="dialog"
            aria-label="Итоги Лиги чемпионов"
            onClick={(e) => e.stopPropagation()}
            initial={{ opacity: 0, y: 40, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30 }}
            transition={{ type: 'spring', damping: 24, stiffness: 260 }}
            className="relative w-full max-w-sm overflow-hidden rounded-[28px] border border-emerald-300/30 bg-[linear-gradient(165deg,#050a1f_0%,#0a1f66_70%,#0b3d91_100%)] p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-white shadow-2xl"
          >
            <div className="pointer-events-none absolute -right-16 -top-20 h-60 w-60 rounded-full bg-[#00e5a0]/25 blur-3xl" />
            <div className="relative">
              <div className="flex items-end gap-1">
                <Medal place={2} size={46} />
                <Medal place={1} size={62} />
                <Medal place={3} size={46} />
              </div>
              <p className="mt-4 text-[11px] font-extrabold uppercase tracking-[0.22em] text-[#00e5a0]">UCL Wrapped</p>
              <h2 className="mt-1 text-[26px] font-black leading-[1.1]">Твои итоги Лиги чемпионов готовы</h2>
              <p className="mt-2 text-[14px] leading-snug text-white/75">
                Первая половина сезона позади. Открой пак с карточками: твой путь по таблице, лучшие и худшие туры, титул среди друзей. Карточку можно отправить в чат.
              </p>
              <Link
                href={WRAPPED_HREF}
                onClick={close}
                className="mt-5 flex h-12 items-center justify-center gap-1 rounded-2xl bg-[#00e5a0] text-[15px] font-extrabold text-black transition active:scale-[0.98]"
              >
                Открыть пак <ChevronRight className="h-5 w-5" />
              </Link>
              <button type="button" onClick={close} className="mt-1 h-11 w-full rounded-2xl text-sm font-bold text-white/70 transition hover:bg-white/10">
                Позже
              </button>
              <p className="mt-1 text-center text-[12px] text-white/45">Итоги всегда доступны в меню: пункт «Wrapped»</p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export default function WrappedEntry({ tournamentHub = false }: { tournamentHub?: boolean }) {
  const pathname = usePathname() ?? '';
  const hasSession = useHasSession();

  if (!WRAPPED_ENABLED && !YEAR_RECAP_ENABLED) return null;

  const isUcl = pathname === '/ucl' || pathname.startsWith('/ucl/');
  const isWrappedPage = pathname.startsWith(WRAPPED_HREF);
  if (pathname === '/main') {
    if (!tournamentHub) return null;
    return hasSession ? (
      <>
      {YEAR_RECAP_ENABLED && <Link href={YEAR_RECAP_HREF} className="tournament-wrapped">
        <Gift aria-hidden="true" />
        <span><strong>АПЛ · Твои итоги 2026</strong><small>Открой пак с персональной статистикой и тренерским двойником</small></span>
        <span>Открыть →</span>
      </Link>}
      {WRAPPED_ENABLED && <Link href={WRAPPED_HREF} className="tournament-wrapped">
        <Gift aria-hidden="true" />
        <span>
          <strong>UCL Wrapped: итоги первой половины сезона готовы</strong>
          <small>Твои достижения и карточки сезона</small>
        </span>
        <span>Смотреть →</span>
      </Link>}
      </>
    ) : null;
  }

  return (
    <>
      <WrappedBanner visible={WRAPPED_ENABLED && hasSession && !isWrappedPage && isUcl} />
      <WrappedWelcome eligible={WRAPPED_ENABLED && hasSession && isUcl && !isWrappedPage} />
    </>
  );
}
