'use client';

import { supabase } from '@/lib/supabase';
import { WRAPPED_ENABLED, WRAPPED_HREF } from '@/lib/wrapped/config';
import { useWrappedUnseen } from '@/lib/wrapped/seen';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect, useRef, useState, Suspense } from 'react';


type LeagueKey = 'epl' | 'ucl';
type SectionKey = 'squad' | 'predictions' | 'rounds' | 'matches' | 'leagues' | 'wrapped';

const ICON_ROOT = '/icons/navigation';

const COMPETITIONS: Record<LeagueKey, {
  label: string;
  mobileLabel: string;
  icon: string;
  accent: string;
}> = {
  epl: {
    label: 'АПЛ 26/27',
    mobileLabel: 'АПЛ 26/27',
    icon: `${ICON_ROOT}/competition-epl.png`,
    accent: '#00e676',
  },
  ucl: {
    label: 'Лига чемпионов 26/27',
    mobileLabel: 'ЛЧ 26/27',
    icon: `${ICON_ROOT}/competition-ucl.png`,
    accent: '#1597ff',
  },
};

const COMPETITION_LINKS: Array<{
  section: SectionKey | 'leagues';
  name: string;
  icon: string;
}> = [
  { section: 'squad', name: 'Состав', icon: `${ICON_ROOT}/nav-squad.svg` },
  { section: 'predictions', name: 'Предикты', icon: `${ICON_ROOT}/nav-predictions.svg` },
  { section: 'rounds', name: 'Итоги', icon: `${ICON_ROOT}/nav-results.svg` },
  { section: 'matches', name: 'Матчи', icon: `${ICON_ROOT}/nav-matches.png` },
  { section: 'leagues', name: 'Лиги', icon: `${ICON_ROOT}/nav-leagues.svg` },
];

const WRAPPED_LINK: (typeof COMPETITION_LINKS)[number] = {
  section: 'wrapped',
  name: 'Wrapped',
  icon: `${ICON_ROOT}/nav-wrapped.svg`,
};

