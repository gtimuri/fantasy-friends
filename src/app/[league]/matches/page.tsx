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
  homeTeamLogo?: string;
  awayTeamLogo?: string;
  kickoff: string;
  homeScore?: number;
  awayScore?: number;
  status: string;
  isTopMatch?: boolean;
  stats?: {
    shotsOnGoal: [number, number];
    shots: [number, number];
    possession: [number, number];
    yellowCards: [number, number];
    corners: [number, number];
    crosses: [number, number];
    saves: [number, number];
  } | null;
}

type MatchStats = NonNullable<Fixture['stats']>;

const toNumber = (value: unknown): number => {
  const parsed = Number(String(value ?? 0).replace('%', '').replace(',', '.'));
  return Number.isFinite(parsed) ? parsed : 0;
};

const normalizeMatchStats = (rawStats: any): MatchStats | null => {
  const items = (rawStats?.statistics || [])
    .flatMap((period: any) => period.groups || [])
    .flatMap((group: any) => group.statisticsItems || []);
  if (items.length === 0) return null;

  const findValues = (names: string[]) => {
    const item = items.find((candidate: any) => names.includes(String(candidate.name || '').toLowerCase()));
    return [toNumber(item?.home), toNumber(item?.away)] as [number, number];
  };

  return {
    shotsOnGoal: findValues(['shots on target', 'shots on goal']),
    shots: findValues(['shots', 'total shots']),
    possession: findValues(['ball possession', 'possession']),
    yellowCards: findValues(['yellow cards']),
    corners: findValues(['corner kicks', 'corners']),
    crosses: findValues(['crosses']),
    saves: findValues(['goalkeeper saves', 'saves']),
  };
};

