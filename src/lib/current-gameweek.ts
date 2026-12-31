import { supabase } from './supabase';
import type { LeagueConfig } from './league-config';

export function currentGameweek(league: LeagueConfig) {
  const query = supabase.from('gameweeks').select('*').eq('is_current', true).eq('league', league.slug);
  return (league.slug === 'epl'
    ? query.or(`season_id.eq.${league.seasonId},season_id.is.null`)
    : query.eq('season_id', league.seasonId)
  ).maybeSingle();
}

export function previousSquad(userId: string, league: string, gameweekId: number) {
  return supabase.from('user_squads').select('*')
    .eq('user_id', userId).eq('league', league).lt('gameweek_id', gameweekId)
    .order('gameweek_id', { ascending: false }).limit(1).maybeSingle();
}

export function transferCount(previous: number[], selected: number[]) {
  const ids = new Set(selected);
  return previous.filter(id => !ids.has(id)).length;
}
