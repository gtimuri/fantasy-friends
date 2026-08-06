'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@supabase/supabase-js';
import Link from 'next/link';
import Loader from '@/components/ui/loader';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export default function HomePage() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    async function checkAuth() {
      const { data: { session } } = await supabase.auth.getSession();
      if (session) {
        router.push('/global/squad');
      } else {
        setChecking(false);
      }
    }
    checkAuth();
  }, [router]);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#060709] flex items-center justify-center">
        <Loader title="UCL Fantasy" subtitle="Загрузка приложения..." size="lg" />
      </div>
    );
  }

  return (
    <main className="min-h-screen w-full bg-[#060709] text-white flex flex-col items-center justify-center px-4 font-sans select-none">
      <div className="max-w-xl w-full text-center space-y-8 bg-[#12141a]/85 backdrop-blur-2xl p-8 sm:p-12 rounded-3xl border border-white/[0.06] shadow-2xl animate-fade-in">
        
        <div className="space-y-3">
          <span className="text-[10px] font-black text-[#00e676] uppercase tracking-widest bg-[#00e676]/10 px-3 py-1.5 rounded-full border border-[#00e676]/20">
            UEFA Champions League Fantasy
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight uppercase">
            Собери свою <span className="text-[#00e676]">мечту</span>
          </h1>
          <p className="text-zinc-400 text-xs sm:text-sm font-medium leading-relaxed max-w-md mx-auto">
            Управляй составом, делай трансферы, соревнуйся с друзьями в приватных лигах и побеждай.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <Link
            href="/auth"
            className="flex-1 bg-[#00e676] text-black font-black text-xs uppercase tracking-wider py-4 rounded-xl hover:bg-[#00c853] transition shadow-[0_0_20px_rgba(0,230,118,0.25)] text-center"
          >
            Войти в игру
          </Link>
          <Link
            href="/auth"
            className="flex-1 bg-white/[0.05] border border-white/[0.08] text-zinc-300 font-black text-xs uppercase tracking-wider py-4 rounded-xl hover:bg-white/[0.1] transition text-center"
          >
            Создать аккаунт
          </Link>
        </div>

      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.3s ease-out forwards; }
      `}} />
    </main>
  );
}