import { timingSafeEqual } from 'node:crypto';

function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}

/**
 * Vercel Cron сам шлёт заголовок `Authorization: Bearer <CRON_SECRET>`,
 * если переменная CRON_SECRET задана в проекте.
 * Для ручного запуска можно передать тот же заголовок.
 * Если CRON_SECRET не задан, доступ закрыт всем.
 */
export function isCronAuthorized(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const header = request.headers.get('authorization') ?? '';
  return safeEqual(header, `Bearer ${secret}`);
}
