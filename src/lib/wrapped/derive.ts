import type { WrappedData, WUser } from './types';

export function fmt(value: number, decimals = 1): string {
  return new Intl.NumberFormat('ru-RU', {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function plural(n: number, forms: [string, string, string]): string {
  // Дробные числа в русском склоняются как «1,5 очка»
  if (!Number.isInteger(n)) return forms[1];
  const abs = Math.abs(Math.round(n)) % 100;
  const last = abs % 10;
  if (abs > 10 && abs < 20) return forms[2];
  if (last > 1 && last < 5) return forms[1];
  if (last === 1) return forms[0];
  return forms[2];
}

export const pts = (n: number) => plural(n, ['очко', 'очка', 'очков']);

export function nick(user: Pick<WUser, 'nickname'> | null | undefined): string {
  return user?.nickname?.trim() || 'Менеджер';
}

export function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase();
}

export function getMe(data: WrappedData): WUser | null {
  if (!data.me) return null;
  return data.users.find((u) => u.user_id === data.me!.user_id) ?? null;
}

export function lastRank(user: WUser): number {
  return user.per_tour.length ? user.per_tour[user.per_tour.length - 1].rank : 0;
}

/* ───────────────────────── Титулы (в стиле достижений Steam) ───────────────────────── */

export type Rarity = 'legendary' | 'epic' | 'rare' | 'common';

export interface Title {
  id: string;
  name: string;
  desc: string;
  rarity: Rarity;
}

export const RARITY: Record<Rarity, { label: string; color: string }> = {
  legendary: { label: 'Легендарное', color: '#ffb02e' },
  epic: { label: 'Эпическое', color: '#b86bff' },
  rare: { label: 'Редкое', color: '#4cb3ff' },
  common: { label: 'Обычное', color: '#9aa4b2' },
};

interface TitleDef extends Title {
  /** Чем больше, тем лучше подходит. null — титул не подходит. */
  score: (u: WUser) => number | null;
}

const ranksOne = (u: WUser) => u.per_tour.filter((t) => t.rank === 1).length;

const TITLE_DEFS: TitleDef[] = [
  {
    id: 'iron-leader', name: 'Железный лидер', rarity: 'legendary',
    desc: 'Дольше всех возглавлял таблицу',
    score: (u) => (ranksOne(u) >= 2 ? ranksOne(u) : null),
  },
  {
    id: 'oracle', name: 'Оракул', rarity: 'legendary',
    desc: 'Самые точные прогнозы',
    score: (u) => (u.pred_answered >= 6 ? u.pred_correct / u.pred_answered : null),
  },
  {
    id: 'peak', name: 'Рекордсмен тура', rarity: 'epic',
    desc: 'Лучший результат за один тур',
    score: (u) => u.best,
  },
  {
    id: 'captain', name: 'Повелитель повязки', rarity: 'epic',
    desc: 'Больше всех очков с капитанов',
    score: (u) => u.cap_bonus,
  },
  {
    id: 'swings', name: 'Эмоциональные качели', rarity: 'epic',
    desc: 'Самый большой разброс между турами',
    score: (u) => u.best - u.worst,
  },
  {
    id: 'steady', name: 'Король стабильности', rarity: 'rare',
    desc: 'Самые ровные результаты по турам',
    score: (u) => -u.stddev,
  },
  {
    id: 'comeback', name: 'Камбэкер', rarity: 'rare',
    desc: 'Больше всех поднялся в таблице',
    score: (u) => {
      if (u.per_tour.length < 2) return null;
      const gain = u.per_tour[0].rank - lastRank(u);
      return gain >= 1 ? gain : null;
    },
  },
  {
    id: 'bench', name: 'Хозяин скамейки', rarity: 'rare',
    desc: 'Запасные принесли больше всех очков',
    score: (u) => u.bench_counted,
  },
  {
    id: 'sniper', name: 'Снайпер событий', rarity: 'rare',
    desc: 'Угадал секретные события',
    score: (u) => (u.event_success >= 1 ? u.event_success : null),
  },
];

const FALLBACKS: Title[] = [
  { id: 'dark-horse', name: 'Тёмная лошадка', rarity: 'common', desc: 'Ещё всё впереди' },
  { id: 'fighter', name: 'Боец до конца', rarity: 'common', desc: 'Не пропустил ни одного тура' },
  { id: 'rookie', name: 'Участник Лиги', rarity: 'common', desc: 'Прошёл первую половину сезона' },
];

/** Каждому менеджеру достаётся один титул; редкие титулы раздаются первыми. */
export function assignTitles(users: WUser[]): Map<string, Title> {
  const result = new Map<string, Title>();
  for (const def of TITLE_DEFS) {
    let bestUser: WUser | null = null;
    let bestScore = -Infinity;
    for (const user of users) {
      if (result.has(user.user_id)) continue;
      const score = def.score(user);
      if (score !== null && score > bestScore) {
        bestScore = score;
        bestUser = user;
      }
    }
    if (bestUser) {
      const { score: _score, ...title } = def;
      void _score;
      result.set(bestUser.user_id, title);
    }
  }
  let i = 0;
  for (const user of users) {
    if (!result.has(user.user_id)) {
      result.set(user.user_id, FALLBACKS[i % FALLBACKS.length]);
      i++;
    }
  }
  return result;
}

/* ───────────────────────── Футбольный двойник ───────────────────────── */

export interface Lookalike {
  playerId: number;
  name: string;
  team: string;
  /** Одна строка «почему», собранная из реальной статистики менеджера. */
  short: string;
}

interface Archetype {
  id: string;
  playerId: number;
  name: string;
  team: string;
  /** Метрика, по которой менеджер сравнивается с друзьями. null — архетип не подходит. */
  metric: (u: WUser) => number | null;
  short: (u: WUser) => string;
}

const turns = (n: number) => plural(n, ['тур', 'тура', 'туров']);
const firstRank = (u: WUser) => u.per_tour[0]?.rank ?? 0;

const ARCHETYPES: Archetype[] = [
  {
    id: 'stable', playerId: 259117, name: 'Джошуа Киммих', team: 'Бавария',
    metric: (u) => -u.stddev,
    short: (u) => `Ровный как метроном: разброс по турам всего ${fmt(u.stddev)} ${pts(u.stddev)}`,
  },
  {
    id: 'swings', playerId: 868812, name: 'Винисиус Жуниор', team: 'Реал Мадрид',
    metric: (u) => u.best - u.worst,
    short: (u) => `От ${fmt(u.worst)} до ${fmt(u.best)} ${pts(u.best)} за тур: гений и хаос в одном`,
  },
  {
    id: 'captain', playerId: 151545, name: 'Вирджил ван Дейк', team: 'Ливерпуль',
    metric: (u) => u.cap_bonus,
    short: (u) => `Капитаны принесли +${fmt(u.cap_bonus)} ${pts(u.cap_bonus)}: на повязку можно положиться`,
  },
  {
    id: 'peak', playerId: 839956, name: 'Эрлинг Холанд', team: 'Манчестер Сити',
    metric: (u) => u.best,
    short: (u) => `Рекордный тур — ${fmt(u.best)} ${pts(u.best)}: если бьёшь, то пачками`,
  },
  {
    id: 'leader', playerId: 108579, name: 'Гарри Кейн', team: 'Бавария',
    metric: (u) => {
      const n = ranksOne(u);
      return n >= 1 ? n : null;
    },
    short: (u) => `${ranksOne(u)} ${turns(ranksOne(u))} на первом месте: привык быть на вершине`,
  },
  {
    id: 'star', playerId: 826643, name: 'Килиан Мбаппе', team: 'Реал Мадрид',
    metric: (u) => u.total,
    short: (u) => `${fmt(u.total)} ${pts(u.total)} и место №${lastRank(u)}: все взгляды на тебе`,
  },
  {
    id: 'comeback', playerId: 288205, name: 'Бруну Фернандеш', team: 'Манчестер Юнайтед',
    metric: (u) => {
      const gain = firstRank(u) - lastRank(u);
      return gain >= 1 ? gain : null;
    },
    short: (u) => `Стартовал ${firstRank(u)}-м, финишировал ${lastRank(u)}-м: умеешь тащить концовки`,
  },
  {
    id: 'bench', playerId: 859765, name: 'Фил Фоден', team: 'Манчестер Сити',
    metric: (u) => u.bench_counted,
    short: (u) => `Запасные принесли ${fmt(u.bench_counted)} ${pts(u.bench_counted)}: глубокая скамейка решает`,
  },
  {
    id: 'oracle', playerId: 547410, name: 'Мартин Эдегор', team: 'Арсенал',
    metric: (u) => (u.pred_answered >= 6 ? u.pred_correct / u.pred_answered : null),
    short: (u) => `${u.pred_correct} из ${u.pred_answered} прогнозов угадано: видишь игру на три хода вперёд`,
  },
  {
    id: 'sniper', playerId: 823984, name: 'Лаутаро Мартинес', team: 'Интер',
    metric: (u) => (u.event_success >= 1 ? u.event_success : null),
    short: (u) => `Секретные события: ${u.event_success} из ${u.event_picked}. Бьёшь редко, но метко`,
  },
  {
    id: 'floor', playerId: 70988, name: 'Тибо Куртуа', team: 'Реал Мадрид',
    metric: (u) => u.worst,
    short: (u) => `Даже худший тур — ${fmt(u.worst)} ${pts(u.worst)}: ни одного провала`,
  },
];

const FALLBACK_LOOKALIKE: Archetype = {
  id: 'foundation', playerId: 856714, name: 'Деклан Райс', team: 'Арсенал',
  metric: () => 0,
  short: (u) => `Надёжный фундамент: ${fmt(u.total)} ${pts(u.total)} и всё впереди`,
};

const toLookalike = (a: Archetype, u: WUser): Lookalike => ({
  playerId: a.playerId, name: a.name, team: a.team, short: a.short(u),
});

/**
 * Подбирает каждому менеджеру футболиста по его статистике относительно друзей.
 * Для каждого архетипа считается, насколько менеджер выше среднего по компании (z-оценка),
 * затем пары «менеджер — игрок» раздаются от самых ярких, чтобы у друзей были разные двойники.
 */
export function assignLookalikes(users: WUser[]): Map<string, Lookalike> {
  const candidates: Array<{ user: WUser; arch: Archetype; z: number }> = [];
  for (const arch of ARCHETYPES) {
    const entries = users
      .map((user) => ({ user, value: arch.metric(user) }))
      .filter((e): e is { user: WUser; value: number } => e.value !== null);
    if (entries.length === 0) continue;
    const mean = entries.reduce((s, e) => s + e.value, 0) / entries.length;
    const std = Math.sqrt(entries.reduce((s, e) => s + (e.value - mean) ** 2, 0) / entries.length);
    for (const e of entries) {
      candidates.push({ user: e.user, arch, z: std > 0 ? (e.value - mean) / std : 0 });
    }
  }
  candidates.sort((a, b) => b.z - a.z);

  const result = new Map<string, Lookalike>();
  const usedArchetypes = new Set<string>();
  for (const c of candidates) {
    // Двойник выдаётся только за сильную сторону: ниже среднего по компании сходство не считается
    if (c.z < 0) continue;
    if (result.has(c.user.user_id) || usedArchetypes.has(c.arch.id)) continue;
    result.set(c.user.user_id, toLookalike(c.arch, c.user));
    usedArchetypes.add(c.arch.id);
  }
  for (const user of users) {
    if (!result.has(user.user_id)) result.set(user.user_id, toLookalike(FALLBACK_LOOKALIKE, user));
  }
  return result;
}
