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

const cleanSheetLogo = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAMgAAADICAYAAACtWK6eAAAM/0lEQVR42u2de5BWZR3HP8si6SJKgqJRhBcUb2haeE8kMVNRULxMao6F6Zi3vGQz1pRKaKVi4V2z1LHRyVuJqeDdITPvIgrKgnlZMMAF5CK4y+mP37Mzm73vsu95n3POc875fmbO7LLsOXvO932+57n/fg1RFCGEqEwPSSCEDCKEDCKEDCKEDCKEDCKEDCKEDCKEDCKEDCKEkEGEkEGEkEGEkEGEkEGEkEGEyBU9C/58DcCXga2AwcBmwKZAP6AJ+ALQC1gLLHPHUnd0fN8KzAbmAtpdJoPk2gzDgL2B3YHdgO2B9T1dfzkwE5gBvO6+vuYMJIr6hs35ltt+wBHAIcAI9+80iYAXgb+543UVKRkka3oDxwAnAPsDjQHd2zzgQeCvwDNAm4qYDJIWQ4FzgO8CfXJwv/OBa4HrgY9V1GSQpBgOXASMdv2MvLESuB2YBLytIieD+KwxJgJjC6J1BDwEXA5MV9GTQeKyIXApcGZg/Quf3AWcD3yoIiiD1MJo4Dps7qLoLHcvgknAZyqKMkhX9AauBsaX8DOY7WrLaSqOMkgldgDuB7Yt+WdxK3AGsErFUgbp4EjgNtfvEDbROA54R1KEQZaLFS8A7pE5/odh2Mz8UZKivAZpcB3T35DPeY2k2ci9OCYB60mOcjWxGoAbgVMkfbd4AltrtlxSFL8GacCWXcgc3WckMBXoKymKb5DLgFMlec3s5WqS/pKiuE2sHwHXSO66eBMYBbRIimIZ5CDgYbS91wfNwAHA+5KiGAYZDLwEbCKpvfE6sC/wiaTIdx+kF3CvzOGdYdhix0ZJkW+DTMT2hQv/HIKtXRM5bWIdiA1PaiIwWc4CJkuGfBmkN/CG63+IZGnHtgg8LCny08SaIHOkRiO22HOApMhHDbILNmqlDmS6THE1iQi8Brla5siEw4AfSoawa5Ax2MYnkQ0rXA3eLCnCM0gPbAJrR0maKc8B+7nOuwioiXWszBEEewFnS4awapAGbCHdUMkZBEuAIcAiSRFGDXK4zBEUfYGLJUM4Nciz2OI5EQ7t2JqtNyVFtjXIbjJHkDQCV0qG7A1ymiQMloPdITJqYvXBdrcpbE+4vIxl2xIZ1CDjZI7g2Q34lmTIxiDHS75ccIEkSL+JtTkWul/7zPPBLih/Yqo1yJEyR644XxKka5DDJV2uOI5y5FwJwiB9sNAzIj+sB5wuGdIxyEgsYonIF8ejGAGpGGSUZMslg4BvSobkDXKgZMstJ0qC2qh1mHcAsKDEerUCdwKPAjOBZUATsB02IXciMDDg+1+KDdF/qqKfjEHGAveVUKe1wBVYxJauQn72wvIMTgA2CPRZjgH+oqKfTBNrrxJqtBI4FLiQdcfDXQNcBewdcE2rFRAJGmR4CWuOo4BHajzvVSyq/YoAn2kUGoVMzCC7lkyfK2KYo4MZwHkBPlMT2sOTiEEGAxuXrEM+oc5r3AzMCvDZDlLR92+QYSXT5k7qz8Gx1plEBimBQbYrmTaPerrOIwE+267Apir+fg2ybcm0menpOrOBtsCerQGtiPBukCEl02aZp+u0E2ae85Eq/v476WWiyePbuinA51P2L48G6UHYSyiSwFefazBhzjvsiOZDvBlkC6BnybTxFewg1MWdvVA8Za8GKRsnenrD/iDgZ/yaLODHIGUcEhyILTyshzHAHjKIDFJUJhB/ec1A4IbAn08G8WSQTUqqzwZYBtmdY5hjKuEn11QfxJNBNiqxRptjmZtO7aZeY7BEpjvk4Nn6YkE4RJ0GKXuI0d6uuTQTONcV/o5kpQ3AlsApwD+xPI15Ssv8FdmgOj1lkJoYiqUVuBJbPrIcmwTM83zCIJRHpG6DrC+pKmrXtwDPoRrEQxNLuc+LiwziwSA9JZUMIoNURxH5issASVC/QRRHqbg0SYL6m06rJFWpDdKAhTLaE+iHhUJ6A5hGmJFbUjeIapDyGuQ7WKyvoRX+bynwa+C3hLdrMtUmlmqQchrkQuDvVcwBFuVmovudDWQQUUSqFexjgcu7eY1RwE1lNsgKlaNS1SBNwO9rvM4JwIiyGuQjlaPCsrrCz8YBm8W41ullNcgHKkeF5YUKP4tbExwgg4gisRj4aYWfxw3Q0Z+Crdvr7jBvCxChGfW88Zk7wMKgrgGWAHOBp4EbgYUVzmtMoUwVyiCrgUUoXGXoLAMuw4Zd52ATeiIlt78ngwTPIcB0yZB+HwT8xaoVyTBf5sjWIK9JrqBplQTZGuRVyRU0aySBDCKqo9UOGRvkY+B9SRYsSyRBtgYBeFGSBctCSZC9QR6XZMHSIgmyN8hUSRYs8yRB9gZ5Rx+ENxYBzdgSEB/MkaTZG0S1SP3MBw7FlpNv474eg+2/eJ7425sVHTEBGqIoqvWcI4F7JV0s2oCv0/WkayOWMHVHLA3cEGBrLJXbl6i8kPAjLMi2Lx4jfoatPoSZtDQWcVZePuoEULzeeNqta0VCOzDLHZXMM8AZZYCrffqhId6gDLLC1SAnSb6amV3n+e3YaJVGrALugwDcJulisZUkKIdBngL+Lflq5lBge8lQfINEwB2Sr2bWAx4Bvikpim0QgD9Q0Gh6CTMI2+46GxvaHec63SJA4gzzduZ2LJ+4qJ8W4BVgBjanMQubmF2Swb1omNeTQYZiOw17qHwnxsfY6oX3segyLdhk40Kn/bsySHLUG4FiFjbke7TKcWJs4o7dq3T635VEYfZBOviVZMyEt7Ec7iJwg7wG3C0pU+cabDRRBG4QsNzhn0jO1JgP3CIZ8mOQFuDnkjM1JqCUFLkySEeV/4okTZx5wM05uM9ewHgsTdtCZ+gPgfuAI7o4rx/wM+BfWAarldhw9y3AN7o4b3tgMjZEvgKLMvkqluNkUOyniKLI57FHFEXtkUiSwzx/ZpWOx+q4vw2jKNo5iqK31vF7T0ZRtPnn/u7YKIoWr+O8G6Io6tXpnIYoii6Joqiti3NWRVF0VhwtfM9fPA9crJd8YtwHTAn8HncGnqF62rYORrjf6+/+fRxwDzak3RWnut/rKLvXu+Z9VwG31wd+F6cbUO9EYcVrYsGTD1Z59soSYCfXTEmaeiYK5wFb1vD707C5tKuoLSX1T7B40XfV0mDqZMzMDNLRjny5rraf+DxHuzcngRskzRfGYmy3ZS08A+yfRSe9M4uxRXgKh+mHG1I0R17oG8McYCupt8jaIGCpvU7CX9SOsvIC8GPJ4JVdQjAIrn04Hs34xuVd4DDiRzoRldk4FIMA/BE4Q59JzbRiCXH+Iym80xCSQQCuA87T51KTOUYBb0mKbElzH8dVwMnquK+TxdgI0kuSolwGAfgTlktbzYbqfY790ZKd0hoE4B/YmhqldPt/XYajXJClNwjYDOg+rgMv4CZgJMrxIYN0YgXwfeDblDfG1mJgLLa+aLWKowxSianYGqPJlGu+5AFgmPsqZJAuWQ6c5ZpdTxdc83ewhZxjUYxdGaRGnsNWWx5QQKO0uJfATliUdyGDxOYpZ5QRwBM51/g94EwscPVkNA8kg3jkaWzSbAhwCTA3J7quBR4CRjtjXKNOuAySJHOAX2DLm/fFhkUXBWiK6diSmsHYIsMpWE4PkVN65vCep7vjNGAHbOZ5hPu6Wcr3Mg94FtuE8xCwQEVKBgmFCJt1nokthgTbB727a5Jt0+noV+ffWo2NPs3sdDxPOttfhQzijWq5/b4IfBULrLyhO3p3+r4ntufiUyw8zUpsvdh8d7SqqMggRaZVhVwUuZMuhAwihAwihAwihAwihAwihAwihJBBRLdpK/jzrZFBRD0UfW/8AhlE1MMivQBkEFGdIgfRiLBNbDKIiM2sAj/bPGrYvCaDiEq8omeTQUR1PgKaC/ps02UQ4YNpBX2uqTKI8MEDBXymOdQY+1gGEdV43DW1isSfaz1BBhHVaKNYwcXbgVtlEOGTaylOoLv7iTG/I4OIrvigILVIBFwa58SGKFICWtElW2Ahj3rn+Blux1KS14xqELEu5gO/zPH9LwUujHuyDCK6wyQsUF4eOZc6Il6qiSW6y9bAy8BGObrnu4Hj6rmAahDRXZqB47Eg3XlgBjC+3ovIIKIWpgDn5OA+P8Ci6y+XQUTaTAYuCvj+FgAHUsOeDxlE+GYicHaAza1mYD9gtq8LqpMu6mE0cAewcQD38iRwNJZa2xuqQUQ9PIjlY8lyCLgNS883yrc5ZBDhq1mzD3CBj05xjbwI7Iml50sk1Z0MInzQDlyBZfa6nuQXODYD3wOGAy8l+YfUBxFJMBA4HTgZW8vli2exFcb3kFJyVBlEJEkjlmB1jOsjbFfj+auA54CHgXuxiCSpIoOINOkP7OqMMgjYFMsR2eiaZa3YPMZcbGvsG8BnWd6wDCKEOulCyCBCyCBCyCBCyCBCyCBCyCBCyCBCyCBCCBlECBlECBlECBlECBlECBlECBlEiDLwXxyIanU5p3ARAAAAAElFTkSuQmCC";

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

  const legacyCard = (
    <aside className={`relative overflow-hidden rounded-[24px] border p-5 shadow-2xl ${isCleanSheetLink ? "border-[#28513c] bg-[#07140f]" : "border-[#162740] bg-[#0A111C]"}`}>
      <div className="relative z-10">
        
        <div className="flex items-center gap-4 border-b border-[#162740] pb-4">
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

        <h2 className="mt-5 text-[23px] font-extrabold tracking-tight text-white">
          {isCleanSheetLink ? 'Сухая связка' : 'Двойной удар'}
        </h2>

        <p className={`mt-2 text-[13px] font-medium leading-[1.7] ${isCleanSheetLink ? "text-[#d1ddd5]" : "text-[#aab9d0]"}`}>
          {isCleanSheetLink ? (
            <>Выбери <b className="text-[#00e676]">одного вратаря и одного защитника</b>. Если они из одного клуба, каждый сухой матч принесёт +1. Если из разных — +2 каждому.</>
          ) : (
            <>Выбери <b className="text-[#58a9ff]">двух любых игроков</b> из своего состава, кроме капитана. Если в сумме они наберут 14+ очков за тур, ты получишь бонус.</>
          )}
        </p>

        <div className={`mt-6 border-t pt-5 ${isCleanSheetLink ? "border-[#294638]" : "border-[#162740]"}`}>
          <div className={`mb-3 text-[10px] font-extrabold uppercase tracking-[0.16em] ${isCleanSheetLink ? "text-[#a9c3b1]" : "text-[#8fa1bd]"}`}>
            Условия выбора
          </div>
          <div className="space-y-2">
            {selectionRules.map(([label, value], index) => (
              <div
                key={label}
                className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${isCleanSheetLink ? "border-[#294638] bg-[#0d2017]" : "border-[#162740] bg-[#0E1726]"}`}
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

  if (!isCleanSheetLink) return legacyCard;

  const cleanSheetPlayerSlots = [0, 1];
  const cleanSheetRoles = ['ВРАТАРЬ', 'ЗАЩИТНИК'];

  return (
    <aside className="relative isolate overflow-hidden rounded-[26px] border border-[#24543b] bg-[#07130d] p-4 shadow-[0_24px_70px_rgba(0,0,0,0.42)] sm:p-5">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_right,rgba(0,230,118,0.13),transparent_48%),linear-gradient(145deg,rgba(13,39,25,0.72),transparent_58%)]" />
      <div aria-hidden="true" className="pointer-events-none absolute -right-14 -top-16 -z-10 h-44 w-44 rounded-full border border-[#35d879]/10" />
      <div className="relative">
        <div className="flex items-center justify-between gap-3 border-b border-[#244633] pb-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#34764e] bg-[#0d2417] p-1.5 shadow-[0_0_28px_rgba(0,230,118,0.10)]">
              <img src={cleanSheetLogo} alt="Логотип Сухой связки" className="h-full w-full object-contain" />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[#34764e]/70 bg-[#10351f]/70 px-2.5 py-1 text-[9px] font-black uppercase tracking-[0.14em] text-[#70e99b] whitespace-nowrap">
                <span className="h-1.5 w-1.5 rounded-full bg-[#55e58c] shadow-[0_0_8px_rgba(85,229,140,0.8)]" />
                Секретный ивент
              </div>
              <div className="mt-1.5 whitespace-nowrap text-[11px] font-bold tracking-[0.08em] text-[#b4c9ba]">АПЛ <span className="px-1 text-[#52745e]">·</span> 11-Й ТУР</div>
            </div>
          </div>
          <span className={`shrink-0 rounded-full border px-3 py-1.5 text-[10px] font-extrabold uppercase tracking-wider ${resolved ? (success ? 'border-[#2d8050] bg-[#10351f] text-[#69e99a]' : 'border-white/10 bg-white/[0.04] text-[#a7b7ab]') : deadlinePassed ? 'border-[#876b32]/40 bg-[#4a3715]/30 text-[#e8c778]' : 'border-[#2d8050]/70 bg-[#10351f] text-[#69e99a]'}`}>
            {eventPhaseLabel}
          </span>
        </div>

        <div className="mt-5">
          <div className="flex items-end justify-between gap-3">
            <div>
              <div className="text-[9px] font-extrabold uppercase tracking-[0.18em] text-[#72947b]">Секретный тур АПЛ</div>
              <h2 className="mt-1.5 text-[25px] font-black leading-[1.05] tracking-[-0.045em] text-white sm:text-[29px]">Сухая связка</h2>
            </div>
            <div className="shrink-0 rounded-2xl border border-[#34764e] bg-[linear-gradient(145deg,rgba(19,62,36,0.95),rgba(8,29,17,0.98))] px-3.5 py-2.5 text-center shadow-[0_8px_24px_rgba(0,0,0,0.18)]">
              <div className="text-[8px] font-black uppercase tracking-[0.18em] text-[#8fb99a]">Бонус игроку</div>
              <div className="mt-1 flex items-center justify-center gap-1.5 whitespace-nowrap text-[17px] font-black leading-none tracking-tight text-[#65e391]">
                <span>+1</span><span className="text-[11px] text-[#5b936d]">/</span><span>+2</span>
              </div>
              <div className="mt-1 text-[8px] font-bold uppercase tracking-wider text-[#7fa88a]">за сухой матч</div>
            </div>
          </div>
          <p className="mt-3 max-w-[38rem] text-[13px] leading-[1.65] text-[#c1d0c5]">
            Выбери в составе <strong className="font-extrabold text-white">вратаря и защитника</strong>. За сухой матч каждый получит бонус — его размер зависит от клубов игроков.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2">
          <div className="rounded-xl border border-[#28543a] bg-[#0b2014]/90 px-2 py-3 text-center">
            <div className="text-[17px] font-black leading-none text-white">1</div>
            <div className="mt-1.5 text-[9px] font-extrabold uppercase tracking-wider text-[#8eaa96]">Вратарь</div>
          </div>
          <div className="rounded-xl border border-[#28543a] bg-[#0b2014]/90 px-2 py-3 text-center">
            <div className="text-[17px] font-black leading-none text-white">1</div>
            <div className="mt-1.5 text-[9px] font-extrabold uppercase tracking-wider text-[#8eaa96]">Защитник</div>
          </div>
          <div className="rounded-xl border border-[#28543a] bg-[#0b2014]/90 px-2 py-3 text-center">
            <div className="text-[17px] font-black leading-none text-[#55e58c]">60+</div>
            <div className="mt-1.5 text-[9px] font-extrabold uppercase tracking-wider text-[#8eaa96]">Минут</div>
          </div>
        </div>

        <div className="mt-5">
          <div className="mb-2.5 flex items-center justify-between gap-2">
            <div className="text-[10px] font-black uppercase tracking-[0.18em] text-[#8eaa96]">Твоя связка</div>
            <div className="text-[10px] font-bold text-[#6f8e78]">{finalPlayers.length}/2 выбрано</div>
          </div>
          <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            {cleanSheetPlayerSlots.map((slot) => {
              const player = finalPlayers[slot];
              return (
                <div key={slot} className={`relative flex min-h-[142px] min-w-0 flex-col items-center justify-center rounded-2xl border p-3 text-center ${player ? 'border-[#34764e] bg-[linear-gradient(160deg,rgba(19,58,34,0.9),rgba(8,25,15,0.95))]' : 'border-dashed border-[#31533c] bg-[#0a1b11]/70'}`}>
                  {player ? (
                    <>
                      {canRemove && onRemovePlayer && (
                        <button type="button" onClick={() => onRemovePlayer(player.id)} aria-label="Убрать игрока" title="Убрать игрока" className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-black/30 text-[#a8c5b1] transition hover:bg-red-500 hover:text-white">
                          <X size={12} strokeWidth={3} />
                        </button>
                      )}
                      <PlayerPortrait player={player} className="h-[58px] w-[58px] rounded-full border-2 border-[#4c9868] shadow-[0_5px_18px_rgba(0,0,0,0.35)]" />
                      <div className="mt-2 w-full truncate text-[13px] font-extrabold text-white" title={player.name}>{player.name.split(' ').pop()}</div>
                      <div className="mt-1 max-w-full truncate text-[10px] font-semibold text-[#9fbaa7]">{player.club || cleanSheetRoles[slot]}</div>
                      <div className="mt-2 rounded-md bg-[#153d25] px-2 py-1 text-[9px] font-black uppercase tracking-wider text-[#72e69b]">{slot === 0 ? 'ВРАТАРЬ' : 'ЗАЩИТНИК'}</div>
                    </>
                  ) : (
                    <>
                      <div className="flex h-[58px] w-[58px] items-center justify-center rounded-full border border-dashed border-[#42664c] bg-[#102419] text-[25px] font-light text-[#6f997b]">+</div>
                      <div className="mt-2 text-[12px] font-extrabold text-[#d4e0d7]">{cleanSheetRoles[slot]}</div>
                      <div className="mt-1 text-[10px] text-[#718c78]">Игрок не выбран</div>
                    </>
                  )}
                </div>
              );
            })}
            <div className="col-start-2 row-start-1 flex h-8 w-8 items-center justify-center rounded-full border border-[#3b7650] bg-[#102b1a] text-[12px] font-black text-[#65df91]">+</div>
          </div>
        </div>

        <div className="mt-5 overflow-hidden rounded-2xl border border-[#28543a] bg-[#0a1d12]">
          <div className="border-b border-[#244633] px-4 py-3">
            <div className="text-[10px] font-black uppercase tracking-[0.17em] text-[#8eaa96]">Как начисляется бонус</div>
          </div>
          <div className="grid grid-cols-2 divide-x divide-[#244633]">
            <div className="px-4 py-3.5">
              <div className="text-[10px] font-bold text-[#9ab1a0]">Один клуб</div>
              <div className="mt-1 text-[21px] font-black leading-none text-[#55e58c]">+1</div>
              <div className="mt-1 text-[10px] leading-snug text-[#91a99a]">за каждого успешного игрока</div>
            </div>
            <div className="px-4 py-3.5">
              <div className="text-[10px] font-bold text-[#9ab1a0]">Разные клубы</div>
              <div className="mt-1 text-[21px] font-black leading-none text-[#55e58c]">+2</div>
              <div className="mt-1 text-[10px] leading-snug text-[#91a99a]">за каждого успешного игрока</div>
            </div>
          </div>
          <div className="border-t border-[#244633] px-4 py-2.5 text-[10px] font-semibold text-[#91a99a]">
            Сухой матч: 60+ минут на поле и 0 пропущенных голов
          </div>
        </div>

        <div className="mt-4 flex items-center gap-2 text-[11px] font-bold">
          <span className={`h-2 w-2 rounded-full ${resolved ? (success ? 'bg-[#55e58c]' : 'bg-[#77867a]') : stage === 'selecting' ? 'animate-pulse bg-[#55e58c]' : stage === 'confirmed' || deadlinePassed ? 'bg-[#70a8ff]' : 'bg-[#647b69]'}`} />
          <span className={success ? 'text-[#65e391]' : 'text-[#a0b5a5]'}>{statusLabel}</span>
        </div>

        {resolvedPoints !== null && finalPlayers.length > 0 && (
          <div className={`mt-3 rounded-xl border px-4 py-3 ${resolvedPoints > 0 ? 'border-[#34764e] bg-[#10351f]' : 'border-white/10 bg-white/[0.04]'}`}>
            <div className="text-[10px] font-bold uppercase tracking-wider text-[#9ab1a0]">Итог секретного ивента</div>
            <div className={`mt-1 text-[22px] font-black ${resolvedPoints > 0 ? 'text-[#65e391]' : 'text-white'}`}>{resolvedPoints > 0 ? '+' : ''}{resolvedPoints} <span className="text-[12px] font-bold">очков</span></div>
            <div className="text-[11px] font-semibold text-[#b4c9ba]">{resolvedPoints > 0 ? 'Бонус начислен' : 'В этот раз без бонуса'}</div>
          </div>
        )}

        {!resolved && !deadlinePassed && stage === 'idle' && (
          <button type="button" onClick={onStartSelection} className="mt-5 w-full rounded-xl bg-[#55e58c] px-4 py-3.5 text-[11px] font-black uppercase tracking-[0.12em] text-[#06150b] shadow-[0_8px_24px_rgba(0,230,118,0.16)] transition hover:bg-[#75efa4]">
            Выбрать игроков
          </button>
        )}
        {!resolved && !deadlinePassed && stage === 'selecting' && (
          <div className="mt-5 rounded-xl border border-[#34764e] bg-[#10351f]/70 px-4 py-3 text-[11px] font-semibold leading-relaxed text-[#b4c9ba]">
            Выбери одного вратаря и одного защитника среди игроков основного состава или скамейки.
          </div>
        )}
        {!resolved && !deadlinePassed && (stage === 'picked' || (finalPlayers.length === 2 && stage !== 'confirmed')) && (
          <div className="mt-5 grid grid-cols-2 gap-2">
            <button type="button" onClick={onConfirm} className="rounded-xl bg-[#55e58c] px-3 py-3.5 text-[10px] font-black uppercase tracking-wide text-[#06150b] transition hover:bg-[#75efa4]">Подтвердить</button>
            <button type="button" onClick={onReset} className="rounded-xl border border-[#31533c] bg-[#0b2014] px-3 py-3.5 text-[10px] font-black uppercase tracking-wide text-[#a5bba9] transition hover:bg-[#153522] hover:text-white">Сбросить</button>
          </div>
        )}
        {!resolved && !deadlinePassed && stage === 'confirmed' && (
          <button type="button" onClick={onEdit} className="mt-5 w-full rounded-xl border border-[#34764e] bg-[#0d2417] px-4 py-3.5 text-[10px] font-black uppercase tracking-wide text-[#65e391] transition hover:bg-[#153522]">
            Изменить выбор до дедлайна
          </button>
        )}
      </div>
    </aside>
  );
}