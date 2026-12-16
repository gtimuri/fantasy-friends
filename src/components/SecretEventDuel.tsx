'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, ChevronDown, Lock, Search, Swords } from 'lucide-react';
import { supabase } from '@/lib/supabase';

/** Игрок, которого можно выбрать (из сохранённого состава). */
export interface DuelCandidate {
  id: number;
  name: string;
  club: string;
  position: string;
}

interface DuelPlayer {
  id: number;
  name: string;
  team: string | null;
  position: string | null;
}

type Outcome = 'win' | 'draw' | 'loss' | 'forfeit';

interface DuelState {
  active: boolean;
  event?: { id: string; gameweek_id: number; title: string; deadline_at: string; reward: number };
  revealed?: boolean;
  final?: boolean;
  participant?: boolean;
  opponent?: { nickname: string | null } | null;
  challenger?: { nickname: string | null } | null;
  my_pick?: DuelPlayer | null;
  duel?: {
    outcome: Outcome;
    my_points: number;
    opponent_points: number;
    my_player: DuelPlayer | null;
    opponent_player: DuelPlayer | null;
  } | null;
  incoming?: {
    outcome: Outcome;
    challenger_points: number;
    my_points: number;
    challenger_player: DuelPlayer | null;
  } | null;
}

interface Props {
  candidates: DuelCandidate[];
  hasUnsavedChanges: boolean;
}

const MINT = '#00e676';
const surname = (name: string) => name.trim().split(' ').slice(-1)[0] || name;
const fmt = (n: number) => new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(n);

