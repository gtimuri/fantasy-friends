'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function Navbar() {
  const pathname = usePathname();
  const [userEmail, setUserEmail] = useState<string | null>(null);

  useEffect(() => {
    // Получаем текущую сессию
    async function getSession() {
      const { data: { session } } = await supabase.auth.getSession();
      setUserEmail(session?.user?.email || null);
    }
    getSession();

    // Слушаем изменения авторизации в реальном времени
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserEmail(session?.user?.email || null);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Не показываем навигацию на странице авторизации
  if (pathname === '/auth') return null;

  const navItems = [
    { name: 'Моя команда', path: '/squad' },
    { name: 'Матчи', path: '/matches' },
    { name: 'Лиги', path: '/leagues' },
  ];

  return (
    <header className="sticky top-0 z-50 bg-[#0a0a0a]/80 backdrop-blur-xl border-b border-white/[0.08] shadow-2xl">
      <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
        
      {/* Современный минималистичный логотип */}
<Link href="/squad" className="flex items-center gap-3 group">
  <div className="w-9 h-9 rounded-xl bg-neutral-900 border border-neutral-800 flex items-center justify-center text-[#00e676] font-black text-sm group-hover:border-[#00e676]/50 group-hover:shadow-[0_0_20px_rgba(0,230,118,0.2)] transition-all duration-300">
    FF
  </div>
  <span className="text-white font-bold text-base tracking-tight flex items-center gap-1.5">
    Fantasy <span className="text-[#00e676] font-light">&</span> Friends
  </span>
</Link>

        {/* Навигация */}
        <nav className="flex items-center gap-1 bg-white/[0.03] p-1.5 rounded-2xl border border-white/[0.06] shadow-inner">
          {navItems.map((item) => {
            const isActive = pathname === item.path;
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold uppercase tracking-wider transition-all duration-200 ${
                  isActive 
                    ? 'bg-[#00e676] text-black shadow-[0_0_15px_rgba(0,230,118,0.3)]' 
                    : 'text-gray-400 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* Кнопка Профиль */}
        <Link 
          href="/profile" 
          className={`flex items-center gap-2.5 px-3.5 py-1.5 rounded-xl border transition-all duration-200 ${
            pathname === '/profile'
              ? 'bg-white/[0.1] border-[#00e676]/50 text-white shadow-[0_0_15px_rgba(0,230,118,0.15)]'
              : 'bg-white/[0.03] border-white/[0.08] text-gray-300 hover:border-white/20 hover:text-white hover:bg-white/[0.06]'
          }`}
        >
          <div className="w-6 h-6 rounded-lg bg-gradient-to-tr from-zinc-800 to-zinc-700 border border-white/10 flex items-center justify-center text-[10px] font-bold text-[#00e676]">
            {userEmail ? userEmail[0].toUpperCase() : 'U'}
          </div>
          <span className="text-xs font-bold hidden sm:inline max-w-[100px] truncate text-gray-200">
            {userEmail ? userEmail.split('@')[0] : 'Профиль'}
          </span>
        </Link>

      </div>
    </header>
  );
}