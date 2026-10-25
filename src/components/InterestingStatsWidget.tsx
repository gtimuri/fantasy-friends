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
    // 1. Антирекорд МЮ
    {
      id: 'man-united-streak',
      type: 'highlight',
      badge: 'Антирекорд',
      headlineValue: 'ХУДШАЯ',
      headlineUnit: 'СЕРИЯ',
      playerName: 'Манчестер Юнайтед',
      teamName: 'АПЛ',
      description: '«МЮ» повторил худшую безвыигрышную серию клуба в 21-м веке – рекорд был установлен при ван Гале в 2015 году.',
      imageUrl: '/facts/man-united_1.jpg',
      accentColor: '#ef4444' // Красный
    },
    // 2. Худший игрок
    {
  id: 'gw-worst-performers',
  type: 'ranking',
  badge: 'Катастрофа тура',
  playerName: 'Антисборная',
  teamName: 'Худшие игроки',
  description: 'Сразу 6 футболистов ушли в жесткий минус по итогам тура.',
  imageUrl: '/facts/facepalm.jpg', // Добавь фото разочарованного игрока (например, Палмера)
  accentColor: '#ef4444', // Красный цвет провала
  stats: [
    { label: 'Майк Пендерс', sub: 'Челси • 90 мин', value: '-2' },
    { label: 'Оливье Боскальи', sub: 'Брайтон • 45 мин', value: '-2' },
    { label: 'Марк Гехи', sub: 'Манчестер Сити • 45 мин', value: '-2' },
    { label: 'В. Миколенко', sub: 'Эвертон • 74 мин', value: '-1' },
    { label: 'Дж. Доннарумма', sub: 'Ман Сити • 90 мин', value: '-1' },
    { label: 'Коул Палмер', sub: 'Челси • 80 мин', value: '-1' }
  ]
},
    {
      id: 'tottenham-chelsea',
      type: 'highlight',
      badge: 'Сенсация',
      headlineValue: 'СНОВА',
      headlineUnit: 'ПОБЕДА',
      playerName: 'Тоттенхэм',
      teamName: 'АПЛ',
      description: '«Тоттенхэм» в гостях неожиданно обыграл «Челси» – это всего лишь вторая победа клуба в АПЛ в этом сезоне.',
      imageUrl: '/facts/tottenham.jpg',
      accentColor: '#7f7e8d' 
    },
    {
      id: 'chelsea-streak',
      type: 'highlight',
      badge: 'Кризис',
      headlineValue: '8',
      headlineUnit: 'МЕСЯЦЕВ',
      playerName: 'Челси',
      teamName: 'АПЛ',
      description: '«Челси» не выигрывал три матча АПЛ подряд уже восемь месяцев.',
      imageUrl: '/facts/chelsea.jpg',
      accentColor: '#38bdf8'
    },
    {
      id: 'arsenal-title-race',
      type: 'classic',
      badge: 'Гонка за титулом',
      playerName: 'Арсенал',
      teamName: 'АПЛ',
      description: '«Арсенал» сравнялся с «Сити» по очкам в таблице АПЛ! Оба гола забили центральные защитники «канониров».',
      imageUrl: '/facts/arsenal.jpg',
      accentColor: '#ef4444',
      stats: [
        { value: '=', label: 'ОЧКОВ С СИТИ' },
        { value: '2', label: 'ГОЛА ЗАЩИТНИКОВ' }
      ]
    }
  ],
  ucl: [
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
      id: 'barcelona-18-conceded',
      type: 'highlight',
      badge: 'Антирекорд',
      headlineValue: '18',
      headlineUnit: 'МАТЧЕЙ',
      playerName: 'Барселона',
      teamName: 'Лига Чемпионов',
      description: '«Барселона» пропускает 18 матчей ЛЧ подряд – это худшая серия среди испанских клубов.',
      imageUrl: '/facts/barcelona.jpg',
      accentColor: '#f87171'
    },
    {
      id: 'bayern-40-home',
      type: 'highlight',
      badge: 'Домашняя крепость',
      headlineValue: '40',
      headlineUnit: 'МАТЧЕЙ',
      playerName: 'Бавария',
      teamName: 'Мюнхен',
      description: '«Бавария» не проигрывает дома на общем этапе ЛЧ уже 40 матчей подряд – фантастическая серия длится с декабря 2013 года.',
      imageUrl: '/facts/bayern.jpg',
      accentColor: '#dc052d'
    },
    {
      id: 'diomande-vs-vini',
      type: 'classic',
      badge: 'Эффективность',
      playerName: 'Ян Диоманде',
      teamName: 'Реал Мадрид',
      description: 'Диоманде за 20 минут оформил столько же голевых действий, сколько Винисиус за последние 9 матчей.',
      imageUrl: '/facts/diomande.jpg',
      accentColor: '#00e676',
      stats: [
        { value: '20', label: 'МИНУТ' },
        { value: '9', label: 'МАТЧЕЙ ВИНИ' }
      ]
    },
    {
      id: 'kane-ronaldo',
      type: 'highlight',
      badge: 'В шаге от легенды',
      headlineValue: '1',
      headlineUnit: 'МАТЧ',
      playerName: 'Харри Кейн',
      teamName: 'Бавария',
      description: 'Кейн всего в одном матче от того, чтобы сравняться с рекордом Роналду по голам в матчах ЛЧ подряд.',
      imageUrl: '/facts/kane.jpg',
      accentColor: '#fbbf24'
    },
    {
      id: 'real-cska',
      type: 'classic',
      badge: 'Интересный факт',
      playerName: 'Реал Мадрид',
      teamName: 'Еврокубки',
      description: '«Реал» не смог забить лишь ЦСКА в 2018 году за последние 90 домашних матчей в еврокубках.',
      imageUrl: '/facts/real.jpg',
      accentColor: '#c084fc',
      stats: [
        { value: '90', label: 'МАТЧЕЙ' },
        { value: '1', label: 'БЕЗ ГОЛОВ' }
      ]
    },
    {
      id: 'man-united-loss',
      type: 'highlight',
      badge: 'Провал',
      headlineValue: '4',
      headlineUnit: 'ГОЛА',
      playerName: 'Манчестер Юнайтед',
      teamName: 'Лига Чемпионов',
      description: '«Юнайтед» в четвёртый раз в истории проиграл матч ЛЧ, пропустив четыре гола.',
      imageUrl: '/facts/man-united.jpg',
      accentColor: '#ef4444'
    },
    {
      id: 'batrakov-record',
      type: 'classic',
      badge: 'Гордость',
      playerName: 'Алексей Батраков',
      teamName: 'Галатасарай',
      description: 'Батраков стал первым россиянином за 16 лет, забившим в 2 матчах ЛЧ подряд за иностранный клуб, и первым в целом после Антона Миранчука.',
      imageUrl: '/facts/batrakov.jpg',
      accentColor: '#38bdf8',
      stats: [
        { value: '16', label: 'ЛЕТ' },
        { value: '2', label: 'МАТЧА ПОДРЯД' }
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
              
              {/* Если это хайлайт */}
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

              {/* Если это классика */}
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
              <div className="border-t border-white/10 pt-2.5 mt-1.5">
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[12px] sm:text-[13px] font-black uppercase text-white tracking-wide drop-shadow-md">
                    {current.playerName}
                  </span>
                  {current.teamName && (
                    <>
                      <span className="w-1 h-1 rounded-full bg-zinc-500 shrink-0" />
                      <span className="text-[9px] sm:text-[10px] font-bold text-zinc-400 uppercase tracking-widest truncate">
                        {current.teamName}
                      </span>
                    </>
                  )}
                </div>
                <p className="text-[10px] sm:text-[11px] text-zinc-300/90 leading-tight font-medium line-clamp-2">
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