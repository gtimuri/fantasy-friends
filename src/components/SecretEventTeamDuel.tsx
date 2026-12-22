'use client';

import { useCallback, useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Check, Lock, Swords, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { DuelCandidate } from '@/components/SecretEventDuel';

type Outcome = 'win' | 'draw' | 'loss';

interface DuelPlayer {
  id: number;
  name: string;
  club: string | null;
  position: string | null;
}

interface TeamMember {
  user_id: string;
  nickname: string | null;
  player_id: number | null;
  player_name: string | null;
  club: string | null;
  position: string | null;
  player_points: number;
  has_valid_pick: boolean;
}

interface TeamResult {
  team_id: string;
  opponent_team_id: string;
  members: TeamMember[];
  team_points: number;
  opponent_points: number;
  complete: boolean;
  outcome: Outcome;
}

interface TeamDuelState {
  active: boolean;
  participant: boolean;
  revealed: boolean;
  event?: {
    id: string;
    gameweek_id: number;
    title: string;
    deadline_at: string;
    reward: number;
  };
  my_pick?: DuelPlayer | null;
  my_team?: TeamResult | null;
  opponent_team?: TeamResult | null;
}

interface Props {
  candidates: DuelCandidate[];
  hasUnsavedChanges: boolean;
}

const fmt = (value: number) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value);

