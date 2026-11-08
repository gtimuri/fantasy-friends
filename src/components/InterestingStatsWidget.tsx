'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence, PanInfo } from 'framer-motion';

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
  imageUrl?: string;
  accentColor: string;
  stats?: Array<{ value: string; label: string; sub?: string }>;
  href?: string;
}

// Фотографии добавляются вручную в public/facts.
// Имена файлов ниже — готовые пути для каждой карточки.
const EPL_TOUR_10_FACTS: InterestingStatItem[] = [
  {
    id: 'epl-gw10-unowned-stars',
    type: 'highlight',
    badge: 'Игроки тура',
    headlineValue: '13',
    headlineUnit: 'ОЧКОВ',
    playerName: 'Бруну Фернандеш · Тьерно Барри',
    description: 'Лучшие по очкам — и ни в одном из пяти составов.',
    imageUrl: '/facts/epl-gw10-unowned-stars.jpg',
    accentColor: '#d7f36b',
    stats: [{ value: '13', label: 'Бруну' }, { value: '13', label: 'Барри' }],
  },
  {
    id: 'epl-gw10-popular-gross',
    type: 'classic',
    badge: 'Выбор менеджеров',
    headlineValue: '80%',
    headlineUnit: 'ВЛАДЕНИЕ',
    playerName: 'Паскаль Гросс',
    description: 'В четырёх составах из пяти. Итог — 11 очков.',
    imageUrl: '/facts/epl-gw10-popular-gross.jpg',
    accentColor: '#8bd5ff',
    stats: [{ value: '4 / 5', label: 'Составов' }, { value: '11', label: 'Очков' }],
  },
  {
    id: 'epl-gw10-captain-chaos',
    type: 'ranking',
    badge: 'Капитан тура',
    headlineValue: '5',
    headlineUnit: 'РАЗНЫХ КАПИТАНОВ',
    playerName: 'Ни одного совпадения',
    description: 'Лучший капитанский результат — 16 очков. У Холанда — 4.',
    imageUrl: '/facts/epl-gw10-captain-chaos.jpg',
    accentColor: '#f3c969',
    stats: [{ value: '16', label: 'Максимум' }, { value: '4', label: 'Холанд' }],
  },
  {
    id: 'epl-gw10-squad-moves',
    type: 'classic',
    badge: 'Новые имена',
    headlineValue: '+3',
    headlineUnit: 'СОСТАВА',
    playerName: 'Александр Исак',
    description: 'Чаще всех появился в сохранённых составах после 9-го тура.',
    imageUrl: '/facts/epl-gw10-squad-moves.jpg',
    accentColor: '#b9a1ff',
    stats: [{ value: '+3', label: 'Исак' }, { value: '+2', label: 'Райс' }],
  },
  {
    id: 'epl-gw10-manager-of-round',
    type: 'highlight',
    badge: 'Результат тура',
    headlineValue: '84',
    headlineUnit: 'ОЧКА',
    playerName: 'Лучший результат',
    description: 'Средний результат пяти составов — 71,2 очка.',
    imageUrl: '/facts/epl-gw10-manager-of-round.jpg',
    accentColor: '#9de6b2',
    stats: [{ value: '71,2', label: 'Среднее' }, { value: '57,5', label: 'Минимум' }],
  },
  {
    id: 'epl-gw10-title-race',
    type: 'ranking',
    badge: 'Гонка за первое место',
    headlineValue: '16,5',
    headlineUnit: 'ОЧКА ОТРЫВА',
    playerName: 'Лидер против преследователя',
    description: 'За тур отрыв сократился на 7,5 очка.',
    imageUrl: '/facts/epl-gw10-title-race.jpg',
    accentColor: '#f0a6a6',
    stats: [{ value: '24', label: 'Было' }, { value: '16,5', label: 'Стало' }],
  },
];

const UCL_FACTS: InterestingStatItem[] = [
  {
    id: 'ucl-gw4-top-captain',
    type: 'classic',
    badge: 'Капитан тура',
    playerName: 'Килиан Мбаппе',
    description: 'Самый популярный капитан 4-го тура.',
    imageUrl: '/facts/mbappe.jpg',
    accentColor: '#c084fc',
    headlineValue: '3',
    headlineUnit: 'ВЫБОРА',
    stats: [{ value: '6', label: 'Очков' }],
  },
  {
    id: 'ucl-gw4-nico-paz',
    type: 'classic',
    badge: 'Трансфер тура',
    playerName: 'Нико Пас',
    description: 'Главный прирост новых покупок перед туром.',
    imageUrl: '/facts/paz.jpg',
    accentColor: '#38bdf8',
    headlineValue: '+3',
    headlineUnit: 'СОСТАВА',
  },
  {
    id: 'ucl-gw4-ownership',
    type: 'classic',
    badge: 'Выбор тура',
    playerName: 'Ламин Ямаль',
    description: 'Попал в каждый фэнтези-состав тура.',
    imageUrl: '/facts/yamal.jpg',
    accentColor: '#38bdf8',
    headlineValue: '100%',
    headlineUnit: 'ВЛАДЕНИЕ',
    stats: [{ value: '6 / 6', label: 'Составов' }],
  },
  {
    id: 'risser-minus-2',
    type: 'classic',
    badge: 'Неудача тура',
    playerName: 'Робин Риссер',
    description: 'Худший результат среди игроков тура.',
    imageUrl: '/facts/risser.jpg',
    accentColor: '#f87171',
    headlineValue: '-2',
    headlineUnit: 'ОЧКА',
  },
  {
    id: 'dounbia-bench-hero',
    type: 'classic',
    badge: 'Запасной тура',
    playerName: 'Иса Думбия',
    description: 'Лучший результат среди игроков на скамейке.',
    imageUrl: '/facts/doumbia.jpg',
    accentColor: '#00e676',
    headlineValue: '8',
    headlineUnit: 'ОЧКОВ',
  },
  {
    id: 'ucl-gw4-predictions-master',
    type: 'classic',
    badge: 'Прогнозы тура',
    playerName: 'Yasqa & Anita Max Wynn',
    description: 'Три точных прогноза и все бонусные очки.',
    imageUrl: '/facts/predictions-master.jpg',
    accentColor: '#c084fc',
    headlineValue: '3 / 3',
    headlineUnit: 'УГАДАНО',
  },
];

