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
  icon: string;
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
    id: 'iron-leader', name: 'Железный лидер', icon: '👑', rarity: 'legendary',
    desc: 'Дольше всех возглавлял таблицу',
    score: (u) => (ranksOne(u) >= 2 ? ranksOne(u) : null),
  },
  {
    id: 'oracle', name: 'Оракул', icon: '🔮', rarity: 'legendary',
    desc: 'Самые точные прогнозы',
    score: (u) => (u.pred_answered >= 6 ? u.pred_correct / u.pred_answered : null),
  },
  {
    id: 'peak', name: 'Рекордсмен тура', icon: '🚀', rarity: 'epic',
    desc: 'Лучший результат за один тур',
    score: (u) => u.best,
  },
  {
    id: 'captain', name: 'Повелитель повязки', icon: '🎖️', rarity: 'epic',
    desc: 'Больше всех очков с капитанов',
    score: (u) => u.cap_bonus,
  },
  {
    id: 'swings', name: 'Эмоциональные качели', icon: '🎢', rarity: 'epic',
    desc: 'Самый большой разброс между турами',
    score: (u) => u.best - u.worst,
  },
  {
    id: 'steady', name: 'Король стабильности', icon: '🧘', rarity: 'rare',
    desc: 'Самые ровные результаты по турам',
    score: (u) => -u.stddev,
  },
  {
    id: 'comeback', name: 'Камбэкер', icon: '📈', rarity: 'rare',
    desc: 'Больше всех поднялся в таблице',
    score: (u) => {
      if (u.per_tour.length < 2) return null;
      const gain = u.per_tour[0].rank - lastRank(u);
      return gain >= 1 ? gain : null;
    },
  },
  {
    id: 'bench', name: 'Хозяин скамейки', icon: '🪑', rarity: 'rare',
    desc: 'Запасные принесли больше всех очков',
    score: (u) => u.bench_counted,
  },
  {
    id: 'sniper', name: 'Снайпер событий', icon: '🎯', rarity: 'rare',
    desc: 'Угадал секретные события',
    score: (u) => (u.event_success >= 1 ? u.event_success : null),
  },
];

const FALLBACKS: Title[] = [
  { id: 'dark-horse', name: 'Тёмная лошадка', icon: '🐎', rarity: 'common', desc: 'Ещё всё впереди' },
  { id: 'fighter', name: 'Боец до конца', icon: '🛡️', rarity: 'common', desc: 'Не пропустил ни одного тура' },
  { id: 'rookie', name: 'Участник Лиги', icon: '⚽', rarity: 'common', desc: 'Прошёл лиговую фазу' },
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