function Portrait({ id, name, size, round = false }: { id: number; name: string; size: number; round?: boolean }) {
  const [failed, setFailed] = useState(false);
  const cls = `shrink-0 border border-white/10 bg-[#060B14] object-cover object-top ${round ? 'rounded-full' : 'rounded-2xl'}`;
  if (failed) {
    return (
      <div className={`flex items-center justify-center font-black text-white/70 ${cls}`} style={{ width: size, height: size }}>
        {name.slice(0, 1).toUpperCase()}
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/players/${id}.png`} alt="" onError={() => setFailed(true)} className={cls} style={{ width: size, height: size }} />;
}

function timeLeft(deadline: string, now: number): string {
  const ms = new Date(deadline).getTime() - now;
  if (ms <= 0) return 'дедлайн прошёл';
  const mins = Math.floor(ms / 60000);
  const d = Math.floor(mins / 1440);
  const h = Math.floor((mins % 1440) / 60);
  const m = mins % 60;
  if (d > 0) return `${d} д ${h} ч`;
  if (h > 0) return `${h} ч ${m} мин`;
  return `${m} мин`;
}

const POS_GROUPS: Array<{ code: string; title: string; color: string; bg: string; short: string }> = [
  { code: 'G', title: 'Вратари', short: 'ВР', color: '#fbbf24', bg: 'rgba(251,191,36,0.15)' },
  { code: 'D', title: 'Защитники', short: 'ЗЩ', color: '#38bdf8', bg: 'rgba(56,189,248,0.15)' },
  { code: 'M', title: 'Полузащитники', short: 'ПЗ', color: '#34d399', bg: 'rgba(52,211,153,0.15)' },
  { code: 'F', title: 'Нападающие', short: 'НП', color: '#fb7185', bg: 'rgba(251,113,133,0.15)' },
];

function PosBadge({ code }: { code: string }) {
  const g = POS_GROUPS.find((x) => x.code === code);
  return (
    <span
      className="flex h-7 w-9 shrink-0 items-center justify-center rounded-lg text-[11px] font-black"
      style={{ color: g?.color ?? '#cbd5e1', background: g?.bg ?? 'rgba(203,213,225,0.12)' }}
    >
      {g?.short ?? code}
    </span>
  );
}

/** Выпадающий список игроков: группы по позициям, поиск, клавиатура. */
function PlayerSelect({ candidates, selectedId, onSelect }: {
  candidates: DuelCandidate[]; selectedId: number | null; onSelect: (id: number | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const selected = candidates.find((c) => c.id === selectedId) ?? null;
  const q = query.trim().toLowerCase();
  const sorted = [...candidates].sort((a, b) => surname(a.name).localeCompare(surname(b.name), 'ru'));
  const filtered = sorted.filter((c) => !q || c.name.toLowerCase().includes(q) || c.club.toLowerCase().includes(q));
  const groups = POS_GROUPS.map((g) => ({ ...g, items: filtered.filter((c) => c.position === g.code) })).filter((g) => g.items.length > 0);

  const choose = (id: number) => {
    onSelect(id);
    setOpen(false);
    setQuery('');
  };

  return (
    <div onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className={`flex h-[60px] w-full items-center gap-3 rounded-2xl border px-4 text-left transition ${open ? 'border-emerald-300/60 bg-emerald-400/[0.08]' : 'border-white/15 bg-black/25 hover:border-white/30'}`}
      >
        {selected ? (
          <>
            <PosBadge code={selected.position} />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-[15px] font-extrabold text-white">{selected.name}</span>
              <span className="block truncate text-xs text-white/50">{selected.club}</span>
            </span>
          </>
        ) : (
          <span className="flex-1 text-[15px] font-semibold text-white/55">Выбери игрока из состава</span>
        )}
        <ChevronDown className={`h-5 w-5 shrink-0 text-white/55 transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: 'easeOut' }}
            className="overflow-hidden"
          >
            <div className="mt-2 rounded-2xl border border-white/12 bg-[#06111b]/95 p-2 shadow-[0_18px_50px_rgba(0,0,0,0.45)]">
              {candidates.length > 6 && (
                <div className="relative mb-2">
                  <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/40" />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Поиск по игроку или клубу"
                    className="h-10 w-full rounded-xl border border-white/10 bg-white/[0.05] pl-9 pr-3 text-sm text-white outline-none placeholder:text-white/35 focus:border-emerald-300/50"
                  />
                </div>
              )}
              <div role="listbox" aria-label="Игроки состава" className="max-h-[320px] overflow-y-auto overscroll-contain pr-0.5">
                {groups.length === 0 && <p className="px-3 py-4 text-center text-sm text-white/45">Никого не нашла</p>}
                {groups.map((g) => (
                  <div key={g.code} className="mb-1.5 last:mb-0">
                    <p className="sticky top-0 z-10 bg-[#06111b] px-2 pb-1 pt-1.5 text-[10px] font-extrabold uppercase tracking-[0.18em]" style={{ color: g.color }}>
                      {g.title}
                    </p>
                    {g.items.map((c) => {
                      const active = c.id === selectedId;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          role="option"
                          aria-selected={active}
                          onClick={() => choose(c.id)}
                          className={`flex h-12 w-full items-center gap-3 rounded-xl px-2.5 text-left transition ${active ? 'bg-emerald-400/15' : 'hover:bg-white/[0.07] focus-visible:bg-white/[0.07]'}`}
                        >
                          <PosBadge code={c.position} />
                          <span className="min-w-0 flex-1 truncate text-[14px] font-bold text-white">{c.name}</span>
                          <span className="hidden max-w-[40%] truncate text-xs text-white/45 min-[420px]:block">{c.club}</span>
                          {active && <Check className="h-4 w-4 shrink-0 text-emerald-300" />}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

const OUTCOME_VIEW: Record<Outcome, { label: string; color: string; bg: string }> = {
  win: { label: 'Победа', color: '#4ade80', bg: 'rgba(74,222,128,0.14)' },
  draw: { label: 'Ничья: бонуса нет', color: '#cbd5e1', bg: 'rgba(203,213,225,0.12)' },
  loss: { label: 'Поражение', color: '#fb7185', bg: 'rgba(251,113,133,0.14)' },
  forfeit: { label: 'Выбор не засчитан', color: '#fbbf24', bg: 'rgba(251,191,36,0.14)' },
};

/** «Дуэль друзей»: тайный выбор игрока, после дедлайна выборы открываются и сравниваются очки. */
export default function SecretEventDuel({ candidates, hasUnsavedChanges }: Props) {
  const [state, setState] = useState<DuelState | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('duel_state');
    if (error) {
      setLoadError('Не удалось загрузить дуэль. Обнови страницу.');
      return;
    }
    setLoadError(null);
    setState(data as DuelState);
  }, []);

  useEffect(() => {
    // Загрузка состояния дуэли с сервера при открытии (setState внутри load вызывается уже после ответа)
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    const onVisible = () => {
      if (!document.hidden) void load();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [load]);

  const submit = async () => {
    if (!selectedId || busy) return;
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.rpc('duel_submit_pick', { p_player_id: selectedId });
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    setEditing(false);
    setSelectedId(null);
    await load();
  };

  const clear = async () => {
    setBusy(true);
    setMessage(null);
    const { error } = await supabase.rpc('duel_clear_pick');
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    await load();
  };

  if (loadError) {
    return <div className="rounded-3xl border border-rose-400/30 bg-rose-500/10 p-5 text-sm text-rose-200">{loadError}</div>;
  }
  if (!state) {
    return <div className="h-48 animate-pulse rounded-[28px] border border-white/10 bg-white/[0.04]" />;
  }
  if (!state.active || !state.event) return null;

  const { event } = state;
  const deadlinePassed = state.revealed ?? now >= new Date(event.deadline_at).getTime();
  const opponent = state.opponent?.nickname?.trim() || 'соперник';
  const challenger = state.challenger?.nickname?.trim() || null;
  const showPicker = !deadlinePassed && state.participant && (!state.my_pick || editing);

  return (
    <section
      className="relative overflow-hidden rounded-[28px] border border-emerald-300/25 p-5 shadow-[0_24px_75px_rgba(0,0,0,.35)] sm:rounded-[32px] sm:p-8"
      style={{ background: 'linear-gradient(135deg,#051a12 0%,#0a2a22 55%,#0b1d3a 100%)' }}
    >
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-[#00e676]/15 blur-3xl" />

      <header className="relative flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-300/30 bg-emerald-400/10">
            <Swords className="h-6 w-6" style={{ color: MINT }} />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em]" style={{ color: MINT }}>
              Секретное событие · тур {event.gameweek_id}
            </p>
            <h2 className="text-[26px] font-black leading-tight text-white sm:text-[30px]">{event.title}</h2>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-3 py-1.5 text-sm font-black text-emerald-200">
          +{event.reward}
        </span>
      </header>

      {!state.participant ? (
        <p className="relative mt-5 text-sm text-white/70">Тебя нет в дуэльном круге этого тура: событие доступно тем, кто был в составе при жеребьёвке.</p>
      ) : (
        <div className="relative mt-5 space-y-5">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 rounded-2xl border border-white/10 bg-black/25 px-4 py-3">
            <p className="text-sm text-white/65">
              Твой соперник: <b className="text-base font-black text-white">{opponent}</b>
            </p>
            {challenger && (
              <p className="text-xs text-white/50">
                Тебя вызывает: <b className="text-white/80">{challenger}</b>
              </p>
            )}
          </div>

          {!deadlinePassed && (
            <ul className="space-y-1.5 text-[13px] leading-snug text-white/70">
              <li>Выбери одного игрока из состава (не капитана). Его выбор и выбор соперника скрыты до дедлайна.</li>
              <li>После дедлайна выборы открываются. У кого игрок наберёт <b className="text-white">больше очков</b>, тот победил и получает +{event.reward}. Ничья: бонуса нет.</li>
              <li>Не убирай выбранного игрока из состава до дедлайна: иначе выбор не засчитается.</li>
            </ul>
          )}

          {/* Выбор уже сделан */}
          {!deadlinePassed && state.my_pick && !editing && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-300/30 bg-emerald-400/[0.08] p-3 sm:p-4">
              <div className="flex items-center gap-3">
                <Portrait id={state.my_pick.id} name={state.my_pick.name} size={56} />
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-emerald-300">
                    <Lock className="h-3 w-3" /> Твой тайный выбор
                  </p>
                  <p className="text-lg font-black text-white">{state.my_pick.name}</p>
                  <p className="text-xs text-white/55">{state.my_pick.team}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditing(true)} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white/85 transition hover:bg-white/10">Изменить</button>
                <button type="button" onClick={clear} disabled={busy} className="rounded-xl px-3 py-2 text-xs font-bold text-white/50 transition hover:text-rose-300 disabled:opacity-50">Сбросить</button>
              </div>
            </div>
          )}

          {/* Выбор игрока */}
          {showPicker && (
            <div>
              {hasUnsavedChanges && (
                <p className="mb-3 rounded-xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                  В составе есть несохранённые изменения. Сначала сохрани состав: выбирать можно только игроков из сохранённого состава.
                </p>
              )}
              <PlayerSelect candidates={candidates} selectedId={selectedId} onSelect={setSelectedId} />
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={submit}
                  disabled={!selectedId || busy || hasUnsavedChanges}
                  className="h-11 rounded-2xl bg-[#00e676] px-6 text-sm font-extrabold text-black transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {busy ? 'Сохраняю…' : 'Подтвердить выбор'}
                </button>
                {editing && (
                  <button type="button" onClick={() => { setEditing(false); setSelectedId(null); }} className="text-sm font-bold text-white/55 transition hover:text-white">Отмена</button>
                )}
              </div>
            </div>
          )}

          {message && <p className="rounded-xl border border-rose-300/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{message}</p>}

          {!deadlinePassed && (
            <p className="flex items-center gap-2 text-xs text-white/50">
              <Lock className="h-3.5 w-3.5" /> Выборы откроются через {timeLeft(event.deadline_at, now)}
            </p>
          )}

          {/* После дедлайна: дуэль открыта */}
          {deadlinePassed && (
            <AnimatePresence>
              {state.duel ? (
                <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-3">
                  <div className="grid grid-cols-[1fr_auto_1fr] items-stretch gap-2 sm:gap-4">
                    <div className="flex flex-col items-center rounded-2xl border border-emerald-300/25 bg-emerald-400/[0.07] p-3 text-center sm:p-4">
                      <p className="text-[11px] font-bold uppercase tracking-widest text-emerald-300">Ты</p>
                      {state.duel.my_player ? <Portrait id={state.duel.my_player.id} name={state.duel.my_player.name} size={72} round /> : <div className="h-[72px]" />}
                      <p className="mt-2 text-[15px] font-black text-white">{state.duel.my_player ? surname(state.duel.my_player.name) : 'Нет выбора'}</p>
                      <p className="text-[11px] text-white/50">{state.duel.my_player?.team}</p>
                      <p className="mt-2 text-4xl font-black text-white">{fmt(state.duel.my_points)}</p>
                    </div>
                    <div className="flex items-center text-lg font-black text-white/40">VS</div>
                    <div className="flex flex-col items-center rounded-2xl border border-rose-300/25 bg-rose-400/[0.07] p-3 text-center sm:p-4">
                      <p className="max-w-full truncate text-[11px] font-bold uppercase tracking-widest text-rose-300">{opponent}</p>
                      {state.duel.opponent_player ? <Portrait id={state.duel.opponent_player.id} name={state.duel.opponent_player.name} size={72} round /> : <div className="h-[72px]" />}
                      <p className="mt-2 text-[15px] font-black text-white">{state.duel.opponent_player ? surname(state.duel.opponent_player.name) : 'Нет выбора'}</p>
                      <p className="text-[11px] text-white/50">{state.duel.opponent_player?.team}</p>
                      <p className="mt-2 text-4xl font-black text-white">{fmt(state.duel.opponent_points)}</p>
                    </div>
                  </div>
                  {(() => {
                    const view = OUTCOME_VIEW[state.duel.outcome];
                    const live = !state.final;
                    const label = live
                      ? state.duel.outcome === 'win' ? 'Пока ты впереди' : state.duel.outcome === 'loss' ? 'Пока соперник впереди' : state.duel.outcome === 'draw' ? 'Пока ничья' : view.label
                      : state.duel.outcome === 'win' ? `Победа! +${event.reward}` : view.label;
                    return (
                      <div className="rounded-2xl px-4 py-3 text-center text-sm font-extrabold" style={{ color: view.color, background: view.bg }}>
                        {label}{live && state.duel.outcome !== 'forfeit' ? ' · тур ещё идёт' : ''}
                      </div>
                    );
                  })()}
                  {state.incoming && (
                    <p className="text-center text-xs text-white/50">
                      {challenger ?? 'Соперник'} вызвал тебя: {state.incoming.challenger_player ? surname(state.incoming.challenger_player.name) : 'без выбора'} ({fmt(state.incoming.challenger_points)}) против твоих {fmt(state.incoming.my_points)}.
                    </p>
                  )}
                </motion.div>
              ) : (
                <p className="text-sm text-white/65">Дедлайн прошёл, а выбора у тебя нет: дуэль не засчитывается.</p>
              )}
            </AnimatePresence>
          )}
        </div>
      )}
    </section>
  );
}
