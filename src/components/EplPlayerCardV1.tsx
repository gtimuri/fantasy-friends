'use client';

import './player-card-premium.css';

import { motion } from 'framer-motion';
import {
  BarChart3,
  ChevronDown,
  ChevronUp,
  Cross,
  Crosshair,
  Crown,
  Diamond,
  Flag,
  Footprints,
  Hand,
  Info,
  Link2,
  Shield,
  Star,
  Timer,
  UserRound,
  X,
} from 'lucide-react';
import { useLayoutEffect, useRef, useState } from 'react';
import { ClubCardArt, clubCardStyle, getCardCrestUrl } from './ClubCardArt';

export interface EplPlayerCardV1Match {
  id: string;
  opponent: string;
  opponentTeamId: number;
  date: string;
  result: 'W' | 'L' | 'D';
  score: string;
  points: number;
  minutes: number;
  pointsBreakdown: Array<{ label: string; value: number }>;
}

export interface EplPlayerCardV1SeasonStats {
  saves: number | null;
  cleanSheets: number | null;
  penaltiesSaved: number | null;
  goalsConceded: number | null;
  tackles: number | null;
  interceptions: number | null;
  blocks: number | null;
  clearances: number | null;
  goals: number | null;
  assists: number | null;
  defence: number | null;
  creativity: number | null;
}

interface TransferAction {
  selected: boolean;
  disabled: boolean;
  onToggle: () => void;
}

interface EplPlayerCardV1Props {
  player: {
    id: number;
    name: string;
    team: string;
    teamId: number;
    position: string;
    imageUrl: string;
    points: number;
    price?: number;
    minutes: number;
    averagePoints: number;
    recentMatches: EplPlayerCardV1Match[];
    seasonStats: EplPlayerCardV1SeasonStats;
    injury?: {
      reason?: string;
      returnDate?: string;
    } | null;
  };
  onClose: () => void;
  isCaptain: boolean;
  isViceCaptain: boolean;
  canAssignLeadership: boolean;
  onCaptain: () => void;
  onViceCaptain: () => void;
  transferAction?: TransferAction;
}

const POSITION_LABELS: Record<string, 'GK' | 'DEF' | 'MID' | 'FWD'> = {
  G: 'GK',
  GK: 'GK',
  D: 'DEF',
  DEF: 'DEF',
  M: 'MID',
  MID: 'MID',
  F: 'FWD',
  FWD: 'FWD',
};

function PositionIcon({ position, className = 'h-4 w-4' }: { position: string; className?: string }) {
  const normalized = POSITION_LABELS[position] || 'MID';
  if (normalized === 'GK') return <Hand className={className} strokeWidth={1.8} />;
  if (normalized === 'DEF') return <Shield className={className} strokeWidth={1.8} />;
  if (normalized === 'FWD') return <Crosshair className={className} strokeWidth={1.8} />;
  return <Diamond className={className} strokeWidth={1.8} />;
}

function TeamCrest({ teamId, teamName, className }: { teamId: number; teamName: string; className: string }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div className={`${className} flex items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-[9px] font-black text-white/70`}>
        {teamName.slice(0, 2).toUpperCase()}
      </div>
    );
  }

  return (
    <img
      src={getCardCrestUrl(teamId)}
      alt={teamName}
      className={`${className} object-contain`}
      onError={() => setFailed(true)}
    />
  );
}

function formatValue(value: number | null) {
  return value === null ? '—' : String(value);
}

function formatDate(value: string) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('ru-RU', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

function formatInjuryReturnDate(value?: string) {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('ru-RU');
}

function displayBreakdownLabel(label: string) {
  return label
    .replace(/^Пасы/, 'Ассист')
    .replace('Защита / создание', 'Защита / Создание');
}

function measureVisibleBounds(image: HTMLImageElement): {
  widthRatio: number;
  heightRatio: number;
} | null {
  try {
    const maxSide = 160;
    const ratio = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight));
    const width = Math.max(1, Math.round(image.naturalWidth * ratio));
    const height = Math.max(1, Math.round(image.naturalHeight * ratio));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d', { willReadFrequently: true });
    if (!context) return null;

    context.clearRect(0, 0, width, height);
    context.drawImage(image, 0, 0, width, height);

    const pixels = context.getImageData(0, 0, width, height).data;
    let minX = width;
    let minY = height;
    let maxX = -1;
    let maxY = -1;
    const alphaThreshold = 8;

    for (let y = 0; y < height; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const alpha = pixels[(y * width + x) * 4 + 3];
        if (alpha > alphaThreshold) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }

    if (maxX < minX || maxY < minY) return null;

    return {
      widthRatio: (maxX - minX + 1) / width,
      heightRatio: (maxY - minY + 1) / height,
    };
  } catch {
    return null;
  }
}

