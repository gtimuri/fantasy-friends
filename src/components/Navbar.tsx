'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { motion, useScroll, useMotionValueEvent, Variants } from 'framer-motion';
import { Shield, Swords, CalendarDays, Zap, Trophy, User, ArrowLeft } from 'lucide-react';
import { Menu } from 'lucide-react';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const EXPAND_SCROLL_THRESHOLD = 80;

const containerVariants: Variants = {
  expanded: {
    y: 0,
    opacity: 1,
    width: '100%',
    transition: {
      width: { type: 'spring', damping: 20, stiffness: 250 },
      y: { type: 'spring', damping: 18, stiffness: 250 },
      opacity: { duration: 0.3 },
      staggerChildren: 0.05,
      delayChildren: 0.1,
    },
  },
  collapsed: {
    y: 0,
    opacity: 1,
    width: '3.5rem',
    transition: {
      width: { type: 'spring', damping: 20, stiffness: 300 },
      when: 'afterChildren',
      staggerChildren: 0.05,
      staggerDirection: -1,
    },
  },
};

const itemVariants: Variants = {
  expanded: { opacity: 1, x: 0, scale: 1, transition: { type: 'spring', damping: 15 } },
  collapsed: { opacity: 0, x: -15, scale: 0.9, transition: { duration: 0.2 } },
};

const collapsedIconVariants: Variants = {
  expanded: { opacity: 0, scale: 0.5, transition: { duration: 0.2 } },
  collapsed: {
    opacity: 1,
    scale: 1,
    transition: { type: 'spring', damping: 15, stiffness: 300, delay: 0.2 },
  },
};

