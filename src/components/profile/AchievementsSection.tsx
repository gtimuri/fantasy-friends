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

function achievementImage(id: string) {
  return `/achievements/${id}.jpg`;
}

function AchievementArtwork({
  achievement,
  earned,
  size = 'normal',
}: {
  achievement: Achievement;
  earned: boolean;
  size?: 'normal' | 'large' | 'tiny';
}) {
  const sizeClass = size === 'large'
    ? 'h-20 w-20 rounded-2xl'
    : size === 'tiny'
      ? 'h-6 w-6 rounded-md'
      : 'h-10 w-10 rounded-xl sm:h-12 sm:w-12';
  const glowClass = earned
    ? achievement.rarity === 'legendary'
      ? 'border-amber-300/50 shadow-[0_0_9px_rgba(251,191,36,0.45),0_0_24px_rgba(251,191,36,0.22)]'
      : achievement.rarity === 'epic'
        ? 'border-violet-300/45 shadow-[0_0_8px_rgba(167,139,250,0.4),0_0_20px_rgba(167,139,250,0.18)]'
        : achievement.rarity === 'rare'
          ? 'border-emerald-300/40 shadow-[0_0_8px_rgba(52,211,153,0.35),0_0_18px_rgba(52,211,153,0.14)]'
          : 'border-amber-200/25 shadow-[0_0_7px_rgba(212,180,109,0.24),0_0_16px_rgba(212,180,109,0.1)]'
    : 'border-white/[0.08] shadow-[0_0_8px_rgba(148,163,184,0.06)] grayscale opacity-55';

  return (
    <span className={`relative block shrink-0 overflow-hidden border bg-[#0b0e13] p-1 transition duration-300 group-hover:shadow-[0_0_20px_rgba(212,180,109,0.22)] ${sizeClass} ${glowClass}`}>
      <img
        src={achievementImage(achievement.id)}
        alt={achievement.title}
        className={`h-full w-full rounded-[inherit] object-contain ${earned ? '' : 'saturate-50'}`}
        loading="lazy"
      />
      {earned && size !== 'tiny' && (
        <span className="absolute right-1 top-1 z-10 flex h-4 w-4 items-center justify-center rounded-full border border-[#101319] bg-emerald-400 text-[#07130d] shadow-[0_1px_5px_rgba(0,0,0,0.45)]">
          <Check className="h-2.5 w-2.5" strokeWidth={3} />
        </span>
      )}
    </span>
  );
}