interface InterestingStatsWidgetProps {
  league?: string;
}

export default function InterestingStatsWidget({ league = 'epl' }: InterestingStatsWidgetProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const isUcl = league === 'ucl';
  const facts = isUcl ? UCL_FACTS : EPL_TOUR_10_FACTS;
  const current = facts[activeIndex] || facts[0];

  useEffect(() => setActiveIndex(0), [league]);

  useEffect(() => {
    if (facts.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % facts.length);
    }, 10000);
    return () => window.clearInterval(timer);
  }, [activeIndex, facts.length]);

  if (!current) return null;

  const handlePrev = () => setActiveIndex((prev) => (prev > 0 ? prev - 1 : facts.length - 1));
  const handleNext = () => setActiveIndex((prev) => (prev + 1) % facts.length);
  const handleDragEnd = (_event: MouseEvent | TouchEvent | PointerEvent, info: PanInfo) => {
    if (info.offset.x < -50) handleNext();
    if (info.offset.x > 50) handlePrev();
  };

  return (
    <section className="relative overflow-hidden rounded-[24px] border border-white/10 bg-[#101610] p-3 shadow-xl sm:p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <div className="text-[12px] font-black uppercase tracking-[0.18em] text-white">После свистка</div>
          <p className="mt-1 text-[10px] text-zinc-400">{isUcl ? 'Лига чемпионов' : 'АПЛ · итоги 10-го тура'}</p>
        </div>
        <span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-zinc-300">
          {isUcl ? 'ЛЧ' : 'ТУР 10'}
        </span>
      </div>

      <div className="group relative min-h-[300px] overflow-hidden rounded-[18px] border border-white/10 bg-[#18231b] sm:min-h-[320px]">
        <AnimatePresence mode="wait">
          <motion.article
            key={current.id}
            initial={{ opacity: 0, scale: 1.015 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={handleDragEnd}
            className="relative flex min-h-[300px] cursor-grab flex-col justify-between overflow-hidden p-5 active:cursor-grabbing sm:min-h-[320px] sm:p-7"
          >
            {current.imageUrl && (
              <img
                src={current.imageUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 h-full w-full object-cover"
                onError={(event) => { event.currentTarget.style.display = 'none'; }}
              />
            )}
            <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/65 to-black/25" />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/15" />

            <div className="relative z-10 flex items-center justify-between gap-3">
              <span className="rounded-full border border-white/20 bg-black/25 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.17em] text-white backdrop-blur-sm">
                {current.badge || 'Статистика тура'}
              </span>
              <span className="text-[10px] font-semibold tabular-nums text-white/75">{activeIndex + 1} / {facts.length}</span>
            </div>

            <div className="relative z-10 max-w-[560px] py-6">
              {current.headlineValue && (
                <div className="mb-3 flex flex-wrap items-end gap-x-3 gap-y-1">
                  <span className="text-[64px] font-black leading-[0.85] tracking-[-0.075em] text-white drop-shadow-lg sm:text-[82px]">
                    {current.headlineValue}
                  </span>
                  {current.headlineUnit && (
                    <span className="pb-1 text-[11px] font-extrabold uppercase tracking-[0.16em] sm:text-[13px]" style={{ color: current.accentColor }}>
                      {current.headlineUnit}
                    </span>
                  )}
                </div>
              )}
              {current.playerName && (
                <h4 className="text-[19px] font-bold leading-tight tracking-tight text-white sm:text-[23px]">
                  {current.playerName}
                </h4>
              )}
              <p className="mt-2 max-w-[440px] text-[12px] leading-relaxed text-white/80 sm:text-[13px]">{current.description}</p>
              {current.stats && (
                <div className="mt-4 flex flex-wrap gap-2">
                  {current.stats.map((stat, index) => (
                    <div key={current.id + '-' + index} className="rounded-lg border border-white/15 bg-black/30 px-3 py-2 backdrop-blur-sm">
                      <span className="mr-2 text-[15px] font-black text-white">{stat.value}</span>
                      <span className="text-[9px] font-bold uppercase tracking-wider text-white/65">{stat.label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="relative z-20 flex items-center justify-between">
              <span className="text-[9px] font-semibold uppercase tracking-[0.15em] text-white/50">
                {isUcl ? 'UEFA Champions League' : 'Premier League'}
              </span>
              <div className="hidden gap-2 sm:flex">
                <button type="button" aria-label="Предыдущая карточка" onClick={handlePrev} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white transition hover:bg-white/20">‹</button>
                <button type="button" aria-label="Следующая карточка" onClick={handleNext} className="flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-black/30 text-white transition hover:bg-white/20">›</button>
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          {facts.map((fact, index) => (
            <button
              key={fact.id}
              type="button"
              aria-label={'Открыть карточку ' + (index + 1)}
              onClick={() => setActiveIndex(index)}
              className={'h-1.5 rounded-full transition-all ' + (index === activeIndex ? 'w-7 bg-[#d7f36b]' : 'w-1.5 bg-white/20 hover:bg-white/45')}
            />
          ))}
        </div>
        <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-zinc-500">Свайпните для просмотра</span>
      </div>
    </section>
  );
}
