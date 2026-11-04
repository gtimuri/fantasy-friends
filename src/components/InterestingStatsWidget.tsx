'use client';

import { useState, useEffect } from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';
import { useRouter } from 'next/navigation';

export interface InterestingStatItem {
  id: string;
  type: 'classic' | 'ranking' | 'highlight';
  title?: string;
  badge?: string;
  playerName?: string;
  teamName?: string;
  headlineValue?: string;
  headlineUnit?: string;
  description: string;
  imageUrl: string;
  accentColor: string;
  stats?: Array<{ value: string; label: string; sub?: string }>;
  href?: string; 
}

const LEAGUE_FACTS: Record<string, InterestingStatItem[]> = {
  epl: [
    // Гостевые победы Микеля Артеты
   {
  id: 'arteta-away-record',
  type: 'highlight',
  badge: 'Гостевой рекорд',
  headlineValue: '19',
  headlineUnit: 'КЛУБОВ',
  playerName: 'Микель Артета',
  teamName: 'Арсенал',
  description: 'Артета уже добивался гостевых побед над 19 клубами АПЛ. Победа на «Энфилде» позволит расширить этот список.',
  imageUrl: '/facts/arteta-away.jpg',
  accentColor: '#ef4444'
},
    {
  id: 'haaland-ballon-dor-absence',
  type: 'highlight',
  badge: 'За пределами поля',
  headlineValue: '3',
  headlineUnit: 'ЦЕРЕМОНИИ',
  playerName: 'Эрлинг Холанд',
  teamName: 'Манчестер Сити',
  description: 'После второго места вслед за Лионелем Месси в 2023 году норвежец не посетил ни одной из трёх следующих церемоний.',
  imageUrl: '/facts/haaland-ballon-dor.jpg',
  accentColor: '#fbbf24'
}
  ],
  ucl: [
    {
      id: 'ucl-gw4-top-captain',
      type: 'classic',
      badge: 'Выбор менеджеров',
      playerName: 'Килиан Мбаппе',
      teamName: 'Реал Мадрид',
      description: 'В 4-м туре Лиги чемпионов Мбаппе чаще остальных игроков получал капитанскую повязку в фэнтези-составах.',
      imageUrl: '/facts/mbappe.jpg',
      accentColor: '#c084fc',
      stats: [
        { value: '3', label: 'ВЫБОРА КАПИТАНА' },
        { value: '6', label: 'ОЧКОВ ЗА ТУР' }
      ]
    },
    {
      id: 'ucl-gw4-nico-paz',
      type: 'classic',
      badge: 'Трансферный прорыв',
      playerName: 'Нико Паз',
      teamName: 'Лига Чемпионов',
      description: 'Главный любимец перед 4-м туром: полузащитник показал максимальный прирост новых покупок в составах.',
      imageUrl: '/facts/paz.jpg',
      accentColor: '#38bdf8',
      stats: [
        { value: '+3', label: 'ПРИРОСТ СОСТАВОВ' },
        { value: '3', label: 'ВСЕГО В СОСТАВАХ' }
      ]
    },
    {
      id: 'ucl-gw4-ownership',
      type: 'classic',
      badge: 'Главный выбор тура',
      playerName: 'Ламин Ямаль',
      teamName: 'Барселона',
      description: 'Игрок «Барселоны» вошёл в каждый из шести фэнтези-составов тура.',
      imageUrl: '/facts/yamal.jpg',
      accentColor: '#38bdf8',
      stats: [
        { value: '6', label: 'СОСТАВОВ' },
        { value: '100%', label: 'ВЛАДЕНИЕ' }
      ]
    },
    {
      id: 'risser-minus-2',
      type: 'classic',
      badge: 'Неудача тура',
      playerName: 'Робин Риссер',
      teamName: 'Ланс',
      description: 'Пропущенные мячи обернулись для вратаря «Ланса» худшим результатом среди игроков тура.',
      imageUrl: '/facts/risser.jpg',
      accentColor: '#f87171',
      stats: [
        { value: '-2', label: 'ОЧКА ЗА ТУР' },
        { value: '№ 1', label: 'ХУДШИЙ РЕЗУЛЬТАТ' }
      ]
    },
    {
      id: 'dounbia-bench-hero',
      type: 'classic',
      badge: 'Скамейка решила',
      playerName: 'Иса Думбия',
      teamName: 'Спортинг',
      description: 'Полузащитник «Спортинга» остался в запасе, но его 8 очков стали лучшим результатом среди игроков вне стартового состава.',
      imageUrl: '/facts/doumbia.jpg',
      accentColor: '#00e676',
      stats: [
        { value: '8', label: 'ОЧКОВ В ЗАПАСЕ' },
        { value: '№ 1', label: 'СРЕДИ ЗАПАСНЫХ' }
      ]
    },
    {
      id: 'ucl-gw4-predictions-master',
      type: 'classic',
      badge: 'Точный расчёт',
      playerName: 'Yasqa & Anita Max Wynn',
      teamName: 'Участники ЛЧ',
      description: 'Три точных прогноза принесли им максимальную награду — все доступные бонусные очки тура.',
      imageUrl: '/facts/predictions-master.jpg',
      accentColor: '#c084fc',
      stats: [
        { value: '3 / 3', label: 'СОВПАВШИХ ПРОГНОЗА' },
        { value: '+3', label: 'ДОПОЛНИТЕЛЬНЫХ ОЧКА' }
      ]
    }
  ]
};

