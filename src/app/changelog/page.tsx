'use client';
import Link from 'next/link';
import { CHANGELOG_DATA } from '@/data/changelog';

export default function ChangelogPage() {
  return (
    <div className="min-h-screen bg-[#060709] font-sans text-gray-200 flex flex-col items-center pt-8 pb-20 px-4">
      <div className="w-full max-w-3xl space-y-8 animate-fade-in">
        
        {/* Шапка страницы */}
        <div className="bg-[#12141a]/85 backdrop-blur-2xl p-6 rounded-2xl border border-white/[0.06] shadow-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <span className="text-[10px] font-black text-[#00e676] uppercase tracking-widest bg-[#00e676]/10 px-3 py-1 rounded-full border border-[#00e676]/20">
              История обновлений
            </span>
            <h1 className="text-2xl font-black text-white uppercase tracking-wide mt-2">Патч-ноуты</h1>
          </div>
          <Link 
            href="/profile" 
            className="text-xs font-black uppercase tracking-wider text-zinc-400 bg-white/[0.03] hover:bg-white/[0.08] border border-white/[0.08] px-4 py-2.5 rounded-xl transition"
          >
            ← В профиль
          </Link>
        </div>

        {/* Список патчей */}
        <div className="space-y-6">
          {CHANGELOG_DATA.map((item) => (
            <div 
              key={item.version}
              className="bg-[#12141a]/85 backdrop-blur-2xl border border-white/[0.06] rounded-2xl p-6 shadow-2xl relative overflow-hidden group hover:border-[#00e676]/30 transition-all duration-300"
            >
              {/* Верхняя строка патча */}
              <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-black text-[#00e676] bg-[#00e676]/10 px-3 py-1 rounded-lg border border-[#00e676]/20 font-mono">
                    {item.version}
                  </span>
                  <span className="text-xs text-zinc-500 font-bold">{item.date}</span>
                </div>
                {item.tag && (
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-300 bg-white/[0.05] border border-white/[0.08] px-2.5 py-1 rounded-md">
                    {item.tag}
                  </span>
                )}
              </div>

              {/* Заголовок и описание */}
              <h2 className="text-xl font-black text-white mb-2">{item.title}</h2>
              {item.description && (
                <p className="text-xs text-zinc-400 font-medium leading-relaxed mb-6 italic border-l-2 border-[#00e676]/40 pl-3 py-0.5">
                  {item.description}
                </p>
              )}

              {/* Разделы изменений в стиле Dota 2 / AAA игр */}
              <div className="space-y-4 mt-4">
                {item.sections.map((sec, sIdx) => (
                  <div key={sIdx} className="bg-[#060709] rounded-xl p-4 border border-white/[0.04] shadow-inner">
                    <div className="text-xs font-black uppercase tracking-wider text-[#00e676] mb-3 flex items-center gap-2">
                      <span>{sec.category}</span>
                    </div>
                    <ul className="space-y-2.5">
                      {sec.items.map((change, cIdx) => (
                        <li key={cIdx} className="text-xs text-zinc-300 font-medium flex items-start gap-2.5 leading-relaxed">
                          <span className="text-zinc-600 font-bold mt-0.5">•</span>
                          <span>{change}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

            </div>
          ))}
        </div>

      </div>

      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(4px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.3s ease-out forwards; }
      `}} />
    </div>
  );
  
}