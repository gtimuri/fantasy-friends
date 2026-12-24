export function fmtPoints(n: number): string {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(n);
}

export function initials(name: string): string {
  return name.trim().slice(0, 2).toUpperCase();
}

export const surname = (name: string) => name.trim().split(' ').slice(-1)[0] || name;
