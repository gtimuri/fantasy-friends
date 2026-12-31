'use client';

import { supabase } from '@/lib/supabase';
import { YEAR_RECAP_ENABLED, YEAR_RECAP_HREF } from '@/lib/year-recap/config';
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
        <div className="hidden" />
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
      <span className="text-[12px] font-bold tracking-tight">Fantasy & Friends</span>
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
      className="flex h-10 w-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border bg-[#111827] text-[11px] font-black"
      style={{ borderColor: accent, color: accent }}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt="" className="h-full w-full object-cover" />
      ) : (
        nickname?.slice(0, 1).toUpperCase() || 'П'
      )}
    </span>
  );
}

function Selector({ league, currentSection }: { league: LeagueKey; currentSection: SectionKey }) {
  return (
    <div className="league-switch" aria-label="Выбор турнира" role="group">
      {(['epl', 'ucl'] as const).map(target => (
        <a
          key={target}
          href={currentSection === 'leagues' ? `/leagues?league=${target}` : `/${target}/${currentSection}`}
          aria-current={target === league ? 'true' : undefined}
          aria-label={COMPETITIONS[target].label}
        >
          {target === 'epl' ? 'АПЛ' : 'ЛЧ'}
        </a>
      ))}
    </div>
  );
}

function NavbarContent() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [nickname, setNickname] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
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

  // Нижняя панель на телефоне прокручивается, если пунктов больше, чем влезает.
  // Хуки стоят до раннего return, как требуют правила React.
  const wrappedUnseen = useWrappedUnseen();
  const scrollerRef = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });
  const searchKey = searchParams.toString();
  const previousPage = useRef(pathname);
  useEffect(() => {
    if (previousPage.current !== pathname) {
      previousPage.current = pathname;
      window.scrollTo({ top: 0, behavior: 'instant' });
    }
  }, [pathname]);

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
    el.scrollTo({ left: active.offsetLeft - (el.clientWidth - active.offsetWidth) / 2, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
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

  const league: LeagueKey | null = routeLeague || contextualLeague || (pathname === '/profile' || pathname === '/leagues' ? 'epl' : null);

  const currentSection: SectionKey =
    pathname === '/leagues'
      ? 'leagues'
      : routeLeague &&
          (segments[1] === 'squad' ||
            segments[1] === 'predictions' ||
            segments[1] === 'rounds' ||
            segments[1] === 'matches' || segments[1] === 'wrapped')
        ? (segments[1] as SectionKey)
        : 'squad';

  const accent = 'var(--accent)';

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
    league === 'epl' && YEAR_RECAP_ENABLED ? [...COMPETITION_LINKS, { ...WRAPPED_LINK, name: '2026' }] : WRAPPED_ENABLED && league === 'ucl' ? [...COMPETITION_LINKS, WRAPPED_LINK] : COMPETITION_LINKS;

  const competitionHref = (section: SectionKey | 'leagues') =>
    section === 'leagues'
      ? `/leagues?league=${league}`
      : section === 'wrapped'
        ? (league === 'epl' ? YEAR_RECAP_HREF : WRAPPED_HREF)
        : `/${league}/${section}`;

  if (pathname === '/main') {
    return (
      <header className="tournament-nav">
        <Link href="/" className="flex items-center gap-3 font-bold">
          <img src="/logo.png" width="53" alt="" />
          <span>Fantasy <span className="text-[#00e676]">&amp;</span> Friends</span>
        </Link>
        <nav aria-label="Разделы">
          <Link href="/main" aria-current="page">Турниры</Link>
          <Link href="/leagues">Лиги друзей</Link>
        </nav>
        <Link href="/profile" className="tournament-profile">
          {avatarUrl ? <img src={avatarUrl} alt="" /> : <span>{nickname?.slice(0, 1) || 'FF'}</span>}
          Профиль
        </Link>
      </header>
    );
  }

  if (pathname === '/profile' || pathname === '/leagues' || (routeLeague === 'epl' && ['squad', 'matches', 'predictions', 'rounds'].includes(segments[1])) || (routeLeague === 'ucl' && ['squad', 'matches', 'predictions', 'rounds'].includes(segments[1]))) {
    return (
      <header className="squad-nav" data-league={league}>
        <Link href="/main" className="squad-brand">
          <img src="/logo.png" width="46" alt="" />
          <span>Fantasy <span className="text-[var(--accent)]">&amp;</span> Friends</span>
        </Link>
        <Selector league={league!} currentSection={currentSection} />
        <Link href="/profile" aria-label="Личный кабинет">
          <ProfileAvatar avatarUrl={avatarUrl} nickname={nickname} accent={accent} />
        </Link>
        <nav aria-label="Игровые разделы">
          {links.map(item => (
            <Link key={item.section} href={competitionHref(item.section)}
              aria-current={pathname !== '/profile' && item.section === currentSection ? 'page' : undefined}>
              <LockedIcon src={item.icon} className="h-[17px] w-[17px]" />
              {item.name}
            </Link>
          ))}
        </nav>
        <a href={pathname !== '/profile' && currentSection === 'squad' ? '#player-market' : `/${league}/squad#player-market`} className="squad-market-link">⇄ Рынок игроков</a>
      </header>
    );
  }

  return (
    <div data-league={league ?? undefined}>
      <header className="fixed left-0 top-0 z-50 hidden w-full lg:block">
        <nav className="mx-auto flex h-16 w-full max-w-[1440px] items-center border-b border-white/10 bg-[#0c171e]/95 px-3 shadow-[0_12px_40px_rgba(0,0,0,0.42)] backdrop-blur-2xl">
          <Brand />

          <div className="mx-3 h-8 w-px shrink-0 bg-white/[0.09]" />

          {league ? (
            <>
              <Selector league={league} currentSection={currentSection} />

              <div className="ml-3 flex min-w-0 flex-1 items-stretch justify-center">
                {links.map((item) => {
                  const active = pathname !== '/profile' && currentSection === item.section;

                  return (
                    <Link
                      key={item.section}
                      href={competitionHref(item.section)}
                      aria-current={active ? "page" : undefined}
                      className="group relative flex min-w-0 flex-1 items-center justify-center gap-2 px-2 text-xs font-bold text-[#b6c8d2] transition-colors hover:text-white xl:px-3 xl:text-xs"
                      style={{ color: active ? accent : undefined }}
                    >
                      <LockedIcon src={item.icon} className="h-5 w-5" />
                      <span className="truncate">{item.name}</span>
                      <span
                        className="absolute bottom-0 left-1/2 h-[2.5px] -translate-x-1/2 rounded-full transition-all duration-200"
                        style={{
                          width: active ? '72%' : '0%',
                          backgroundColor: accent,
                          boxShadow: active ? `0 0 12px ${accent}` : undefined,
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
                      className="group relative flex min-w-[140px] items-center justify-center gap-2 px-5 text-xs font-bold text-[#b6c8d2] transition-colors hover:text-white"
                      style={{ color: active ? accent : undefined }}
                    >
                      <LockedIcon src={item.icon} className="h-5 w-5" />
                      <span>{item.label}</span>
                      <span
                        className="absolute bottom-0 left-1/2 h-[2.5px] -translate-x-1/2 rounded-full transition-all duration-200"
                        style={{
                          width: active ? '72%' : '0%',
                          backgroundColor: accent,
                          boxShadow: active ? `0 0 12px ${accent}` : undefined,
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

      <header className="fixed left-0 top-0 z-50 w-full lg:hidden">
        <nav className="mx-auto flex h-[62px] w-full max-w-[720px] items-center border-b border-white/10 bg-[#0c171e]/95 px-2.5 shadow-[0_10px_34px_rgba(0,0,0,0.42)] backdrop-blur-2xl">
          <MobileBrand />

          <div className="mx-2 h-7 w-px shrink-0 bg-white/[0.08]" />

          <div className="flex min-w-0 flex-1 justify-center">
            {league ? (
              <Selector league={league} currentSection={currentSection} />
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
          className="fixed bottom-[max(8px,env(safe-area-inset-bottom))] left-1/2 z-50 h-[72px] w-[calc(100%-16px)] max-w-[560px] -translate-x-1/2 overflow-hidden rounded-lg border border-white/[0.09] bg-[#0d1b25]/95 shadow-[0_14px_42px_rgba(0,0,0,0.55)] backdrop-blur-2xl lg:hidden"
          aria-label="Навигация турнира"
        >
          <div
            ref={scrollerRef}
            className="flex h-full w-full snap-x snap-proximity items-stretch overflow-x-auto overscroll-x-contain px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            {links.map((item) => {
              const active = pathname !== '/profile' && currentSection === item.section;
              const isNew = item.section === 'wrapped' && league === 'ucl' && wrappedUnseen;

              return (
                <Link
                  key={item.section}
                  href={competitionHref(item.section)}
                  data-active={active ? "true" : undefined} aria-current={active ? "page" : undefined}
                  className="relative flex min-w-[66px] flex-1 shrink-0 snap-center flex-col items-center justify-center gap-1 text-[#b6c8d2] transition-colors active:scale-95"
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
                      boxShadow: active ? `0 0 12px ${accent}` : undefined,
                    }}
                  />
                </Link>
              );
            })}
          </div>
          {edges.left && <div className="pointer-events-none absolute inset-y-0 left-0 w-9 bg-gradient-to-r from-[#050b14] to-transparent" />}
          {edges.right && (
            <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-[#050b14] via-[#050b14]/80 to-transparent">
              {league === 'ucl' && wrappedUnseen && (
                <span className="absolute right-2.5 top-3 h-2.5 w-2.5 animate-pulse rounded-full bg-[#00e5a0] shadow-[0_0_10px_#00e5a0]" />
              )}
            </div>
          )}
        </nav>
      )}
    </div>
  );
}

export default function Navbar() {
  return (
    <Suspense fallback={null}>
      <NavbarContent />
    </Suspense>
  );
}
