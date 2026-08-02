'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { motion, useScroll, useMotionValueEvent, Variants } from 'framer-motion';
import { Trophy, Menu, User, Swords, Shield } from 'lucide-react';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

const navItems = [
  { name: 'Команда', path: '/squad', icon: Shield },
  { name: 'Матчи', path: '/matches', icon: Swords },
  { name: 'Лиги', path: '/leagues', icon: Trophy },
];

const EXPAND_SCROLL_THRESHOLD = 80;

// Анимации для главного контейнера (изменение ширины)
const containerVariants: Variants = {
  expanded: {
    y: 0,
    opacity: 1,
    width: 'auto',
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
    width: '3.5rem', // Ширина свернутой таблетки
    transition: {
      width: { type: 'spring', damping: 20, stiffness: 300 },
      when: 'afterChildren',
      staggerChildren: 0.05,
      staggerDirection: -1,
    },
  },
};

// Анимации для внутренних элементов (логотип, ссылки, профиль)
const itemVariants: Variants = {
  expanded: { opacity: 1, x: 0, scale: 1, transition: { type: 'spring', damping: 15 } },
  collapsed: { opacity: 0, x: -15, scale: 0.9, transition: { duration: 0.2 } },
};

// Анимация для иконки гамбургера (появляется при сворачивании)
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
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [isExpanded, setExpanded] = useState(true);

  const { scrollY } = useScroll();
  const lastScrollY = useRef(0);
  const scrollPositionOnCollapse = useRef(0);

  useEffect(() => {
    async function getSession() {
      const { data: { session } } = await supabase.auth.getSession();
      setUserEmail(session?.user?.email || null);
      if (session?.user?.id) {
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('avatar_url')
          .eq('user_id', session.user.id)
          .single();
        setAvatarUrl(profile?.avatar_url || null);
      }
    }
    getSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setUserEmail(session?.user?.email || null);
      if (session?.user?.id) {
        const { data: profile } = await supabase
          .from('user_profiles')
          .select('avatar_url')
          .eq('user_id', session.user.id)
          .single();
        setAvatarUrl(profile?.avatar_url || null);
      } else {
        setAvatarUrl(null);
      }
    });

    return () => { subscription.unsubscribe(); };
  }, []);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const previous = lastScrollY.current;

    // Сворачиваем, если скроллим вниз и прошли отметку 120px
    if (isExpanded && latest > previous && latest > 120) {
      setExpanded(false);
      scrollPositionOnCollapse.current = latest;
    } 
    // Разворачиваем, если скроллим вверх достаточно сильно
    else if (!isExpanded && latest < previous && (scrollPositionOnCollapse.current - latest > EXPAND_SCROLL_THRESHOLD)) {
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

  // Не показываем навигацию на странице авторизации
  if (pathname === '/auth') return null;

  return (
    <div className="fixed top-5 left-1/2 -translate-x-1/2 z-50">
      <motion.nav
        initial={{ y: -80, opacity: 0 }}
        animate={isExpanded ? 'expanded' : 'collapsed'}
        variants={containerVariants}
        whileHover={!isExpanded ? { scale: 1.05 } : {}}
        whileTap={!isExpanded ? { scale: 0.95 } : {}}
        onClick={handleNavClick}
        className={`relative flex items-center overflow-hidden rounded-full h-[56px] bg-[#0a0a0a]/90 backdrop-blur-xl border border-white/[0.08] shadow-[0_8px_32px_rgba(0,0,0,0.5),0_0_0_1px_rgba(255,255,255,0.04)] ${
          !isExpanded ? 'cursor-pointer' : ''
        }`}
      >
        {/* Обертка для контента навигации. Отключаем клики (pointer-events-none), когда меню свернуто */}
        <motion.div
          className={`flex items-center h-full ${!isExpanded ? 'pointer-events-none' : ''}`}
        >
          {/* Логотип */}
          <motion.div variants={itemVariants} className="flex-shrink-0 flex items-center pl-4 pr-2">
            <Link href="/squad" className="flex items-center gap-2.5 group">
              <div className="w-8 h-8 rounded-lg bg-neutral-900 border border-neutral-800 flex items-center justify-center text-[#00e676] font-black text-[11px] group-hover:border-[#00e676]/50 group-hover:shadow-[0_0_16px_rgba(0,230,118,0.2)] transition-all duration-300">
                FF
              </div>
              <span className="text-white font-bold text-sm tracking-tight whitespace-nowrap">
                Fantasy <span className="text-[#00e676] font-light">&</span> Friends
              </span>
            </Link>
          </motion.div>

          {/* Разделитель */}
          <motion.div variants={itemVariants} className="w-px h-7 bg-white/[0.08] mx-1 flex-shrink-0" />

          {/* Ссылки */}
          <motion.div className="flex items-center gap-1 px-2">
            {navItems.map((item) => {
              const isActive = pathname === item.path;
              const Icon = item.icon;
              return (
                <motion.div key={item.path} variants={itemVariants}>
                  <Link
                    href={item.path}
                    className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs font-extrabold uppercase tracking-wider transition-all duration-200 whitespace-nowrap ${
                      isActive
                        ? 'bg-[#00e676] text-black shadow-[0_0_20px_rgba(0,230,118,0.3)]'
                        : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={2.5} />
                    {item.name}
                  </Link>
                </motion.div>
              );
            })}
          </motion.div>

          {/* Разделитель */}
          <motion.div variants={itemVariants} className="w-px h-7 bg-white/[0.08] mx-1 flex-shrink-0" />

          {/* Профиль */}
          <motion.div variants={itemVariants} className="flex-shrink-0 pl-2 pr-4">
            <Link
              href="/profile"
              className={`flex items-center gap-2.5 px-3 py-1.5 rounded-full transition-all duration-200 ${
                pathname === '/profile'
                  ? 'bg-white/[0.1] text-white shadow-[0_0_12px_rgba(0,230,118,0.15)]'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
              }`}
            >
              <div className="w-8 h-8 rounded-full overflow-hidden flex items-center justify-center flex-shrink-0">
                {avatarUrl ? (
                  <img
                    src={avatarUrl}
                    alt="avatar"
                    className="w-full h-full object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)]"
                    style={{ background: 'transparent' }}
                  />
                ) : (
                  <div className="w-full h-full bg-gradient-to-tr from-zinc-800 to-zinc-700 border border-white/10 flex items-center justify-center text-[10px] font-bold text-[#00e676]">
                    {userEmail ? userEmail[0].toUpperCase() : <User className="w-3.5 h-3.5" />}
                  </div>
                )}
              </div>
              <span className="text-xs font-bold hidden sm:inline max-w-[90px] truncate">
                {userEmail ? userEmail.split('@')[0] : 'Профиль'}
              </span>
            </Link>
          </motion.div>
        </motion.div>

        {/* Иконка-гамбургер, которая появляется, когда меню сворачивается в круг */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <motion.div variants={collapsedIconVariants} animate={isExpanded ? 'expanded' : 'collapsed'}>
            <div className="w-9 h-9 rounded-full bg-[#00e676]/10 border border-[#00e676]/25 flex items-center justify-center shadow-[0_0_15px_rgba(0,230,118,0.15)]">
              <Menu className="w-4 h-4 text-[#00e676]" />
            </div>
          </motion.div>
        </div>
      </motion.nav>
    </div>
  );
}