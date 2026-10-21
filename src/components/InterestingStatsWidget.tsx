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
  href?: string; // 
}

const LEAGUE_FACTS: Record<string, InterestingStatItem[]> = {
  epl: [
    {
      id: 'tottenham-win',
      type: 'highlight',
      badge: 'Долгожданный успех',
      headlineValue: 'СЮДА!',
      headlineUnit: '1-Я ПОБЕДА',
      playerName: 'Тоттенхэм',
      teamName: 'АПЛ',
      description: '«Тоттенхэм» одержал первую победу в АПЛ. Благодаря этому результату «шпоры» выбрались из зоны вылета!',
      imageUrl: '/facts/tottenham.jpg',
      accentColor: '#38bdf8' 
    },
    {
      id: 'tarkowski',
      type: 'classic',
      badge: 'Рекорд АПЛ',
      playerName: 'Джеймс Тарковски',
      teamName: 'Эвертон',
      description: 'Рекордсмен АПЛ по жёлтым карточкам среди игроков без удалений',
      imageUrl: '/facts/tarkowski.jpg',
      accentColor: '#00e676',
      stats: [
        { value: '347', label: 'МАТЧЕЙ' },
        { value: '73', label: 'ЖЕЛТЫЕ КАРТОЧКИ' },
        { value: '0', label: 'КРАСНЫХ КАРТОЧЕК' }
      ]
    },
    {
      id: 'gomez',
      type: 'highlight',
      badge: 'Факт тура',
      headlineValue: 'С 51',
      headlineUnit: 'МЕТРА',
      playerName: 'Диего Гомес',
      teamName: 'Брайтон',
      description: 'Диего Гомес забил в ворота «Кристал Пэлас» — самый дальний гол в АПЛ с 2017 года',
      imageUrl: '/facts/gomez.jpg',
      accentColor: '#38bdf8'
    },
    {
      id: 'haaland',
      type: 'ranking',
      badge: 'Лучшие бомбардиры Сити',
      playerName: 'Эрлинг Холанд',
      teamName: 'Манчестер Сити',
      description: 'Холанд стал 3-м лучшим бомбардиром в истории «Сити». Быстрее всех в истории АПЛ добрался до 100 голов без пенальти (за 139 матчей)',
      imageUrl: '/facts/haaland.jpg',
      accentColor: '#67e8f9',
      stats: [
        { value: '260', label: 'АГУЭРО', sub: 'СЕРХИО' },
        { value: '177', label: 'БРУК', sub: 'ЭРИК' },
        { value: '173', label: 'ХОЛАНД', sub: 'ЭРЛИНГ' }
      ]
    }
  ],
  ucl: [
    {
      id: 'ucl-round-3-night',
      type: 'highlight',
      badge: 'Событие дня',
      headlineValue: '3',
      headlineUnit: 'ТУР',
      playerName: 'Лига Чемпионов',
      teamName: 'Результаты',
      description: 'Яркая ночь Лиги чемпионов позади. Прошел первый день 3 тура ЛЧ. Нажми на карточку, чтобы посмотреть матчи!',
      imageUrl: '/facts/ucl-night.jpg', // Не забудь добавить сочную картинку ночной ЛЧ
      accentColor: '#2182ff', // Синий цвет ЛЧ
      href: '/ucl/matches' // Ссылка на матчи
    },
    {
      id: 'foden-record-21',
      type: 'classic',
      badge: 'Абсолютный рекорд',
      playerName: 'Фил Фоден',
      teamName: 'Манчестер Сити',
      description: 'Фоден уничтожил АЕК: набрал 21 фэнтези-очко за один матч — лучший показатель среди всех игроков лч.',
      imageUrl: '/facts/foden.jpg',
      accentColor: '#38bdf8',
      stats: [
        { value: '21', label: 'ФЭНТЕЗИ ОЧКО' },
        { value: '3', label: 'ГОЛА' },
        { value: '1', label: 'АССИСТ' }
      ]
    },
    {
      id: 'khvicha-injury',
      type: 'highlight',
      badge: 'Ужасная новость',
      headlineValue: '9',
      headlineUnit: 'МЕСЯЦЕВ',
      playerName: 'Хвича Кварацхелия',
      teamName: 'Пари Сен-Жермен',
      description: 'Хвича выбыл на длительный срок — у вингера «ПСЖ» подозрение на разрыв крестообразных связок.',
      imageUrl: '/facts/khvicha.jpg',
      accentColor: '#ef4444' 
    },
    {
      id: 'guirassy-20',
      type: 'classic',
      badge: 'Элитный клуб',
      playerName: 'Серу Гирасси',
      teamName: 'Боруссия Дортмунд',
      description: 'Гирасси стал вторым игроком в истории «Боруссии», забившим 20+ голов в Лиге чемпионов.',
      imageUrl: '/facts/guirassy.jpg', // Не забудь добавить фото Гирасси
      accentColor: '#fde047', // Желтый цвет Боруссии
      stats: [
        { value: '20+', label: 'Голов в ЛЧ' },
        { value: '2-й', label: 'В истории' }
      ]
    },
    {
      id: 'barcelona-psg-loss',
      type: 'highlight',
      badge: 'Конец серии',
      headlineValue: '4:2',
      headlineUnit: 'ОТ ПСЖ',
      playerName: 'Барселона',
      teamName: 'Сезон 2026/27',
      description: 'Сказка «Барселоны» подошла к концу. Каталонцы проиграли «ПСЖ» 4:2 в гостях, прервав свою идеальную победную серию.',
      imageUrl: '/facts/barcelona.jpg',
      accentColor: '#f87171'
    },
    {
      id: 'yamal-assists',
      type: 'classic',
      badge: 'Магия ассистов',
      playerName: 'Ламин Ямаль',
      teamName: 'Барселона',
      description: 'Первый игрок в этом сезоне, отдавший 10 результативных передач во всех турнирах.',
      imageUrl: '/facts/yamal.jpg',
      accentColor: '#38bdf8',
      stats: [
        { value: '10', label: 'Ассистов' },
        { value: '1-й', label: 'В Европе' }
      ]
    },
    {
      id: 'slavia-winless',
      type: 'highlight',
      badge: 'Антирекорд',
      headlineValue: '2007',
      headlineUnit: 'ГОД',
      playerName: 'Славия',
      teamName: 'Прага',
      description: 'Именно тогда, в сентябре 2007-го, «Славия» одержала свою последнюю на данный момент победу в Лиге чемпионов.',
      imageUrl: '/facts/slavia.jpg',
      accentColor: '#f87171'
    },
    {
      id: 'mbappe-100',
      type: 'classic',
      badge: 'Историческое достижение',
      playerName: 'Килиан Мбаппе',
      teamName: 'Реал Мадрид',
      description: 'Стал третьим лучшим бомбардиром за первые 100 матчей в истории Лиги чемпионов.',
      imageUrl: '/facts/mbappe.jpg',
      accentColor: '#c084fc',
      stats: [
        { value: '100', label: 'Матчей в ЛЧ' },
        { value: '3-й', label: 'В истории' }
      ]
    },
    {
      id: 'bodo-home',
      type: 'highlight',
      badge: 'Домашняя крепость',
      headlineValue: '100%',
      headlineUnit: 'ПОБЕД',
      playerName: 'Буде-Глимт',
      teamName: 'ЛЧ 2026',
      description: 'Норвежский клуб выиграл абсолютно все домашние матчи Лиги чемпионов в 2026 году.',
      imageUrl: '/facts/bodo.jpg',
      accentColor: '#facc15'
    },
    {
      id: 'arsenal-clean',
      type: 'classic',
      badge: 'Стена',
      playerName: 'Арсенал',
      teamName: 'ЛЧ 2026/27',
      description: '«Канониры» — единственный клуб, который ещё ни разу не пропустил в текущем розыгрыше Лиги чемпионов.',
      imageUrl: '/facts/arsenal.jpg',
      accentColor: '#ef4444',
      stats: [
        { value: '0', label: 'Пропущенных' },
        { value: '1', label: 'Такой клуб' }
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
    <div className="bg-[#12141a]/90 backdrop-blur-xl p-4 sm:p-5 rounded-2xl border border-white/[0.08] shadow-2xl relative overflow-hidden">
      
      {/* Шапка виджета */}
      <div className="flex items-center gap-3 mb-4 relative z-10">
        <div className="w-8 h-8 rounded-lg overflow-hidden flex items-center justify-center shrink-0 border border-white/10 shadow-lg bg-black/40">
          <img src="/interesting-stats.png" alt="Стат-Центр" className="w-full h-full object-cover" />
        </div>
        <div className="flex flex-col justify-center">
          <h3 className="text-xs sm:text-sm font-black uppercase tracking-wider text-white">
            Перед свистком
          </h3>
          <p className="text-[10px] text-zinc-500 font-medium mt-0.5">
            Ключевые цифры и расклады на тур
          </p>
        </div>
      </div>

      {/* Карточка (Журнальный стиль) */}
      <div className="relative w-full h-[250px] rounded-xl overflow-hidden group border border-white/[0.08] bg-[#0c1015] shadow-inner">
        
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
              className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none opacity-90 transition-transform duration-1000 group-hover:scale-105"
              onError={(e) => { (e.target as HTMLElement).style.opacity = '0.1'; }}
            />
            
            {/* Темный градиент снизу для идеальной читаемости текста */}
            <div className="absolute inset-0 bg-gradient-to-t from-[#0c1015] via-[#0c1015]/60 to-transparent pointer-events-none" />
            <div className="absolute inset-0 bg-black/20 pointer-events-none" />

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
              
              {/* Если это хайлайт (Тоттенхэм / Барса-ПСЖ) */}
              {current.type === 'highlight' && (
                <div className="flex flex-col mb-3">
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-4xl sm:text-5xl font-black text-white tracking-tighter leading-none drop-shadow-lg">
                      {current.headlineValue}
                    </span>
                    <span 
                      className="text-2xl sm:text-3xl font-black tracking-tight drop-shadow-md"
                      style={{ color: current.accentColor }}
                    >
                      {current.headlineUnit}
                    </span>
                  </div>
                </div>
              )}

              {/* Если это классика (Тарковски) */}
              {current.type === 'classic' && current.stats && (
                <div className="flex flex-col gap-2 mb-4">
                  {current.stats.map((s, idx) => (
                    <div key={idx} className="flex items-center gap-3">
                      <span className="text-2xl font-black text-white tracking-tighter w-10 text-left leading-none drop-shadow-md">
                        {s.value}
                      </span>
                      <span className="text-[11px] font-bold text-zinc-300 uppercase tracking-widest leading-tight">
                        {s.label}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Если это рейтинг (Холанд) */}
              {current.type === 'ranking' && current.stats && (
                <div className="flex flex-col gap-1.5 max-w-[260px] mb-4">
                  {current.stats.map((s, idx) => (
                    <div key={idx} className="flex items-center justify-between border-b border-white/[0.08] pb-1.5">
                      <div className="flex flex-col">
                        {s.sub && <span className="text-[9px] font-bold text-zinc-400 leading-none mb-0.5">{s.sub}</span>}
                        <span className={`text-[12px] font-black uppercase tracking-wide leading-tight ${idx === 2 ? 'text-white' : 'text-zinc-300'}`} style={idx === 2 ? { color: current.accentColor } : {}}>
                          {s.label}
                        </span>
                      </div>
                      <span className={`text-xl font-black tracking-tighter leading-none drop-shadow-sm ${idx === 2 ? 'text-white' : 'text-zinc-200'}`} style={idx === 2 ? { color: current.accentColor } : {}}>
                        {s.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Подписи: Имя, Команда, Описание */}
              <div className="border-t border-white/10 pt-3 mt-1">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[13px] font-black uppercase text-white tracking-wide drop-shadow-md">
                    {current.playerName}
                  </span>
                  {current.teamName && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-zinc-500" />
                      <span className="text-[10px] font-bold text-zinc-400 uppercase tracking-widest">
                        {current.teamName}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[11px] text-zinc-300/90 leading-relaxed font-medium">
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