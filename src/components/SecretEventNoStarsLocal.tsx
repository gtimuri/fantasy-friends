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

interface SecretEventNoStarsLocalProps {
  stage: SecretEventStage;
  resolvedPoints: number | null;
  deadlinePassed: boolean;
  selectedPlayer: SecretEventPlayerView | null;
  onStartSelection: () => void;
  onConfirm: () => void;
  onReset: () => void;
  onEdit: () => void;
}

const caps = [
  ['ВР', '≤ 4.5'],
  ['ЗЩ', '≤ 5.5'],
  ['ПЗ', '≤ 6.0'],
  ['НП', '≤ 6.5'],
];

function PlayerPortrait({ player }: { player: SecretEventPlayerView }) {
  const [failed, setFailed] = useState(false);

  return (
    <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-black/30">
      {!failed ? (
        <img
          src={player.imageUrl}
          alt=""
          className="h-full w-full object-cover"
          onError={() => setFailed(true)}
        />
      ) : (
        <span className="text-sm font-black text-amber-300">
          {player.name.slice(0, 1).toUpperCase()}
        </span>
      )}
    </div>
  );
}

function SelectedPlayerCard({ player }: { player: SecretEventPlayerView }) {
  return (
    <div className="rounded-xl border border-amber-300/15 bg-black/25 p-3">
      <div className="flex items-center gap-3">
        <PlayerPortrait player={player} />
        <div className="min-w-0">
          <div className="truncate text-sm font-black text-white">{player.name}</div>
          <div className="mt-1 truncate text-[10px] font-semibold text-zinc-500">
            {player.club}
          </div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <span className="rounded-md bg-white/[0.06] px-2 py-1 text-[9px] font-black text-zinc-300">
              {player.position}
            </span>
            <span className="rounded-md bg-amber-300/10 px-2 py-1 text-[9px] font-black text-amber-300">
              {player.price.toFixed(1)}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function SecretEventNoStarsLocal({
  stage,
  resolvedPoints,
  deadlinePassed,
  selectedPlayer,
  onStartSelection,
  onConfirm,
  onReset,
  onEdit,
}: SecretEventNoStarsLocalProps) {
  const resolved = resolvedPoints !== null;
  const success = resolvedPoints !== null && resolvedPoints >= 7;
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
          ? 'Выберите игрока'
          : stage === 'picked'
            ? 'Игрок выбран'
            : 'Выбор не сделан';

  return (
    <aside className="relative overflow-hidden rounded-2xl border border-amber-400/35 bg-[linear-gradient(180deg,rgba(14,19,16,.96),rgba(7,13,11,.97))] p-4 shadow-[0_18px_55px_rgba(0,0,0,.42),0_0_35px_rgba(245,190,50,.05)]">
      <div className="pointer-events-none absolute -right-10 top-20 h-36 w-36 rounded-full bg-amber-300/[0.04] blur-3xl" />

      <div className="relative">
        <div className="flex items-center gap-3 border-b border-white/[0.07] pb-3">
          <img
            src="/icons/secret-events/no-stars.png"
            alt=""
            className="h-11 w-11 rounded-xl object-cover shadow-[0_0_18px_rgba(0,230,118,.12)]"
          />
          <div className="min-w-0">
            <div className="text-[9px] font-black uppercase tracking-[0.18em] text-amber-300">
              Секретный ивент
            </div>
            <div className="mt-0.5 text-[10px] font-bold text-zinc-500">Тур 4 · {eventPhaseLabel}</div>
          </div>
        </div>

        <h2 className="mt-4 text-2xl font-black uppercase tracking-wide text-amber-300">
          Без звёзд
        </h2>

        <p className="mt-2 text-xs font-medium leading-5 text-zinc-400">
          Выбери одного недорогого игрока из своего состава. Если он наберёт 7+ очков
          в этом туре, ты получишь +2 бонусных очка.
        </p>

        <div className="mt-4 border-t border-white/[0.06] pt-4">
          <div className="mb-2 text-[9px] font-black uppercase tracking-[0.16em] text-zinc-500">
            Лимиты по цене
          </div>
          <div className="space-y-1.5">
            {caps.map(([position, price], index) => (
              <div
                key={position}
                className="flex items-center justify-between rounded-lg border border-white/[0.06] bg-white/[0.025] px-3 py-2"
              >
                <span
                  className={`text-[10px] font-black ${
                    index === 0
                      ? 'text-amber-300'
                      : index === 1
                        ? 'text-emerald-300'
                        : index === 2
                          ? 'text-sky-300'
                          : 'text-zinc-300'
                  }`}
                >
                  {position}
                </span>
                <span className="text-xs font-black text-white">{price}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 overflow-hidden rounded-xl border border-amber-300/25 bg-amber-300/[0.045]">
          <div className="border-r border-amber-300/15 px-3 py-3">
            <div className="text-[8px] font-black uppercase tracking-wider text-zinc-500">Условие</div>
            <div className="mt-1 text-sm font-black text-white">7+ очков</div>
          </div>
          <div className="px-3 py-3">
            <div className="text-[8px] font-black uppercase tracking-wider text-zinc-500">Награда</div>
            <div className="mt-1 text-sm font-black text-amber-300">+2 очка</div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-[10px] font-bold">
          <span
            className={`h-2 w-2 rounded-full ${
              resolved
                ? success
                  ? 'bg-emerald-400'
                  : 'bg-zinc-500'
                : stage === 'selecting'
                  ? 'bg-emerald-400 shadow-[0_0_10px_rgba(52,211,153,.7)]'
                  : stage === 'confirmed' || deadlinePassed
                    ? 'bg-amber-300'
                    : 'bg-zinc-600'
            }`}
          />
          <span className={success ? 'text-emerald-300' : 'text-zinc-400'}>{statusLabel}</span>
        </div>

        {selectedPlayer && (
          <div className="mt-3">
            <SelectedPlayerCard player={selectedPlayer} />
          </div>
        )}

        {resolvedPoints !== null && selectedPlayer ? (
          <div
            className={`mt-3 rounded-xl border px-3 py-3 ${
              success
                ? 'border-emerald-400/25 bg-emerald-400/[0.07]'
                : 'border-white/[0.08] bg-white/[0.025]'
            }`}
          >
            <div className="text-[10px] font-bold text-zinc-400">
              Игрок набрал <span className="font-black text-white">{resolvedPoints} очков</span>
            </div>
            <div className={`mt-1 text-sm font-black ${success ? 'text-emerald-300' : 'text-zinc-300'}`}>
              {success ? '+2 бонусных очка' : '0 бонусных очков'}
            </div>
          </div>
        ) : deadlinePassed ? null : stage === 'idle' ? (
          <button
            type="button"
            onClick={onStartSelection}
            className="mt-4 w-full rounded-xl bg-[#00e676] px-4 py-3 text-xs font-black uppercase tracking-wide text-black shadow-[0_0_22px_rgba(0,230,118,.16)] transition hover:bg-[#18f58a]"
          >
            Выбрать игрока
          </button>
        ) : stage === 'selecting' ? (
          <div className="mt-4 rounded-xl border border-emerald-400/15 bg-emerald-400/[0.045] px-3 py-3 text-[10px] font-semibold leading-4 text-zinc-400">
            Подходящие игроки подсвечены на поле и скамейке. Нажми на одного из них.
          </div>
        ) : stage === 'picked' ? (
          <div className="mt-4 grid grid-cols-1 gap-2">
            <button
              type="button"
              onClick={onConfirm}
              className="rounded-xl bg-[#00e676] px-4 py-3 text-xs font-black uppercase tracking-wide text-black transition hover:bg-[#18f58a]"
            >
              Подтвердить выбор
            </button>
            <button
              type="button"
              onClick={onReset}
              className="rounded-xl border border-white/[0.08] bg-white/[0.03] px-4 py-2.5 text-[10px] font-black uppercase tracking-wide text-zinc-300 transition hover:bg-white/[0.06]"
            >
              Сбросить
            </button>
          </div>
        ) : stage === 'confirmed' ? (
          <button
            type="button"
            onClick={onEdit}
            className="mt-4 w-full rounded-xl border border-amber-300/25 bg-amber-300/[0.045] px-4 py-2.5 text-[10px] font-black uppercase tracking-wide text-amber-200 transition hover:bg-amber-300/[0.08]"
          >
            Изменить до дедлайна
          </button>
        ) : null}

      </div>
    </aside>
  );
}
