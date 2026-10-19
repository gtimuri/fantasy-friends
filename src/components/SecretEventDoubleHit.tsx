'use client';

import { useState } from 'react';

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
  stage: SecretEventStage;
  resolvedPoints: number | null;
  deadlinePassed: boolean;
  selectedPlayer: SecretEventPlayerView | null;
  onStartSelection: () => void;
  onConfirm: () => void;
  onReset: () => void;
  onEdit: () => void;
}

const selectionRules = [
  ['Количество', '2 игрока'],
  ['Капитан', 'Запрещён'],
  ['Ограничения', 'Без лимитов'],
];

function PlayerPortrait({ player }: { player: SecretEventPlayerView }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#060B14]">
      {!failed ? (
        <img
          src={player.imageUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="text-sm font-black text-[#58a9ff]">
          {player.name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </div>
  );
}

function SelectedPlayerCard({ player }: { player: SecretEventPlayerView }) {
  return (
    <div className="rounded-xl border border-[#162740] bg-[#0E1726] p-3">
      <div className="flex items-center gap-3">
        <PlayerPortrait player={player} />
        <div className="min-w-0">
          <div className="truncate text-sm font-black text-white">{player.name}</div>
          <div className="mt-1 truncate text-[10px] font-bold text-[#6b82a8]">
            {player.club}
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SecretEventDoubleHit({
  stage,
  resolvedPoints,
  deadlinePassed,
  selectedPlayer,
  onStartSelection,
  onConfirm,
  onReset,
  onEdit,
}: SecretEventDoubleHitProps) {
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
      ? selectedPlayer
        ? 'Выбор зафиксирован'
        : 'Выбор не сделан'
      : stage === 'confirmed'
        ? 'Выбор принят'
        : stage === 'selecting'
          ? 'Выберите 2 игроков'
          : stage === 'picked'
            ? 'Игроки выбраны'
            : 'Выбор не сделан';

  return (
    <aside className="relative overflow-hidden rounded-[24px] border border-[#162740] bg-[#0A111C] p-5 shadow-2xl">
      <div className="relative z-10">
        
        {/* Шапка карточки */}
        <div className="flex items-center gap-4 border-b border-[#162740] pb-4">
          <img
            src="/icons/secret-events/double-hit-ucl.png"
            alt="Двойной удар"
            className="h-12 w-12 rounded-xl object-cover shadow-[0_0_15px_rgba(33,130,255,0.2)]"
          />
          <div className="min-w-0">
            <div className="text-[10px] font-black uppercase tracking-[0.15em] text-[#58a9ff]">
              Секретный ивент
            </div>
            <div className="mt-0.5 text-[11px] font-bold text-[#5c6e8c]">Тур 3 · {eventPhaseLabel}</div>
          </div>
        </div>

        <h2 className="mt-5 text-[22px] font-black uppercase tracking-wide text-white">
          Двойной удар
        </h2>

        <p className="mt-2 text-[13px] font-medium leading-relaxed text-[#7c90b0]">
          Выбери <b className="text-[#58a9ff]">двух любых игроков</b> из своего состава, кроме капитана. Если в сумме они наберут 14+ очков за тур, ты получишь бонус.
        </p>

        {/* Таблица условий */}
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

        {/* Плашка награды */}
        <div className="mt-4 grid grid-cols-2 overflow-hidden rounded-xl border border-[#162740] bg-[#0E1726]">
          <div className="border-r border-[#162740] px-4 py-3.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-[#5c6e8c]">Условие (Сумма)</div>
            <div className="mt-1 text-[15px] font-black text-white">14+ очков</div>
          </div>
          <div className="px-4 py-3.5">
            <div className="text-[9px] font-black uppercase tracking-wider text-[#5c6e8c]">Награда</div>
            <div className="mt-1 text-[15px] font-black text-[#00e676]">+2 очка</div>
          </div>
        </div>

        {/* Индикатор статуса */}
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

        {selectedPlayer && (
          <div className="mt-4">
            <SelectedPlayerCard player={selectedPlayer} />
          </div>
        )}

        {/* Результат после тура */}
        {resolvedPoints !== null && selectedPlayer ? (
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
            className="mt-6 w-full rounded-xl bg-[#142338] border border-[#203a5e] px-4 py-3.5 text-xs font-black uppercase tracking-wide text-white transition hover:bg-[#192b45]"
          >
            Выбрать игроков
          </button>
        ) : stage === 'selecting' ? (
          <div className="mt-6 rounded-xl border border-[#2182ff]/20 bg-[#2182ff]/10 px-4 py-3.5 text-[11px] font-bold leading-relaxed text-[#7c90b0]">
            Выбери <span className="text-[#58a9ff]">двух</span> игроков на поле или скамейке (кроме капитана).
          </div>
        ) : stage === 'picked' ? (
          <div className="mt-6 grid grid-cols-1 gap-2.5">
            <button
              type="button"
              onClick={onConfirm}
              className="rounded-xl bg-[#142338] border border-[#203a5e] px-4 py-3.5 text-xs font-black uppercase tracking-wide text-white transition hover:bg-[#192b45]"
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
            className="mt-6 w-full rounded-xl border border-[#162740] bg-[#0E1726] px-4 py-3.5 text-[11px] font-black uppercase tracking-wide text-[#58a9ff] transition hover:bg-[#162438]"
          >
            Изменить до дедлайна
          </button>
        ) : null}
      </div>
    </aside>
  );
}