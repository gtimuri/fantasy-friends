'use client';

import { useMemo } from 'react';
import PlayerAvatar from '@/components/PlayerAvatar';

interface TournamentPlayer {
  id: number;
  name: string;
  position: string;
  teams?: { name?: string; logo_url?: string } | null;
  goals: number;
  assists: number;
  clean_sheets: number;
  defensive_actions: number;
  tackles_won: number;
  interceptions: number;
  clearances: number;
  blocks: number;
  key_passes: number;
  big_chances_created: number;
  minutes: number;
}

interface PlayerStat {
  id: number;
  name: string;
  team_name: string;
  position: string;
  value: number;
  details?: string;
}

interface TournamentLeadersWidgetProps {
  league?: 'epl' | 'ucl';
  players: TournamentPlayer[];
}

export default function TournamentLeadersWidget({
  league = 'epl',
  players,
}: TournamentLeadersWidgetProps) {
  const accentColor = league === 'ucl' ? '#2182ff' : '#00e676';

  const categories = useMemo(() => {
    const buildTop = (
      filter: (player: TournamentPlayer) => boolean,
      getValue: (player: TournamentPlayer) => number,
      getDetails?: (player: TournamentPlayer) => string
    ): PlayerStat[] =>
      players
        .filter((player) => filter(player) && getValue(player) > 0)
        .sort((a, b) => getValue(b) - getValue(a) || b.minutes - a.minutes)
        .slice(0, 5)
        .map((player) => ({
          id: player.id,
          name: player.name,
          team_name: player.teams?.name || 'Без клуба',
          position: player.position,
          value: getValue(player),
          details: getDetails?.(player),
        }));

    return [
      {
        id: 'goals',
        label: 'Бомбардиры',
        icon: '⚽',
        unit: 'ГОЛОВ',
        players: buildTop((player) => true, (player) => player.goals),
      },
      {
        id: 'assists',
        label: 'Ассистенты',
        icon: '👟',
        unit: 'АССИСТОВ',
        players: buildTop((player) => true, (player) => player.assists),
      },
      {
        id: 'clean_sheets',
        label: 'Вратари',
        icon: '🧤',
        unit: 'СУХИХ МАТЧЕЙ',
        players: buildTop(
          (player) => player.position === 'G',
          (player) => player.clean_sheets
        ),
      },
      {
        id: 'defenders',
        label: 'Защитники',
        icon: '🛡️',
        unit: 'ПОЛЕЗНЫХ ДЕЙСТВИЙ',
        players: buildTop(
          (player) => player.position === 'D',
          (player) => player.defensive_actions,
          (player) =>
            `ОТБ ${player.tackles_won} · ПЕР ${player.interceptions} · ВЫН ${player.clearances} · БЛК ${player.blocks} · КП ${player.key_passes} · МОМ ${player.big_chances_created} · Г+А ${player.goals + player.assists}`
        ),
      },
    ];
  }, [players]);

  return (
    <section className="relative mt-6 w-full overflow-hidden rounded-2xl border border-white/[0.07] bg-[#12141a]/85 p-4 shadow-2xl backdrop-blur-xl sm:p-5">
      <div className="mb-5 flex items-center justify-between gap-3 border-b border-white/[0.06] pb-4">
        <div>
          <h2 className="text-base font-black uppercase tracking-[0.13em] text-white sm:text-lg">
            Лидеры турнира
          </h2>
          <p className="mt-1 text-[10px] font-medium text-zinc-500 sm:text-[11px]">
            Статистика по завершённым матчам сезона
          </p>
        </div>
        <span
          className="rounded-full border px-3 py-1.5 text-[9px] font-black uppercase tracking-widest"
          style={{
            color: accentColor,
            borderColor: `${accentColor}40`,
            backgroundColor: `${accentColor}12`,
          }}
        >
          {league === 'ucl' ? 'Лига чемпионов' : 'АПЛ'}
        </span>
      </div>

      <div className="flex snap-x gap-3 overflow-x-auto pb-2">
        {categories.map((category) => (
          <section
            key={category.id}
            className="min-w-[245px] flex-1 snap-start rounded-xl border border-white/[0.055] bg-[#080a0d]/90 p-4"
          >
            <div className="mb-4 flex items-center justify-between gap-2">
              <h3 className="text-[11px] font-black uppercase tracking-[0.13em] text-zinc-300">
                {category.label}
              </h3>
              <span className="text-lg">{category.icon}</span>
            </div>

            {category.players.length > 0 ? (
              <div className="space-y-3.5">
                {category.players.map((player, index) => (
                  <div key={player.id} className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <span
                        className="w-3 pt-2 text-[10px] font-black tabular-nums"
                        style={{ color: index === 0 ? accentColor : '#52525b' }}
                      >
                        {index + 1}
                      </span>
                      <PlayerAvatar
                        id={player.id}
                        name={player.name}
                        className="mt-0.5 h-8 w-8 shrink-0 rounded-full border border-white/10 bg-[#12141a]"
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[11px] font-bold text-white" title={player.name}>
                          {player.name}
                        </p>
                        <p className="mt-0.5 truncate text-[9px] font-medium uppercase tracking-wide text-zinc-500">
                          {player.team_name}
                        </p>
                        {category.id === 'defenders' && player.details && (
                          <p className="mt-1.5 max-w-[185px] text-[8px] leading-relaxed text-zinc-500">
                            {player.details}
                          </p>
                        )}
                      </div>
                    </div>
                    <div className="shrink-0 pt-1 text-right">
                      <div
                        className="text-base font-black tabular-nums"
                        style={{ color: index === 0 ? accentColor : '#f4f4f5' }}
                      >
                        {player.value}
                      </div>
                      {index === 0 && (
                        <div className="text-[7px] font-bold uppercase tracking-wider text-zinc-600">
                          {category.unit}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="flex h-36 items-center justify-center text-center text-[10px] font-semibold uppercase tracking-wide text-zinc-600">
                Пока нет данных
              </div>
            )}
          </section>
        ))}
      </div>
      <p className="mt-2 text-[8px] text-zinc-600">
        Защитные действия: отборы, перехваты, выносы, блокировки, ключевые передачи, созданные моменты, голы и ассисты.
      </p>
    </section>
  );
}
