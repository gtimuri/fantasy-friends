/** Refuse changes when the deadline is absent, invalid or reached. */
export function isPastDeadline(deadline: string | null | undefined, now = Date.now()): boolean {
  const timestamp = deadline ? Date.parse(deadline) : NaN;
  return !Number.isFinite(timestamp) || now >= timestamp;
}

/** Captain and vice-captain must be different members of the starting XI. */
export function resolveCaptaincy(starters: number[], captain: number | null, vice: number | null) {
  const selectedCaptain = captain !== null && starters.includes(captain) ? captain : starters[0] ?? null;
  const selectedVice = vice !== null && vice !== selectedCaptain && starters.includes(vice)
    ? vice : starters.find(id => id !== selectedCaptain) ?? null;
  return { captain: selectedCaptain, vice: selectedVice };
}

/** Same captain fallback rule as the scoring engine: minutes, not points. */
export function effectiveCaptainId(captain: number | null, vice: number | null, minutes: Record<number, number>) {
  return captain !== null && (minutes[captain] ?? 0) > 0 ? captain : vice;
}


export function validateSquad(
  starters: number[], bench: number[],
  players: Array<{id: number; position: string; team_id: number | null; price?: number}>,
) {
  const ids = [...starters, ...bench];
  if (starters.length !== 11 || bench.length !== 4 || new Set(ids).size !== 15) return {error: 'Нужны 15 разных игроков: 11 в основе и 4 в запасе.'};
  const selected = ids.map(id => players.find(player => player.id === id));
  if (selected.some(player => !player || player.team_id == null || !Number.isFinite(player.price) || (player.price ?? -1) < 0)) return {error: 'Не удалось проверить клубы и цены игроков.'};
  const team = selected as Array<{id: number; position: string; team_id: number; price: number}>;
  const counts = {G: 0, D: 0, M: 0, F: 0};
  const clubs = new Map<number, number>();
  for (const player of team) {
    if (!(player.position in counts)) return {error: 'Неизвестная позиция игрока.'};
    counts[player.position as keyof typeof counts]++;
    clubs.set(player.team_id, (clubs.get(player.team_id) ?? 0) + 1);
  }
  if (counts.G !== 2 || counts.D !== 5 || counts.M !== 5 || counts.F !== 3) return {error: 'Нужны 2 вратаря, 5 защитников, 5 полузащитников и 3 нападающих.'};
  if (Math.max(...clubs.values()) > 3) return {error: 'В составе больше трёх игроков одного клуба.'};
  if (team[11].position !== 'G') return {error: 'Первый запасной должен быть вратарём.'};
  const spentTenths = team.reduce((sum, player) => sum + Math.round(player.price * 10), 0);
  if (spentTenths > 1000) return {error: 'Бюджет состава превышает 100 млн.'};
  return {spent: spentTenths / 10};
}
