'use client';

import { useEffect, useMemo, useState } from 'react';
import { createClient } from '@supabase/supabase-js';
import {
  Award, CalendarCheck, ChartNoAxesCombined, Check, ChevronRight, Crown,
  Eye, Flame, Gem, KeyRound, Layers, Medal, Route, Shield, Sparkles,
  Star, Swords, Telescope, Trophy, X,
} from 'lucide-react';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

type Scope = 'epl' | 'ucl' | 'global';
type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

type Achievement = {
  id: string;
  scope: Scope;
  category: string;
  title: string;
  description: string;
  rarity: Rarity;
  icon: string;
  target_value: number;
  sort_order: number;
  progress?: Array<{
    user_id: string;
    current_value: number;
    target_value: number;
    earned_at: string | null;
  }> | null;
};

const SCOPE_META: Record<Scope, { label: string; short: string; accent: string }> = {
  epl: { label: 'АПЛ', short: 'Англия', accent: '#36d98b' },
  ucl: { label: 'UCL', short: 'Европа', accent: '#78a8ff' },
  global: { label: 'Fantasy Friends', short: 'Общие', accent: '#d5b36b' },
};

const RARITY_META: Record<Rarity, { label: string; className: string }> = {
  common: { label: 'Обычное', className: 'border-white/10 bg-white/[0.045] text-zinc-400' },
  rare: { label: 'Редкое', className: 'border-emerald-400/20 bg-emerald-400/[0.08] text-emerald-300' },
  epic: { label: 'Эпическое', className: 'border-violet-400/20 bg-violet-400/[0.08] text-violet-300' },
  legendary: { label: 'Легендарное', className: 'border-amber-400/25 bg-amber-400/[0.09] text-amber-300' },
};

const ICONS: Record<string, typeof Trophy> = {
  shield: Shield,
  trophy: Trophy,
  medal: Medal,
  crown: Crown,
  flame: Flame,
  star: Star,
  'calendar-check': CalendarCheck,
  award: Award,
  sparkles: Sparkles,
  layers: Layers,
  route: Route,
  swords: Swords,
  gem: Gem,
  telescope: Telescope,
  eye: Eye,
  'key-round': KeyRound,
  'chart-no-axes-combined': ChartNoAxesCombined,
};

const FILTERS: Array<{ id: 'all' | Scope; label: string }> = [
  { id: 'all', label: 'Все' },
  { id: 'epl', label: 'АПЛ' },
  { id: 'ucl', label: 'UCL' },
  { id: 'global', label: 'Общие' },
];

function formatProgress(value: number) {
  return new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 1 }).format(value);
}