export default function AchievementsSection() {
  const [items, setItems] = useState<Achievement[]>([]);
  const [filter, setFilter] = useState<'all' | Scope>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'earned' | 'in-progress'>('all');
  const [page, setPage] = useState(0);
  const [isExpanded, setIsExpanded] = useState(false);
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

  const filteredItems = useMemo(() => items.filter((item) => {
    const earned = Boolean(item.progress?.[0]?.earned_at);
    const scopeMatches = filter === 'all' || item.scope === filter;
    const statusMatches = statusFilter === 'all' || (statusFilter === 'earned' ? earned : !earned);
    return scopeMatches && statusMatches;
  }), [items, filter, statusFilter]);
  const pageSize = 12;
  const pageCount = Math.max(1, Math.ceil(filteredItems.length / pageSize));
  const visibleItems = filteredItems.slice(page * pageSize, (page + 1) * pageSize);

  const earnedCount = items.filter((item) => Boolean(item.progress?.[0]?.earned_at)).length;
  const totalCount = items.length;
  const percent = totalCount ? Math.round((earnedCount / totalCount) * 100) : 0;
  const previewItems = items.filter((item) => Boolean(item.progress?.[0]?.earned_at)).slice(0, 3);

  return (
    <section className="overflow-hidden rounded-2xl border border-white/[0.07] bg-[#101319]/90 shadow-2xl backdrop-blur-2xl">
      <div className="p-4 sm:px-5 sm:py-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#36d98b]/15 bg-[#36d98b]/[0.08]">
            <Trophy className="h-5 w-5 text-[#36d98b]" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
              <h2 className="text-sm font-black tracking-tight text-white sm:text-base">Достижения</h2>
              <span className="rounded-md border border-white/[0.07] bg-white/[0.035] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-zinc-500">Коллекция</span>
            </div>
            <div className="mt-1 flex items-center gap-2 text-[10px] text-zinc-500">
              <span><b className="text-zinc-200 tabular-nums">{earnedCount}</b> из {totalCount || '—'} получено</span>
              <span className="h-1 w-1 rounded-full bg-zinc-700" />
              <span className="tabular-nums">{percent}%</span>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setIsExpanded((value) => !value)}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-white/[0.09] bg-white/[0.04] px-3 py-2 text-[10px] font-black uppercase tracking-wider text-zinc-300 transition hover:border-[#36d98b]/30 hover:bg-[#36d98b]/[0.07] hover:text-white"
            aria-expanded={isExpanded}
          >
            {isExpanded ? 'Свернуть' : 'Открыть'}
            <ChevronRight className={`h-3.5 w-3.5 transition-transform ${isExpanded ? 'rotate-90' : ''}`} />
          </button>
        </div>
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/[0.07]">
          <div className="h-full rounded-full bg-[#36d98b] transition-all duration-500" style={{ width: `${percent}%` }} />
        </div>
        {!isExpanded && !loading && !error && (
          <div className="mt-3 flex items-center gap-2">
            {previewItems.length > 0 ? (
              <>
                <div className="flex -space-x-1.5">
                  {previewItems.map((item) => (
                    <span key={item.id} title={item.title} className="rounded-lg border-2 border-[#101319]">
                      <AchievementArtwork achievement={item} earned size="tiny" />
                    </span>
                  ))}
                </div>
                <span className="truncate text-[10px] text-zinc-500">{earnedCount === 1 ? 'Первое достижение открыто' : 'Последние награды в коллекции'}</span>
              </>
            ) : (
              <span className="text-[10px] text-zinc-600">Выполняй условия туров, чтобы открывать награды</span>
            )}
          </div>
        )}
        {isExpanded && (
          <div className="mt-4 space-y-2.5">
            <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {FILTERS.map((item) => (
                <button key={item.id} type="button" onClick={() => { setFilter(item.id); setPage(0); }}
                  className={`shrink-0 rounded-lg border px-3 py-1.5 text-[10px] font-bold transition ${filter === item.id ? 'border-[#36d98b]/30 bg-[#36d98b]/[0.09] text-[#8ce8bb]' : 'border-white/[0.06] bg-black/10 text-zinc-500 hover:text-zinc-200'}`}>
                  {item.label}
                </button>
              ))}
            </div>
            <div className="flex items-center justify-between gap-3">
              <div className="flex gap-1.5">
                {([{id:'all',label:'Все'}, {id:'earned',label:'Полученные'}, {id:'in-progress',label:'В процессе'}] as const).map((item) => (
                  <button key={item.id} type="button" onClick={() => { setStatusFilter(item.id); setPage(0); }}
                    className={`rounded-md px-2 py-1 text-[9px] font-semibold transition ${statusFilter === item.id ? 'bg-white/[0.09] text-zinc-200' : 'text-zinc-600 hover:text-zinc-300'}`}>
                    {item.label}
                  </button>
                ))}
              </div>
              <span className="shrink-0 text-[9px] tabular-nums text-zinc-600">{filteredItems.length} наград</span>
            </div>
          </div>
        )}
      </div>

      {isExpanded && (
        <div className="border-t border-white/[0.06] p-3 sm:p-5">
          {loading ? (
            <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 lg:grid-cols-8">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="h-24 animate-pulse rounded-xl border border-white/[0.05] bg-white/[0.025]" />
              ))}
            </div>
          ) : error ? (
            <div className="rounded-xl border border-white/[0.07] bg-black/20 px-4 py-8 text-center">
              <Award className="mx-auto h-7 w-7 text-zinc-600" />
              <p className="mt-3 text-sm font-bold text-zinc-300">{error}</p>
              <p className="mt-1 text-xs text-zinc-600">Награды и прогресс появятся после подключения миграции базы данных.</p>
            </div>
          ) : (
            <>
              {visibleItems.length === 0 ? (
                <div className="rounded-xl border border-white/[0.06] px-4 py-8 text-center text-xs text-zinc-500">В этой категории пока нет достижений</div>
              ) : (
                <div className="grid grid-cols-4 gap-2 sm:grid-cols-6 sm:gap-2.5 lg:grid-cols-8">
                  {visibleItems.map((item) => {
                    const progress = item.progress?.[0];
                    const earned = Boolean(progress?.earned_at);
                    const current = Number(progress?.current_value ?? 0);
                    const target = Number(progress?.target_value ?? item.target_value);
                    const ratio = target > 0 ? Math.min(100, (current / target) * 100) : 0;
                    const rarity = RARITY_META[item.rarity];
                    return (
                      <button key={item.id} type="button" onClick={() => setSelected(item)}
                        title={item.title}
                        className={`group relative flex min-w-0 flex-col items-center rounded-xl border px-1.5 py-2.5 text-center transition hover:-translate-y-0.5 hover:bg-white/[0.05] ${earned ? 'border-white/[0.11] bg-white/[0.035]' : 'border-white/[0.055] bg-black/15'}`}>
                        <AchievementArtwork achievement={item} earned={earned} />
                        <span className="mt-2 line-clamp-2 min-h-[2rem] w-full break-words text-[9px] font-bold leading-4 text-zinc-300 group-hover:text-white sm:text-[10px]">{item.title}</span>
                        <span className="mt-1 text-[8px] font-semibold uppercase tracking-wide text-zinc-600">{SCOPE_META[item.scope].label}</span>
                        {!earned && <span className="mt-1.5 h-1 w-full overflow-hidden rounded-full bg-white/[0.07]"><span className="block h-full rounded-full bg-zinc-500" style={{width:`${ratio}%`}} /></span>}
                        {earned && <span className={`mt-1.5 rounded border px-1 py-0.5 text-[7px] font-bold uppercase tracking-wide ${rarity.className}`}>{rarity.label}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
              {pageCount > 1 && (
                <div className="mt-4 flex items-center justify-between border-t border-white/[0.06] pt-3">
                  <button type="button" disabled={page === 0} onClick={() => setPage((value) => Math.max(0, value - 1))}
                    className="rounded-lg border border-white/[0.07] px-3 py-1.5 text-[10px] font-semibold text-zinc-400 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30">Назад</button>
                  <span className="text-[9px] tabular-nums text-zinc-600">Страница {page + 1} из {pageCount}</span>
                  <button type="button" disabled={page >= pageCount - 1} onClick={() => setPage((value) => Math.min(pageCount - 1, value + 1))}
                    className="rounded-lg border border-white/[0.07] px-3 py-1.5 text-[10px] font-semibold text-zinc-400 transition hover:text-white disabled:cursor-not-allowed disabled:opacity-30">Далее</button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {selected && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center bg-black/75 px-4 py-6 backdrop-blur-sm" onClick={() => setSelected(null)}>
          <div className="w-full max-w-sm rounded-2xl border border-white/[0.1] bg-[#151920] p-5 shadow-2xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-center justify-between">
              <span className={`rounded-md border px-2 py-1 text-[9px] font-black uppercase tracking-wider ${RARITY_META[selected.rarity].className}`}>{RARITY_META[selected.rarity].label}</span>
              <button type="button" onClick={() => setSelected(null)} className="rounded-lg p-1.5 text-zinc-500 hover:bg-white/[0.06] hover:text-white" aria-label="Закрыть"><X className="h-4 w-4" /></button>
            </div>
            <div className="mx-auto mt-5 flex justify-center">
              <AchievementArtwork achievement={selected} earned={Boolean(selected.progress?.[0]?.earned_at)} size="large" />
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