function PlayerPortrait({ id, name }: { id: number | null; name: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!id || !name || failed) {
    return (
      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-white/10 bg-white/[0.06] text-lg font-black text-white/60">
        {(name || '?').slice(0, 1).toUpperCase()}
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/players/${id}.png`}
      alt=""
      onError={() => setFailed(true)}
      className="h-12 w-12 shrink-0 rounded-xl border border-white/10 bg-[#07111b] object-cover object-top"
    />
  );
}

function TeamCard({ team, title, accent }: {
  team: TeamResult;
  title: string;
  accent: 'green' | 'blue';
}) {
  const border = accent === 'green' ? 'border-emerald-300/25' : 'border-sky-300/25';
  const surface = accent === 'green' ? 'bg-emerald-400/[0.07]' : 'bg-sky-400/[0.07]';
  const heading = accent === 'green' ? 'text-emerald-300' : 'text-sky-300';
  const result = team.outcome === 'win'
    ? 'Победа'
    : team.outcome === 'loss'
      ? 'Поражение'
      : 'Ничья';

  return (
    <div className={`rounded-2xl border ${border} ${surface} p-3 sm:p-4`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <p className={`text-[11px] font-black uppercase tracking-[0.16em] ${heading}`}>{title}</p>
        <span className="rounded-full bg-black/20 px-2.5 py-1 text-[10px] font-bold text-white/65">{result}</span>
      </div>
      <div className="space-y-3">
        {team.members.map((member) => (
          <div key={member.user_id} className="flex items-center gap-3">
            <PlayerPortrait id={member.player_id} name={member.player_name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-extrabold text-white">{member.nickname || 'Участник'}</p>
              <p className="truncate text-xs text-white/55">
                {member.player_name || 'Нет выбора'}
                {member.club ? ` · ${member.club}` : ''}
              </p>
            </div>
            <p className="shrink-0 text-xl font-black tabular-nums text-white">
              {member.has_valid_pick ? fmt(Number(member.player_points || 0)) : '—'}
            </p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex items-center justify-between border-t border-white/10 pt-3">
        <span className="text-xs font-bold uppercase tracking-wider text-white/45">Командные очки</span>
        <span className="text-2xl font-black tabular-nums text-white">{fmt(Number(team.team_points || 0))}</span>
      </div>
    </div>
  );
}

export default function SecretEventTeamDuel({ candidates, hasUnsavedChanges }: Props) {
  const [state, setState] = useState<TeamDuelState | null>(null);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    const { data, error } = await supabase.rpc('team_duel_state');
    if (error) {
      setLoadError(true);
      return;
    }
    setLoadError(false);
    setState(data as TeamDuelState);
  }, []);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => {
      setNow(Date.now());
      void load();
    }, 30000);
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
    const { error } = await supabase.rpc('team_duel_submit_pick', { p_player_id: selectedId });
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
    const { error } = await supabase.rpc('team_duel_clear_pick');
    setBusy(false);
    if (error) {
      setMessage(error.message);
      return;
    }
    await load();
  };

  if (loadError) {
    return <div className="rounded-3xl border border-rose-400/30 bg-rose-500/10 p-5 text-sm text-rose-200">Не удалось загрузить секретный ивент. Обнови страницу.</div>;
  }
  if (!state) {
    return <div className="h-40 animate-pulse rounded-[28px] border border-white/10 bg-white/[0.04]" />;
  }
  if (!state.active || !state.participant || !state.event) return null;

  const { event } = state;
  const deadlinePassed = state.revealed || now >= new Date(event.deadline_at).getTime();
  const showPicker = !deadlinePassed && (!state.my_pick || editing);
  const sortedCandidates = [...candidates].sort((a, b) => a.name.localeCompare(b.name, 'ru'));

  return (
    <section
      className="relative overflow-hidden rounded-[28px] border border-sky-300/25 p-5 shadow-[0_24px_75px_rgba(0,0,0,.35)] sm:rounded-[32px] sm:p-8"
      style={{ background: 'linear-gradient(135deg,#071525 0%,#102b43 55%,#10251f 100%)' }}
    >
      <div className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-sky-400/10 blur-3xl" />
      <header className="relative flex items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-300/30 bg-sky-400/10">
            <Swords className="h-6 w-6 text-sky-300" />
          </div>
          <div>
            <p className="text-[11px] font-extrabold uppercase tracking-[0.2em] text-sky-300">
              Секретное событие · тур {event.gameweek_id}
            </p>
            <h2 className="text-[26px] font-black leading-tight text-white sm:text-[30px]">{event.title}</h2>
          </div>
        </div>
        <span className="shrink-0 rounded-full border border-emerald-300/40 bg-emerald-400/15 px-3 py-1.5 text-sm font-black text-emerald-200">
          +{event.reward}
        </span>
      </header>

      {!deadlinePassed ? (
        <div className="relative mt-5 space-y-4">
          <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-black/20 p-4">
            <Users className="h-5 w-5 shrink-0 text-sky-300" />
            <p className="text-sm leading-relaxed text-white/75">
              Ты участвуешь в тайной команде 2 на 2. Напарник и соперники откроются только после дедлайна.
            </p>
          </div>
          <ul className="space-y-1.5 text-[13px] leading-relaxed text-white/65">
            <li>Выбери одного футболиста из своего сохранённого состава. Капитана выбирать нельзя.</li>
            <li>После дедлайна очки двух игроков команды складываются. Победа — +{event.reward} каждому участнику.</li>
            <li>Если хотя бы один участник команды не сделал выбор, команда проигрывает при условии, что соперники оба выбрали игроков. Если обе команды не завершили выбор — ничья.</li>
            <li>До дедлайна можно изменить или отменить свой выбор.</li>
          </ul>

          {state.my_pick && !editing && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-300/30 bg-sky-400/[0.08] p-3 sm:p-4">
              <div className="flex items-center gap-3">
                <PlayerPortrait id={state.my_pick.id} name={state.my_pick.name} />
                <div>
                  <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest text-sky-300">
                    <Lock className="h-3 w-3" /> Твой тайный выбор
                  </p>
                  <p className="text-base font-black text-white">{state.my_pick.name}</p>
                  <p className="text-xs text-white/50">{state.my_pick.club || ''}</p>
                </div>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => { setSelectedId(state.my_pick?.id ?? null); setEditing(true); }} className="rounded-xl border border-white/15 px-4 py-2 text-xs font-bold text-white/85 transition hover:bg-white/10">Изменить</button>
                <button type="button" onClick={clear} disabled={busy} className="rounded-xl px-3 py-2 text-xs font-bold text-white/50 transition hover:text-rose-300 disabled:opacity-50">Сбросить</button>
              </div>
            </div>
          )}

          {showPicker && (
            <div>
              {hasUnsavedChanges && (
                <p className="mb-3 rounded-xl border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200">
                  Сначала сохрани состав. Выбирать можно только игроков из сохранённого состава.
                </p>
              )}
              <label className="mb-2 block text-xs font-bold uppercase tracking-wider text-white/55" htmlFor="team-duel-player">
                Выбери своего игрока
              </label>
              <select
                id="team-duel-player"
                value={selectedId ?? ''}
                onChange={(e) => setSelectedId(e.target.value ? Number(e.target.value) : null)}
                className="h-12 w-full rounded-2xl border border-white/15 bg-[#07111b] px-4 text-sm font-semibold text-white outline-none focus:border-sky-300/60"
              >
                <option value="">Выбери футболиста</option>
                {sortedCandidates.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    {candidate.name} · {candidate.club}
                  </option>
                ))}
              </select>
              <div className="mt-4 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={submit}
                  disabled={!selectedId || busy || hasUnsavedChanges}
                  className="flex h-11 items-center gap-2 rounded-2xl bg-sky-300 px-6 text-sm font-extrabold text-[#07111b] transition active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <Check className="h-4 w-4" />
                  {busy ? 'Сохраняю…' : 'Подтвердить выбор'}
                </button>
                {editing && (
                  <button type="button" onClick={() => { setEditing(false); setSelectedId(null); }} className="text-sm font-bold text-white/55 transition hover:text-white">Отмена</button>
                )}
              </div>
            </div>
          )}
          {message && <p className="rounded-xl border border-rose-300/30 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">{message}</p>}
          <p className="flex items-center gap-2 text-xs text-white/45">
            <Lock className="h-3.5 w-3.5" /> Напарник, соперники и чужие выборы скрыты до дедлайна.
          </p>
        </div>
      ) : (
        <div className="relative mt-5">
          {state.my_team && state.opponent_team ? (
            <AnimatePresence>
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="space-y-4">
                <div className="grid gap-3 md:grid-cols-2">
                  <TeamCard team={state.my_team} title="ТВОЯ КОМАНДА" accent="green" />
                  <TeamCard team={state.opponent_team} title="СОПЕРНИКИ" accent="blue" />
                </div>
                <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-center">
                  <p className="text-[11px] font-bold uppercase tracking-[0.18em] text-white/45">Результат тайного союза</p>
                  <p className="mt-1 text-xl font-black text-white">
                    {state.my_team.outcome === 'win'
                      ? `Победа · +${event.reward} каждому`
                      : state.my_team.outcome === 'loss'
                        ? 'Поражение'
                        : 'Ничья · без бонуса'}
                  </p>
                  <p className="mt-1 text-xs text-white/50">
                    {fmt(Number(state.my_team.team_points || 0))} : {fmt(Number(state.opponent_team.team_points || 0))}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>
          ) : (
            <p className="rounded-2xl border border-white/10 bg-black/20 p-4 text-sm text-white/65">
              Команды раскрыты. Результат появится после расчёта очков тура.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
