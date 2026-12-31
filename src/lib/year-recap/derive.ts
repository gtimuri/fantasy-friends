export type Pos = 'G' | 'D' | 'M' | 'F';
export type Squad = { user_id: string; gameweek_id: number; starters: number[]; bench: number[]; captain_id: number | null; vice_captain_id: number | null; total_points: number; prediction_points: number | null };
export type Player = { id: number; name: string; short_name: string | null; position: Pos };
export type Stat = { player_id: number; gameweek_id: number; points_earned: number | null; minutes_played: number | null };
export type Profile = { id: string; nickname: string | null };
export type Question = { id: string; gameweek: number; correct_answer: boolean | null };
export type Prediction = { question_id: string; gameweek: number; predicted_answer: boolean | null };
export const CUT = 17;
export const SEASON = 96668;
const POS: Pos[] = ['F','M','D','G'];
export const positionName: Record<Pos,string> = { G:'Вратари',D:'Защита',M:'Полузащита',F:'Нападение' };
const sum = (xs: number[]) => xs.reduce((a,b)=>a+b,0);
const r = (n:number) => Math.round(n*10)/10;
const number = (x:number | null) => x === null ? 0 : Number(x);
const ids = (s:Squad) => [...s.starters,...s.bench].map(Number);
const colors = ['#c9fc83','#71c6ff','#ffbf86','#cd9bfa','#f4e6bb','#e98d9c','#a0d6ce'];
const byPoints = <T extends {points:number;id:number}>(a:T,b:T) => b.points-a.points || a.id-b.id;
export function deriveRecap(input: { me:string; squads:Squad[]; players:Player[]; stats:Stat[]; profiles:Profile[]; questions:Question[]; predictions:Prediction[] }) {
  const {me,squads,players,stats,profiles,questions,predictions} = input;
  if (!squads.some(s=>s.user_id===me)) return null;
  const rounds = Array.from({length:CUT},(_,i)=>i+1);
  const snapshots = new Map<string,Squad>();
  for(const s of squads) {
    if (!rounds.includes(s.gameweek_id)) throw new Error('Invalid round');
    const k=s.user_id+':'+s.gameweek_id;
    if(snapshots.has(k) || s.total_points===null || !Number.isFinite(Number(s.total_points))) throw new Error('Invalid snapshot');
    snapshots.set(k,s);
  }
  const userIds = [me,...[...new Set(squads.map(s=>s.user_id))].filter(x=>x!==me).sort()];
  const profileMap = new Map(profiles.map(p=>[p.id,p.nickname?.trim().slice(0,32)||'Менеджер']));
  const squadAt = (uid:string,gw:number) => {
    const s=snapshots.get(uid+':'+gw);
    if(!s) throw new Error('Missing completed snapshot');
    return s;
  };
  const own = rounds.map(gw=>squadAt(me,gw));
  const teams = userIds.map((uid,j)=>{
    const ss=rounds.map(gw=>squadAt(uid,gw));
    const points=ss.map(s=>r(number(s.total_points)+number(s.prediction_points)));
    const total=r(sum(points)),avg=total/CUT;
    return {name:profileMap.get(uid)||'Менеджер '+(j+1),short:j===0?'Ты':String(j+1),color:colors[j%colors.length],points,total,avg,sd:Math.sqrt(sum(points.map(n=>(n-avg)**2))/CUT),high:points.filter(n=>n>=60).length};
  });
  const ranks=rounds.map((_,k)=>{
    const rows=teams.map((t,j)=>({j,sum:r(sum(t.points.slice(0,k+1))),rank:0})).sort((a,b)=>b.sum-a.sum||a.j-b.j);
    rows.forEach((row,i)=>row.rank=i>0&&row.sum===rows[i-1].sum?rows[i-1].rank:i+1);
    return rows;
  });
  const myRanks=ranks.map(rows=>rows.find(row=>row.j===0)!.rank);
  const team=teams[0],rank=myRanks[CUT-1],delta=myRanks[0]-rank;
  const best=Math.max(...team.points),worst=Math.min(...team.points),bestGw=team.points.indexOf(best)+1,worstGw=team.points.indexOf(worst)+1;
  const pMap=new Map(players.map(p=>[Number(p.id),p]));
  const statMap=new Map<string,{raw:number;mins:number}>();
  for(const s of stats) {
    if(!rounds.includes(s.gameweek_id)) continue;
    const k=s.gameweek_id+':'+s.player_id;
    const old=statMap.get(k)||{raw:0,mins:0};
    statMap.set(k,{raw:r(old.raw+number(s.points_earned)),mins:old.mins+number(s.minutes_played)});
  }
  const rawAt=(gw:number,id:number)=>statMap.get(gw+':'+id)?.raw||0;
  const minsAt=(gw:number,id:number)=>statMap.get(gw+':'+id)?.mins||0;
  const player=(id:number)=> {
    const p=pMap.get(id);
    if(!p || !POS.includes(p.position)) throw new Error('Missing player metadata');
    return {id,name:p.name,short:p.short_name||p.name,pos:p.position};
  };
  const byRound=own.map(s=>{
    const gw=s.gameweek_id,starters=s.starters.map(Number),bench=s.bench.map(Number);
    if(new Set([...starters,...bench]).size!==starters.length+bench.length || starters.length!==11 || bench.length!==4) throw new Error('Invalid squad');
    // Same multiplier as ScoringEngine: captain played, otherwise vice; only starters can be doubled.
    const cap=ids(s).includes(Number(s.captain_id)) && minsAt(gw,Number(s.captain_id))>0 ? Number(s.captain_id):Number(s.vice_captain_id);
    const rows=[...starters.map(id=>({id,role:'S' as const})),...bench.map(id=>({id,role:'B' as const}))].map(({id,role})=>{
      const raw=rawAt(gw,id),bonus=role==='S'&&id===cap?raw:0;
      return {...player(id),role,raw,bonus,activeCap:role==='S'&&id===cap,points:r(role==='S'?raw+bonus:raw*.5),gw,mins:minsAt(gw,id)};
    });
    const base=r(sum(rows.filter(x=>x.role==='S').map(x=>x.raw)));
    const captain=r(sum(rows.map(x=>x.bonus)));
    const benchPoints=r(sum(rows.filter(x=>x.role==='B').map(x=>x.points)));
    const pred=number(s.prediction_points),total=team.points[gw-1];
    return {gw,rows,base,captain,bench:benchPoints,pred,total,other:r(total-base-captain-benchPoints-pred),formation:POS.slice(0,3).reverse().map(p=>rows.filter(x=>x.role==='S'&&x.pos===p).length).join('-')};
  });
  const all=byRound.flatMap(x=>x.rows);
  const base=r(sum(byRound.map(x=>x.base))),capBonus=r(sum(byRound.map(x=>x.captain))),benchPoints=r(sum(byRound.map(x=>x.bench))),predPoints=r(sum(byRound.map(x=>x.pred))),other=r(team.total-base-capBonus-benchPoints-predPoints);
  const agg=new Map<number,ReturnType<typeof player>&{points:number;starts:number;startRaw:number;uniquePoints:number;uniqueTours:number}>();
  for(const x of all){
    const a=agg.get(x.id)||{...player(x.id),points:0,starts:0,startRaw:0,uniquePoints:0,uniqueTours:0};
    a.points=r(a.points+x.points);
    if(x.role==='S'){a.starts++;a.startRaw=r(a.startRaw+x.raw);}
    const holders=userIds.filter(uid=>ids(squadAt(uid,x.gw)).includes(x.id)).length;
    if(holders===1&&userIds.length>1){a.uniquePoints=r(a.uniquePoints+x.points);a.uniqueTours++;}
    agg.set(x.id,a);
  }
  const roster=[...agg.values()].sort(byPoints);
  const lines=POS.map(pos=>({position:positionName[pos],points:r(sum(all.filter(x=>x.pos===pos).map(x=>x.points)))})).sort((a,b)=>b.points-a.points);
  const hero=roster[0]||null,anti=[...roster].filter(p=>p.starts>=8).sort((a,b)=>a.startRaw/a.starts-b.startRaw/b.starts||a.id-b.id)[0]||null;
  const dream=POS.flatMap(pos=>roster.filter(p=>p.pos===pos).slice(0,({F:3,M:3,D:4,G:1})[pos]));
  const caps=all.filter(x=>x.activeCap).sort((a,b)=>b.bonus-a.bonus||a.gw-b.gw||a.id-b.id);
  const transferPairs: {gw:number;out:ReturnType<typeof player>;in:ReturnType<typeof player>;outPts:number;inPts:number;gain:number}[]=[];
  let transferCount=0;
  for(let gw=2;gw<=CUT;gw++){
    const prev=ids(own[gw-2]),now=ids(own[gw-1]),leaves=prev.filter(id=>!now.includes(id)),joins=now.filter(id=>!prev.includes(id));
    transferCount+=joins.length;
    if(gw+2>CUT) continue;
    for(const pos of POS){
      const a=leaves.filter(id=>player(id).pos===pos),b=joins.filter(id=>player(id).pos===pos);
      if(a.length!==1||b.length!==1)continue;
      const outPts=r(sum([gw,gw+1,gw+2].map(g=>rawAt(g,a[0])))),inPts=r(sum([gw,gw+1,gw+2].map(g=>rawAt(g,b[0]))));
      transferPairs.push({gw,out:player(a[0]),in:player(b[0]),outPts,inPts,gain:r(inPts-outPts)});
    }
  }
  const transfers=transferPairs.sort((a,b)=>b.gain-a.gain||a.gw-b.gw||a.in.id-b.in.id);
  let swap:null|{gw:number;btotal:number;gain:number;p1:typeof all[number];p2:typeof all[number];raw1:number;raw2:number}=null;
  for(const t of byRound){
    const s=own[t.gw-1];
    for(const a of t.rows.filter(x=>x.role==='S'&&x.id!==Number(s.captain_id)&&x.id!==Number(s.vice_captain_id)))for(const b of t.rows.filter(x=>x.role==='B'&&x.pos===a.pos&&x.id!==Number(s.captain_id)&&x.id!==Number(s.vice_captain_id))){
      const gain=r((b.raw-a.raw)*.5);
      if(gain>0&&(!swap||gain>swap.gain))swap={gw:t.gw,btotal:t.total,gain,p1:a,p2:b,raw1:a.raw,raw2:b.raw};
    }
  }
  const qMap=new Map(questions.filter(q=>q.correct_answer!==null&&rounds.includes(q.gameweek)).map(q=>[q.id,q]));
  const seen=new Set<string>(); const predByRound=rounds.map(gw=>{
    const answers=predictions.filter(p=>p.gameweek===gw&&qMap.has(p.question_id)&&qMap.get(p.question_id)!.gameweek===gw&&p.predicted_answer!==null&&!seen.has(p.question_id)&&(seen.add(p.question_id),true));
    const correct=answers.filter(p=>p.predicted_answer===qMap.get(p.question_id)!.correct_answer).length;
    return {gw,correct,wrong:answers.length-correct,missing:Math.max(0,Math.min(3,questions.filter(q=>q.gameweek===gw&&q.correct_answer!==null).length)-answers.length)};
  });
  const unique=roster.filter(p=>p.uniqueTours).sort((a,b)=>b.uniquePoints-a.uniquePoints||a.id-b.id).slice(0,3);
  return {teams,ranks,myRanks,cut:CUT,total:team.total,avg:team.avg,rank,delta,best,worst,bestGw,worstGw,base,capBonus,benchPoints,predPoints,other,byRound,lines,hero,anti,dream,caps,transfers,transferCount,swap,predByRound,unique};
}
export type Recap = NonNullable<ReturnType<typeof deriveRecap>>;
