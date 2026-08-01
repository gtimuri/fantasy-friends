'use client';

import { useEffect, useState, useMemo } from 'react';
import { createClient } from '@supabase/supabase-js';
import Loader from '@/components/ui/loader'; 

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

interface Fixture {
  id: number;
  round: number;
  homeTeam: string;
  awayTeam: string;
  kickoff: string;
  homeScore?: number;
  awayScore?: number;
  status: string;
}

export default function MatchesPage() {
  const [allFixtures, setAllFixtures] = useState<Fixture[]>([]);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadFixtures() {
      const { data: fixData, error } = await supabase
        .from('fixtures')
        .select(`
          id,
          round,
          start_time,
          home_score,
          away_score,
          status,
          home_team:teams!home_team_id(name),
          away_team:teams!away_team_id(name)
        `)
        .order('start_time', { ascending: true });

      if (fixData && fixData.length > 0) {
        const mapped = fixData.map((f: any) => ({
          id: f.id,
          round: f.round || 1,
          homeTeam: f.home_team?.name || 'Хозяева',
          awayTeam: f.away_team?.name || 'Гости',
          kickoff: f.start_time,
          homeScore: f.home_score,
          awayScore: f.away_score,
          status: f.status || 'NS'
        }));
        setAllFixtures(mapped);
        
        const uniqueRounds = Array.from(new Set(mapped.map(f => f.round))).sort((a, b) => a - b);
        if (uniqueRounds.length > 0) {
          setSelectedRound(uniqueRounds[0]);
        }
      } else {
        const { data: fallbackData } = await supabase
          .from('fixtures')
          .select('*')
          .order('start_time', { ascending: true });

        if (fallbackData) {
          const mapped = fallbackData.map((f: any) => ({
            id: f.id,
            round: f.round || 1,
            homeTeam: f.home_team_name || `Команда #${f.home_team_id}`,
            awayTeam: f.away_team_name || `Команда #${f.away_team_id}`,
            kickoff: f.start_time,
            homeScore: f.home_score,
            awayScore: f.away_score,
            status: f.status || 'NS'
          }));
          setAllFixtures(mapped);
          const uniqueRounds = Array.from(new Set(mapped.map(f => f.round))).sort((a, b) => a - b);
          if (uniqueRounds.length > 0) {
            setSelectedRound(uniqueRounds[0]);
          }
        }
      }
      setLoading(false);
    }
    loadFixtures();
  }, []);

  const rounds = useMemo(() => {
    const unique = Array.from(new Set(allFixtures.map(f => f.round)));
    return unique.sort((a, b) => a - b);
  }, [allFixtures]);

  const currentFixtures = useMemo(() => {
    if (selectedRound === null) return [];
    return allFixtures.filter(f => f.round === selectedRound);
  }, [allFixtures, selectedRound]);

  if (loading) return (
    <div className="min-h-screen bg-transparent flex items-center justify-center">
      <Loader title="Матчи тура" subtitle="Обновляем результаты и расписание..." size="lg" />
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 flex flex-col items-center pt-6 pb-20 px-4">
      <div className="w-full max-w-4xl space-y-6">
        
        {/* Заголовок и селектор туров */}
        <div className="bg-[#12141a]/85 backdrop-blur-2xl p-5 rounded-2xl border border-white/[0.06] shadow-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-xl font-black text-white tracking-wide uppercase">Матчи тура</h1>
            <p className="text-xs text-zinc-400 mt-0.5">Расписание, результаты и статистика встреч</p>
          </div>

          {/* Селектор туров */}
          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 max-w-full">
            {rounds.length > 0 ? (
              rounds.map(r => (
                <button
                  key={r}
                  onClick={() => setSelectedRound(r)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition whitespace-nowrap ${
                    selectedRound === r
                      ? 'bg-gradient-to-r from-[#00e676] to-[#00c853] text-black shadow-[0_0_20px_rgba(0,230,118,0.25)] font-extrabold'
                      : 'bg-[#060709] text-zinc-400 hover:text-white border border-white/[0.06]'
                  }`}
                >
                  Тур {r}
                </button>
              ))
            ) : (
              <span className="text-xs text-zinc-500">Нет туров</span>
            )}
          </div>
        </div>

        {/* Список матчей */}
        <div className="space-y-3">
          {currentFixtures.length > 0 ? (
            currentFixtures.map(fix => {
              const dateObj = new Date(fix.kickoff);
              const dateStr = dateObj.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
              const timeStr = dateObj.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });

              return (
                <div key={fix.id} className="bg-[#12141a]/85 backdrop-blur-2xl p-4 rounded-2xl border border-white/[0.06] shadow-2xl flex items-center justify-between hover:border-white/15 transition-all">
                  <div className="flex-1 text-right font-extrabold text-white text-sm sm:text-base truncate pr-4">
                    {fix.homeTeam}
                  </div>

                  <div className="shrink-0 bg-[#060709] px-4 py-2 rounded-xl border border-white/[0.06] flex items-center gap-3 shadow-inner">
                    <span className="text-xs text-zinc-500 font-bold">{dateStr}</span>
                    <span className="text-sm font-black text-[#00e676]">
                      {fix.homeScore !== undefined && fix.awayScore !== undefined && fix.status === 'FT'
                        ? `${fix.homeScore} : ${fix.awayScore}`
                        : timeStr}
                    </span>
                  </div>

                  <div className="flex-1 text-left font-extrabold text-white text-sm sm:text-base truncate pl-4">
                    {fix.awayTeam}
                  </div>
                </div>
              );
            })
          ) : (
            <div className="bg-[#12141a]/85 backdrop-blur-2xl p-12 rounded-2xl border border-white/[0.06] text-center text-zinc-500 text-xs font-bold uppercase tracking-wider">
              В этом туре матчи не найдены
            </div>
          )}
        </div>

      </div>
    </div>
  );
}