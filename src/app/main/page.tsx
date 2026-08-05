'use client';

import Link from 'next/link';

export default function MainPage() {
  return (
    <div className="min-h-screen bg-transparent font-sans pb-20 px-4 md:px-8 relative">
      <div className="max-w-6xl mx-auto animate-fade-in relative z-10">
        
        <div className="text-center mb-12">
          <h1 className="text-3xl md:text-5xl font-black text-white uppercase tracking-widest">
            Выбор <span className="text-[#00e676]">Турнира</span>
          </h1>
          <p className="text-zinc-500 text-xs md:text-sm font-bold uppercase tracking-widest mt-3">
            Выберите ивент, создайте команду и доминируйте в рейтинге
          </p>
        </div>

        <div className="bg-white p-2 md:p-3 rounded-xl transform -rotate-1 shadow-[0_0_40px_rgba(255,255,255,0.1)]">
          <div className="grid grid-cols-1 md:grid-cols-4 auto-rows-[200px] md:auto-rows-[250px] gap-2 md:gap-3 bg-white">
            
            {/* ПАНЕЛЬ 1: АПЛ (Кликабельная, ведет на /squad) */}
            <Link 
              href="/squad" 
              className="md:col-span-2 md:row-span-2 relative group overflow-hidden bg-[#12141a] block cursor-pointer"
            >
              <div className="absolute inset-0 bg-gradient-to-br from-[#00e676]/20 to-transparent z-10 opacity-50 group-hover:opacity-100 transition-opacity duration-500" />
              <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10 group-hover:scale-110 group-hover:rotate-2 transition-transform duration-700 ease-out" />
              
              <div className="absolute bottom-0 left-0 p-6 md:p-8 z-20 w-full bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                <div className="inline-block bg-[#00e676] text-black text-[10px] font-black uppercase tracking-widest px-3 py-1 mb-3 transform -skew-x-12">
                  Текущий сезон
                </div>
                <h2 className="text-3xl md:text-5xl font-black text-white uppercase tracking-tighter leading-none mb-2 transform -skew-x-6">
                  Английская<br/>Премьер-Лига
                </h2>
                <p className="text-zinc-300 text-xs font-bold uppercase tracking-wider">
                  Собери состав. Управляй бюджетом. Победи друзей.
                </p>
              </div>
            </Link>

            {/* ПАНЕЛЬ 2: Лига Чемпионов (Неактивная) */}
            <div className="md:col-span-2 md:row-span-1 relative group overflow-hidden bg-zinc-900 block grayscale hover:grayscale-0 transition-all duration-500">
              <div className="absolute inset-0 bg-gradient-to-bl from-blue-600/20 to-transparent z-10" />
              <div className="absolute bottom-0 left-0 p-6 z-20 w-full">
                <div className="inline-block bg-white text-black text-[10px] font-black uppercase tracking-widest px-3 py-1 mb-3">
                  Скоро
                </div>
                <h2 className="text-2xl md:text-3xl font-black text-white uppercase tracking-tighter leading-none mb-1">
                  Лига Чемпионов
                </h2>
                <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                  Лучшие клубы Европы
                </p>
              </div>
            </div>

            {/* ПАНЕЛЬ 3: Предикты (Неактивная) */}
            <div className="md:col-span-1 md:row-span-1 relative group overflow-hidden bg-[#0d0914] block">
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-32 h-32 bg-purple-600/20 rounded-full blur-2xl" />
              <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-10" />
              
              <div className="absolute bottom-0 left-0 p-5 z-20 w-full">
                <div className="inline-block bg-white text-black text-[10px] font-black uppercase tracking-widest px-3 py-1 mb-3">
                  Скоро
                </div>
                <h2 className="text-xl font-black text-white uppercase tracking-tighter leading-none mb-1">
                  Предикты
                </h2>
                <p className="text-zinc-500 text-[10px] font-bold uppercase tracking-wider">
                  Бонусные очки за исходы
                </p>
              </div>
            </div>

            {/* ПАНЕЛЬ 4: Секретный ивент (Неактивная) */}
            <div className="md:col-span-1 md:row-span-1 relative group overflow-hidden bg-zinc-950 block border-2 border-dashed border-zinc-800 m-1">
              <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center">
                <div className="text-4xl font-black text-zinc-800 mb-2">?</div>
                <h2 className="text-sm font-black text-zinc-700 uppercase tracking-widest">
                  Секретный Ивент
                </h2>
              </div>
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