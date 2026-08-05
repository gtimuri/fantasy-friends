'use client';

import { useState } from 'react';
import { CHANGELOG_DATA } from '@/data/changelog';
import { useRouter } from 'next/navigation';

// Компонент выпадающего списка (Аккордеон)
const Accordion = ({ title, items }: { title: string; items: string[] }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="border-b border-white/[0.06]">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex justify-between items-center w-full text-left py-4 font-bold text-zinc-300 text-sm hover:text-white transition-colors"
      >
        {title}
        <svg
          className={`w-4 h-4 text-zinc-500 transition-transform duration-200 ${
            isOpen ? 'rotate-180' : ''
          }`}
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
        </svg>
      </button>
      
      {isOpen && (
        <div className="pb-4 animate-fade-in">
          <ul className="pl-5 list-disc space-y-2.5 text-sm text-zinc-400">
            {items.map((item, idx) => (
              <li key={idx} className="leading-relaxed pl-1">
                {item}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

export default function ChangelogPage() {
  const router = useRouter();

  return (
    // Внешний фон теперь ПОЛНОСТЬЮ прозрачный, чтобы было видно ваш зеленый двигающийся фон
    <div className="min-h-screen pt-8 pb-24 px-4 sm:px-6 font-sans selection:bg-[#00e676]/30">
      
      {/* Главное "окно" с историей патчей */}
      <div className="max-w-4xl mx-auto bg-[#12141a] text-white rounded-[2rem] shadow-2xl ring-1 ring-white/10 overflow-hidden">
        
        <div className="px-5 py-10 sm:px-12 sm:py-16">
          
          {/* Шапка с кнопкой "Закрыть" */}
          <div className="flex justify-between items-center mb-16 border-b border-white/[0.06] pb-6">
            <h1 className="text-3xl font-black tracking-tight text-white uppercase">История патчей</h1>
            
            <button 
              onClick={() => router.back()}
              className="flex items-center gap-2 px-4 py-2.5 bg-white/[0.05] border border-white/[0.08] rounded-xl text-xs font-black uppercase tracking-wider text-zinc-400 hover:text-white hover:bg-white/[0.1] hover:border-white/20 transition-all shadow-sm group"
            >
              <span>Закрыть</span>
              <svg className="w-4 h-4 text-zinc-500 group-hover:text-white transition-colors" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          {/* Контейнер Таймлайна */}
          <div className="relative">
            
            <div className="hidden md:block absolute left-[120px] top-2 bottom-0 w-[1px] bg-white/[0.06]" />

            <div className="space-y-16 sm:space-y-24">
              {CHANGELOG_DATA.map((release, index) => {
                const versionNum = release.version.replace(/[^0-9.]/g, '');

                return (
                  <div key={index} className="relative flex flex-col md:flex-row md:gap-10 group">
                    
                    <div className="hidden md:block absolute left-[120px] top-1.5 -translate-x-1/2 w-2.5 h-2.5 rounded-full bg-[#00e676] ring-[6px] ring-[#12141a]" />

                    <div className="md:w-[100px] shrink-0 mb-4 md:mb-0 pt-0.5">
                      <div className="text-[13px] text-zinc-500 font-bold md:text-right">
                        {release.date}
                      </div>
                      <div className="mt-2.5 flex md:justify-end">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 border border-white/[0.08] rounded-md text-xs font-black text-white bg-[#060709] shadow-sm">
                          {versionNum}
                        </span>
                      </div>
                    </div>

                    <div className="flex-1 md:pl-10">
                      <h2 className="text-xl sm:text-2xl font-black text-white mb-3">
                        {release.title}
                      </h2>

                      <div className="flex flex-wrap gap-2 mb-6">
                        {release.tag && (
                          <span className="px-2.5 py-1 rounded-full bg-[#00e676]/10 text-[#00e676] text-[10px] font-black border border-[#00e676]/25 uppercase tracking-widest shadow-sm">
                            {release.tag}
                          </span>
                        )}
                        {release.sections.map((sec, i) => (
                          <span key={i} className="px-2.5 py-1 rounded-full bg-white/[0.03] text-zinc-400 text-[10px] font-bold border border-white/[0.05] transition-colors hover:bg-white/[0.08] cursor-default">
                            {sec.category}
                          </span>
                        ))}
                      </div>

                      {release.description && (
                        <p className="text-zinc-300 text-sm sm:text-base mb-6 leading-relaxed">
                          {release.description}
                        </p>
                      )}

                      <div className="mt-4 border-t border-white/[0.06]">
                        {release.sections.map((section, idx) => (
                          <Accordion 
                            key={idx} 
                            title={section.category} 
                            items={section.items} 
                          />
                        ))}
                      </div>

                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes fadeIn { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: translateY(0); } }
        .animate-fade-in { animation: fadeIn 0.2s ease-out forwards; }
      `}} />
    </div>
  );
}