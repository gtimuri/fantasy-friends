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
    <div className="group relative flex flex-col items-center justify-center gap-2 rounded-xl border border-[#162740] bg-[#0E1726]/60 p-3 shadow-inner transition-all hover:border-[#2182ff]/50">
      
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
          <span className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[9px] font-bold text-[#8b9cba]">
            {player.position}
          </span>
          {player.price > 0 && (
            <span className="rounded bg-[#2182ff]/15 px-1.5 py-0.5 text-[9.5px] font-black text-[#58a9ff]">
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
  const success = resolvedPoints !== null && resolvedPoints >= 14;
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
    <aside className={`relative overflow-hidden rounded-[24px] border p-5 shadow-2xl ${isCleanSheetLink ? "border-[#28513c] bg-[#07140f]" : "border-[#162740] bg-[#0A111C]"}`}>
      <div className="relative z-10">
        
        <div className="flex items-center gap-4 border-b border-[#162740] pb-4">
          {isCleanSheetLink ? (
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border border-[#00e676]/20 bg-[#00e676]/10 text-[#00e676] shadow-[0_0_15px_rgba(0,230,118,0.12)]">
              <ShieldCheck size={25} strokeWidth={1.8} />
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
            <div className="mt-0.5 text-[11px] font-bold text-[#5c6e8c]">{isCleanSheetLink ? 'Тур 11' : 'Тур 3'} · {eventPhaseLabel}</div>
          </div>
        </div>

        <h2 className="mt-5 text-[22px] font-black uppercase tracking-wide text-white">
          {isCleanSheetLink ? 'Сухая связка' : 'Двойной удар'}
        </h2>

        <p className="mt-2 text-[13px] font-medium leading-relaxed text-[#7c90b0]">
          {isCleanSheetLink ? (
            <>Выбери <b className="text-[#00e676]">одного вратаря и одного защитника</b>. Если они из одного клуба, каждый сухой матч принесёт +1. Если из разных — +2 каждому.</>
          ) : (
            <>Выбери <b className="text-[#58a9ff]">двух любых игроков</b> из своего состава, кроме капитана. Если в сумме они наберут 14+ очков за тур, ты получишь бонус.</>
          )}
        </p>

        <div className="mt-6 border-t border-[#162740] pt-5">
          <div className="mb-3 text-[10px] font-black uppercase tracking-[0.16em] text-[#5c6e8c]">
            Условия выбора
          </div>
          <div className="space-y-2">
            {selectionRules.map(([label, value], index) => (
              <div
                key={label}
                className="flex items-center justify-between rounded-xl border border-[#162740] bg-[#0E1726] px-4 py-3"
              >
                <span className="text-[11px] font-bold text-[#7c90b0]">
                  {label}
                </span>
                <span className={`text-[13px] font-black ${index === 1 ? 'text-red-400' : 'text-white'}`}>
                  {value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-[#162740] bg-[#0E1726]">
          <div className="border-r border-[#162740] px-4 py-3.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-[#5c6e8c]">{isCleanSheetLink ? 'Условие' : 'Условие (Сумма)'}</div>
            <div className="mt-1 text-[15px] font-black text-white">{isCleanSheetLink ? '60+ минут · 0 голов' : '14+ очков'}</div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-[#5c6e8c]">Награда</div>
            <div className="mt-1 text-[15px] font-black text-[#00e676]">{isCleanSheetLink ? '+1 / +2 за игрока' : '+2 очка'}</div>
          </div>
        </div>

        <div className="mt-6 flex items-center gap-2.5 text-[11px] font-bold">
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

        {/* Сетка выбранных игроков */}
        {finalPlayers.length > 0 && (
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
              {/* Плейсхолдер для второго игрока, если выбран только один */}
              {finalPlayers.length === 1 && (
                <div className="flex min-h-[110px] flex-col items-center justify-center rounded-xl border border-dashed border-[#162740] bg-[#0E1726]/10 p-4 text-center text-[10px] font-black uppercase tracking-wider text-[#5c6e8c]">
                  <span className="mb-1 text-2xl opacity-20">+</span>
                  Выбери<br />второго
                </div>
              )}
            </div>
          </div>
        )}

        {resolvedPoints !== null && finalPlayers.length > 0 ? (
          <div
            className={`mt-4 rounded-xl border px-4 py-3.5 ${
              success
                ? 'border-[#00e676]/30 bg-[#00e676]/[0.08]'
                : 'border-[#162740] bg-[#0E1726]'
            }`}
          >
            <div className="text-[11px] font-bold text-[#7c90b0]">
              Суммарно набрано <span className="font-black text-white">{resolvedPoints} очков</span>
            </div>
            <div className={`mt-1.5 text-[15px] font-black ${success ? 'text-[#00e676]' : 'text-[#5c6e8c]'}`}>
              {success ? '+2 бонусных очка' : '0 бонусных очков'}
            </div>
          </div>
        ) : deadlinePassed ? null : stage === 'idle' ? (
          <button
            type="button"
            onClick={onStartSelection}
            className={`mt-6 w-full rounded-xl border px-4 py-3.5 text-xs font-black uppercase tracking-wide text-white transition ${isCleanSheetLink ? "border-[#00e676]/30 bg-[#00e676] !text-[#04130b] hover:bg-[#19f080]" : "border-[#203a5e] bg-[#142338] hover:bg-[#192b45]"}`}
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