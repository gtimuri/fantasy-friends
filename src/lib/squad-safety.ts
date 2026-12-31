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