export default function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [nickname, setNickname] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isExpanded, setExpanded] = useState(true);

  const { scrollY } = useScroll();
  const lastScrollY = useRef(0);
  const scrollPositionOnCollapse = useRef(0);

  useEffect(() => {
    async function getSession() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('nickname, avatar_url')
          .eq('id', session.user.id)
          .single();
        
        setNickname(profile?.nickname || null);
        setAvatarUrl(profile?.avatar_url || null);
      }
    }
    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user?.id) {
        const { data: profile } = await supabase
          .from('profiles')
          .select('nickname, avatar_url')
          .eq('id', session.user.id)
          .single();
        
        setNickname(profile?.nickname || null);
        setAvatarUrl(profile?.avatar_url || null);
      } else {
        setNickname(null);
        setAvatarUrl(null);
      }
    });

    return () => { subscription.unsubscribe(); };
  }, []);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const previous = lastScrollY.current;

    if (isExpanded && latest > previous && latest > 120) {
      setExpanded(false);
      scrollPositionOnCollapse.current = latest;
    } else if (!isExpanded && latest < previous && (scrollPositionOnCollapse.current - latest > EXPAND_SCROLL_THRESHOLD)) {
      setExpanded(true);
    }

    lastScrollY.current = latest;
  });

  const handleNavClick = (e: React.MouseEvent) => {
    if (!isExpanded) {
      e.preventDefault();
      e.stopPropagation();
      setExpanded(true);
    }
  };

  // 1. Скрываем навбар на лендинге и странице авторизации
  if (pathname === '/' || pathname === '/auth') return null;

  // 2. Логика контекстных меню
  const isGlobalContext = pathname === '/main' || pathname === '/leagues' || pathname === '/rating';
  const pathSegments = pathname.split('/').filter(Boolean);
  const currentLeague = !isGlobalContext && pathSegments.length > 0 && pathSegments[0] !== 'profile' ? pathSegments[0] : null;

  const globalLinks = [
    { name: 'Турниры', path: '/main', icon: Zap },
    { name: 'Рейтинг', path: '/leagues', icon: Trophy },
  ];

  const tournamentLinks = currentLeague ? [
    { name: 'Команда', path: `/${currentLeague}/squad`, icon: Shield },
    { name: 'Туры', path: `/${currentLeague}/rounds`, icon: Swords },        // Иконка мечей для Туров
    { name: 'Матчи', path: `/${currentLeague}/matches`, icon: CalendarDays }, // Иконка календаря для Матчей
  ] : [];

  const activeLinks = (isGlobalContext || !currentLeague) ? globalLinks : tournamentLinks;

  return (
    <div className="fixed top-5 left-0 w-full z-50 flex justify-center px-4 md:px-8 pointer-events-none">
      <motion.nav
        initial={{ y: -80, opacity: 0 }}
        animate={isExpanded ? 'expanded' : 'collapsed'}
        variants={containerVariants}
        whileHover={!isExpanded ? { scale: 1.05 } : {}}
        whileTap={!isExpanded ? { scale: 0.95 } : {}}
        onClick={handleNavClick}
        className={`pointer-events-auto relative flex items-center overflow-hidden rounded-full h-[56px] max-w-7xl bg-[#0a0a0a]/90 backdrop-blur-xl border border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.5),0_0_0_1px_rgba(255,255,255,0.04)] ${
          !isExpanded ? 'cursor-pointer' : ''
        }`}
      >
        <motion.div
          className={`flex items-center justify-between w-full h-full px-3 ${!isExpanded ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}
        >
          {/* 1. ЛЕВЫЙ КРАЙ */}
          <motion.div 
            variants={itemVariants} 
            className="flex-1 flex justify-start pl-1"
          >
            {currentLeague ? (
              <motion.button
                onClick={() => router.push('/main')}
                whileHover={{ scale: 1.05, y: -1 }}
                whileTap={{ scale: 0.95 }}
                className="group flex items-center gap-2 px-3 py-2 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 hover:text-white transition-all duration-300 border border-white/[0.06] cursor-pointer"
                title="На главную страницу"
              >
                <div className="w-7 h-7 rounded-lg bg-[#00e676]/10 border border-[#00e676]/30 flex items-center justify-center text-[#00e676] transition-transform duration-300 group-hover:scale-110">
                  <ArrowLeft className="w-4 h-4" />
                </div>
                <span className="text-xs font-extrabold uppercase tracking-wider pr-1">Главная</span>
              </motion.button>
            ) : (
              <motion.div 
                whileHover={{ scale: 1.05, y: -1 }}
                whileTap={{ scale: 0.95 }}
              >
                <Link href="/main" className="flex items-center gap-2.5 group w-fit p-1.5 rounded-2xl hover:bg-white/[0.04] transition-all duration-300">
                  <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center text-[#00e676] font-black text-[11px] transition-all duration-300 ease-out group-hover:scale-110 group-hover:-rotate-6 group-hover:border-[#00e676]/60 group-hover:shadow-[0_0_16px_rgba(0,230,118,0.3)] group-hover:bg-[#00e676]/10">
                    FF
                  </div>
                  <span className="text-white font-bold text-sm tracking-tight whitespace-nowrap transition-all duration-300 group-hover:drop-shadow-[0_0_8px_rgba(255,255,255,0.4)]">
                    Fantasy <span className="text-[#00e676] font-light group-hover:drop-shadow-[0_0_8px_rgba(0,230,118,0.6)]">&</span> Friends
                  </span>
                </Link>
              </motion.div>
            )}
          </motion.div>

          {/* 2. ЦЕНТР (Меню - Динамическое) */}
          <motion.div className="flex items-center justify-center gap-1 flex-shrink-0">
            {activeLinks.map((item) => {
              const isActive = pathname === item.path || pathname.startsWith(item.path);
              const Icon = item.icon;
              return (
                <motion.div 
                  key={item.path} 
                  variants={itemVariants}
                  whileHover={{ scale: 1.05, y: -1 }}
                  whileTap={{ scale: 0.95 }}
                >
                  <Link
                    href={item.path}
                    className={`group relative flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold uppercase tracking-wider transition-all duration-300 whitespace-nowrap overflow-hidden ${
                      isActive
                        ? 'bg-[#00e676] text-black shadow-[0_0_20px_rgba(0,230,118,0.4)]'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.08] hover:shadow-[0_4px_15px_rgba(0,0,0,0.4)]'
                    }`}
                  >
                    <Icon 
                      className={`w-4 h-4 transition-all duration-300 ease-out ${
                        isActive 
                          ? '' 
                          : 'group-hover:scale-125 group-hover:-rotate-6 group-hover:text-[#00e676] group-hover:drop-shadow-[0_0_8px_rgba(0,230,118,0.5)]'
                      }`} 
                      strokeWidth={2.5} 
                    />
                    <span className="relative z-10 transition-colors duration-300">
                      {item.name}
                    </span>
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>

          {/* 3. ПРАВЫЙ КРАЙ (Профиль) */}
          <motion.div 
            variants={itemVariants} 
            className="flex-1 flex justify-end pr-1"
            whileHover={{ scale: 1.05, y: -1 }}
            whileTap={{ scale: 0.95 }}
          >
            <Link
              href="/profile"
              className={`group relative flex items-center gap-2.5 px-3 py-1.5 rounded-full transition-all duration-300 w-fit ${
                pathname === '/profile'
                  ? 'bg-white/[0.1] text-white shadow-[0_0_12px_rgba(0,230,118,0.15)]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.08] hover:shadow-[0_4px_15px_rgba(0,0,0,0.4)]'
              }`}
            >
              <div className="w-8 h-8 flex items-center justify-center flex-shrink-0 transition-all duration-300 ease-out group-hover:scale-110 group-hover:rotate-6">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="avatar"
                    className={`w-full h-full object-contain rounded-full transition-all duration-300 ${pathname !== '/profile' ? 'group-hover:drop-shadow-[0_0_10px_rgba(0,230,118,0.4)] group-hover:border group-hover:border-[#00e676]/50' : ''}`}
                  />
                ) : (
                  <div className={`w-full h-full rounded-full overflow-hidden border border-white/[0.06] bg-gradient-to-tr from-zinc-800 to-zinc-700 flex items-center justify-center text-[10px] font-bold text-[#00e676] transition-all duration-300 ${pathname !== '/profile' ? 'group-hover:border-[#00e676]/60 group-hover:shadow-[0_0_15px_rgba(0,230,118,0.3)]' : ''}`}>
                    {nickname ? nickname[0].toUpperCase() : <User className={`w-3.5 h-3.5 transition-all duration-300 ${pathname !== '/profile' ? 'group-hover:text-[#00e676] group-hover:scale-125' : ''}`} />}
                  </div>
                )}
              </div>
              <span className={`text-xs font-bold hidden sm:inline max-w-[100px] truncate transition-colors duration-300 ${pathname === '/profile' ? 'text-white' : 'group-hover:text-white'}`}>
                {nickname || 'Профиль'}
              </span>
            </Link>
          </motion.div>
        </motion.div>

        {/* Гамбургер для свернутого состояния */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <motion.div variants={collapsedIconVariants} animate={isExpanded ? 'expanded' : 'collapsed'}>
            <div className="w-9 h-9 rounded-full bg-[#00e676]/10 border border-[#00e676]/25 flex items-center justify-center shadow-[0_0_15px_rgba(0,230,118,0.15)] pointer-events-auto">
              <Menu className="w-4 h-4 text-[#00e676]" />
            </div>
          </motion.div>
        </div>
      </motion.nav>
    </div>
  );
}