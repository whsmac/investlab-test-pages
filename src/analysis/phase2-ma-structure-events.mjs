// D4 descriptive structure candidates (23-49~64). All thresholds are research settings.
// Never infer market direction, actual exchange sessions, or model eligibility.
import {splitEventRows,followEvent,FOLLOW_WINDOWS,EVENT_MAS,RESEARCH_START} from './phase2-event-discovery.mjs';
const pct=(a,b)=>100*(a/b-1);
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const require=(v,m)=>{if(!v)throw Error(m);};
export const MA_STRUCTURE_KINDS=Object.freeze(['ma-pair','ma-sequence','ma-failure','ma-slope','ma-order','ma-gap']);
const defaults=Object.freeze({20:[3,5],50:[5,10],120:[10,15],200:[10,15,20]});
const side=(v,eps=0)=>v>eps?'up':v< -eps?'down':'flat';
const flip=(a,b)=>a!=='up'&&b==='up'?'up':a!=='down'&&b==='down'?'down':null;
// Preserve the established profile; only explicit all/custom selections expand pairs.
export function resolveMAStructureSelection(mode='default',selected=[]){
 if(mode==='default')return {periods:[20,50,120,200],pairs:[[20,50],[50,200]]};
 require(mode==='all'||mode==='custom','이평 조합 선택 오류');
 require(mode==='all'||Array.isArray(selected),'이평 기간 선택 오류');
 const periods=mode==='all'?[...EVENT_MAS]:[...selected].sort((a,b)=>a-b);
 require(periods.length>=2&&periods.length<=8&&new Set(periods).size===periods.length&&periods.every(p=>EVENT_MAS.includes(p)),'이평 기간을 2개 이상 선택하세요.');
 return {periods,pairs:periods.flatMap((a,i)=>periods.slice(i+1).map(b=>[a,b]))};
}
export function discoverMAStructure(rows,{ticker,from,to,periods=[20,50,120,200],pairs=[[20,50],[50,200]],kinds=MA_STRUCTURE_KINDS,slopeSessions=5,slopeFlatPct=0.05,sequenceSessions=5,failureSessions=5,gapThresholds=defaults}={}){
 require(['NDX','SPX'].includes(ticker)&&dateOK(from)&&dateOK(to)&&from>=RESEARCH_START&&from<=to,'이평 구조 탐색 기간/지수 오류');
 require(Array.isArray(periods)&&periods.length>=1&&periods.length<=8&&new Set(periods).size===periods.length&&periods.every(p=>EVENT_MAS.includes(p)),'이평 기간 오류');
 require(Array.isArray(pairs)&&pairs.length<=28&&pairs.every(p=>Array.isArray(p)&&p.length===2&&EVENT_MAS.includes(p[0])&&EVENT_MAS.includes(p[1])&&p[0]<p[1])&&new Set(pairs.map(p=>p.join('/'))).size===pairs.length,'이평 교차 조합 오류');
 require(Array.isArray(kinds)&&kinds.length&&new Set(kinds).size===kinds.length&&kinds.every(k=>MA_STRUCTURE_KINDS.includes(k)),'이벤트 유형 오류');
 require([slopeSessions,sequenceSessions,failureSessions].every(n=>Number.isInteger(n)&&n>=1&&n<=60)&&Number.isFinite(slopeFlatPct)&&slopeFlatPct>=0&&slopeFlatPct<=10,'관측 기간/기울기 조건 오류');
 require(gapThresholds&&typeof gapThresholds==='object'&&!Array.isArray(gapThresholds)&&Object.entries(gapThresholds).every(([p,ts])=>EVENT_MAS.includes(Number(p))&&Array.isArray(ts)&&ts.length<=10&&new Set(ts).size===ts.length&&ts.every(t=>Number.isFinite(t)&&t>0&&t<=100)),'이격률 조건 오류');
 const active=new Set(kinds),ps=[...periods].sort((a,b)=>a-b),all=[...new Set([...ps,...pairs.flat()])].sort((a,b)=>a-b);
 const gapCoverage=active.has('ma-gap')?ps.flatMap(period=>(gapThresholds[period]??[]).map(threshold=>({period,threshold,eligible:0,up:0,down:0}))):[];
 const byPeriod=new Map(ps.map(period=>[period,gapCoverage.filter(g=>g.period===period)]));
 const priceCrossings=[],events=[],coverage=Object.fromEntries(kinds.map(k=>[k,0]));
 const pairCoverage=active.has('ma-pair')?pairs.map(([short,long])=>({short,long,eligible:0,up:0,down:0})):[];
 const sequenceCoverage=active.has('ma-sequence')?{atLeastTwoReady:0,allSelectedReady:0,insufficient:0,up:0,down:0}:null;
 const failureCoverage=active.has('ma-failure')?ps.flatMap(period=>['up','down'].map(direction=>({period,direction,attempts:0,failed:0,completedWithoutOpposite:0,incomplete:0,superseded:0}))):[];
 const failureByKey=new Map(failureCoverage.map(v=>[v.period+'/'+v.direction,v]));
 for(const g0 of splitEventRows(rows)){
  // Explicit cutoff: outcome calculations may use later observations within 'to', never beyond it.
  const g=g0.filter(r=>r.date<=to);if(!g.length)continue;
  const sums=[0];g.forEach(r=>sums.push(sums.at(-1)+r.close));
  const m=g.map((r,i)=>Object.fromEntries(all.map(p=>[p,i+1>=p?(sums[i+1]-sums[i+1-p])/p:null])));
  const crosses=new Map(),recent={up:[],down:[]},sequenceKeys={up:null,down:null};
  const emit=(i,kind,direction,key,details)=>{
   if(!active.has(kind)||g[i].date<from)return;
   events.push({id:['MAS',ticker,kind,key,g[i].date,direction].join('-'),ticker,kind,direction,date:g[i].date,close:g[i].close,...details,follow:followEvent(g,i),calendarVerified:false,modelEligible:false});
  };
  const order=x=>ps.length<2||ps.some(p=>x[p]===null)?null:ps.slice(1).every((p,j)=>x[ps[j]]>x[p])?'bullish':ps.slice(1).every((p,j)=>x[ps[j]]<x[p])?'bearish':'mixed';
  const s=(i,p)=>i>=slopeSessions&&m[i][p]!==null&&m[i-slopeSessions][p]!==null?pct(m[i][p],m[i-slopeSessions][p]):null;
  for(let i=1;i<g.length;i++){
   const inRange=g[i].date>=from,prev=m[i-1],cur=m[i];
   for(const summary of pairCoverage){const {short:a,long:b}=summary;if([prev[a],prev[b],cur[a],cur[b]].some(x=>x===null))continue;const d=flip(side(prev[a]-prev[b]),side(cur[a]-cur[b]));if(inRange){coverage['ma-pair']++;summary.eligible++;if(d)summary[d]++;}if(d)emit(i,'ma-pair',d,a+'/'+b,{period:a,longPeriod:b,ma:cur[a],longMA:cur[b],gapPct:pct(cur[a],cur[b])});}
   for(const p of ps){
    if(prev[p]===null||cur[p]===null)continue;
    const oldGap=pct(g[i-1].close,prev[p]),newGap=pct(g[i].close,cur[p]),d=flip(side(oldGap),side(newGap));
    if(inRange&&byPeriod.get(p).length){
     coverage['ma-gap']++;
     for(const stats of byPeriod.get(p)){
      stats.eligible++;
      for(const dir of ['up','down']){
       const sign=dir==='up'?1:-1;
       if(sign*oldGap+1e-9<stats.threshold&&sign*newGap+1e-9>=stats.threshold){
        stats[dir]++;
        emit(i,'ma-gap',dir,p+'/'+stats.threshold,{period:p,threshold:stats.threshold,gapPct:newGap,ma:cur[p]});
       }
      }
     }
    }
    if(active.has('ma-slope')&&inRange&&d){
     const slopePct=s(i,p);
     priceCrossings.push({date:g[i].date,kind:'price-cross',period:p,direction:d,gapPct:newGap,slopePct,
      slopeDirection:slopePct===null?'unknown':side(slopePct,slopeFlatPct),order:order(cur),follow:followEvent(g,i)});
    }
    if(active.has('ma-slope')){const a=s(i-1,p),b=s(i,p);if(a!==null&&b!==null){if(inRange)coverage['ma-slope']++;const old=side(a,slopeFlatPct),now=side(b,slopeFlatPct);if(old!==now)emit(i,'ma-slope',now,p,{period:p,previousDirection:old,slopePct:b,previousSlopePct:a,slopeSessions,flatThresholdPct:slopeFlatPct});}}
    if(active.has('ma-failure')&&inRange)coverage['ma-failure']++;
    const prior=crosses.get(p);
    if(prior&&i-prior.index<=failureSessions&&((prior.direction==='up'&&newGap<0)||(prior.direction==='down'&&newGap>0))){emit(i,'ma-failure',prior.direction==='up'?'down':'up',p,{period:p,firstCrossDate:g[prior.index].date,failedDirection:prior.direction,elapsedSessions:i-prior.index,gapPct:newGap});if(prior.cohort)prior.cohort.failed++;crosses.delete(p);}
    else if(prior&&i-prior.index>=failureSessions){if(prior.cohort)prior.cohort.completedWithoutOpposite++;crosses.delete(p);}
    if(d){const replaced=crosses.get(p);if(replaced?.cohort)replaced.cohort.superseded++;const cohort=inRange?failureByKey.get(p+'/'+d):undefined;if(cohort)cohort.attempts++;crosses.set(p,{direction:d,index:i,cohort});recent[d].push({period:p,index:i,date:g[i].date});}
   }
   if(active.has('ma-order')){const a=order(prev),b=order(cur);if(a!==null&&b!==null){if(inRange)coverage['ma-order']++;if(a!==b)emit(i,'ma-order',b==='bullish'?'up':b==='bearish'?'down':'flat',ps.join('/'),{previousOrder:a,order:b,periods:ps});}}
   if(active.has('ma-sequence')){
    if(inRange){const ready=ps.filter(p=>cur[p]!==null&&prev[p]!==null).length;if(ready>=2)sequenceCoverage.atLeastTwoReady++;else sequenceCoverage.insufficient++;if(ready>=2&&ready===ps.length){sequenceCoverage.allSelectedReady++;coverage['ma-sequence']++;}}
    for(const dir of ['up','down']){
     recent[dir]=recent[dir].filter(x=>i-x.index<sequenceSessions);
     // Only distinct periods still on the breached side; recrossing invalidates the earlier candidate.
     const unique=[...new Map(recent[dir].filter(x=>side(g[i].close-m[i][x.period])===dir).map(x=>[x.period,x])).values()].sort((a,b)=>a.period-b.period);
     const key=unique.map(x=>x.period+':'+x.date).join('/');
     if(unique.length<2){sequenceKeys[dir]=null;continue;}
     if(unique.some(x=>x.index===i)&&key!==sequenceKeys[dir]){emit(i,'ma-sequence',dir,unique.map(x=>x.period).join('/'),{periods:unique.map(x=>x.period),firstCrossDate:unique.map(x=>x.date).sort()[0],spanObservations:i-Math.min(...unique.map(x=>x.index))+1,crosses:unique.map(({period,date})=>({period,date})),sequenceSessions});if(inRange)sequenceCoverage[dir]++;sequenceKeys[dir]=key;}
    }
   }
  }
  // The last observation or an explicit gap censors every still-open cohort.
  for(const pending of crosses.values())if(pending.cohort)pending.cohort.incomplete++;
 }
 return {priceCrossings,gapCoverage,events:events.sort((a,b)=>b.date.localeCompare(a.date)||a.id.localeCompare(b.id)),coverage,pairCoverage,sequenceCoverage,failureCoverage,settings:{periods:ps,pairs,kinds,slopeSessions,slopeFlatPct,sequenceSessions,failureSessions,gapThresholds},calendarVerified:false,modelEligible:false};
}


