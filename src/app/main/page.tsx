'use client';

import Link from 'next/link';

export default function MainPage() {
  return (
    <div className="min-h-screen bg-transparent font-sans pb-20 px-4 md:px-8 relative overflow-hidden">

      {/* ФОНОВАЯ КАРТИНКА НА ВСЮ СТРАНИЦУ (опущена ниже на экране) */}
      <div 
        className="fixed inset-0 bg-cover pointer-events-none z-0"
        style={{ 
          backgroundImage: "url('/wallpaper-epl.png')",
          backgroundPosition: 'center 15%' 
        }}
      />
      {/* Затемнение фона, чтобы карточки и текст оставались читаемыми */}
      <div className="fixed inset-0 bg-black/70 pointer-events-none z-0" />

      <div className="max-w-6xl mx-auto animate-fade-in relative z-10 pt-4 flex flex-col min-h-[calc(100vh-100px)]">

        <div className="text-center mb-8">
          <h1 className="text-2xl md:text-4xl font-black text-white uppercase tracking-wider">
            Выбор <span className="text-[#00e676]">Турнира</span>
          </h1>
        </div>

        {/* Главный контейнер в стиле Battle Pass */}
        <div className="flex flex-col gap-4 flex-grow">

          {/* 1. ГЛАВНЫЙ БАННЕР: АПЛ */}
          <Link 
            href="/epl/squad" 
            className="relative group overflow-hidden rounded-2xl bg-[#0b1a10] block cursor-pointer shadow-2xl transition-all duration-500 hover:scale-[1.01] hover:shadow-[0_0_50px_rgba(0,230,118,0.3)] border border-[#00e676]/30 hover:border-[#00e676]"
          >
            <div className="absolute inset-0 bg-[url('/epl-bg.png')] bg-cover bg-center group-hover:scale-105 transition-transform duration-700 ease-out opacity-40 group-hover:opacity-65" />

            <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />
            <div className="absolute top-0 right-1/4 w-96 h-96 bg-[#00e676]/15 rounded-full blur-3xl pointer-events-none" />

            <div className="relative z-20 p-8 md:p-12 flex flex-col items-center text-center min-h-[320px] md:min-h-[380px] justify-end">
              <div className="inline-block bg-[#00e676] text-black text-[10px] font-black uppercase tracking-widest px-3 py-1 mb-4 transform -skew-x-12 shadow-md">
                Текущий сезон • Главный ивент
              </div>
              <h2 className="text-3xl md:text-6xl font-black text-white uppercase tracking-tighter leading-none mb-3 transform -skew-x-6 drop-shadow-lg">
                Английская Премьер-Лига
              </h2>
              <p className="text-zinc-300 text-xs md:text-sm font-bold uppercase tracking-wider drop-shadow max-w-xl">
                Собери состав. Управляй бюджетом. Победи друзей в самом популярном турнире.
              </p>
            </div>
          </Link>

          {/* НИЖНИЙ РЯД: 3 КАРТОЧКИ */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">

            {/* 2. ЛИГА ЧЕМПИОНОВ */}
            <div className="relative group overflow-hidden rounded-2xl bg-[#09101d] block shadow-xl transition-all duration-500 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(59,130,246,0.3)] border border-blue-500/30 hover:border-blue-500 cursor-pointer h-[200px]">
              <div className="absolute inset-0 bg-[url('/ucl-bg.png')] bg-cover bg-center group-hover:scale-110 transition-transform duration-700 ease-out opacity-40 group-hover:opacity-65" />
              <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/50 to-transparent" />

              <div className="absolute bottom-0 left-0 p-5 z-20 w-full">
                <span className="text-[10px] font-black text-blue-400 uppercase tracking-widest block mb-1">
                  Скоро
                </span>
                <h3 className="text-xl md:text-2xl font-black text-white uppercase tracking-tight leading-none mb-1 drop-shadow-md">
                  Лига Чемпионов
                </h3>
                <p className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider">
                  Лучшие клубы Европы
                </p>
              </div>
            </div>

            {/* 3. ПРЕДИКТЫ */}
            <Link 
              href="/epl/predictions"
              className="relative group overflow-hidden rounded-2xl bg-[#120a1d] block shadow-xl transition-all duration-500 hover:scale-[1.02] hover:shadow-[0_0_30px_rgba(168,85,247,0.3)] border border-purple-500/30 hover:border-purple-500 cursor-pointer h-[200px]"
            >
              <div className="absolute inset-0 bg-[url('/predicts-bg.png')] bg-cover bg-center group-hover:scale-110 transition-transform duration-700 ease-out opacity-30 group-hover:opacity-50" />
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-purple-600/30 rounded-full blur-2xl group-hover:bg-purple-600/50 transition-all duration-500" />

              <div className="absolute bottom-0 left-0 p-5 z-20 w-full bg-gradient-to-t from-black/90 to-transparent">
                <span className="text-[10px] font-black text-purple-400 uppercase tracking-widest block mb-1">
                  АПЛ • Активно
                </span>
                <h3 className="text-xl md:text-2xl font-black text-white uppercase tracking-tight leading-none mb-1">
                  Предикты
                </h3>
                <p className="text-zinc-400 text-[10px] font-bold uppercase tracking-wider">
                  Бонусные очки за исходы
                </p>
              </div>
            </Link>

            {/* 4. СЕКРЕТНЫЙ ИВЕНТ */}
            <div className="relative group overflow-hidden rounded-2xl bg-[#0c0d12] block border border-dashed border-zinc-700 hover:border-zinc-400 transition-all duration-500 hover:scale-[1.02] shadow-xl cursor-pointer h-[200px]">
              <div className="absolute inset-0 bg-[url('/secret-bg.png')] bg-cover bg-center group-hover:scale-110 transition-transform duration-700 ease-out opacity-25 group-hover:opacity-45" />
              <div className="absolute inset-0 bg-gradient-to-br from-white/[0.03] to-transparent pointer-events-none" />

              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center z-20">
                <div className="text-3xl font-black text-zinc-600 group-hover:text-white transition-colors mb-1 animate-pulse">?</div>
                <h3 className="text-sm font-black text-zinc-500 group-hover:text-zinc-200 transition-colors uppercase tracking-widest">
                  Секретный Ивент
                </h3>
              </div>
            </div>

          </div>

        </div>

        {/* --- ФУТЕР / КОНТАКТЫ И ИНФО --- */}
        <div className="mt-12 pt-6 border-t border-white/[0.04] flex flex-col gap-3">
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3">
            
            {/* EMAIL */}
            <a 
              href="mailto:hoopsnationad@gmail.com" 
              className="flex items-center justify-between group p-3 bg-white/[0.02] hover:bg-white/[0.06] rounded-xl border border-white/[0.04] transition"
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 text-zinc-400 group-hover:text-white transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                </svg>
                <span className="text-xs font-black uppercase tracking-wider text-zinc-300 group-hover:text-white transition-colors">Написать нам</span>
              </div>
            </a>

            {/* TELEGRAM */}
            <a 
              href="https://t.me/fantasyandfriends" 
              target="_blank" 
              rel="noopener noreferrer"
              className="flex items-center justify-between group p-3 bg-white/[0.02] hover:bg-white/[0.06] rounded-xl border border-white/[0.04] transition"
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 text-zinc-400 group-hover:text-[#0088cc] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 19l9 2-9-18-9 18 9-2zm0 0v-8" />
                </svg>
                <span className="text-xs font-black uppercase tracking-wider text-zinc-300 group-hover:text-white transition-colors">Telegram</span>
              </div>
            </a>

            {/* CHANGELOG */}
            <Link 
              href="/changelog" 
              className="flex items-center justify-between group p-3 bg-white/[0.02] hover:bg-white/[0.06] rounded-xl border border-white/[0.04] transition"
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 text-zinc-400 group-hover:text-[#00e676] transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" />
                </svg>
                <span className="text-xs font-black uppercase tracking-wider text-zinc-300 group-hover:text-white transition-colors">Обновления</span>
              </div>
            </Link>

            {/* ABOUT (В разработке) */}
            <div 
              className="flex items-center justify-between group p-3 bg-white/[0.02] rounded-xl border border-white/[0.04] transition cursor-not-allowed opacity-70"
              title="Раздел в разработке"
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-xs font-black uppercase tracking-wider text-zinc-400">О нас</span>
              </div>
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Скоро</span>
            </div>

            {/* FAQ (В разработке) */}
            <div 
              className="flex items-center justify-between group p-3 bg-white/[0.02] rounded-xl border border-white/[0.04] transition cursor-not-allowed opacity-70"
              title="Раздел в разработке"
            >
              <div className="flex items-center gap-3">
                <svg className="w-4 h-4 text-zinc-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <span className="text-xs font-black uppercase tracking-wider text-zinc-400">FAQ</span>
              </div>
              <span className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest">Скоро</span>
            </div>

          </div>
        </div>

      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.5s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}} />
    </div>
  );
}