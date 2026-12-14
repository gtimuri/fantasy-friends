import { useId, type ReactNode } from 'react';
import type { Rarity } from '@/lib/wrapped/derive';

/** Палитра иконок по редкости: [светлый, тёмный] для градиента значка. */
const PALETTE: Record<Rarity, { from: string; to: string; frame: string }> = {
  legendary: { from: '#ffe08a', to: '#ff9f1a', frame: '#ffb02e' },
  epic: { from: '#e3c2ff', to: '#8f3dff', frame: '#b86bff' },
  rare: { from: '#b4e2ff', to: '#2f8cff', frame: '#4cb3ff' },
  common: { from: '#e3e8ef', to: '#8793a3', frame: '#9aa4b2' },
};

type GlyphRenderer = (fill: string) => ReactNode;
const DARK = '#0b1226';

/** Все глифы нарисованы в квадрате 48×48. */
const GLYPHS: Record<string, GlyphRenderer> = {
  // Корона
  'iron-leader': (f) => (
    <>
      <path d="M7 35 L5 14 L16 23 L24 8 L32 23 L43 14 L41 35 Z" fill={f} />
      <rect x="7" y="37" width="34" height="5" rx="2.5" fill={f} />
      <circle cx="5" cy="13" r="3" fill={f} /><circle cx="24" cy="7" r="3" fill={f} /><circle cx="43" cy="13" r="3" fill={f} />
      <circle cx="16" cy="39.5" r="1.3" fill={DARK} opacity=".3" /><circle cx="24" cy="39.5" r="1.3" fill={DARK} opacity=".3" /><circle cx="32" cy="39.5" r="1.3" fill={DARK} opacity=".3" />
    </>
  ),
  // Хрустальный шар на подставке
  oracle: (f) => (
    <>
      <circle cx="24" cy="20" r="15.5" fill={f} />
      <ellipse cx="18" cy="14" rx="5.4" ry="3.3" transform="rotate(-32 18 14)" fill="#fff" opacity=".55" />
      <path d="M14.5 44 L17.5 36.5 H30.5 L33.5 44 Z" fill={f} />
      <rect x="12" y="32" width="24" height="5.5" rx="2.75" fill={f} />
      <rect x="12" y="32" width="24" height="5.5" rx="2.75" fill={DARK} opacity=".18" />
      <path d="M38 3 l1.6 4 4 1.6 -4 1.6 L38 14.2 l-1.6 -4 L32.4 8.6 l4 -1.6 Z" fill="#fff" />
      <path d="M9 4 l1 2.6 2.6 1 -2.6 1 L9 11.2 l-1 -2.6 L5.4 7.6 l2.6 -1 Z" fill="#fff" opacity=".8" />
    </>
  ),
  // Ракета
  peak: (f) => (
    <>
      <path d="M24 3 C32 9 34 20 31.5 31 H16.5 C14 20 16 9 24 3 Z" fill={f} />
      <circle cx="24" cy="17" r="4.4" fill={DARK} /><circle cx="24" cy="17" r="2.7" fill="#7fd4ff" />
      <path d="M16.5 24 L8 34 V38 L17 33 Z" fill={f} /><path d="M31.5 24 L40 34 V38 L31 33 Z" fill={f} />
      <path d="M19.5 33 Q24 46 28.5 33 Z" fill="#ff7a1a" /><path d="M21.8 33 Q24 41 26.2 33 Z" fill="#ffd23a" />
    </>
  ),
  // Капитанская повязка
  captain: (f) => (
    <>
      <path d="M5 14 Q24 7 43 14 L43 34 Q24 41 5 34 Z" fill={f} />
      <path d="M9 17.8 Q24 12.8 39 17.8" stroke={DARK} strokeOpacity=".35" strokeWidth="1.3" strokeDasharray="2.6 2.6" fill="none" />
      <path d="M9 31 Q24 36 39 31" stroke={DARK} strokeOpacity=".35" strokeWidth="1.3" strokeDasharray="2.6 2.6" fill="none" />
      <text x="24" y="30.5" textAnchor="middle" fontSize="19" fontWeight="900" fill={DARK} fontFamily="system-ui, Arial, sans-serif">C</text>
    </>
  ),
  // Американские горки
  swings: (f) => (
    <>
      <path d="M10 38 V44 M18 16 V44 M31 37 V44 M42 20 V44" stroke={f} strokeWidth="2" opacity=".45" strokeLinecap="round" />
      <path d="M4 38 C10 38 10 12 18 12 C27 12 24 34 31 34 C38 34 38 18 44 16" stroke={f} strokeWidth="4.6" fill="none" strokeLinecap="round" />
      <circle cx="18" cy="9.2" r="4.2" fill="#fff" /><circle cx="18" cy="9.2" r="1.8" fill={DARK} opacity=".55" />
    </>
  ),
  // Пузырьковый уровень — стабильность
  steady: (f) => (
    <>
      <rect x="4" y="15" width="40" height="18" rx="9" fill={f} />
      <rect x="15" y="19.5" width="18" height="9" rx="4.5" fill={DARK} opacity=".5" />
      <ellipse cx="24" cy="24" rx="4.6" ry="3.4" fill="#d5fbff" />
      <rect x="10.4" y="19" width="1.8" height="10" rx=".9" fill={DARK} opacity=".35" /><rect x="35.8" y="19" width="1.8" height="10" rx=".9" fill={DARK} opacity=".35" />
    </>
  ),
  // График вверх
  comeback: (f) => (
    <>
      <path d="M5 43 H43" stroke={f} strokeWidth="2.4" opacity=".45" strokeLinecap="round" />
      <path d="M5 35 L17 23 L25 29 L39 13" stroke={f} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M28 11 H41 V24" stroke={f} strokeWidth="5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // Скамейка
  bench: (f) => (
    <>
      <rect x="5" y="12" width="38" height="6.5" rx="3.2" fill={f} />
      <rect x="10" y="17" width="4" height="7" fill={f} /><rect x="34" y="17" width="4" height="7" fill={f} />
      <rect x="5" y="23" width="38" height="7.5" rx="3.7" fill={f} />
      <rect x="9" y="29" width="5.4" height="13" rx="2.7" fill={f} /><rect x="33.6" y="29" width="5.4" height="13" rx="2.7" fill={f} />
    </>
  ),
  // Мишень
  sniper: (f) => (
    <>
      <circle cx="24" cy="24" r="16" stroke={f} strokeWidth="3.6" fill="none" />
      <circle cx="24" cy="24" r="8.5" stroke={f} strokeWidth="3.6" fill="none" />
      <circle cx="24" cy="24" r="3.3" fill={f} />
      <path d="M24 2 V11 M24 37 V46 M2 24 H11 M37 24 H46" stroke={f} strokeWidth="3.6" strokeLinecap="round" />
    </>
  ),
  // Подкова — тёмная лошадка
  'dark-horse': (f) => (
    <>
      <path d="M12 5 V26 A12 12 0 0 0 36 26 V5" stroke={f} strokeWidth="8.4" fill="none" />
      <g fill={DARK} opacity=".4">
        <circle cx="12" cy="12" r="1.7" /><circle cx="12" cy="20" r="1.7" /><circle cx="36" cy="12" r="1.7" /><circle cx="36" cy="20" r="1.7" />
        <circle cx="15.2" cy="31.3" r="1.7" /><circle cx="32.8" cy="31.3" r="1.7" />
      </g>
    </>
  ),
  // Щит
  fighter: (f) => (
    <>
      <path d="M24 4 L40 10 V24 C40 34 33 41 24 45 C15 41 8 34 8 24 V10 Z" fill={f} />
      <path d="M24 9 L35 13.2 V24 C35 31 30.5 36.3 24 39.5 Z" fill="#fff" opacity=".18" />
      <path d="M17 24 L22 29 L32 18" stroke={DARK} strokeOpacity=".55" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  // Футбольный мяч
  rookie: () => (
    <>
      <circle cx="24" cy="24" r="19" fill="#f1f5f9" />
      <polygon points="24,15.2 32,21 29,30.4 19,30.4 16,21" fill={DARK} opacity=".75" />
      <path d="M24 15.2 V7.5 M32 21 L39.5 18.6 M29 30.4 L33.8 37 M19 30.4 L14.2 37 M16 21 L8.5 18.6" stroke={DARK} strokeOpacity=".75" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="24" cy="6.2" r="3" fill={DARK} opacity=".75" /><circle cx="41" cy="18.2" r="3" fill={DARK} opacity=".75" />
      <circle cx="35" cy="39" r="3" fill={DARK} opacity=".75" /><circle cx="13" cy="39" r="3" fill={DARK} opacity=".75" /><circle cx="7" cy="18.2" r="3" fill={DARK} opacity=".75" />
    </>
  ),
};

/** Значок достижения: рамка цвета редкости + нарисованный глиф. */
export function TitleIcon({ id, rarity, size = 52 }: { id: string; rarity: Rarity; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const pal = PALETTE[rarity];
  const glyph = GLYPHS[id] ?? GLYPHS.rookie;
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      role="img"
      aria-hidden="true"
      style={{ flexShrink: 0, filter: `drop-shadow(0 0 ${Math.round(size / 5)}px ${pal.frame}55)` }}
    >
      <defs>
        <linearGradient id={`bg${uid}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={pal.frame} stopOpacity=".34" />
          <stop offset="1" stopColor={pal.frame} stopOpacity=".08" />
        </linearGradient>
        <linearGradient id={`fg${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={pal.from} />
          <stop offset="1" stopColor={pal.to} />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="61" height="61" rx="17" fill={`url(#bg${uid})`} stroke={pal.frame} strokeOpacity=".85" strokeWidth="2" />
      <rect x="1.5" y="1.5" width="61" height="30" rx="17" fill="#fff" opacity=".05" />
      <g transform="translate(10 10) scale(0.9167)">{glyph(`url(#fg${uid})`)}</g>
    </svg>
  );
}

const MEDALS = [
  { from: '#ffe08a', to: '#e0a31a' },
  { from: '#f6f8fb', to: '#9aa6b8' },
  { from: '#f8c9a0', to: '#b8692a' },
];

/** Медаль за 1–3 место. */
export function Medal({ place, size = 36 }: { place: 1 | 2 | 3; size?: number }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const m = MEDALS[place - 1];
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden="true">
      <defs>
        <linearGradient id={`m${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={m.from} /><stop offset="1" stopColor={m.to} />
        </linearGradient>
      </defs>
      <path d="M13 2 H22 L28 21 H19 Z" fill="#3b82f6" /><path d="M35 2 H26 L20 21 H29 Z" fill="#1d4ed8" />
      <circle cx="24" cy="31" r="14.5" fill={`url(#m${uid})`} />
      <circle cx="24" cy="31" r="10.8" fill="none" stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" />
      <text x="24" y="37" textAnchor="middle" fontSize="16" fontWeight="900" fill={DARK} fillOpacity=".75" fontFamily="system-ui, Arial, sans-serif">{place}</text>
    </svg>
  );
}

export const ICON_IDS = Object.keys(GLYPHS);