function median(values){
 if(!values.length)return null;
 const a=values.sort((x,y)=>x-y),i=Math.floor(a.length/2);
 return a.length%2?a[i]:(a[i-1]+a[i])/2;
}

// Keep threshold crossings distinct. An event can enter several bands in one day.
// Group assignment uses only information on the event date, never the follow-up.
export function reviewMAOutcomes(structure,sessions=20){
 require(FOLLOW_WINDOWS.includes(sessions),'이평 후속 관측기간 오류');
 const groups=new Map();
 for(const e of [...structure.events,...structure.priceCrossings]){
  if(!['ma-slope','ma-order','ma-gap','price-cross'].includes(e.kind))continue;
  const group={kind:e.kind,period:e.period??e.periods.join('/'),direction:e.direction,
   before:e.previousDirection??e.previousOrder??null,order:e.order??null,
   slopeDirection:e.slopeDirection??null,threshold:e.threshold??null};
  const key=JSON.stringify(group);
  if(!groups.has(key))groups.set(key,{...group,events:[]});
  groups.get(key).events.push(e);
 }
 return [...groups.values()].map(({events,...group})=>{
  const observed=events.map(e=>e.follow.find(f=>f.sessions===sessions))
   .filter(f=>f?.status==='observed'&&Number.isFinite(f.returnPct)&&Number.isFinite(f.maxDrawdownPct));
  const n=observed.length;
  return {...group,sessions,total:events.length,observed:n,censored:events.length-n,
   medianSlopePct:median(events.map(e=>e.slopePct).filter(Number.isFinite)),
   medianGapPct:median(events.map(e=>e.gapPct).filter(Number.isFinite)),
   positive:observed.filter(f=>f.returnPct>0).length,negative:observed.filter(f=>f.returnPct<0).length,
   drawdown5:observed.filter(f=>f.maxDrawdownPct<=-5+1e-9).length,
   medianReturnPct:median(observed.map(f=>f.returnPct)),medianDrawdownPct:median(observed.map(f=>f.maxDrawdownPct))};
 });
}