function LockedIcon({
  src,
  className = 'h-5 w-5',
}: {
  src: string;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-block shrink-0 bg-current ${className}`}
      style={{
        WebkitMaskImage: `url("${src}")`,
        maskImage: `url("${src}")`,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
        WebkitMaskPosition: 'center',
        maskPosition: 'center',
        WebkitMaskSize: 'contain',
        maskSize: 'contain',
      }}
    />
  );
}

function Brand() {
  return (
    <Link
      href="/main"
      className="group flex shrink-0 items-center gap-2 rounded-xl px-1.5 py-1 text-white transition hover:bg-white/[0.035]"
      aria-label="Fantasy & Friends — на главную"
    >
      <img src="/logo.png" alt="" className="h-9 w-9 object-contain" />
      <div className="hidden min-w-0 xl:block">
        <div className="whitespace-nowrap text-[13px] font-black tracking-tight text-white">
          Fantasy <span className="font-light text-[#00e676]">&</span> Friends
        </div>
        <div className="mt-[-1px] text-[7px] font-black uppercase tracking-[0.18em] text-zinc-500">
          Fantasy Football
        </div>
      </div>
    </Link>
  );
}

function MobileBrand() {
  return (
    <Link
      href="/main"
      className="flex shrink-0 items-center gap-1.5 rounded-lg px-1 py-1 text-white"
      aria-label="Fantasy & Friends — на главную"
    >
      <img src="/logo.png" alt="" className="h-8 w-8 object-contain" />
      <span className="hidden text-[13px] font-black tracking-tight min-[380px]:inline">F&F</span>
    </Link>
  );
}

function ProfileAvatar({
  avatarUrl,
  nickname,
  accent,
}: {
  avatarUrl: string | null;
  nickname: string | null;
  accent: string;
}) {
  return (
    <span
      className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-full border bg-[#111827] text-[11px] font-black"
      style={{ borderColor: `${accent}66`, color: accent }}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        nickname?.slice(0, 1).toUpperCase() || 'П'
      )}
    </span>
  );
}

function Selector({
  league,
  dropdownOpen,
  setDropdownOpen,
  currentSection,
  compact = false,
  selectorRef,
}: {
  league: LeagueKey;
  dropdownOpen: boolean;
  setDropdownOpen: (open: boolean) => void;
  currentSection: SectionKey;
  compact?: boolean;
  selectorRef: React.RefObject<HTMLDivElement | null>;
}) {
  const competition = COMPETITIONS[league];

  const switchHref = (target: LeagueKey) => {
    if (currentSection === 'leagues') {
      return `/leagues?league=${target}`;
    }

    const section: Exclude<SectionKey, 'leagues'> =
      currentSection === 'squad' ||
      currentSection === 'predictions' ||
      currentSection === 'rounds' ||
      currentSection === 'matches'
        ? currentSection
        : 'squad';

    return `/${target}/${section}`;
  };

  return (
    <div ref={selectorRef} className="relative min-w-0">
      <button
        type="button"
        onClick={() => setDropdownOpen(!dropdownOpen)}
        className={`flex min-w-0 items-center gap-2 rounded-xl border border-transparent text-left text-zinc-100 transition hover:border-white/[0.06] hover:bg-white/[0.04] ${
          compact ? 'max-w-[190px] px-2 py-2' : 'px-3 py-2'
        }`}
        aria-haspopup="menu"
        aria-expanded={dropdownOpen}
      >
        <LockedIcon
          src={competition.icon}
          className={compact ? 'h-[22px] w-[22px]' : 'h-[23px] w-[23px]'}
        />
        <span className={`min-w-0 truncate font-bold ${compact ? 'text-[11px] min-[380px]:text-xs' : 'text-[11px] xl:text-xs'}`}>
          {compact ? competition.mobileLabel : competition.label}
        </span>
        <LockedIcon
          src={`${ICON_ROOT}/nav-chevron-down.svg`}
          className={`h-4 w-4 shrink-0 text-zinc-400 transition-transform duration-200 ${dropdownOpen ? 'rotate-180' : ''}`}
        />
      </button>

      {dropdownOpen && (
        <div
          role="menu"
          className={`absolute top-[calc(100%+10px)] z-[80] overflow-hidden rounded-2xl border border-white/[0.09] bg-[#061225]/[0.98] p-1.5 shadow-[0_20px_55px_rgba(0,0,0,0.6)] backdrop-blur-2xl ${
            compact
              ? 'left-1/2 w-[min(92vw,340px)] -translate-x-1/2'
              : 'left-0 w-[310px]'
          }`}
        >
          {(['ucl', 'epl'] as LeagueKey[]).map((target) => {
            const item = COMPETITIONS[target];
            const active = target === league;

            return (
              <a
                key={target}
                href={switchHref(target)}
                role="menuitem"
                className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold text-zinc-200 transition hover:bg-white/[0.055]"
              >
                <span style={{ color: item.accent }}>
                  <LockedIcon src={item.icon} className="h-6 w-6" />
                </span>
                <span className="min-w-0 flex-1 truncate">{item.label}</span>
                {active && (
                  <span className="text-sm font-black" style={{ color: item.accent }}>
                    ✓
                  </span>
                )}
              </a>
            );
          })}

          <div className="my-1 border-t border-white/[0.07]" />

          <a
            href="/main"
            role="menuitem"
            className="flex items-center gap-3 rounded-xl px-3 py-3 text-sm font-bold text-zinc-300 transition hover:bg-white/[0.055] hover:text-white"
          >
            <LockedIcon src={`${ICON_ROOT}/nav-home.svg`} className="h-6 w-6" />
            <span>Главная</span>
          </a>
        </div>
      )}
    </div>
  );
}

function NavbarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [nickname, setNickname] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const selectorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;

    async function loadProfile() {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!active) return;

      if (!session?.user?.id) {
        setNickname(null);
        setAvatarUrl(null);
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('nickname, avatar_url')
        .eq('id', session.user.id)
        .single();

      if (!active) return;
      setNickname(profile?.nickname || null);
      setAvatarUrl(profile?.avatar_url || null);
    }

    loadProfile();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user?.id) {
        setNickname(null);
        setAvatarUrl(null);
        return;
      }

      void supabase
        .from('profiles')
        .select('nickname, avatar_url')
        .eq('id', session.user.id)
        .single()
        .then(({ data: profile }) => {
          if (!active) return;
          setNickname(profile?.nickname || null);
          setAvatarUrl(profile?.avatar_url || null);
        });
    });

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    setDropdownOpen(false);
  }, [pathname]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDropdownOpen(false);
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Нижняя панель на телефоне прокручивается, если пунктов больше, чем влезает.
  // Хуки стоят до раннего return, как требуют правила React.
  const wrappedUnseen = useWrappedUnseen();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const searchKey = searchParams.toString();

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const update = () => {
      const left = el.scrollLeft > 4;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
      setEdges((prev) => (prev.left === left && prev.right === right ? prev : { left, right }));
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    el.addEventListener('scroll', update, { passive: true });
    return () => {
      observer.disconnect();
      el.removeEventListener('scroll', update);
    };
  }, [pathname, searchKey]);

  useEffect(() => {
    const el = scrollerRef.current;
    const active = el?.querySelector<HTMLElement>('[data-active="true"]');
    if (!el || !active) return;
    el.scrollTo({ left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2, behavior: 'smooth' });
  }, [pathname, searchKey]);

  if (pathname === '/' || pathname === '/auth') return null;

  const segments = pathname.split('/').filter(Boolean);
  const routeLeague: LeagueKey | null =
    segments[0] === 'epl' || segments[0] === 'ucl' ? (segments[0] as LeagueKey) : null;

  const queryLeague = searchParams.get('league');
  const contextualLeague: LeagueKey | null =
    pathname === '/leagues' && (queryLeague === 'epl' || queryLeague === 'ucl')
      ? queryLeague
      : null;

  const league: LeagueKey | null = routeLeague || contextualLeague;

  const currentSection: SectionKey =
    pathname === '/leagues' && contextualLeague
      ? 'leagues'
      : routeLeague &&
          (segments[1] === 'squad' ||
            segments[1] === 'predictions' ||
            segments[1] === 'rounds' ||
            segments[1] === 'matches')
        ? (segments[1] as SectionKey)
        : 'squad';

  const accent = league ? COMPETITIONS[league].accent : '#00e676';

  const globalActive =
    pathname === '/main'
      ? 'main'
      : pathname === '/leagues'
        ? 'leagues'
        : pathname === '/profile'
          ? 'profile'
          : null;

  // Итоги ЛЧ (Wrapped) — постоянный пункт меню только для Лиги чемпионов
  const links =
    WRAPPED_ENABLED && league === 'ucl' ? [...COMPETITION_LINKS, WRAPPED_LINK] : COMPETITION_LINKS;

  const competitionHref = (section: SectionKey | 'leagues') =>
    section === 'leagues'
      ? `/leagues?league=${league}`
      : section === 'wrapped'
        ? WRAPPED_HREF
        : `/${league}/${section}`;

  return (
    <>
      <header className="fixed left-0 top-4 z-50 hidden w-full px-4 lg:block">
        <nav className="mx-auto flex h-16 w-full max-w-[1440px] items-center rounded-[20px] border border-white/[0.08] bg-[#050b14]/[0.91] px-3 shadow-[0_12px_40px_rgba(0,0,0,0.42)] backdrop-blur-2xl">
          <Brand />

          <div className="mx-3 h-8 w-px shrink-0 bg-white/[0.09]" />

          {league ? (
            <>
              <Selector
                league={league}
                dropdownOpen={dropdownOpen}
                setDropdownOpen={setDropdownOpen}
                currentSection={currentSection}
                selectorRef={selectorRef}
              />

              <div className="ml-3 flex min-w-0 flex-1 items-stretch justify-center">
                {links.map((item) => {
                  const active = currentSection === item.section;

                  return (
                    <Link
                      key={item.section}
                      href={competitionHref(item.section)}
                      className="group relative flex min-w-0 flex-1 items-center justify-center gap-2 px-2 text-[11px] font-bold text-zinc-400 transition-colors hover:text-white xl:px-3 xl:text-xs"
                      style={{ color: active ? accent : undefined }}
                    >
                      <LockedIcon src={item.icon} className="h-5 w-5" />
                      <span className="truncate">{item.name}</span>
                      <span
                        className="absolute bottom-0 left-1/2 h-[2.5px] -translate-x-1/2 rounded-full transition-all duration-200"
                        style={{
                          width: active ? '72%' : '0%',
                          backgroundColor: accent,
                          boxShadow: active ? `0 0 12px ${accent}88` : undefined,
                        }}
                      />
                    </Link>
                  );
                })}
              </div>

              <div className="mx-3 h-8 w-px shrink-0 bg-white/[0.09]" />
            </>
          ) : (
            <>
              <div className="flex min-w-0 flex-1 items-stretch justify-center">
                {[
                  { key: 'main', label: 'Турниры', href: '/main', icon: `${ICON_ROOT}/nav-home.svg` },
                  { key: 'leagues', label: 'Лиги', href: '/leagues', icon: `${ICON_ROOT}/nav-leagues.svg` },
                ].map((item) => {
                  const active = globalActive === item.key;

                  return (
                    <Link
                      key={item.key}
                      href={item.href}
                      className="group relative flex min-w-[140px] items-center justify-center gap-2 px-5 text-xs font-bold text-zinc-400 transition-colors hover:text-white"
                      style={{ color: active ? accent : undefined }}
                    >
                      <LockedIcon src={item.icon} className="h-5 w-5" />
                      <span>{item.label}</span>
                      <span
                        className="absolute bottom-0 left-1/2 h-[2.5px] -translate-x-1/2 rounded-full transition-all duration-200"
                        style={{
                          width: active ? '72%' : '0%',
                          backgroundColor: accent,
                          boxShadow: active ? `0 0 12px ${accent}88` : undefined,
                        }}
                      />
                    </Link>
                  );
                })}
              </div>

              <div className="mx-3 h-8 w-px shrink-0 bg-white/[0.09]" />
            </>
          )}

          <Link
            href="/profile"
            className="group flex shrink-0 items-center gap-2.5 rounded-xl px-2.5 py-1.5 text-zinc-300 transition hover:bg-white/[0.04] hover:text-white"
            style={{ color: globalActive === 'profile' ? accent : undefined }}
          >
            <ProfileAvatar avatarUrl={avatarUrl} nickname={nickname} accent={accent} />
            <span className="hidden max-w-[100px] truncate text-xs font-bold xl:inline">
              {nickname || 'Профиль'}
            </span>
            <LockedIcon src={`${ICON_ROOT}/nav-chevron-down.svg`} className="hidden h-4 w-4 text-zinc-500 xl:inline-block" />
          </Link>
        </nav>
      </header>

      <header className="fixed left-0 top-3 z-50 w-full px-3 lg:hidden">
        <nav className="mx-auto flex h-[58px] w-full max-w-[720px] items-center rounded-[18px] border border-white/[0.08] bg-[#050b14]/[0.94] px-2.5 shadow-[0_10px_34px_rgba(0,0,0,0.42)] backdrop-blur-2xl">
          <MobileBrand />

          <div className="mx-2 h-7 w-px shrink-0 bg-white/[0.08]" />

          <div className="flex min-w-0 flex-1 justify-center">
            {league ? (
              <Selector
                league={league}
                dropdownOpen={dropdownOpen}
                setDropdownOpen={setDropdownOpen}
                currentSection={currentSection}
                compact
                selectorRef={selectorRef}
              />
            ) : (
              <div className="flex min-w-0 items-center justify-center gap-1">
                <Link
                  href="/main"
                  className="relative rounded-lg px-2.5 py-2 text-[11px] font-bold text-zinc-400"
                  style={{ color: globalActive === 'main' ? accent : undefined }}
                >
                  Турниры
                </Link>
                <Link
                  href="/leagues"
                  className="relative rounded-lg px-2.5 py-2 text-[11px] font-bold text-zinc-400"
                  style={{ color: globalActive === 'leagues' ? accent : undefined }}
                >
                  Лиги
                </Link>
              </div>
            )}
          </div>

          <Link
            href="/profile"
            className="ml-2 shrink-0 rounded-full"
            aria-label="Профиль"
          >
            <ProfileAvatar avatarUrl={avatarUrl} nickname={nickname} accent={accent} />
          </Link>
        </nav>
      </header>

      {league && (
        <nav
          className="fixed bottom-[max(8px,env(safe-area-inset-bottom))] left-1/2 z-50 h-[72px] w-[calc(100%-16px)] max-w-[560px] -translate-x-1/2 overflow-hidden rounded-[24px] border border-white/[0.09] bg-[#050b14]/[0.96] shadow-[0_14px_42px_rgba(0,0,0,0.55)] backdrop-blur-2xl lg:hidden"
          aria-label="Навигация турнира"
        >
          <div
            ref={scrollerRef}
            className="flex h-full w-full snap-x snap-proximity items-stretch overflow-x-auto overscroll-x-contain px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {links.map((item) => {
              const active = currentSection === item.section;
              const isNew = item.section === 'wrapped' && wrappedUnseen;

              return (
                <Link
                  key={item.section}
                  href={competitionHref(item.section)}
                  data-active={active ? 'true' : undefined}
                  className="relative flex min-w-[74px] flex-1 shrink-0 snap-center flex-col items-center justify-center gap-1 text-zinc-400 transition-colors active:scale-95"
                  style={{ color: active ? accent : undefined }}
                >
                  <span className="relative">
                    <LockedIcon src={item.icon} className="h-[25px] w-[25px]" />
                    {isNew && (
                      <span className="absolute -right-1.5 -top-1 h-2.5 w-2.5 rounded-full bg-[#00e5a0] shadow-[0_0_8px_#00e5a0] ring-2 ring-[#050b14]" />
                    )}
                  </span>
                  <span className="max-w-full truncate text-[10.5px] font-bold min-[380px]:text-[11px]">
                    {item.name}
                  </span>
                  <span
                    className="absolute bottom-0 left-1/2 h-[2.5px] -translate-x-1/2 rounded-full transition-all duration-200"
                    style={{
                      width: active ? '62%' : '0%',
                      backgroundColor: accent,
                      boxShadow: active ? `0 0 12px ${accent}88` : undefined,
                    }}
                  />
                </Link>
              );
            })}
          </div>
          {edges.left && <div className="pointer-events-none absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-[#050b14] to-transparent" />}
          {edges.right && (
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#050b14] via-[#050b14]/80 to-transparent">
              {wrappedUnseen && (
                <span className="absolute right-2.5 top-3 h-2.5 w-2.5 animate-pulse rounded-full bg-[#00e5a0] shadow-[0_0_10px_#00e5a0]" />
              )}
            </div>
          )}
        </nav>
      )}
    </>
  );
}

export default function Navbar() {
  return (
    <Suspense fallback={null}>
      <NavbarContent />
    </Suspense>
  );
}