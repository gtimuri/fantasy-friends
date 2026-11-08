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

const EPL_TOUR_10_FACTS: InterestingStatItem[] = [
  {
    id: 'epl-gw10-unowned-stars',
    type: 'highlight',
    title: 'Никто не заметил',
    badge: 'Главная история тура',
    headlineValue: '13',
    headlineUnit: 'ОЧКОВ ЗА ТУР',
    playerName: 'Бруну Фернандеш · Тьерно Барри',
    teamName: 'Лучшие игроки тура',
    description: 'Оба набрали по 13 очков, но ни один из пяти менеджеров не включил их в сохранённый состав. Самые результативные варианты оказались вне поля зрения.',
    accentColor: '#d7f36b',
    stats: [
      { value: '13', label: 'БРУНУ ФЕРНАНДЕШ' },
      { value: '13', label: 'ТЬЕРНО БАРРИ' },
    ],
  },
  {
    id: 'epl-gw10-popular-gross',
    type: 'classic',
    title: 'Народный выбор',
    badge: 'Выбор менеджеров',
    headlineValue: '80%',
    headlineUnit: 'ВЛАДЕНИЕ',
    playerName: 'Паскаль Гросс',
    teamName: 'Брайтон',
    description: 'Гросс оправдал доверие большинства менеджеров: 11 очков за тур и место в четырёх из пяти сохранённых составов.',
    accentColor: '#8bd5ff',
    stats: [
      { value: '4 из 5', label: 'СОСТАВОВ' },
      { value: '11', label: 'ОЧКОВ ЗА ТУР' },
    ],
  },
  {
    id: 'epl-gw10-captain-chaos',
    type: 'ranking',
    title: 'Капитанская рулетка',
    badge: 'Решение тура',
    headlineValue: '5',
    headlineUnit: 'РАЗНЫХ КАПИТАНОВ',
    playerName: 'От Габриэла до Холанда',
    teamName: 'Ни одного повторного выбора',
    description: 'Все пять менеджеров выбрали разных капитанов. Самые удачные решения принесли по 16 очков с учётом множителя, а капитанство Холанда — только 4.',
    accentColor: '#f3c969',
    stats: [
      { value: '16', label: 'Габриэл / Эванилсон', sub: 'Лучший результат с множителем' },
      { value: '14', label: 'Раян Шерки', sub: 'С капитанским множителем' },
      { value: '12', label: 'Максим Де Кёйпер', sub: 'С капитанским множителем' },
      { value: '4', label: 'Эрлинг Холанд', sub: 'С капитанским множителем' },
    ],
  },
  {
    id: 'epl-gw10-squad-moves',
    type: 'classic',
    title: 'Главный новичок',
    badge: 'Изменения составов',
    headlineValue: '+3',
    headlineUnit: 'СОСТАВА',
    playerName: 'Александр Исак',
    teamName: 'Самое частое новое появление',
    description: 'По сравнению с сохранёнными составами 9-го тура Исак появился в трёх новых командах. Деклан Райс — в двух.',
    accentColor: '#b9a1ff',
    stats: [
      { value: '+3', label: 'АЛЕКСАНДР ИСАК' },
      { value: '+2', label: 'ДЕКЛАН РАЙС' },
    ],
  },
  {
    id: 'epl-gw10-manager-of-round',
    type: 'highlight',
    title: 'Менеджер тура',
    badge: 'Лучший результат',
    headlineValue: '84',
    headlineUnit: 'ОЧКА',
    playerName: 'Лучший результат тура',
    teamName: 'Без раскрытия имени менеджера',
    description: 'Лучший менеджер набрал 84 очка — почти на 13 больше среднего результата. В среднем пять команд заработали 71,2 очка.',
    accentColor: '#9de6b2',
    stats: [
      { value: '71,2', label: 'СРЕДНИЙ РЕЗУЛЬТАТ' },
      { value: '57,5', label: 'МИНИМУМ ЗА ТУР' },
    ],
  },
  {
    id: 'epl-gw10-title-race',
    type: 'ranking',
    title: 'Погоня за лидером',
    badge: 'Гонка за титул',
    headlineValue: '−7,5',
    headlineUnit: 'ОЧКА ОТРЫВА',
    playerName: 'Разрыв между 1-м и 2-м местом',
    teamName: 'После десятого тура',
    description: 'За один тур преследователь отыграл 7,5 очка. Отрыв лидера сократился с 24 до 16,5 — борьба за первое место становится плотнее.',
    accentColor: '#f0a6a6',
    stats: [
      { value: '24', label: 'ПОСЛЕ 9-ГО ТУРА' },
      { value: '16,5', label: 'ПОСЛЕ 10-ГО ТУРА' },
    ],
  },
];

