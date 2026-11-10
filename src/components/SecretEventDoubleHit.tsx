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
  const selectionRules = isCleanSheetLink
    ? [
        ['Количество', '1 вратарь + 1 защитник'],
        ['Условие', 'Сухой матч у игрока'],
        ['Клубы', 'Один или разные'],
      ]
    : doubleHitSelectionRules;
  const resolved = resolvedPoints !== null;
  const success = resolvedPoints !== null && (isCleanSheetLink ? resolvedPoints > 0 : resolvedPoints >= 14);
  const eventPhaseLabel = resolved
    ? 'завершён'
    : deadlinePassed
      ? 'идёт подсчёт'
      : 'активно';

  const statusLabel = resolved
    ? success
      ? 'Успех'
      : 'Не выполнено'
    : deadlinePassed
      ? selectedPlayer || selectedPlayers.length > 0
        ? 'Выбор зафиксирован'
        : 'Выбор не сделан'
      : stage === 'confirmed'
        ? 'Выбор принят'
        : stage === 'selecting'
          ? `Выберите игроков (${selectedPlayers.length}/2)`
          : stage === 'picked' || selectedPlayers.length === 2
            ? 'Игроки выбраны'
            : 'Выбор не сделан';

  const finalPlayers: SecretEventPlayerView[] = (() => {
    if (selectedPlayers && selectedPlayers.length > 0) {
      return selectedPlayers;
    }
    if (selectedPlayer) {
      const names = selectedPlayer.name.split(' + ');
      return names.map((name, idx) => ({
        id: idx === 0 ? selectedPlayer.id : 0,
        name: name,
        club: selectedPlayer.club,
        position: selectedPlayer.position,
        price: selectedPlayer.price,
        imageUrl: selectedPlayer.imageUrl
      }));
    }
    return [];
  })();

  // Флаг: можно ли удалять игроков крестиком (только в процессе выбора до дедлайна)
  const canRemove = !deadlinePassed && stage !== 'confirmed' && stage !== 'idle';

  return (
    <aside className={`relative isolate overflow-hidden rounded-[28px] border p-0 shadow-[0_28px_80px_rgba(0,0,0,.34)] ${isCleanSheetLink ? "border-emerald-400/20 bg-[linear-gradient(145deg,#0a2118,#07120e_65%)]" : "border-blue-400/20 bg-[linear-gradient(145deg,#0c1b30,#08111d_65%)]"}`}>
      <div className="relative z-10 p-5 sm:p-6">
        
        <div className={`flex items-center gap-4 border-b pb-4 ${isCleanSheetLink ? 'border-emerald-300/15' : 'border-blue-300/15'}`}>
          {isCleanSheetLink ? (
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/[0.06] p-1.5 shadow-[0_4px_18px_rgba(0,0,0,0.25)]">
              <img src={cleanSheetLogo} alt="Логотип секретного ивента" className="h-full w-full object-contain" />
            </div>
          ) : (
            <img
              src="/icons/secret-events/double-hit-ucl.png"
              alt="Двойной удар"
              className="h-12 w-12 rounded-xl object-cover shadow-[0_0_15px_rgba(33,130,255,0.2)]"
            />
          )}
          <div className="min-w-0">
            <div className={`text-[10px] font-black uppercase tracking-[0.15em] ${isCleanSheetLink ? "text-[#00e676]" : "text-[#58a9ff]"}`}>
              Секретный ивент
            </div>
            <div className={`mt-1 text-[12px] font-semibold tracking-wide ${isCleanSheetLink ? "text-[#c1d2c6]" : "text-[#9aabc5]"}`}>{isCleanSheetLink ? 'АПЛ · ТУР 11' : 'ТУР 3'} <span className="px-1 text-white/30">/</span> {eventPhaseLabel}</div>
          </div>
        </div>

        <h2 className="mt-6 text-[28px] font-black tracking-[-.045em] text-white sm:text-[32px]">
          {isCleanSheetLink ? 'Сухая связка' : 'Двойной удар'}
        </h2>

        <p className={`mt-3 text-[14px] font-medium leading-[1.75] ${isCleanSheetLink ? "text-[#d1ddd5]" : "text-[#aab9d0]"}`}>
          {isCleanSheetLink ? (
            <>Выбери <b className="text-[#00e676]">одного вратаря и одного защитника</b>. Если они из одного клуба, каждый сухой матч принесёт +1. Если из разных — +2 каждому.</>
          ) : (
            <>Выбери <b className="text-[#58a9ff]">двух любых игроков</b> из своего состава, кроме капитана. Если в сумме они наберут 14+ очков за тур, ты получишь бонус.</>
          )}
        </p>

        <div className={`mt-6 border-t pt-5 ${isCleanSheetLink ? "border-emerald-300/15" : "border-blue-300/15"}`}>
          <div className={`mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] ${isCleanSheetLink ? "text-[#a9c3b1]" : "text-[#8fa1bd]"}`}>
            Условия выбора
          </div>
          <div className="space-y-0">
            {selectionRules.map(([label, value], index) => (
              <div
                key={label}
                className={`flex items-center justify-between gap-3 border-b px-1 py-3.5 ${isCleanSheetLink ? "border-[#294638] bg-[#0d2017]" : "border-[#162740] bg-[#0E1726]"}`}
              >
                <span className="text-[11px] font-bold text-[#7c90b0]">
                  {label}
                </span>
                <span className={`text-right text-[13px] font-bold ${isCleanSheetLink ? "text-[#f0f6f1]" : index === 1 ? 'text-red-400' : 'text-white'}`}>
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className={`mt-4 grid grid-cols-2 overflow-hidden rounded-xl border ${isCleanSheetLink ? "border-[#294638] bg-[#0d2017]" : "border-[#162740] bg-[#0E1726]"}`}>
          <div className={`border-r px-4 py-3.5 ${isCleanSheetLink ? "border-[#294638]" : "border-[#162740]"}`}>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#a9b9ad]">{isCleanSheetLink ? 'Условие' : 'Условие (Сумма)'}</div>
            <div className="mt-1 text-[14px] font-extrabold leading-snug text-white">{isCleanSheetLink ? '60+ минут · 0 пропущенных' : '14+ очков'}</div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-[#5c6e8c]">Награда</div>
            <div className="mt-1 text-[14px] font-extrabold text-[#55e58c]">{isCleanSheetLink ? '+1 / +2 за игрока' : '+2 очка'}</div>
          </div>
        </div>

        <div className="mt-7 flex items-center gap-3 text-[12px] font-bold">
          <span
            className={`h-2 w-2 rounded-full ${
              resolved
                ? success
                  ? 'bg-[#00e676]'
                  : 'bg-[#29374c]'
                : stage === 'selecting'
                  ? 'bg-[#2182ff] animate-pulse'
                  : stage === 'confirmed' || deadlinePassed
                    ? 'bg-[#58a9ff]'
                    : 'bg-[#29374c]'
            }`}
          />
          <span className={success ? 'text-[#00e676]' : 'text-[#7c90b0]'}>{statusLabel}</span>
        </div>

        {/* Фиксированные слоты: вратарь всегда слева, защитник всегда справа */}
        {isCleanSheetLink ? (
          <div className="mt-5">
            <div className="mb-2.5 text-[10px] font-black uppercase tracking-[0.16em] text-[#5c6e8c]">
              Выбранные позиции
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {([
                { position: 'G', label: 'Вратарь' },
                { position: 'D', label: 'Защитник' },
              ] as const).map((slot) => {
                const player = finalPlayers.find((item) =>
                  slot.position === 'G'
                    ? item.position === 'ВР' || item.position === 'G' || item.position === 'GK'
                    : item.position === 'ЗЩ' || item.position === 'D'
                );
                return (
                  <div key={slot.position} className="min-w-0">
                    <div className="mb-1.5 text-center text-[9px] font-black uppercase tracking-wider text-[#8fa99a]">
                      {slot.label}
                    </div>
                    {player ? (
                      <MiniPlayerCard
                        player={player}
                        canRemove={canRemove}
                        onRemove={onRemovePlayer ? () => onRemovePlayer(player.id) : undefined}
                      />
                    ) : (
                      <div className="flex min-h-[126px] flex-col items-center justify-center rounded-xl border border-dashed border-[#294638] bg-[#0d2017]/40 p-3 text-center">
                        <span className="mb-1 text-2xl font-light text-[#55e58c]/40">+</span>
                        <span className="text-[10px] font-black uppercase tracking-wider text-[#8fa99a]">
                          {slot.label}
                        </span>
                        <span className="mt-1 text-[9px] text-[#5c7867]">Место для выбора</span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : finalPlayers.length > 0 ? (
          <div className="mt-5">
            <div className="mb-2.5 text-[10px] font-black uppercase tracking-[0.16em] text-[#5c6e8c]">
              Выбранные игроки
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              {finalPlayers.map((player, index) => (
                <MiniPlayerCard
                  key={`${player.id}-${index}`}
                  player={player}
                  canRemove={canRemove}
                  onRemove={onRemovePlayer ? () => onRemovePlayer(player.id) : undefined}
                />
              ))}
              {finalPlayers.length === 1 && (
                <div className="flex min-h-[110px] flex-col items-center justify-center rounded-xl border border-dashed border-[#162740] bg-[#0E1726]/10 p-4 text-center text-[10px] font-black uppercase tracking-wider text-[#5c6e8c]">
                  <span className="mb-1 text-2xl opacity-20">+</span>
                  Выбери<br />второго
                </div>
              )}
            </div>
          </div>
        ) : null}

        {resolvedPoints !== null && finalPlayers.length > 0 ? (
          <div
            className={`mt-4 rounded-xl border px-4 py-3.5 ${
              success
                ? 'border-[#00e676]/30 bg-[#00e676]/[0.08]'
                : 'border-[#162740] bg-[#0E1726]'
            }`}
          >
            <div className="text-[11px] font-semibold text-[#c0d0c5]">
              {isCleanSheetLink ? "Бонус за секретный ивент" : "Суммарно набрано"} <span className="font-extrabold text-white">{resolvedPoints} {isCleanSheetLink ? "очк." : "очков"}</span>
            </div>
            <div className={`mt-1.5 text-[15px] font-extrabold ${(isCleanSheetLink ? resolvedPoints > 0 : success) ? 'text-[#55e58c]' : 'text-[#a6b5aa]'}`}>
              {isCleanSheetLink ? (resolvedPoints > 0 ? "Бонус начислен" : "Бонус не начислен") : (success ? '+2 бонусных очка' : '0 бонусных очков')}
            </div>
          </div>
        ) : deadlinePassed ? null : stage === 'idle' ? (
          <button
            type="button"
            onClick={onStartSelection}
            className={`mt-7 w-full rounded-xl border px-4 py-3.5 text-xs font-black uppercase tracking-wide text-white transition ${isCleanSheetLink ? "border-[#00e676]/30 bg-[#00e676] !text-[#04130b] hover:bg-[#19f080]" : "border-[#203a5e] bg-[#142338] hover:bg-[#192b45]"}`}
          >
            Выбрать игроков
          </button>
        ) : stage === 'selecting' ? (
          <div className="mt-6 rounded-xl border border-[#2182ff]/20 bg-[#2182ff]/10 px-4 py-3.5 text-[11px] font-bold leading-relaxed text-[#7c90b0]">
            Выбери <span className="text-[#58a9ff]">двух</span> игроков на поле или скамейке (кроме капитана).
          </div>
        ) : stage === 'picked' || (finalPlayers.length === 2 && stage !== 'confirmed') ? (
          <div className="mt-6 grid grid-cols-1 gap-2.5">
            <button
              type="button"
              onClick={onConfirm}
              className={`rounded-xl border px-4 py-3.5 text-xs font-black uppercase tracking-wide text-white transition ${isCleanSheetLink ? "border-[#00e676]/30 bg-[#00e676] !text-[#04130b] hover:bg-[#19f080]" : "border-[#203a5e] bg-[#142338] hover:bg-[#192b45]"}`}
            >
              Подтвердить выбор
            </button>
            <button
              type="button"
              onClick={onReset}
              className="rounded-xl border border-[#162740] bg-transparent px-4 py-3 text-[11px] font-black uppercase tracking-wide text-[#5c6e8c] transition hover:bg-[#0E1726] hover:text-white"
            >
              Сбросить
            </button>
          </div>
        ) : stage === 'confirmed' ? (
          <button
            type="button"
            onClick={onEdit}
            className={`mt-6 w-full rounded-xl border px-4 py-3.5 text-[11px] font-black uppercase tracking-wide transition ${isCleanSheetLink ? "border-[#28513c] bg-[#0c2117] text-[#00e676] hover:bg-[#12301f]" : "border-[#162740] bg-[#0E1726] text-[#58a9ff] hover:bg-[#162438]"}`}
          >
            Изменить до дедлайна
          </button>
        ) : null}
      </div>
    </aside>
  );
}