export default function AchievementsSection() {
  const [items, setItems] = useState<Achievement[]>([]);
  const [filter, setFilter] = useState<'all' | Scope>('all');
  const [selected, setSelected] = useState<Achievement | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    async function loadAchievements() {
      setLoading(true);
      setError('');

      const { data: { session } } = await supabase.auth.getSession();
      if (!session) {
        if (active) {
          setError('Войдите в аккаунт, чтобы посмотреть достижения.');
          setLoading(false);
        }
        return;
      }

      const { error: refreshError } = await supabase.rpc('refresh_my_achievement_progress');
      if (refreshError) {
        if (active) {
          setError('Система достижений ещё не подключена к базе данных.');
          setLoading(false);
        }
        return;
      }

      const { data, error: queryError } = await supabase
        .from('achievements')
        .select('id, scope, category, title, description, rarity, icon, target_value, sort_order, progress:user_achievement_progress(user_id, current_value, target_value, earned_at)')
        .eq('is_active', true)
        .eq('progress.user_id', session.user.id)
        .order('sort_order', { ascending: true });

      if (!active) return;
      if (queryError) {
        setError('Не удалось загрузить коллекцию достижений.');
        setLoading(false);
        return;
      }

      setItems((data || []) as Achievement[]);
      setLoading(false);
    }

    loadAchievements();
    return () => { active = false; };
  }, []);

  const filteredItems = useMemo(
    () => items.filter((item) => filter === 'all' || item.scope === filter),
    [items, filter]
  );

  const earnedCount = items.filter((item) => Boolean(item.progress?.[0]?.earned_at)).length;
  const totalCount = items.length;
  const percent = totalCount ? Math.round((earnedCount / totalCount) * 100) : 0;

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101319]/90 shadow-2xl backdrop-blur-2xl">
      <div className="border-b border-white/[0.06] p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="text-[10px] font-black uppercase tracking-[0.22em] text-[#8d9691]">Коллекция менеджера</div>
            <h2 className="mt-1 text-xl font-black tracking-tight text-white sm:text-2xl">Достижения</h2>
            <p className="mt-1 text-xs text-zinc-500">Результаты, постоянство и особые моменты сезона.</p>
          </div>
          <div className="min-w-[112px] rounded-xl border border-white/[0.07] bg-black/20 px-3 py-2 text-right">
            <div className="text-2xl font-black tabular-nums text-white">{earnedCount}<span className="text-sm text-zinc-500">/{totalCount}</span></div>
            <div className="text-[9px] font-bold uppercase tracking-widest text-zinc-500">Получено</div>
          </div>
        </div>

        <div className="mt-5 flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-500">
          <span>Прогресс коллекции</span>
          <span className="tabular-nums text-zinc-300">{percent}%</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
          <div className="h-full rounded-full bg-[#36d98b] transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>

        <div className="mt-5 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {FILTERS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setFilter(item.id)}
              className={`shrink-0 rounded-lg border px-3.5 py-2 text-[10px] font-black uppercase tracking-wider transition ${filter === item.id ? 'border-white/20 bg-white/[0.09] text-white' : 'border-white/[0.06] bg-black/10 text-zinc-500 hover:text-zinc-200'}`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <div className="p-4 sm:p-6">
        {loading ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {Array.from({ length: 8 }).map((_, index) => (
              <div key={index} className="h-36 animate-pulse rounded-xl border border-white/[0.05] bg-white/[0.025]" />
            ))}
          </div>
        ) : error ? (
          <div className="rounded-xl border border-white/[0.07] bg-black/20 px-4 py-8 text-center">
            <Award className="mx-auto h-7 w-7 text-zinc-600" />
            <p className="mt-3 text-sm font-bold text-zinc-300">{error}</p>
            <p className="mt-1 text-xs text-zinc-600">Награды и прогресс появятся после подключения миграции базы данных.</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {filteredItems.map((item) => {
              const progress = item.progress?.[0];
              const earned = Boolean(progress?.earned_at);
              const current = Number(progress?.current_value ?? 0);
              const target = Number(progress?.target_value ?? item.target_value);
              const ratio = target > 0 ? Math.min(100, (current / target) * 100) : 0;
              const Icon = ICONS[item.icon] || Award;
              const rarity = RARITY_META[item.rarity];

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelected(item)}
                  className={`group flex min-h-[166px] flex-col rounded-xl border p-3 text-left transition duration-200 hover:-translate-y-0.5 hover:bg-white/[0.045] sm:p-4 ${earned ? 'border-white/[0.11] bg-white/[0.035]' : 'border-white/[0.055] bg-black/15'}`}
                >
                  <div className="flex w-full items-start justify-between gap-2">
                    <div className={`flex h-10 w-10 items-center justify-center rounded-xl border ${earned ? 'border-white/[0.09] bg-white/[0.06]' : 'border-white/[0.045] bg-black/20'}`}>
                      <Icon className={`h-5 w-5 ${earned ? 'text-[#d4b46d]' : 'text-zinc-600'}`} strokeWidth={1.7} />
                    </div>
                    {earned ? <span className="rounded-full bg-emerald-400/10 p-1 text-emerald-300"><Check className="h-3 w-3" /></span> : <ChevronRight className="h-4 w-4 text-zinc-700 transition group-hover:translate-x-0.5 group-hover:text-zinc-400" />}
                  </div>
                  <div className="mt-3 line-clamp-2 text-xs font-black leading-4 text-zinc-100">{item.title}</div>
                  <div className="mt-1 text-[9px] font-bold uppercase tracking-wider text-zinc-600">{SCOPE_META[item.scope].label}</div>
                  <div className="mt-auto pt-3">
                    <div className={`inline-flex rounded-md border px-1.5 py-1 text-[8px] font-black uppercase tracking-wide ${rarity.className}`}>{rarity.label}</div>
                    {!earned && (
                      <div className="mt-2">
                        <div className="mb-1 flex justify-between text-[9px] tabular-nums text-zinc-600">
                          <span>Прогресс</span><span>{formatProgress(current)} / {formatProgress(target)}</span>
                        </div>
                        <div className="h-1 overflow-hidden rounded-full bg-white/[0.07]">
                          <div className="h-full rounded-full bg-zinc-500" style={{ width: `${ratio}%` }} />
                        </div>
                      </div>
                    )}
                    {earned && <div className="mt-2 text-[9px] font-bold uppercase tracking-wider text-emerald-400">Получено</div>}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {selected && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 px-4 py-6 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div className="w-full max-w-sm rounded-2xl border border-white/[0.1] bg-[#151920] p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className={`rounded-md border px-2 py-1 text-[9px] font-black uppercase tracking-wider ${RARITY_META[selected.rarity].className}`}>{RARITY_META[selected.rarity].label}</span>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-white" aria-label="Закрыть"><X className="h-4 w-4" /></button>
            </div>
            <div className="mx-auto mt-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-white/[0.08] bg-white/[0.04]">
              {(() => { const Icon = ICONS[selected.icon] || Award; return <Icon className="h-8 w-8 text-[#d4b46d]" strokeWidth={1.5} />; })()}
            </div>
            <h3 className="mt-4 text-center text-lg font-black text-white">{selected.title}</h3>
            <p className="mt-2 text-center text-xs leading-5 text-zinc-400">{selected.description}</p>
            <div className="mt-5 rounded-xl border border-white/[0.06] bg-black/20 p-3">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                <span>Твой прогресс</span>
                <span className="text-zinc-200 tabular-nums">{formatProgress(Number(selected.progress?.[0]?.current_value ?? 0))} / {formatProgress(Number(selected.progress?.[0]?.target_value ?? selected.target_value))}</span>
              </div>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/[0.07]">
                <div className="h-full rounded-full bg-[#36d98b]" style={{ width: `${Math.min(100, (Number(selected.progress?.[0]?.current_value ?? 0) / Number(selected.progress?.[0]?.target_value ?? selected.target_value)) * 100)}%` }} />
              </div>
              {selected.progress?.[0]?.earned_at ? (
                <div className="mt-3 text-[10px] font-bold text-emerald-300">Получено {new Date(selected.progress[0].earned_at).toLocaleDateString('ru-RU')}</div>
              ) : (
                <div className="mt-3 text-[10px] text-zinc-500">Награда откроется автоматически после выполнения условия.</div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
