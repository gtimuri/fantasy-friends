import assert from 'node:assert/strict';
import { CUT, deriveRecap, type Player, type Squad, type Stat } from '../src/lib/year-recap/derive';
import { ScoringEngine } from '../src/lib/scoring';
const players:Player[]=Array.from({length:30},(_,i)=>({id:i+1,name:'Player '+(i+1),short_name:null,position:(['G','D','D','D','D','M','M','M','M','F','F','G','D','M','F'] as const)[i%15]}));
const squads:Squad[]=[],stats:Stat[]=[];
for(let gw=1;gw<=CUT;gw++){
  for(const p of players)stats.push({player_id:p.id,gameweek_id:gw,points_earned:p.id%5-1,minutes_played:gw===2&&p.id===1?0:90});
  for(let user=0;user<2;user++){
    const roster=players.slice(user*15,user*15+15).map(p=>p.id),starters=roster.slice(0,11),bench=roster.slice(11);
    const captain_id=starters[0],vice_captain_id=starters[1];
    const score=(id:number)=>({id,points:id%5-1,minutesPlayed:gw===2&&id===1?0:90});
    const total_points=ScoringEngine.calculateUserTeamScore(starters.map(score),bench.map(score),captain_id,vice_captain_id);
    squads.push({user_id:String(user),gameweek_id:gw,starters,bench,captain_id,vice_captain_id,total_points,prediction_points:0});
  }
}
const input={me:'0',squads,players,stats,profiles:[{id:'0',nickname:'<script>test</script>'}],questions:[],predictions:[]};
const m=deriveRecap(input)!;
assert.equal(m.cut,17);
assert.equal(m.byRound[1].rows.find(p=>p.activeCap)?.id,2);
assert.equal(m.byRound[0].rows.find(p=>p.activeCap)?.id,1);
assert(m.byRound.every(r=>r.other===0));
assert.equal(m.total,m.base+m.capBonus+m.benchPoints+m.predPoints+m.other);
assert.equal(m.lines.reduce((s,x)=>s+x.points,0),m.base+m.capBonus+m.benchPoints);
assert.equal(m.teams[0].name,'<script>test</script>');
assert.equal(m.transfers.length,0);
assert.equal(deriveRecap({...input,me:'unknown'}),null);
assert.throws(()=>deriveRecap({...input,squads:squads.slice(1)}),/Missing completed snapshot/);
assert.throws(()=>deriveRecap({...input,squads:[...squads,squads[0]]}),/Invalid snapshot/);
const tieSquads=squads.map(s=>({...s,total_points:10}));
const tie=deriveRecap({...input,squads:tieSquads})!;
assert.equal(tie.rank,1);assert(tie.ranks.every(r=>r.every(x=>x.rank===1)));
console.log('Year recap tests passed: cutoff, scoring, vice-captain, reconciliation, empty/missing/duplicate data, ties.');