export default function MatchesPage() {
  const [allFixtures, setAllFixtures] = useState<Fixture[]>([]);
  const [rounds, setRounds] = useState<number[]>([]);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  const [selectedMatch, setSelectedMatch] = useState<Fixture | null>(null);
  const [activeTab, setActiveTab] = useState<'stats' | 'lineup' | 'summary'>('stats');

  useEffect(() => {
    async function loadFixtures() {
      const { data: fixData, error: fixturesError } = await supabase
        .from('fixtures')
        .select('id, round, start_time, home_score, away_score, status, is_top_match, stats, home_team_id, away_team_id, lineup, summary')
        .order('start_time', { ascending: true });

      if (fixturesError) {
        console.error('Ошибка загрузки матчей:', fixturesError.message);
        setLoading(false);
        return;
      }

      const teamIds = Array.from(new Set((fixData || []).flatMap(fixture => [fixture.home_team_id, fixture.away_team_id])));
      const { data: teamsData, error: teamsError } = teamIds.length > 0
        ? await supabase.from('teams').select('id, name, logo_url').in('id', teamIds)
        : { data: [], error: null };

      if (teamsError) {
        console.error('Ошибка загрузки команд матчей:', teamsError.message);
        setLoading(false);
        return;
      }

      const teamsMap = new Map((teamsData || []).map(team => [team.id, team]));

      if (fixData && fixData.length > 0) {
        const mapped: Fixture[] = fixData.map((f: any) => {
          const status = String(f.status || '').toLowerCase();
          const isLiveOrFinished = ['live', 'in_play', 'inprogress', 'in progress', 'ft', 'finished', 'ended'].includes(status);
          const homeTeam = teamsMap.get(f.home_team_id);
          const awayTeam = teamsMap.get(f.away_team_id);

          return {
            id: f.id,
            round: f.round || 1,
            homeTeam: homeTeam?.name || 'Хозяева',
            awayTeam: awayTeam?.name || 'Гости',
            homeTeamLogo: homeTeam?.logo_url,
            awayTeamLogo: awayTeam?.logo_url,
            kickoff: f.start_time,
            homeScore: f.home_score,
            awayScore: f.away_score,
            status: f.status || 'NS',
            isTopMatch: f.is_top_match,
            stats: (isLiveOrFinished && f.stats) ? normalizeMatchStats(f.stats) : null,
            lineup: f.lineup,
            summary: f.summary,
          };
        });
        
        setAllFixtures(mapped);
        
        const uniqueRounds = Array.from(new Set(mapped.map(f => f.round))).sort((a, b) => a - b);
        setRounds(uniqueRounds);
        if (uniqueRounds.length > 0) {
          setSelectedRound(uniqueRounds[0]);
        }
      }
      setLoading(false);
    }
    loadFixtures();
  }, []);

  const currentFixtures = useMemo(() => {
    if (selectedRound === null) return [];
    return allFixtures.filter(f => f.round === selectedRound);
  }, [allFixtures, selectedRound]);

  const featuredMatch = useMemo(() => {
    return currentFixtures.find(f => f.isTopMatch) || currentFixtures[0] || allFixtures[0];
  }, [currentFixtures, allFixtures]);

  if (loading) return (
    <div className="min-h-screen bg-transparent flex items-center justify-center relative overflow-hidden">
      <div className="fixed inset-0 bg-cover pointer-events-none z-0" style={{ backgroundImage: "url('/wallpaper-team-epl.png')", backgroundPosition: 'center 15%' }} />
      <div className="fixed inset-0 bg-black/75 pointer-events-none z-0" />
      <div className="relative z-10">
        <Loader title="Матчи тура" subtitle="Загружаем расписание и статистику..." size="lg" />
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-transparent font-sans text-gray-200 flex flex-col items-center pt-6 pb-20 px-4 relative overflow-hidden">
      
      {/* Единый фон страницы матчей */}
      <div 
        className="fixed inset-0 bg-cover pointer-events-none z-0"
        style={{ 
          backgroundImage: "url('/wallpaper-team-epl.png')",
          backgroundPosition: 'center 15%' 
        }}
      />
      <div className="fixed inset-0 bg-black/75 pointer-events-none z-0" />

      <div className="w-full max-w-4xl space-y-6 relative z-10">
        
        {/* Центральный матч */}
        {featuredMatch && (() => {
          const dateObj = new Date(featuredMatch.kickoff);
          const dateStr = dateObj.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
          const timeStr = dateObj.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
          const isLive = featuredMatch.status === 'LIVE' || featuredMatch.status === 'IN_PLAY';
          const isFinished = featuredMatch.status === 'FT';

          return (
            <div className="bg-gradient-to-br from-[#1b0b2e]/90 via-[#12141a]/90 to-[#0d1f18]/90 backdrop-blur-2xl p-6 rounded-3xl border border-white/[0.08] shadow-2xl relative overflow-hidden">
              <div className="absolute top-0 right-0 -mt-10 -mr-10 w-48 h-48 bg-[#00e676]/10 rounded-full blur-3xl pointer-events-none" />
              
              <div className="flex justify-between items-center mb-4">
                <div className="flex items-center gap-2">
                  <span className={`w-2.5 h-2.5 rounded-full ${isLive ? 'bg-red-500 animate-pulse' : 'bg-[#00e676]'}`} />
                  <span className="text-xs font-black uppercase tracking-wider text-zinc-400">Премьер-лига • Тур {featuredMatch.round}</span>
                </div>
                <span className="bg-white/[0.08] text-zinc-300 text-[10px] font-extrabold px-3 py-1 rounded-xl uppercase border border-white/[0.06]">
                  Центральный матч
                </span>
              </div>

              <div 
                onClick={() => setSelectedMatch(featuredMatch)}
                className="flex items-center justify-between cursor-pointer group py-2"
              >
                <div className="flex flex-col items-center flex-1 gap-2">
                  <div className="w-14 h-14 bg-black/40 rounded-2xl p-2.5 border border-white/10 flex items-center justify-center shadow-lg group-hover:border-[#00e676]/50 transition">
                    {featuredMatch.homeTeamLogo ? (
                      <img src={featuredMatch.homeTeamLogo} alt={featuredMatch.homeTeam} className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-lg font-black text-white">{featuredMatch.homeTeam[0]}</span>
                    )}
                  </div>
                  <span className="font-black text-white text-sm sm:text-base text-center truncate max-w-[130px]">{featuredMatch.homeTeam}</span>
                  <span className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-widest">Хозяева</span>
                </div>

                <div className="flex flex-col items-center px-4 shrink-0">
                  <div className="bg-[#060709]/90 px-5 py-3 rounded-2xl border border-white/10 shadow-inner flex items-center gap-3">
                    <span className="text-xl sm:text-2xl font-black text-white tracking-widest">
                      {isLive || isFinished ? (
                        `${featuredMatch.homeScore ?? 0} : ${featuredMatch.awayScore ?? 0}`
                      ) : (
                        timeStr
                      )}
                    </span>
                  </div>
                  <span className={`mt-2 text-[10px] font-black px-3 py-0.5 rounded-full uppercase tracking-wider border ${
                    isLive ? 'bg-red-500/15 text-red-400 border-red-500/25 animate-pulse' : isFinished ? 'bg-zinc-800 text-zinc-400 border-zinc-700' : 'bg-[#00e676]/10 text-[#00e676] border-[#00e676]/25'
                  }`}>
                    {isLive ? 'LIVE' : isFinished ? 'Матч окончен' : `${dateStr} • Скоро`}
                  </span>
                </div>

                <div className="flex flex-col items-center flex-1 gap-2">
                  <div className="w-14 h-14 bg-black/40 rounded-2xl p-2.5 border border-white/10 flex items-center justify-center shadow-lg group-hover:border-[#00e676]/50 transition">
                    {featuredMatch.awayTeamLogo ? (
                      <img src={featuredMatch.awayTeamLogo} alt={featuredMatch.awayTeam} className="w-full h-full object-contain" />
                    ) : (
                      <span className="text-lg font-black text-white">{featuredMatch.awayTeam[0]}</span>
                    )}
                  </div>
                  <span className="font-black text-white text-sm sm:text-base text-center truncate max-w-[130px]">{featuredMatch.awayTeam}</span>
                  <span className="text-[10px] font-extrabold text-zinc-500 uppercase tracking-widest">Гости</span>
                </div>
              </div>
            </div>
          );
        })()}

        {/* Выбор туров */}
        <div className="bg-[#12141a]/85 backdrop-blur-2xl p-5 rounded-2xl border border-white/[0.06] shadow-2xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-xl font-black text-white tracking-wide uppercase">Матчи</h1>
            <p className="text-xs text-zinc-400 mt-0.5">Выберите матч для просмотра подробной статистики</p>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto w-full sm:w-auto pb-1 sm:pb-0 max-w-full">
            {rounds.length > 0 ? (
              rounds.map(r => (
                <button
                  key={r}
                  onClick={() => setSelectedRound(r)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition whitespace-nowrap ${
                    selectedRound === r ? 'bg-[#00e676] text-black shadow-[0_0_20px_rgba(0,230,118,0.25)] font-extrabold' : 'bg-[#060709] text-zinc-400 hover:text-white border border-white/[0.06]'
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
              const dateStr = dateObj.toLocaleDateString('ru-RU', { day: '2-digit', month: 'short' });
              const timeStr = dateObj.toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' });
              const isLive = fix.status === 'LIVE' || fix.status === 'IN_PLAY';
              const isFinished = fix.status === 'FT';

              return (
                <div 
                  key={fix.id} 
                  onClick={() => setSelectedMatch(fix)}
                  className="bg-[#12141a]/85 backdrop-blur-2xl p-4 rounded-2xl border border-white/[0.06] shadow-2xl flex items-center justify-between hover:border-[#00e676]/40 transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-3 flex-1 justify-end pr-4">
                    <span className="font-extrabold text-white text-sm sm:text-base text-right group-hover:text-[#00e676] transition">{fix.homeTeam}</span>
                    <div className="w-9 h-9 bg-black/40 rounded-xl p-1.5 border border-white/10 flex items-center justify-center shrink-0">
                      {fix.homeTeamLogo ? (
                        <img src={fix.homeTeamLogo} alt={fix.homeTeam} className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-xs font-black text-white">{fix.homeTeam[0]}</span>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 bg-[#060709] px-4 py-2.5 rounded-xl border border-white/[0.06] flex flex-col items-center gap-0.5 shadow-inner min-w-[100px]">
                    <span className={`text-xs sm:text-sm font-black ${isLive ? 'text-red-400 animate-pulse' : isFinished ? 'text-white' : 'text-[#00e676]'}`}>
                      {isLive || isFinished ? `${fix.homeScore ?? 0} : ${fix.awayScore ?? 0}` : timeStr}
                    </span>
                    <span className="text-[9px] text-zinc-500 font-bold uppercase">
                      {isLive ? 'LIVE' : isFinished ? 'FT' : `${dateStr}`}
                    </span>
                  </div>

                  <div className="flex items-center gap-3 flex-1 justify-start pl-4">
                    <div className="w-9 h-9 bg-black/40 rounded-2xl p-1.5 border border-white/10 flex items-center justify-center shrink-0">
                      {fix.awayTeamLogo ? (
                        <img src={fix.awayTeamLogo} alt={fix.awayTeam} className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-xs font-black text-white">{fix.awayTeam[0]}</span>
                      )}
                    </div>
                    <span className="font-extrabold text-white text-sm sm:text-base text-left group-hover:text-[#00e676] transition">{fix.awayTeam}</span>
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

      {/* Модальное окно детализации матча */}
      {selectedMatch && (() => {
        const normalizedStatus = selectedMatch.status.toLowerCase();
        const isLive = ['live', 'in_play', 'inprogress', 'in progress'].includes(normalizedStatus);
        const isFinished = ['ft', 'finished', 'ended'].includes(normalizedStatus);

        return (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 animate-fade-in overflow-y-auto">
            <div className="bg-[#12141a] w-full max-w-lg rounded-3xl border border-white/[0.1] shadow-2xl overflow-hidden my-auto">
              <div className="bg-gradient-to-b from-[#1b0b2e] to-[#12141a] p-6 text-center relative border-b border-white/[0.06]">
                <button 
                  onClick={() => setSelectedMatch(null)}
                  className="absolute top-4 left-4 bg-white/[0.08] hover:bg-white/[0.15] text-white p-2 rounded-xl transition"
                >
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
                  </svg>
                </button>

                <h2 className="text-sm font-black uppercase tracking-wider text-white">Премьер-лига</h2>
                <p className="text-[10px] text-zinc-400 mt-0.5 font-bold">Тур {selectedMatch.round}</p>

                <div className="flex items-center justify-between mt-6 px-4">
                  <div className="flex flex-col items-center flex-1 gap-2">
                    <div className="w-12 h-12 bg-black/40 rounded-2xl p-2 border border-white/10 flex items-center justify-center">
                      {selectedMatch.homeTeamLogo ? (
                        <img src={selectedMatch.homeTeamLogo} alt={selectedMatch.homeTeam} className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-base font-black text-white">{selectedMatch.homeTeam[0]}</span>
                      )}
                    </div>
                    <span className="font-black text-white text-xs text-center truncate max-w-[110px]">{selectedMatch.homeTeam}</span>
                    <span className="text-[9px] text-zinc-500 font-extrabold uppercase">Хозяева</span>
                  </div>

                  <div className="flex flex-col items-center px-3">
                    <div className="bg-[#060709] px-4 py-2 rounded-xl border border-white/10 text-xl sm:text-2xl font-black text-white tracking-widest">
                      {isLive || isFinished ? `${selectedMatch.homeScore ?? 0} : ${selectedMatch.awayScore ?? 0}` : new Date(selectedMatch.kickoff).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' })}
                    </div>
                    <span className={`mt-2 text-[9px] font-black px-2.5 py-0.5 rounded-full uppercase border ${isLive ? 'bg-red-500/15 text-red-400 border-red-500/25 animate-pulse' : isFinished ? 'bg-zinc-800 text-zinc-400 border-zinc-700' : 'bg-[#00e676]/10 text-[#00e676] border-[#00e676]/25'}`}>
                      {isLive ? 'LIVE' : isFinished ? 'FT' : 'Скоро'}
                    </span>
                  </div>

                  <div className="flex flex-col items-center flex-1 gap-2">
                    <div className="w-12 h-12 bg-black/40 rounded-2xl p-2 border border-white/10 flex items-center justify-center">
                      {selectedMatch.awayTeamLogo ? (
                        <img src={selectedMatch.awayTeamLogo} alt={selectedMatch.awayTeam} className="w-full h-full object-contain" />
                      ) : (
                        <span className="text-base font-black text-white">{selectedMatch.awayTeam[0]}</span>
                      )}
                    </div>
                    <span className="font-black text-white text-xs text-center truncate max-w-[110px]">{selectedMatch.awayTeam}</span>
                    <span className="text-[9px] text-zinc-500 font-extrabold uppercase">Гости</span>
                  </div>
                </div>
              </div>

              <div className="flex gap-2 p-4 bg-[#0a0c10] border-b border-white/[0.06]">
                <button onClick={() => setActiveTab('stats')} className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${activeTab === 'stats' ? 'bg-[#00e676] text-black shadow-md' : 'bg-white/[0.03] text-zinc-400 hover:text-white'}`}>Статистика</button>
                <button onClick={() => setActiveTab('lineup')} className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${activeTab === 'lineup' ? 'bg-[#00e676] text-black shadow-md' : 'bg-white/[0.03] text-zinc-400 hover:text-white'}`}>Составы</button>
                <button onClick={() => setActiveTab('summary')} className={`flex-1 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider transition ${activeTab === 'summary' ? 'bg-[#00e676] text-black shadow-md' : 'bg-white/[0.03] text-zinc-400 hover:text-white'}`}>События</button>
              </div>

              <div className="p-5 space-y-5 max-h-[350px] overflow-y-auto">
                {activeTab === 'stats' && (
                  (!selectedMatch.stats || ['ns', 'notstarted', 'scheduled'].includes(normalizedStatus)) ? (
                    <div className="text-center py-10 text-zinc-500 text-xs uppercase font-bold">Статистика появится после начала матча</div>
                  ) : (
                    <>
                      {[
                        { label: 'Удары в створ', values: selectedMatch.stats.shotsOnGoal },
                        { label: 'Всего ударов', values: selectedMatch.stats.shots },
                        { label: 'Владение мячом %', values: selectedMatch.stats.possession, isPercent: true },
                        { label: 'Желтые карточки', values: selectedMatch.stats.yellowCards },
                        { label: 'Угловые', values: selectedMatch.stats.corners },
                        { label: 'Навесы', values: selectedMatch.stats.crosses },
                        { label: 'Сейвы вратаря', values: selectedMatch.stats.saves }
                      ].map((stat, idx) => {
                        const values = stat.values || [0, 0];
                        const total = values[0] + values[1] || 1;
                        const p1 = stat.isPercent ? values[0] : Math.round((values[0] / total) * 100);
                        const p2 = stat.isPercent ? values[1] : 100 - p1;

                        return (
                          <div key={idx} className="space-y-1.5">
                            <div className="flex justify-between items-center text-xs font-black">
                              <span className="text-white">{values[0]}{stat.isPercent ? '%' : ''}</span>
                              <span className="text-zinc-400 uppercase tracking-wider text-[10px]">{stat.label}</span>
                              <span className="text-white">{values[1]}{stat.isPercent ? '%' : ''}</span>
                            </div>
                            <div className="flex h-2 rounded-full overflow-hidden bg-white/[0.06] gap-1">
                              <div className="bg-[#00e676] rounded-l-full transition-all duration-500" style={{ width: `${p1}%` }} />
                              <div className="bg-red-500 rounded-r-full transition-all duration-500" style={{ width: `${p2}%` }} />
                            </div>
                          </div>
                        );
                      })}
                    </>
                  )
                )}
                {activeTab === 'lineup' && <div className="text-center py-10 text-zinc-500 text-xs uppercase font-bold">Составы команд будут доступны перед началом матча</div>}
                {activeTab === 'summary' && <div className="text-center py-10 text-zinc-500 text-xs uppercase font-bold">События матча появятся после стартового свистка</div>}
              </div>

              <div className="p-4 bg-[#0a0c10] border-t border-white/[0.06] flex justify-end">
                <button onClick={() => setSelectedMatch(null)} className="w-full py-3 bg-white/[0.06] hover:bg-white/[0.1] text-white rounded-xl font-black text-xs uppercase tracking-wider transition">Закрыть</button>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}