import type { SupabaseClient } from '@supabase/supabase-js';
import { CUT,SEASON,deriveRecap,type Squad,type Player,type Stat,type Profile,type Question,type Prediction } from './derive';
const rounds=Array.from({length:CUT},(_,i)=>i+1);
const PAGE=500;
// Stable pagination; never silently accept default PostgREST 1000-row limit.
async function pages<T>(query:(from:number,to:number)=>PromiseLike<{data:unknown;error:unknown}>):Promise<T[]> {
  const all:T[]=[];
  for(let from=0;from<50000;from+=PAGE){
    const {data,error}=await query(from,from+PAGE-1);
    if(error||!Array.isArray(data)) throw new Error('Recap read failed');
    all.push(...data as T[]);
    if(data.length<PAGE)return all;
  }
  throw new Error('Unexpectedly large recap');
}
export async function loadRecap(supabase:SupabaseClient,uid:string){
  // Frozen release: exactly completed rounds 1–17 of the 2026 calendar-year snapshot.
  const { data:weeks,error:weekError }=await supabase.from('gameweeks').select('id,round,is_completed,is_finished').eq('league','epl').eq('season_id',SEASON).in('id',rounds).eq('is_completed',true).eq('is_finished',true).order('id');
  if(weekError||weeks?.length!==CUT||weeks.some((w,i)=>w.id!==rounds[i]||w.round!==rounds[i])) throw new Error('Year-end slice not finalized');
  const squads=await pages<Squad>((a,b)=>supabase.from('user_squads').select('user_id,gameweek_id,starters,bench,captain_id,vice_captain_id,total_points,prediction_points').eq('league','epl').eq('season_id',SEASON).in('gameweek_id',rounds).order('id').range(a,b));
  const own=squads.filter(s=>s.user_id===uid);
  if(!own.length)return null;
  const playerIds=[...new Set(own.flatMap(s=>[...s.starters,...s.bench]))];
  const userIds=[...new Set(squads.map(s=>s.user_id))];
  if(!playerIds.length)throw new Error('No historical squad');
  const players:Player[]=[],stats:Stat[]=[];
  // All selected stats are for the viewer's players; rival data limited to RLS-visible snapshots and public nicknames.
  for(let j=0;j<playerIds.length;j+=100){
    const chunk=playerIds.slice(j,j+100);
    const [metadata,rows]=await Promise.all([
      pages<Player>((a,b)=>supabase.from('players').select('id,name,short_name,position').in('id',chunk).order('id').range(a,b)),
      pages<Stat>((a,b)=>supabase.from('player_match_stats').select('player_id,gameweek_id,points_earned,minutes_played').in('player_id',chunk).in('gameweek_id',rounds).order('id').range(a,b)),
    ]);
    players.push(...metadata);stats.push(...rows);
  }
  // No complete stats at all in a tour means unavailable, not zero.
  for(const gw of rounds)if(!stats.some(row=>row.gameweek_id===gw))throw new Error('Round statistics unavailable');
  const [profiles,questions,predictions]=await Promise.all([
    pages<Profile>((a,b)=>supabase.from('public_profiles').select('id,nickname').in('id',userIds).order('id').range(a,b)),
    pages<Question>((a,b)=>supabase.from('prediction_questions').select('id,gameweek,correct_answer').eq('league','epl').in('gameweek',rounds).order('id').range(a,b)),
    pages<Prediction>((a,b)=>supabase.from('user_predictions').select('question_id,gameweek,predicted_answer').eq('user_id',uid).eq('league','epl').in('gameweek',rounds).order('id').range(a,b)),
  ]);
  return deriveRecap({me:uid,squads,players,stats,profiles,questions,predictions});
}
