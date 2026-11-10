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
            className="relative grid min-h-[390px] overflow-hidden rounded-[28px] border border-white/10 bg-[#0a111b] shadow-[0_24px_80px_rgba(0,0,0,.3)] md:min-h-[410px] md:grid-cols-[1.12fr_.88fr]"
          >
            <div className="relative z-10 flex min-w-0 flex-col justify-between p-6 sm:p-9">
              <div className="flex items-center justify-between gap-3">
                <span className="inline-flex items-center gap-2 text-[9px] font-black uppercase tracking-[.2em] text-white/65"><span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: current.accentColor }} />{current.badge || 'Статистика тура'}</span>
                <span className="text-[10px] font-semibold tabular-nums text-white/40">{activeIndex + 1} / {facts.length}</span>
              </div>
              <div className="py-7">
                <p className="mb-3 text-[9px] font-black uppercase tracking-[.22em] text-white/35">Главная цифра</p>
                {current.headlineValue && <div className="flex flex-wrap items-end gap-x-3 gap-y-1"><span className="text-[76px] font-black leading-[.78] tracking-[-.085em] text-white sm:text-[104px]">{current.headlineValue}</span>{current.headlineUnit && <span className="pb-1 text-[10px] font-black uppercase tracking-[.18em]" style={{ color: current.accentColor }}>{current.headlineUnit}</span>}</div>}
                {current.playerName && <h4 className="mt-5 text-xl font-black leading-tight tracking-[-.035em] text-white sm:text-2xl">{current.playerName}</h4>}
                <p className="mt-3 max-w-[540px] text-[13px] leading-[1.75] text-white/65 sm:text-sm">{current.description}</p>
                {current.stats && <div className="mt-6 flex flex-wrap gap-x-6 gap-y-3 border-t border-white/10 pt-4">{current.stats.map((stat,index)=><div key={current.id+'-'+index}><div className="text-lg font-black tabular-nums text-white">{stat.value}</div><div className="mt-0.5 text-[8px] font-bold uppercase tracking-[.16em] text-white/40">{stat.label}</div></div>)}</div>}
              </div>
              <div className="flex items-center justify-between gap-3">
                <span className="text-[8px] font-bold uppercase tracking-[.2em] text-white/30">{isUcl ? 'UEFA Champions League' : 'Premier League'}</span>
                <div className="hidden gap-2 sm:flex">
                  <button type="button" aria-label="Предыдущая карточка" onClick={handlePrev} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition hover:bg-white/10">‹</button>
                  <button type="button" aria-label="Следующая карточка" onClick={handleNext} className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/[0.04] text-white transition hover:bg-white/10">›</button>
                </div>
              </div>
            </div>
            <div className="relative min-h-[190px] overflow-hidden border-t border-white/10 md:min-h-full md:border-l md:border-t-0">
              {current.imageUrl ? <img src={current.imageUrl} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full object-cover" onError={(event)=>{event.currentTarget.style.display='none';}} /> : <div className="absolute inset-0" style={{ background: `radial-gradient(circle at 65% 35%, ${current.accentColor}55, transparent 58%), linear-gradient(135deg,#172333,#09111b)` }} />}
              <div className="absolute inset-0 bg-gradient-to-t from-[#0a111b]/65 via-transparent to-transparent md:bg-gradient-to-r md:from-[#0a111b]/30 md:via-transparent md:to-transparent" />
              <div className="absolute bottom-5 right-5 rounded-full border border-white/15 bg-black/25 px-3 py-1.5 text-[8px] font-black uppercase tracking-[.18em] text-white/70 backdrop-blur-md">Тур · {isUcl ? 'ЛЧ' : 'АПЛ'}</div>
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