interface InterestingStatsWidgetProps {
  league?: string;
}

export default function InterestingStatsWidget({ league = 'epl' }: InterestingStatsWidgetProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const router = useRouter(); 

  const facts = LEAGUE_FACTS[league] || [];

  useEffect(() => {
    setActiveIndex(0);
  }, [league]);

  useEffect(() => {
    if (facts.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex(prev => (prev < facts.length - 1 ? prev + 1 : 0));
    }, 10000);
    return () => clearInterval(timer);
  }, [activeIndex, facts.length]);

  if (facts.length === 0) return null;

  const current = facts[activeIndex] || facts[0];

  const handlePrev = () => setActiveIndex(prev => (prev > 0 ? prev - 1 : facts.length - 1));
  const handleNext = () => setActiveIndex(prev => (prev < facts.length - 1 ? prev + 1 : 0));

  const handleDragEnd = (event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    const swipeThreshold = 50;
    if (info.offset.x < -swipeThreshold) {
      handleNext();
    } else if (info.offset.x > swipeThreshold) {
      handlePrev();
    }
  };

  return (
    <div className="bg-[#12141a]/90 backdrop-blur-xl p-4 sm:p-5 rounded-2xl border border-white/[0.08] shadow-xl relative overflow-hidden">
      
      {/* Шапка виджета */}
      <div className="flex items-center gap-3 mb-4 relative z-10">
        <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center shrink-0 border border-white/10 shadow-lg bg-black/40">
          <img src="/interesting-stats.png" alt="Стат-Центр" className="w-full h-full object-cover" />
        </div>
        <div className="flex flex-col justify-center">
          <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
            После свистка
          </h3>
          <p className="text-[10px] text-zinc-500 font-medium mt-0.5">
            Ключевые цифры и расклады за прошедший тур
          </p>
        </div>
      </div>

      {/* Карточка (Журнальный стиль) */}
      <div className="relative w-full h-[260px] sm:h-[270px] rounded-xl overflow-hidden group border border-white/[0.08] bg-[#0c1015] shadow-inner">
        
        {/* Кнопки перелистывания (только на ПК при наведении) */}
        <button 
          onClick={handlePrev}
          className="absolute left-2 top-1/2 -translate-y-1/2 z-50 w-8 h-8 hidden sm:flex items-center justify-center rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-white opacity-0 group-hover:opacity-100 hover:bg-white/20 transition-all shadow-lg"
        >
          ←
        </button>
        <button 
          onClick={handleNext}
          className="absolute right-2 top-1/2 -translate-y-1/2 z-50 w-8 h-8 hidden sm:flex items-center justify-center rounded-full bg-black/40 backdrop-blur-md border border-white/10 text-white opacity-0 group-hover:opacity-100 hover:bg-white/20 transition-all shadow-lg"
        >
          →
        </button>

        <AnimatePresence mode="wait">
          <motion.div
            key={current.id}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={handleDragEnd}
            onClick={() => current.href && router.push(current.href)}
            className={`absolute inset-0 w-full h-full flex flex-col justify-between active:cursor-grabbing ${current.href ? 'cursor-pointer' : 'cursor-grab'}`}
          >
            {/* Фоновая фотография с легким затемнением на всю площадь */}
            <img 
              src={current.imageUrl} 
              alt={current.playerName || 'Факт'} 
              className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none opacity-85 transition-transform duration-700 group-hover:scale-[1.02]"
              onError={(e) => { (e.target as HTMLElement).style.opacity = '0.1'; }}
            />
            
            {/* Темный градиент снизу для идеальной читаемости текста */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0c1015] via-[#0c1015]/60 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-black/15 pointer-events-none" />

            {/* Верхний бар: Бейдж и Счетчик */}
            <div className="relative z-10 p-4 flex justify-between items-start pointer-events-none w-full">
              {current.badge && (
                <span className="text-[10px] font-bold uppercase tracking-widest px-3 py-1.5 rounded-md border border-white/20 bg-black/40 backdrop-blur-sm text-white">
                  {current.badge}
                </span>
              )}
              
              {/* Счетчик в стиле "1 / 4" */}
              <div className="text-[11px] font-black uppercase tracking-wider px-2.5 py-1.5 rounded-md bg-black/60 backdrop-blur-sm border border-white/10 text-zinc-300">
                {activeIndex + 1} <span className="text-zinc-500 mx-0.5">/</span> {facts.length}
              </div>
            </div>

            {/* Контент: ЦИФРЫ И ТЕКСТ ПО ЦЕНТРУ/ВНИЗУ */}
            <div className="relative z-10 px-5 pb-5 mt-auto pointer-events-none flex flex-col justify-end h-full">
              
              {/* Крупный показатель для фактов-рекордов */}
              {current.type === 'highlight' && (
                <div className="mb-4 min-h-[64px] flex items-end">
                  <div className="flex items-baseline gap-3 flex-wrap">
                    <span className="text-[42px] sm:text-5xl font-black text-white tracking-[-0.06em] leading-none tabular-nums drop-shadow-lg">
                      {current.headlineValue}
                    </span>
                    <span
                      className="text-sm sm:text-base font-extrabold uppercase tracking-[0.16em] leading-tight drop-shadow-md"
                      style={{ color: current.accentColor }}
                    >
                      {current.headlineUnit}
                    </span>
                  </div>
                </div>
              )}

              {/* Статистика в двух ровных колонках */}
              {current.type === 'classic' && current.stats && (
                <div className="grid grid-cols-2 gap-4 mb-4 min-h-[68px] max-w-[390px]">
                  {current.stats.map((s, idx) => (
                    <div key={`${current.id}-${idx}`} className="min-w-0 flex flex-col items-start justify-end">
                      <span className="text-[27px] sm:text-[30px] font-black text-white tracking-[-0.055em] leading-none tabular-nums drop-shadow-md">
                        {s.value}
                      </span>
                      <span className="mt-1.5 text-[9px] sm:text-[10px] font-bold text-zinc-300/90 uppercase tracking-[0.12em] leading-[1.25] min-h-[24px] max-w-full">
                        {s.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}

             {/* Если это рейтинг */}
              {current.type === 'ranking' && current.stats && (
                <div className={`grid grid-cols-2 gap-1.5 w-full ${current.stats.length > 4 ? 'mb-2' : 'mb-3'}`}>
                  {current.stats.map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between bg-black/50 backdrop-blur-md border border-white/[0.08] rounded-lg px-2 py-1 shadow-sm">
                      <div className="flex flex-col min-w-0 mr-1.5">
                        <span className="text-[9.5px] sm:text-[10px] font-black text-white uppercase tracking-wide truncate leading-tight">
                          {s.label}
                        </span>
                        {s.sub && (
                          <span className="text-[8px] font-bold text-zinc-400 truncate mt-0.5 leading-none">
                            {s.sub}
                          </span>
                        )}
                      </div>
                      <span 
                        className="text-sm sm:text-base font-black tracking-tighter shrink-0 drop-shadow-md"
                        style={s.value.includes('-') ? { color: current.accentColor } : { color: 'white' }}
                      >
                        {s.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Подписи: Имя, Команда, Описание */}
              <div className="border-t border-white/10 pt-3 mt-1.5">
                <div className="flex items-center gap-2 mb-1.5 min-w-0">
                  <span className="text-[12px] sm:text-[13px] font-extrabold uppercase text-white tracking-[0.045em] leading-tight drop-shadow-md min-w-0">
                    {current.playerName}
                  </span>
                  {current.teamName && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-zinc-500 shrink-0" />
                      <span className="text-[9px] sm:text-[10px] font-bold text-zinc-400 uppercase tracking-[0.12em] truncate leading-tight">
                        {current.teamName}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[11px] sm:text-xs text-zinc-300/90 leading-[1.4] font-medium line-clamp-2 max-w-[720px]">
                  {current.description}
                </p>
              </div>

            </div>
          </motion.div>
        </AnimatePresence>
      </div>

    </div>
  );
}