export default function EplPlayerCardV1({
  player,
  onClose,
  isCaptain,
  isViceCaptain,
  canAssignLeadership,
  onCaptain,
  onViceCaptain,
  transferAction,
}: EplPlayerCardV1Props) {
  const [expandedMatchId, setExpandedMatchId] = useState<string | null>(null);
  const [showAllMatches, setShowAllMatches] = useState(false);
  const [seasonOpen, setSeasonOpen] = useState(false);
  const [imageFailed, setImageFailed] = useState(false);
  const [imageScale, setImageScale] = useState(1);
  const playerNameRef = useRef<HTMLDivElement>(null);

  const position = POSITION_LABELS[player.position] || 'MID';
  const injuryReturnDate = formatInjuryReturnDate(player.injury?.returnDate);
  useLayoutEffect(() => {
    const element = playerNameRef.current;
    if (!element) return;

    const fitPlayerName = () => {
      element.style.fontSize = '';

      const availableWidth = element.clientWidth;
      if (availableWidth <= 0) return;

      const computed = window.getComputedStyle(element);
      const startingSize = Number.parseFloat(computed.fontSize);
      if (!Number.isFinite(startingSize)) return;

      const probe = element.cloneNode(true) as HTMLDivElement;
      probe.removeAttribute('id');
      probe.setAttribute('aria-hidden', 'true');
      probe.style.fontFamily = computed.fontFamily;
      probe.style.fontWeight = computed.fontWeight;
      probe.style.letterSpacing = computed.letterSpacing;
      probe.style.lineHeight = '0.98';
      probe.style.position = 'fixed';
      probe.style.left = '-10000px';
      probe.style.top = '0';
      probe.style.visibility = 'hidden';
      probe.style.pointerEvents = 'none';
      probe.style.width = `${availableWidth}px`;
      probe.style.maxWidth = 'none';
      probe.style.height = 'auto';
      probe.style.display = 'block';
      probe.style.overflow = 'visible';
      probe.style.whiteSpace = 'normal';
      probe.style.wordBreak = 'normal';
      probe.style.overflowWrap = 'normal';
      probe.style.setProperty('-webkit-line-clamp', 'unset');
      probe.style.setProperty('-webkit-box-orient', 'initial');

      document.body.appendChild(probe);

      const minSize = availableWidth < 170 ? 15 : 18;
      let size = startingSize;

      while (size > minSize) {
        probe.style.fontSize = `${size}px`;
        const probeStyle = window.getComputedStyle(probe);
        const lineHeight = Number.parseFloat(probeStyle.lineHeight) || size * 0.95;
        const fitsWidth = probe.scrollWidth <= availableWidth + 1;
        const fitsThreeLines = probe.scrollHeight <= lineHeight * 3 + 2;

        if (fitsWidth && fitsThreeLines) break;
        size -= 1;
      }

      element.style.fontSize = `${Math.max(minSize, size)}px`;
      probe.remove();
    };

    fitPlayerName();
    window.addEventListener('resize', fitPlayerName);
    void document.fonts?.ready.then(fitPlayerName);

    return () => {
      window.removeEventListener('resize', fitPlayerName);
    };
  }, [player.name]);

  const seasonItems = position === 'GK'
    ? [
        { label: 'Сейвы', value: player.seasonStats.saves, icon: <Hand className="h-5 w-5" strokeWidth={1.7} /> },
        { label: 'Сухие матчи', value: player.seasonStats.cleanSheets, icon: <Shield className="h-5 w-5" strokeWidth={1.7} /> },
        { label: 'Отбитые пенальти', value: player.seasonStats.penaltiesSaved, icon: <Crosshair className="h-5 w-5" strokeWidth={1.7} /> },
        { label: 'Пропущенные голы', value: player.seasonStats.goalsConceded, icon: <Flag className="h-5 w-5" strokeWidth={1.7} /> },
      ]
    : position === 'DEF'
      ? [
          { label: 'Отборы', value: player.seasonStats.tackles, icon: <Shield className="h-5 w-5" strokeWidth={1.7} /> },
          { label: 'Перехваты', value: player.seasonStats.interceptions, icon: <Link2 className="h-5 w-5" strokeWidth={1.7} /> },
          { label: 'Блоки', value: player.seasonStats.blocks, icon: <Footprints className="h-5 w-5" strokeWidth={1.7} /> },
          { label: 'Выносы', value: player.seasonStats.clearances, icon: <Flag className="h-5 w-5" strokeWidth={1.7} /> },
        ]
      : [
          { label: 'Голы', value: player.seasonStats.goals, icon: <Crosshair className="h-5 w-5" strokeWidth={1.7} /> },
          { label: 'Ассисты', value: player.seasonStats.assists, icon: <Footprints className="h-5 w-5" strokeWidth={1.7} /> },
          { label: 'Защита', value: player.seasonStats.defence, icon: <Shield className="h-5 w-5" strokeWidth={1.7} /> },
          { label: 'Созидание', value: player.seasonStats.creativity, icon: <BarChart3 className="h-5 w-5" strokeWidth={1.7} /> },
        ];

  return (
    <motion.section
      initial={{ opacity: 0, y: 18, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      style={clubCardStyle(player.teamId)}
      className="premium-card premium-card-epl relative flex max-h-[calc(100dvh-16px)] w-full max-w-[500px] flex-col overflow-hidden rounded-[22px] border border-[#00e676]/60 bg-[#07100d] text-white shadow-[0_24px_90px_rgba(0,0,0,0.65)]"
    >
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <div className="premium-card-hero relative h-[320px] overflow-hidden bg-[#08120f] sm:h-[350px]">
          <div
            className="absolute inset-0"
            style={{
              backgroundImage: [
                'radial-gradient(circle at 82% 14%, rgba(0,230,118,0.30), transparent 28%)',
                'radial-gradient(circle at 58% 58%, rgba(0,120,68,0.18), transparent 42%)',
                'linear-gradient(145deg, #06110d 0%, #0b2419 48%, #07100d 100%)',
              ].join(','),
            }}
          />

          {/* EPL stadium atmosphere — abstract only, no official league marks */}
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[48%] opacity-45"
            style={{
              backgroundImage: [
                'linear-gradient(112deg, transparent 18%, rgba(255,255,255,0.10) 19%, transparent 20%)',
                'linear-gradient(118deg, transparent 34%, rgba(0,230,118,0.16) 35%, transparent 37%)',
                'linear-gradient(124deg, transparent 52%, rgba(255,255,255,0.07) 53%, transparent 54%)',
              ].join(','),
            }}
          />

          <div className="pointer-events-none absolute -right-24 top-3 h-72 w-72 rounded-full border border-[#00d97a]/20" />
          <div className="pointer-events-none absolute -right-8 top-14 h-52 w-52 rounded-full border border-[#00e676]/10" />

          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[42%] opacity-25"
            style={{
              backgroundImage: [
                'linear-gradient(to top, rgba(0,230,118,0.20), transparent 72%)',
                'repeating-linear-gradient(90deg, transparent 0 52px, rgba(0,230,118,0.10) 53px 54px)',
              ].join(','),
            }}
          />

          <div className="pointer-events-none absolute left-[18%] top-8 h-px w-[62%] rotate-[18deg] bg-gradient-to-r from-transparent via-[#35f29a]/45 to-transparent" />

          <ClubCardArt key={player.teamId} teamId={player.teamId} team={player.team} />
          <button
            type="button"
            aria-label="Закрыть карточку"
            onClick={onClose}
            className="premium-card-close absolute right-4 top-4 z-40 flex h-10 w-10 items-center justify-center rounded-full border border-[#00e676]/65 bg-[#07100d]/70 text-white transition hover:bg-[#0d2b1e] sm:right-5 sm:top-5"
          >
            <X className="h-5 w-5" />
          </button>

          <div className="premium-card-portrait absolute inset-y-0 right-0 z-10 w-[68%]">
            {!imageFailed ? (
              <img
                src={player.imageUrl}
                alt={player.name}
                className="h-full w-full object-contain object-bottom transition-transform duration-200"
                style={{
                  transform: `scale(${imageScale})`,
                  transformOrigin: 'center bottom',
                }}
                onLoad={(event) => {
                  const image = event.currentTarget;
                  const visibleBounds = measureVisibleBounds(image);
                  const mediaZone = image.parentElement;

                  if (!visibleBounds || !mediaZone) {
                    setImageScale(1);
                    return;
                  }

                  const containerWidth = mediaZone.clientWidth;
                  const containerHeight = mediaZone.clientHeight;

                  if (
                    containerWidth <= 0 ||
                    containerHeight <= 0 ||
                    image.naturalWidth <= 0 ||
                    image.naturalHeight <= 0
                  ) {
                    setImageScale(1);
                    return;
                  }

                  const containScale = Math.min(
                    containerWidth / image.naturalWidth,
                    containerHeight / image.naturalHeight,
                  );

                  const renderedVisibleWidth =
                    image.naturalWidth * containScale * visibleBounds.widthRatio;
                  const renderedVisibleHeight =
                    image.naturalHeight * containScale * visibleBounds.heightRatio;

                  const visibleWidthInZone = renderedVisibleWidth / containerWidth;
                  const visibleHeightInZone = renderedVisibleHeight / containerHeight;

                  const targetVisibleHeightInZone = 0.94;
                  const targetVisibleWidthInZone = 0.72;

                  const heightScale =
                    visibleHeightInZone > 0
                      ? targetVisibleHeightInZone / visibleHeightInZone
                      : 1;
                  const widthScale =
                    visibleWidthInZone > 0
                      ? targetVisibleWidthInZone / visibleWidthInZone
                      : 1;

                  const nextScale = Math.min(
                    1.28,
                    Math.max(1, heightScale, widthScale),
                  );

                  setImageScale(Math.round(nextScale * 1000) / 1000);
                }}
                onError={() => {
                  setImageScale(1);
                  setImageFailed(true);
                }}
              />
            ) : (
              <div className="flex h-full w-full items-end justify-center pb-3">
                <div className="relative flex h-[82%] w-[78%] items-end justify-center rounded-t-[45%] bg-gradient-to-b from-[#173126]/60 to-[#10251c]/95">
                  <UserRound className="mb-12 h-36 w-36 text-white/12" strokeWidth={1.2} />
                </div>
              </div>
            )}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#07100d] via-[#07100d]/55 to-transparent" />
          </div>

          <div className="premium-card-mask absolute inset-y-0 left-0 z-20 w-[50%] bg-gradient-to-r from-[#07100d] via-[#07100d]/88 to-transparent" />

          <div className="premium-card-score"><span>ОЧКИ</span><strong>{player.points}</strong></div>
          <div className="premium-card-identity absolute bottom-7 left-5 z-30 w-[44%] sm:left-6">
            <div className="mb-3 flex items-center gap-2 text-sm font-black tracking-wide text-white/90">
  <PositionIcon position={position} />
  <span>АПЛ ·
    {position === 'GK' ? 'ВР' : position === 'DEF' ? 'ЗЩ' : position === 'MID' ? 'ПЗ' : 'НП'}
  </span>
</div>
            <div
              ref={playerNameRef}
              className="max-w-full text-[25px] font-black uppercase leading-[0.95] tracking-[-0.035em] text-white sm:text-[30px]"
              style={{
                display: '-webkit-box',
                WebkitLineClamp: 3,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                overflowWrap: 'normal',
                wordBreak: 'normal',
                hyphens: 'manual',
              }}
            >
              {player.name}
            </div>
          </div>
        </div>

        <div className="relative z-30 -mt-1 px-3 pb-4 sm:px-4">
          <div className="premium-card-metrics grid grid-cols-3 overflow-hidden rounded-xl border border-[#176c49]/60 bg-[#0a1712]/95 shadow-[0_8px_30px_rgba(0,0,0,0.28)]">
            {[
  { label: 'СР. ЗА МАТЧ', value: player.averagePoints.toFixed(1) },
  { label: 'ЦЕНА', value: typeof player.price === 'number' ? player.price.toFixed(1) : '—' },
  { label: 'МИНУТЫ', value: player.minutes },
].map((item, index) => (
              <div key={item.label} className={`px-1.5 py-3 text-center ${index > 0 ? 'border-l border-[#176c49]/45' : ''}`}>
                <div className="text-[20px] font-black leading-none sm:text-[23px] text-white">
                  {item.value}
                </div>
                <div className="mt-1.5 text-[8px] font-bold uppercase leading-tight tracking-[0.04em] text-[#b8c9c0] sm:text-[9px]">
                  {item.label}
                </div>
              </div>
            ))}
          </div>

          {player.injury && (
            <div className="mt-3 overflow-hidden rounded-xl border border-[#ff6577]/20 bg-[#0a1712]/72">
              <div className="flex items-start gap-3 px-3 py-3">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#ff6577]/30 bg-[#ff6577]/10 text-[#ff7182]">
                  <Cross className="h-4 w-4" strokeWidth={2} />
                </div>

                <div className="min-w-0 flex-1">
                  <div className="text-[9px] font-black uppercase tracking-[0.12em] text-[#ff7182]">
                    Травма
                  </div>

                  {player.injury.reason && (
                    <div className="mt-0.5 text-[13px] font-bold leading-snug text-white">
                      {player.injury.reason}
                    </div>
                  )}

                  {injuryReturnDate && (
                    <div className="mt-1 text-[10px] font-medium leading-snug text-[#98aaa1]">
                      Ожидаемое возвращение:{' '}
                      <span className="font-bold text-[#ff93a0]">{injuryReturnDate}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          <div className="premium-card-panel mt-3 overflow-hidden rounded-xl border border-[#176c49]/50 bg-[#0a1712]/72">
            <div className="flex items-center justify-between px-3 py-3">
              <h3 className="text-sm font-black tracking-wide text-white">Последние матчи АПЛ</h3>
              {player.recentMatches.length > 3 && (
                <button
                  type="button"
                  onClick={() => {
                    setShowAllMatches(current => !current);
                    setExpandedMatchId(null);
                  }}
                  className="min-h-[32px] whitespace-nowrap rounded-lg px-2 text-[9px] font-black uppercase tracking-[0.04em] text-[#00e676] transition hover:bg-[#00e676]/10 sm:text-[10px]"
                >
                  {showAllMatches ? 'Последние 3' : 'Посмотреть все матчи'}
                </button>
              )}
            </div>

            {player.recentMatches.length === 0 ? (
              <div className="border-t border-[#176c49]/40 px-4 py-7 text-center">
                <div className="text-sm font-black text-white">Матчей в АПЛ ещё нет</div>
                <div className="mt-1 text-xs text-[#8fa198]">Статистика появится после первого матча</div>
              </div>
            ) : (
              <div className="border-t border-[#176c49]/40">
                {(showAllMatches ? player.recentMatches : player.recentMatches.slice(0, 3)).map((match, index) => {
                  const expanded = expandedMatchId === match.id;
                  const breakdown = match.pointsBreakdown.filter(item => item.value !== 0);

                  return (
                    <div key={match.id} className={index > 0 ? 'border-t border-[#176c49]/35' : ''}>
                      <button
                        type="button"
                        onClick={() => setExpandedMatchId(expanded ? null : match.id)}
                        className="flex min-h-[62px] w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-white/[0.035]"
                      >
                        <TeamCrest teamId={match.opponentTeamId} teamName={match.opponent} className="h-9 w-9 shrink-0" />
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[12px] font-bold text-white">vs {match.opponent}</div>
                          <div className="mt-0.5 text-[10px] font-medium text-[#8fa198]">{formatDate(match.date)} · АПЛ</div>
                        </div>
                        <div className={`text-lg font-black ${match.points > 0 ? 'text-[#00e676]' : match.points < 0 ? 'text-[#ff6577]' : 'text-white'}`}>
                          {match.points}
                        </div>
                        {expanded ? <ChevronUp className="h-4 w-4 text-[#00e676]" /> : <ChevronDown className="h-4 w-4 text-[#00e676]" />}
                      </button>

                      {expanded && (
                        <div className="mx-3 mb-3 rounded-xl border border-[#00b864]/65 bg-[#07110d]/85 p-3">
                          <div className="flex items-center justify-between rounded-lg border border-[#176c49]/35 bg-white/[0.02] px-3 py-2">
                            <div className="text-xs font-bold text-[#a8bab1]">Счёт</div>
                            <div className="text-base font-black text-white">{match.score}</div>
                            <div className="flex items-center gap-1 text-[10px] font-bold text-[#8fa198]">
                              <Timer className="h-3.5 w-3.5" />
                              {match.minutes}&apos;
                            </div>
                          </div>

                          <div className="mt-3 text-[10px] font-black uppercase tracking-[0.12em] text-[#ccd7d1]">
                            Как набраны очки
                          </div>

                          <div className="mt-2 space-y-1.5">
                            {breakdown.length > 0 ? breakdown.map((item, rowIndex) => (
                              <div key={`${match.id}-${item.label}-${rowIndex}`} className="flex items-center justify-between gap-4 text-[12px]">
                                <span className="min-w-0 text-[#c2cec8]">{displayBreakdownLabel(item.label)}</span>
                                <span className={`shrink-0 font-black ${item.value > 0 ? 'text-[#00e676]' : 'text-[#ff6577]'}`}>
                                  {item.value > 0 ? '+' : ''}{item.value}
                                </span>
                              </div>
                            )) : (
                              <div className="text-xs text-[#8fa198]">Детализация по этому матчу недоступна.</div>
                            )}
                          </div>

                          <div className="mt-3 flex items-center justify-between border-t border-[#00b864]/65 pt-2.5">
                            <span className="text-sm font-black text-white">Итого</span>
                            <span className={`text-xl font-black ${match.points > 0 ? 'text-[#00e676]' : match.points < 0 ? 'text-[#ff6577]' : 'text-white'}`}>
                              {match.points}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="premium-card-panel mt-3 overflow-hidden rounded-xl border border-[#176c49]/50 bg-[#0a1712]/72">
            <button
              type="button"
              onClick={() => setSeasonOpen(value => !value)}
              className="flex min-h-[50px] w-full items-center justify-between px-3 py-3 text-left"
            >
              <span className="text-sm font-black uppercase tracking-[0.035em] text-white">Сезонные показатели</span>
              {seasonOpen ? <ChevronUp className="h-4 w-4 text-[#00e676]" /> : <ChevronDown className="h-4 w-4 text-[#00e676]" />}
            </button>

            {seasonOpen && (
              <div className="border-t border-[#176c49]/40 p-2.5">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {seasonItems.map(item => (
                    <div key={item.label} className="min-h-[104px] rounded-lg border border-[#176c49]/45 bg-[#07100d]/72 p-3">
                      <div className="text-white/90">{item.icon}</div>
                      <div className="mt-3 flex items-end justify-between gap-2">
                        <span className="text-[11px] font-medium leading-tight text-[#c2cec8]">{item.label}</span>
                        <span className="text-xl font-black text-white">{formatValue(item.value)}</span>
                      </div>
                    </div>
                  ))}
                </div>
                {(position === 'MID' || position === 'FWD') && (
                  <div className="mt-2 flex items-start gap-2 px-1 text-[10px] leading-relaxed text-[#7f9188]">
                    <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00e676]" />
                    <span>«—» означает, что готовой сезонной метрики в текущих данных нет.</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="premium-card-actions z-50 shrink-0 border-t border-[#176c49]/55 bg-[#07100d]/96 p-3 backdrop-blur-xl">
        {transferAction ? (
          <button
            type="button"
            disabled={transferAction.disabled}
            onClick={transferAction.onToggle}
            className={`min-h-[48px] w-full rounded-xl border px-3 text-xs font-black uppercase tracking-wide transition ${
              transferAction.disabled
                ? 'cursor-not-allowed border-white/10 bg-white/[0.04] text-white/35'
                : transferAction.selected
                  ? 'border-[#ff6577]/55 bg-[#ff6577]/10 text-[#ff7a89]'
                  : 'border-[#00e676] bg-[#00e676] text-[#07100d]'
            }`}
          >
            {transferAction.selected ? 'Убрать из состава' : 'Добавить в состав'}
          </button>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={!canAssignLeadership}
              onClick={onCaptain}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-2 text-[11px] font-black uppercase tracking-wide transition ${
                isCaptain
                  ? 'border-[#00e676] bg-[#00e676] text-[#07100d]'
                  : canAssignLeadership
                    ? 'border-[#00e676] bg-transparent text-[#00e676] hover:bg-[#00e676]/10'
                    : 'cursor-not-allowed border-white/10 bg-white/[0.03] text-white/30'
              }`}
            >
              <Crown className="h-4 w-4" />
              <span>{isCaptain ? '✓ Капитан (C)' : 'Капитан (C)'}</span>
            </button>
            <button
              type="button"
              disabled={!canAssignLeadership}
              onClick={onViceCaptain}
              className={`flex min-h-[48px] items-center justify-center gap-2 rounded-xl border px-2 text-[11px] font-black uppercase tracking-wide transition ${
                isViceCaptain
                  ? 'border-white bg-white text-[#07100d]'
                  : canAssignLeadership
                    ? 'border-white/65 bg-transparent text-white hover:bg-white/[0.08]'
                    : 'cursor-not-allowed border-white/10 bg-white/[0.03] text-white/30'
              }`}
            >
              <Star className="h-4 w-4" />
              <span>{isViceCaptain ? '✓ Вице-кап (V)' : 'Вице-кап (V)'}</span>
            </button>
          </div>
        )}
      </div>
    </motion.section>
  );
}
