'use client';

import { useState } from 'react';
import { X, ShieldCheck } from 'lucide-react';

export type SecretEventStage = 'idle' | 'selecting' | 'picked' | 'confirmed';

export interface SecretEventPlayerView {
  id: number;
  name: string;
  club: string;
  position: string;
  price: number;
  imageUrl: string;
}

interface SecretEventDoubleHitProps {
  eventVariant?: 'double-hit' | 'clean-sheet-link';
  stage: SecretEventStage;
  resolvedPoints: number | null;
  deadlinePassed: boolean;
  selectedPlayer: SecretEventPlayerView | null;
  selectedPlayers?: SecretEventPlayerView[];
  onStartSelection: () => void;
  onConfirm: () => void;
  onReset: () => void;
  onEdit: () => void;
  onRemovePlayer?: (playerId: number) => void;
}

const cleanSheetLogo = "data:image/png;base64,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";

const doubleHitSelectionRules = [
  ['Количество', '2 игрока'],
  ['Капитан', 'Запрещён'],
  ['Ограничения', 'Без лимитов'],
];

function PlayerPortrait({ player, className = "h-11 w-11 rounded-lg" }: { player: SecretEventPlayerView, className?: string }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className={`flex shrink-0 items-center justify-center overflow-hidden border border-white/[0.08] bg-[#060B14] ${className}`}>
      {!failed ? (
        <img
          src={`/players/${player.id}.png`}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="text-xs font-black text-[#58a9ff]">
          {player.name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </div>
  );
}

// Вертикальная карточка игрока (Фото сверху, имя снизу) с крестиком удаления
function MiniPlayerCard({ player, onRemove, canRemove }: { player: SecretEventPlayerView, onRemove?: () => void, canRemove: boolean }) {
  const shortName = player.name.split(' ').pop(); // Оставляем только фамилию

  return (
    <div className={`group relative flex flex-col items-center justify-center gap-2 rounded-xl border p-3 shadow-inner transition-all ${player.position === "G" || player.position === "GK" ? "border-[#294638] bg-[#0d2017]" : "border-[#162740] bg-[#0E1726]/60"} hover:border-[#55e58c]/50`}>
      
      {/* Кнопка удаления (крестик) */}
      {canRemove && onRemove && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
          className="absolute right-1.5 top-1.5 z-20 flex h-5 w-5 items-center justify-center rounded-full bg-red-500/20 text-red-400 opacity-80 transition-all hover:scale-110 hover:bg-red-500 hover:text-white sm:opacity-0 sm:group-hover:opacity-100"
          title="Убрать игрока"
          aria-label="Убрать игрока"
        >
          <X size={12} strokeWidth={3} />
        </button>
      )}

      <PlayerPortrait player={player} className="h-14 w-14 rounded-full shadow-md" />
      <div className="flex w-full min-w-0 flex-col items-center">
        <div className="w-full truncate text-center text-[13px] font-bold text-white" title={player.name}>
          {shortName}
        </div>
        <div className="mt-1.5 flex items-center justify-center gap-1.5">
          <span className="rounded bg-white/[0.08] px-1.5 py-0.5 text-[10px] font-bold text-[#c1d2c6]">
            {player.position}
          </span>
          {player.price > 0 && (
            <span className="rounded bg-[#00e676]/10 px-1.5 py-0.5 text-[10px] font-extrabold text-[#55e58c]">
              {player.price.toFixed(1)}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export default function SecretEventDoubleHit({
  eventVariant = 'double-hit',
  stage,
  resolvedPoints,
  deadlinePassed,
  selectedPlayer,
  selectedPlayers = [],
  onStartSelection,
  onConfirm,
  onReset,
  onEdit,
  onRemovePlayer,
}: SecretEventDoubleHitProps) {
  const isCleanSheetLink = eventVariant === 'clean-sheet-link';
  const accent = isCleanSheetLink ? '#22d878' : '#58a9ff';
  const resolved = resolvedPoints !== null;
  const success = resolved && (isCleanSheetLink ? resolvedPoints > 0 : (resolvedPoints ?? 0) >= 14);
  const finalPlayers: SecretEventPlayerView[] = (() => {
    if (selectedPlayers.length > 0) return selectedPlayers;
    if (selectedPlayer) {
      return selectedPlayer.name.split(' + ').map((name, index) => ({
        id: index === 0 ? selectedPlayer.id : 0,
        name,
        club: selectedPlayer.club,
        position: selectedPlayer.position,
        price: selectedPlayer.price,
        imageUrl: selectedPlayer.imageUrl,
      }));
    }
    return [];
  })();
  const canRemove = !deadlinePassed && stage !== 'confirmed' && stage !== 'idle';
  const targetCount = 2;
  const statusLabel = resolved
    ? success ? 'Бонус получен' : 'Ивент завершён'
    : deadlinePassed
      ? finalPlayers.length ? 'Выбор зафиксирован · идёт подсчёт' : 'Дедлайн прошёл'
      : stage === 'confirmed'
        ? 'Выбор подтверждён'
        : stage === 'selecting'
          ? `Выбери игроков · ${finalPlayers.length}/${targetCount}`
          : finalPlayers.length === 2
            ? 'Игроки выбраны'
            : 'Ожидает твоего решения';

  const slots = isCleanSheetLink
    ? [
        { position: 'G', label: 'Вратарь', hint: '60+ минут · 0 пропущенных' },
        { position: 'D', label: 'Защитник', hint: '60+ минут · 0 пропущенных' },
      ]
    : [
        { position: 'ANY', label: 'Игрок № 1', hint: 'Любая позиция' },
        { position: 'ANY', label: 'Игрок № 2', hint: 'Любая позиция' },
      ];

  return (
    <section className={`relative isolate w-full overflow-hidden rounded-[30px] border shadow-[0_28px_90px_rgba(0,0,0,.34)] sm:rounded-[34px] ${isCleanSheetLink ? 'border-emerald-300/20 bg-[#071b13]' : 'border-blue-300/20 bg-[#08172a]'}`}>
      <div className="pointer-events-none absolute inset-0 opacity-80" style={{ background: `radial-gradient(ellipse at 88% 0%, ${accent}26, transparent 42%), radial-gradient(ellipse at 0% 100%, ${accent}12, transparent 45%)` }} />
      <div className="pointer-events-none absolute -right-16 -top-24 h-72 w-72 rounded-full blur-3xl" style={{ backgroundColor: `${accent}18` }} />
      <div className="relative grid gap-0 xl:grid-cols-[minmax(0,1fr)_minmax(360px,.82fr)]">
        <div className="flex min-w-0 flex-col justify-between p-5 sm:p-7 lg:p-8">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-[9px] font-black uppercase tracking-[.2em]" style={{ color: accent, borderColor: `${accent}45`, backgroundColor: `${accent}12` }}>
                <span className="h-1.5 w-1.5 rounded-full" style={{ backgroundColor: accent }} />
                Секретный ивент
              </span>
              <span className="text-[10px] font-bold uppercase tracking-[.16em] text-white/40">{isCleanSheetLink ? 'АПЛ · ТУР 11' : 'ЛИГА ЧЕМПИОНОВ · ТУР 3'}</span>
            </div>
            <div className="mt-6 flex items-center gap-4">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-white/10 bg-white/[0.06] p-2 shadow-lg sm:h-[68px] sm:w-[68px]">
                {isCleanSheetLink
                  ? <img src={cleanSheetLogo} alt="" className="h-full w-full object-contain" />
                  : <img src="/icons/secret-events/double-hit-ucl.png" alt="" className="h-full w-full rounded-xl object-cover" />}
              </div>
              <div className="min-w-0">
                <h2 className="text-[26px] font-black leading-none tracking-[-.055em] text-white sm:text-3xl lg:text-4xl">{isCleanSheetLink ? 'Сухая связка' : 'Двойной удар'}</h2>
                <p className="mt-2 text-[11px] font-semibold text-white/45">Особое испытание игрового тура</p>
              </div>
            </div>
            <p className="mt-5 max-w-2xl text-[13px] leading-7 text-white/65 sm:text-sm">
              {isCleanSheetLink
                ? <>Собери связку из <strong className="font-extrabold text-emerald-300">вратаря и защитника</strong>. За сухой матч каждого игрока начисляется бонус: +1, если они из одного клуба, и +2, если из разных.</>
                : <>Выбери <strong className="font-extrabold text-blue-300">двух игроков из своего состава</strong>, кроме капитана. Если вместе они наберут 14 или больше очков, получишь дополнительные +2 очка.</>}
            </p>
          </div>

          <div className="mt-7 grid grid-cols-2 gap-2 sm:gap-3">
            <div className="rounded-2xl border border-white/[0.08] bg-black/20 p-3.5 sm:p-4">
              <div className="text-[9px] font-black uppercase tracking-[.16em] text-white/35">Условие</div>
              <div className="mt-2 text-sm font-extrabold text-white">{isCleanSheetLink ? 'Сухой матч' : '14+ очков'}</div>
              <div className="mt-1 text-[10px] leading-5 text-white/40">{isCleanSheetLink ? 'Не менее 60 минут на поле' : 'Сумма очков двух игроков'}</div>
            </div>
            <div className="rounded-2xl border border-white/[0.08] bg-black/20 p-3.5 sm:p-4">
              <div className="text-[9px] font-black uppercase tracking-[.16em] text-white/35">Награда</div>
              <div className="mt-2 text-sm font-extrabold" style={{ color: accent }}>{isCleanSheetLink ? '+1 / +2 за игрока' : '+2 бонусных очка'}</div>
              <div className="mt-1 text-[10px] leading-5 text-white/40">{isCleanSheetLink ? 'Зависит от клубов' : 'При выполнении условия'}</div>
            </div>
          </div>
        </div>

        <div className="relative flex min-w-0 flex-col border-t border-white/10 bg-black/[0.16] p-5 sm:p-7 xl:border-l xl:border-t-0 lg:p-8">
          <div className="flex items-center justify-between gap-3">
            <div>
              <div className="text-[9px] font-black uppercase tracking-[.2em] text-white/35">Твой выбор</div>
              <div className="mt-1 text-lg font-black tracking-tight text-white">Участники ивента</div>
            </div>
            <span className="rounded-full border px-3 py-1.5 text-[9px] font-black uppercase tracking-wider" style={{ color: accent, borderColor: `${accent}40`, backgroundColor: `${accent}12` }}>
              {finalPlayers.length}/2 выбрано
            </span>
          </div>

          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:gap-3">
            {slots.map((slot, index) => {
              const player = isCleanSheetLink
                ? finalPlayers.find((item) => slot.position === 'G'
                    ? ['ВР', 'G', 'GK'].includes(item.position)
                    : ['ЗЩ', 'D', 'DEF'].includes(item.position))
                : finalPlayers[index];
              return (
                <div key={slot.label} className="min-w-0 rounded-2xl border border-white/10 bg-[#07101b]/65 p-3 sm:p-4">
                  <div className="text-[9px] font-black uppercase tracking-[.14em] text-white/40">{slot.label}</div>
                  {player ? (
                    <div className="mt-3 flex min-w-0 items-center gap-2.5">
                      <PlayerPortrait player={player} className="h-12 w-12 rounded-xl sm:h-14 sm:w-14" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[12px] font-extrabold text-white sm:text-sm">{player.name}</div>
                        <div className="mt-1 truncate text-[10px] text-white/45">{player.club}</div>
                        <div className="mt-1 text-[9px] font-bold" style={{ color: accent }}>{player.position} · {player.price.toFixed(1)}</div>
                      </div>
                      {canRemove && onRemovePlayer && <button type="button" onClick={() => onRemovePlayer(player.id)} aria-label="Убрать игрока" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-red-400/10 text-red-300 transition hover:bg-red-500 hover:text-white"><X size={13} /></button>}
                    </div>
                  ) : (
                    <div className="mt-3 flex min-h-[62px] items-center gap-2.5">
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-dashed border-white/15 bg-white/[0.025] text-2xl font-light text-white/25">+</div>
                      <div className="min-w-0">
                        <div className="text-[11px] font-bold text-white/55">Ожидает выбора</div>
                        <div className="mt-1 text-[9px] leading-4 text-white/30">{slot.hint}</div>
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
            <div className="flex min-w-0 items-center gap-2 text-[11px] font-bold">
              <span className={`h-2 w-2 shrink-0 rounded-full ${resolved ? (success ? 'bg-emerald-400' : 'bg-white/25') : deadlinePassed ? 'bg-amber-300' : stage === 'selecting' ? 'animate-pulse' : 'bg-white/30'}`} style={!resolved && !deadlinePassed && stage === 'selecting' ? { backgroundColor: accent } : undefined} />
              <span className="truncate text-white/65">{statusLabel}</span>
            </div>
            {resolved && <div className="text-xl font-black tabular-nums" style={{ color: success ? '#4ade80' : '#fff' }}>{resolvedPoints} <span className="text-[10px] font-bold text-white/40">очков</span></div>}
          </div>

          {!deadlinePassed && stage === 'idle' && (
            <button type="button" onClick={onStartSelection} className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3.5 text-[11px] font-black uppercase tracking-[.13em] text-[#06111d] shadow-lg transition hover:brightness-110" style={{ backgroundColor: accent }}>
              Выбрать игроков <span className="text-base leading-none">→</span>
            </button>
          )}
          {!deadlinePassed && stage === 'selecting' && (
            <div className="mt-4 rounded-xl border px-4 py-3 text-[11px] font-bold leading-5" style={{ color: accent, borderColor: `${accent}35`, backgroundColor: `${accent}10` }}>
              {isCleanSheetLink ? 'Выбери вратаря и защитника на поле или скамейке.' : 'Отметь двух игроков на поле или скамейке. Капитана выбрать нельзя.'}
            </div>
          )}
          {!deadlinePassed && (stage === 'picked' || (finalPlayers.length === 2 && stage !== 'confirmed')) && (
            <div className="mt-4 grid grid-cols-2 gap-2">
              <button type="button" onClick={onConfirm} className="rounded-xl px-3 py-3 text-[10px] font-black uppercase tracking-wider text-[#06111d] transition hover:brightness-110" style={{ backgroundColor: accent }}>Подтвердить</button>
              <button type="button" onClick={onReset} className="rounded-xl border border-white/10 bg-white/[0.04] px-3 py-3 text-[10px] font-black uppercase tracking-wider text-white/60 transition hover:bg-white/10 hover:text-white">Сбросить</button>
            </div>
          )}
          {!deadlinePassed && stage === 'confirmed' && (
            <button type="button" onClick={onEdit} className="mt-4 w-full rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3 text-[10px] font-black uppercase tracking-wider text-white/65 transition hover:bg-white/10 hover:text-white">Изменить выбор до дедлайна</button>
          )}
          {resolved && (
            <div className={`mt-4 rounded-xl border px-4 py-3 text-[11px] font-bold ${success ? 'border-emerald-400/25 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/[0.04] text-white/55'}`}>
              {success ? (isCleanSheetLink ? 'Условие выполнено — бонус начислен.' : 'Отличный выбор — 2 бонусных очка начислены.') : 'В этот раз условие не выполнено.'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
