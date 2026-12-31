'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { WrappedData } from '@/lib/wrapped/types';
import YearRecap from '@/components/year-recap/YearRecap';
import Stories from '@/components/wrapped/Stories';
import { buildSlides } from '@/components/wrapped/slides';
import { markWrappedOpened } from '@/lib/wrapped/seen';

type State =
  | { status: 'loading' }
  | { status: 'unsupported' }
  | { status: 'error'; message: string }
  | { status: 'ready'; data: WrappedData };

export default function WrappedPage() {
  const params = useParams();
  return params.league === 'epl' ? <YearRecap /> : <UclWrappedPage />;
}

function UclWrappedPage() {
  const params = useParams();
  const router = useRouter();
  const league = params.league as string;
  const [state, setState] = useState<State>({ status: 'loading' });

  const close = useCallback(() => {
    if (window.history.length > 1) router.back();
    else router.push(`/${league}/squad`);
  }, [router, league]);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      if (league !== 'ucl') {
        setState({ status: 'unsupported' });
        return;
      }
      try {
        // ?mock=1 — тестовые данные, только при локальной разработке
        if (process.env.NODE_ENV === 'development' && new URLSearchParams(window.location.search).get('mock')) {
          const { MOCK_WRAPPED } = await import('@/lib/wrapped/mock');
          // ?mock=1&me=u3 — посмотреть итоги глазами другого тестового менеджера
          const asUser = new URLSearchParams(window.location.search).get('me');
          const who = MOCK_WRAPPED.users.find((u) => u.user_id === asUser);
          const data = who ? { ...MOCK_WRAPPED, me: { user_id: who.user_id, nickname: who.nickname, avatar_url: null } } : MOCK_WRAPPED;
          if (!cancelled) setState({ status: 'ready', data });
          return;
        }
        const { data: sessionData } = await supabase.auth.getSession();
        if (!sessionData.session) {
          router.push('/auth');
          return;
        }
        const { data, error } = await supabase.rpc('ucl_wrapped');
        if (error) throw error;
        if (!cancelled) setState({ status: 'ready', data: data as WrappedData });
      } catch (error) {
        console.error('Не удалось загрузить итоги:', error);
        if (!cancelled) setState({ status: 'error', message: 'Не получилось загрузить итоги. Попробуй ещё раз позже.' });
      }
    };
    load();
    return () => { cancelled = true; };
  }, [league, router]);

  useEffect(() => {
    if (state.status === 'ready') markWrappedOpened();
  }, [state.status]);

  const slides = useMemo(
    () => (state.status === 'ready' ? buildSlides(state.data, close) : []),
    [state, close],
  );

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#02040a]">
      <div className="relative h-full w-full max-w-[460px] overflow-hidden bg-black md:h-[min(100dvh,880px)] md:rounded-[32px] md:border md:border-white/10 md:shadow-[0_30px_120px_rgba(0,0,0,0.7)]">
        {state.status === 'loading' && (
          <div className="flex h-full items-center justify-center text-white/70">
            <Loader2 className="h-8 w-8 animate-spin" />
          </div>
        )}
        {(state.status === 'unsupported' || state.status === 'error' || (state.status === 'ready' && slides.length === 0)) && (
          <div className="flex h-full flex-col items-center justify-center gap-4 px-8 text-center text-white">
            <p className="text-lg font-bold">
              {state.status === 'unsupported' && 'Итоги пока есть только для Лиги чемпионов'}
              {state.status === 'error' && state.message}
              {state.status === 'ready' && 'У тебя пока нет завершённых туров в Лиге чемпионов'}
            </p>
            <button type="button" onClick={close} className="rounded-2xl bg-white/10 px-5 py-3 text-sm font-bold hover:bg-white/20">Назад</button>
          </div>
        )}
        {state.status === 'ready' && slides.length > 0 && <Stories slides={slides} nickname={state.data.me?.nickname?.trim() || 'Менеджер'} onClose={close} />}
      </div>
    </div>
  );
}