const UCL_FACTS: InterestingStatItem[] = [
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
      { value: '6', label: 'ОЧКОВ ЗА ТУР' },
    ],
  },
  {
    id: 'ucl-gw4-nico-paz',
    type: 'classic',
    badge: 'Трансферный прорыв',
    playerName: 'Нико Паз',
    teamName: 'Лига чемпионов',
    description: 'Главный любимец перед 4-м туром: полузащитник показал максимальный прирост новых покупок в составах.',
    imageUrl: '/facts/paz.jpg',
    accentColor: '#38bdf8',
    stats: [
      { value: '+3', label: 'ПРИРОСТ СОСТАВОВ' },
      { value: '3', label: 'ВСЕГО В СОСТАВАХ' },
    ],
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
      { value: '100%', label: 'ВЛАДЕНИЕ' },
    ],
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
      { value: '№ 1', label: 'ХУДШИЙ РЕЗУЛЬТАТ' },
    ],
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
      { value: '№ 1', label: 'СРЕДИ ЗАПАСНЫХ' },
    ],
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
      { value: '+3', label: 'ДОПОЛНИТЕЛЬНЫХ ОЧКА' },
    ],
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

  useEffect(() => {
    setActiveIndex(0);
  }, [league]);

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
    <section className="relative overflow-hidden rounded-[26px] border border-white/[0.09] bg-[#101610] p-4 shadow-2xl sm:p-5">
      <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full opacity-[0.12] blur-3xl" style={{ background: current.accentColor }} />
      <div className="relative z-10 mb-4 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-lg font-black text-[#d7f36b]">90</div>
          <div className="min-w-0">
            <div className="text-[12px] font-black uppercase tracking-[0.19em] text-white">После свистка</div>
            <p className="mt-1 text-[10px] font-medium text-zinc-400">
              {isUcl ? 'Лига чемпионов · отдельная статистика' : 'АПЛ · итоги 10-го тура'}
            </p>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-white/10 bg-white/[0.05] px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.15em] text-zinc-300">
          {isUcl ? 'ЛЧ' : 'ТУР 10'}
        </span>
      </div>

      <div className="group relative min-h-[315px] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#151d17] sm:min-h-[300px]">
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(115deg,rgba(215,243,107,0.07),transparent_48%,rgba(255,255,255,0.025))]" />
        <div className="pointer-events-none absolute -right-5 top-1/2 hidden -translate-y-1/2 select-none text-[190px] font-black leading-none tracking-[-0.12em] text-white/[0.035] sm:block">
          {String(activeIndex + 1).padStart(2, '0')}
        </div>

        <button
          type="button"
          aria-label="Предыдущая карточка"
          onClick={handlePrev}
          className="absolute left-3 top-1/2 z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/35 text-lg text-white opacity-0 backdrop-blur transition hover:bg-white/15 group-hover:opacity-100 sm:flex"
        >
          ‹
        </button>
        <button
          type="button"
          aria-label="Следующая карточка"
          onClick={handleNext}
          className="absolute right-3 top-1/2 z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/15 bg-black/35 text-lg text-white opacity-0 backdrop-blur transition hover:bg-white/15 group-hover:opacity-100 sm:flex"
        >
          ›
        </button>

        <AnimatePresence mode="wait">
          <motion.article
            key={current.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24 }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.12}
            onDragEnd={handleDragEnd}
            className="group relative z-10 flex min-h-[315px] cursor-grab flex-col justify-between p-5 active:cursor-grabbing sm:min-h-[300px] sm:p-7"
          >
            {current.imageUrl && (
              <>
                <img
                  src={current.imageUrl}
                  alt={current.playerName || 'Иллюстрация статистики'}
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-25"
                  onError={(event) => { event.currentTarget.style.display = 'none'; }}
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#111912] via-[#111912]/95 to-[#111912]/65" />
              </>
            )}

            <div className="relative flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: current.accentColor }} />
                <span className="text-[9px] font-black uppercase tracking-[0.2em] text-zinc-300">{current.badge || 'Статистика тура'}</span>
              </div>
              <span className="rounded-md border border-white/10 bg-black/20 px-2 py-1 text-[10px] font-bold tabular-nums text-zinc-300">
                {activeIndex + 1} / {facts.length}
              </span>
            </div>

            <div className="relative mt-7">
              <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.2em] text-zinc-400">
                {String(activeIndex + 1).padStart(2, '0')} — {isUcl ? 'UEFA CHAMPIONS LEAGUE' : 'PREMIER LEAGUE'}
              </p>
              <h4 className="mb-4 max-w-[620px] text-[25px] font-semibold leading-[1.05] tracking-[-0.045em] text-white sm:text-[34px]">
                {current.title || current.badge}
              </h4>

              {current.headlineValue && (
                <div className="mb-4 flex flex-wrap items-end gap-x-3 gap-y-1">
                  <span className="text-[58px] font-black leading-[0.86] tracking-[-0.075em] text-white sm:text-[72px]" style={{ textShadow: '0 8px 35px rgba(0,0,0,.25)' }}>
                    {current.headlineValue}
                  </span>
                  {current.headlineUnit && (
                    <span className="pb-1 text-[11px] font-extrabold uppercase tracking-[0.16em] sm:text-[13px]" style={{ color: current.accentColor }}>
                      {current.headlineUnit}
                    </span>
                  )}
                </div>
              )}

              {current.stats && (
                <div className={'mb-4 grid gap-2 ' + (current.stats.length > 2 ? 'grid-cols-2 max-w-[560px]' : 'grid-cols-2 max-w-[430px]')}>
                  {current.stats.map((stat, index) => (
                    <div key={current.id + '-' + index} className="min-w-0 border-l pl-3 py-1" style={{ borderColor: current.accentColor + '80' }}>
                      <div className="text-[19px] font-black leading-none tracking-tight text-white sm:text-[22px]">{stat.value}</div>
                      <div className="mt-1 text-[8px] font-bold uppercase leading-snug tracking-[0.12em] text-zinc-300 sm:text-[9px]">{stat.label}</div>
                      {stat.sub && <div className="mt-1 text-[8px] leading-snug text-zinc-500">{stat.sub}</div>}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="relative border-t border-white/10 pt-3">
              <div className="mb-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                {current.playerName && <span className="text-[11px] font-extrabold uppercase tracking-[0.07em] text-white">{current.playerName}</span>}
                {current.teamName && <span className="text-[9px] font-semibold uppercase tracking-[0.12em] text-zinc-500">{current.teamName}</span>}
              </div>
              <p className="max-w-[760px] text-[11px] leading-[1.55] text-zinc-300 sm:text-xs">{current.description}</p>
            </div>
          </motion.article>
        </AnimatePresence>
      </div>

      <div className="relative z-10 mt-3 flex items-center justify-between gap-3">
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
        <span className="text-[9px] font-semibold uppercase tracking-[0.14em] text-zinc-500">Листайте, чтобы увидеть все истории</span>
      </div>
    </section>
  );
}
