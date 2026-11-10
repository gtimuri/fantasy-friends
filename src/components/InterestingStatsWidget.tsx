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
    <section className="relative w-full overflow-hidden rounded-[30px] border border-white/10 bg-[#07101a]/75 p-4 shadow-[0_24px_70px_rgba(0,0,0,.22)] backdrop-blur-xl sm:rounded-[34px] sm:p-6">
      <div className="mb-5 flex items-end justify-between gap-3 px-1">
        <div>
          <div className="text-[13px] font-black uppercase tracking-[0.2em] text-white">После свистка</div>
          <p className="mt-1 text-[10px] text-zinc-400">{isUcl ? 'Лига чемпионов' : 'АПЛ · итоги 10-го тура'}</p>
        </div>
        <span className="rounded-full border border-white/10 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-zinc-300">
          {isUcl ? 'ЛЧ' : 'ТУР 10'}
        </span>
      </div>

      <div className="group relative min-h-[350px] overflow-hidden rounded-[26px] border border-white/10 bg-[#18231b] sm:min-h-[390px]">
        <AnimatePresence mode="wait">
          <motion.article
            key={current.id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={handleDragEnd}
            className="relative isolate flex min-h-[470px] overflow-hidden rounded-[28px] border border-white/10 bg-[#0a111b] shadow-[0_24px_80px_rgba(0,0,0,.3)] sm:min-h-[500px] md:min-h-[460px]"
          >
            <div className="absolute inset-0 -z-20 bg-[#101d2a]" style={{ backgroundImage: `radial-gradient(circle at 78% 28%, ${current.accentColor}55, transparent 38%), linear-gradient(135deg,#172333,#09111b)` }} />
            {current.imageUrl ? (
              <img
                src={current.imageUrl}
                alt=""
                aria-hidden="true"
                className="absolute inset-0 -z-10 h-full w-full object-cover object-[65%_35%] md:object-[70%_center]"
                onError={(event) => { event.currentTarget.style.display = 'none'; }}
              />
            ) : null}
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(90deg,rgba(5,12,21,.98)_0%,rgba(5,12,21,.88)_42%,rgba(5,12,21,.25)_100%)] md:bg-[linear-gradient(90deg,rgba(5,12,21,.98)_0%,rgba(5,12,21,.88)_38%,rgba(5,12,21,.22)_76%,rgba(5,12,21,.08)_100%)]" />
            <div className="absolute inset-0 -z-10 bg-[linear-gradient(0deg,rgba(5,12,21,.94)_0%,rgba(5,12,21,.5)_48%,rgba(5,12,21,.12)_100%)] md:bg-transparent" />

            <div className="relative z-10 flex w-full flex-col justify-between p-5 sm:p-8 md:max-w-[72%] md:p-9">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-black/20 px-3 py-2 text-[9px] font-black uppercase tracking-[.19em] text-white/85 backdrop-blur-md">
                  <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: current.accentColor }} />
                  {current.badge || 'Статистика тура'}
                </span>
                <span className="text-[10px] font-semibold tabular-nums text-white/65">{activeIndex + 1} / {facts.length}</span>
              </div>

              <div className="mt-auto max-w-[620px] pt-24 sm:pt-28 md:pt-12">
                {current.playerName ? (
                  <p className="mb-3 text-xs font-bold uppercase tracking-[.12em] text-white/65 sm:text-sm">{current.playerName}</p>
                ) : null}
                {current.headlineValue ? (
                  <div className="flex flex-wrap items-end gap-x-3 gap-y-2">
                    <span className="text-[clamp(5.5rem,13vw,9.5rem)] font-black leading-[.76] tracking-[-.09em] text-white drop-shadow-[0_4px_24px_rgba(0,0,0,.22)]">{current.headlineValue}</span>
                    {current.headlineUnit ? (
                      <span className="mb-1.5 max-w-[150px] text-[10px] font-black uppercase leading-[1.5] tracking-[.2em] sm:text-xs" style={{ color: current.accentColor }}>{current.headlineUnit}</span>
                    ) : null}
                  </div>
                ) : null}
                <p className="mt-5 max-w-[500px] text-sm leading-[1.7] text-white/80 sm:text-[15px]">{current.description}</p>

                {current.stats?.length ? (
                  <div className="mt-7 grid max-w-[520px] grid-cols-2 gap-2 sm:mt-8 sm:gap-3">
                    {current.stats.map((stat, index) => (
                      <div key={current.id + '-' + index} className="min-w-0 border-l-2 bg-black/20 px-3 py-3 backdrop-blur-sm sm:px-4 sm:py-3.5" style={{ borderColor: current.accentColor }}>
                        <div className="text-2xl font-black leading-none tracking-tight text-white sm:text-3xl">{stat.value}</div>
                        <div className="mt-2 text-[9px] font-bold uppercase tracking-[.16em] text-white/55 sm:text-[10px]">{stat.label}</div>
                        {stat.sub ? <div className="mt-1 text-[10px] text-white/45">{stat.sub}</div> : null}
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>

              <div className="mt-8 flex items-center justify-between gap-3 border-t border-white/15 pt-4">
                <span className="text-[8px] font-bold uppercase tracking-[.2em] text-white/45">{isUcl ? 'UEFA Champions League' : 'Premier League'}</span>
                <div className="hidden gap-2 sm:flex">
                  <button type="button" aria-label="Предыдущая карточка" onClick={handlePrev} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/20 text-white backdrop-blur-md transition hover:bg-white/15">‹</button>
                  <button type="button" aria-label="Следующая карточка" onClick={handleNext} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-black/20 text-white backdrop-blur-md transition hover:bg-white/15">›</button>
                </div>
              </div>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>

      <div className="mt-4 flex items-center justify-between gap-3">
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
