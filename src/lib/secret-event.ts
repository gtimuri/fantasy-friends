// Общий переключатель для приложения и расчёта очков. История доступна всегда.
export const SECRET_EVENT_ENABLED = false;

export function savedEventBonus(league: string, gameweek: number, success: boolean | null) {
  if (!success) return 0;
  if (league === 'epl' && (gameweek === 4 || gameweek === 16)) return 2;
  return league === 'ucl' && gameweek === 103 ? 2 : 0;
}
