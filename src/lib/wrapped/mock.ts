import type { WPlayer, WrappedData, WUser } from './types';

// Тестовые данные для разработки дизайна: открой /ucl/wrapped?mock=1 при `npm run dev`.
// Имена игроков для витрины, никнеймы вымышленные.

const pl = (id: number, name: string, team: string): WPlayer => ({ id, name, team, photo: null });

const NAMES = ['Капитан Очевидность', 'Ты (тест)', 'Железный Дровосек', 'Дядя Фёдор', 'Penalty King', 'Yasha'];
const POINTS = [
  [80, 77, 75, 72, 84, 88],
  [79, 43, 52, 62, 82, 74],
  [60, 70, 68, 75, 57, 56],
  [72, 55, 66, 61, 64, 54],
  [65, 80, 70, 71, 40, 36],
  [45, 62, 41, 58, 38, 48],
];

function buildUsers(): WUser[] {
  const cum = POINTS.map((row) => row.reduce<number[]>((acc, v) => [...acc, (acc[acc.length - 1] ?? 0) + v], []));
  return POINTS.map((row, u) => {
    const total = row.reduce((a, b) => a + b, 0);
    return {
      user_id: `u${u}`,
      nickname: NAMES[u],
      avatar_url: null,
      total,
      best: Math.max(...row),
      worst: Math.min(...row),
      stddev: Math.round(Math.sqrt(row.reduce((s, v) => s + (v - total / row.length) ** 2, 0) / row.length) * 100) / 100,
      pred_pts: u < 4 ? 8 : 0,
      cap_bonus: [61, 53, 50, 37, 36, 30][u],
      bench_raw: 40 - u * 3,
      bench_counted: 20 - u * 1.5,
      pred_answered: u < 4 ? 18 : 0,
      pred_correct: u < 4 ? [10, 9, 7, 8][u] : 0,
      event_picked: u === 4 ? 0 : 3,
      event_success: u === 0 || u === 3 ? 1 : 0,
      per_tour: row.map((pts, i) => ({
        n: i + 1,
        gw: 101 + i,
        pts,
        cum: cum[u][i],
        rank: 1 + POINTS.filter((_, k) => cum[k][i] > cum[u][i]).length,
      })),
    };
  }).sort((a, b) => b.total - a.total);
}

export const MOCK_WRAPPED: WrappedData = {
  me: { user_id: 'u1', nickname: NAMES[1], avatar_url: null },
  tours: [1, 2, 3, 4, 5, 6].map((n) => ({ n, gw: 100 + n })),
  total_tours: 8,
  users: buildUsers(),
  my: {
    captains: [
      { n: 1, gw: 101, raw: 13, player: pl(831005, 'Рафинья', 'Барселона'), best: { raw: 19, player: pl(818244, 'Усман Дембеле', 'ПСЖ') } },
      { n: 2, gw: 102, raw: 1, player: pl(978838, 'Майкл Олисе', 'Бавария'), best: { raw: 10, player: pl(818244, 'Усман Дембеле', 'ПСЖ') } },
      { n: 3, gw: 103, raw: 7, player: pl(1402912, 'Ламин Ямаль', 'Барселона'), best: { raw: 7, player: pl(1402912, 'Ламин Ямаль', 'Барселона') } },
      { n: 4, gw: 104, raw: 6, player: pl(826643, 'Килиан Мбаппе', 'Реал Мадрид'), best: { raw: 15, player: pl(1171451, 'Нико Паз', 'Комо') } },
      { n: 5, gw: 105, raw: 16, player: pl(826643, 'Килиан Мбаппе', 'Реал Мадрид'), best: { raw: 16, player: pl(826643, 'Килиан Мбаппе', 'Реал Мадрид') } },
      { n: 6, gw: 106, raw: 10, player: pl(978838, 'Майкл Олисе', 'Бавария'), best: { raw: 10, player: pl(826643, 'Килиан Мбаппе', 'Реал Мадрид') } },
    ],
    favorite: { total: 54, starts: 3, player: pl(826643, 'Килиан Мбаппе', 'Реал Мадрид') },
    traitor: { total: 4, starts: 2, player: pl(803039, 'Жоан Гарсия', 'Барселона') },
    best_bench: { gw: 102, n: 2, raw: 9, player: pl(925097, 'Роналд Араухо', 'Ливерпуль') },
    unique_picks: { count: 27, best: { n: 1, counted: 19, player: pl(818244, 'Усман Дембеле', 'ПСЖ') } },
  },
};
