export const dynamic = 'force-dynamic';

import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SUPABASE_SERVICE_ROLE_KEY! 
);

export async function GET() {
  try {
    const rapidApiKey = process.env.RAPIDAPI_KEY; 
    const response = await fetch('https://premier-league-api-2026-2027.p.rapidapi.com/premier-league/fixtures', {
      method: 'GET',
      headers: {
        'x-rapidapi-host': 'premier-league-api-2026-2027.p.rapidapi.com',
        'x-rapidapi-key': rapidApiKey as string,
      }
    });

    if (!response.ok) throw new Error(`Ошибка RapidAPI: ${response.statusText}`);
    const matchesData = await response.json();
    
    let matches = matchesData.matches || matchesData.data || matchesData;
    if (!Array.isArray(matches)) {
      const arrayKey = Object.keys(matchesData).find(key => Array.isArray(matchesData[key]));
      if (arrayKey) matches = matchesData[arrayKey];
      else throw new Error("Не удалось найти массив матчей в ответе");
    }

    if (matches.length === 0) throw new Error("API вернуло пустой массив матчей");

    const { data: teams, error: teamsError } = await supabase.from('teams').select('id, name');
    if (teamsError) throw teamsError;

    // ОБНОВЛЕННАЯ ФУНКЦИЯ: Точный словарь (алиасы) вместо регулярных выражений
    const normalizeTeamName = (name: string) => {
        if (!name) return '';
        const lower = name.toLowerCase().trim();
        
        const aliases: Record<string, string> = {
            'manchester utd': 'manchester united',
            'man utd': 'manchester united',
            'manchester': 'manchester city',
            'spurs': 'tottenham hotspur',
            'tottenham': 'tottenham hotspur',
            'nottingham': 'nottingham forest',
            'ipswich': 'ipswich town',
            'brighton': 'brighton & hove albion',
            'newcastle': 'newcastle united',
            'leeds': 'leeds united',
            'hull': 'hull city',
            'coventry': 'coventry city',
            'liverpool': 'liverpool fc'
        };
        
        return aliases[lower] || lower;
    };

    const teamMap = new Map(teams.map(t => [normalizeTeamName(t.name), t.id]));

    const getRoundNumber = (roundStr: any) => {
      if (typeof roundStr === 'number') return roundStr;
      if (!roundStr) return 1;
      const match = String(roundStr).match(/\d+/);
      return match ? parseInt(match[0], 10) : 1;
    };

    const getMatchDate = (m: any) => {
      const d = m.kickoff || m.date || m.start_time;
      if (!d) return new Date(); 
      const parsed = new Date(d);
      return isNaN(parsed.getTime()) ? new Date() : parsed;
    };

    const generateNumericId = (str: string) => {
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        hash = str.charCodeAt(i) + ((hash << 5) - hash);
        hash |= 0; 
      }
      return Math.abs(hash); 
    };

    const gameweeksSet = new Set<number>();
    matches.forEach((m: any) => gameweeksSet.add(getRoundNumber(m.round)));
    
    const now = new Date();
    let currentGwAssigned = false;

    for (const gw of Array.from(gameweeksSet).sort((a, b) => a - b)) {
      const gwMatches = matches.filter((m: any) => getRoundNumber(m.round) === gw);
      gwMatches.sort((a: any, b: any) => getMatchDate(a).getTime() - getMatchDate(b).getTime());
      
      if (gwMatches.length === 0) continue;

      const firstMatchDate = getMatchDate(gwMatches[0]);
      const deadline = new Date(firstMatchDate.getTime() - 90 * 60000); 
      
      let isCurrent = false;
      if (!currentGwAssigned && deadline > now) {
        isCurrent = true;
        currentGwAssigned = true;
      }

      await supabase.from('gameweeks').upsert({
        id: gw,
        name: `Тур ${gw}`,
        deadline_time: deadline.toISOString(),
        is_current: isCurrent
      });
    }

    if (!currentGwAssigned) {
      await supabase.from('gameweeks').update({ is_current: true }).eq('id', 1);
    }

   const formattedFixtures = matches.map((m: any) => {
      const homeName = normalizeTeamName(m.home || '');
      const awayName = normalizeTeamName(m.away || '');
      
      const homeTeamId = teamMap.get(homeName);
      const awayTeamId = teamMap.get(awayName);

      if (homeTeamId && awayTeamId) {
        return {
          id: generateNumericId(m.matchId || m.id || String(Math.floor(Math.random() * 1000000))), 
          season_id: 1, 
          round: getRoundNumber(m.round),
          home_team_id: homeTeamId,
          away_team_id: awayTeamId,
          start_time: getMatchDate(m).toISOString(),
          status: m.statusText || 'scheduled' 
        };
      }
      return null;
    }).filter((f: any) => f !== null);

    if (formattedFixtures.length > 0) {
      const { error: fixturesError } = await supabase.from('fixtures').upsert(formattedFixtures);
      if (fixturesError) throw fixturesError;
    }

    return NextResponse.json({ 
      success: true, 
      message: `Синхронизировано ${formattedFixtures.length} матчей из ${matches.length} возможных.` 
    });

  } catch (error: any) {
    console.error('Ошибка синхронизации:', error);
    return NextResponse.json({ success: false, error: error.message }, { status: 500 });
  }
}