// D10 158: causal-time qualification of descriptive structural-risk candidates.
// Reuse individual price observations and fixed-anchor temporal groups.
// Candidate dates are supplied observation/confirmation dates, not authenticated publication times.
import {splitEventRows,followEvent,discoverMoves,movingAverageEvents,monthlyFiveMA} from './phase2-event-discovery.mjs';
import {discoverMAStructure} from './phase2-ma-structure-events.mjs';
import {discoverPeakRebound} from './phase2-peak-rebound.mjs';
import {groupCompoundEvents} from './phase2-compound-events.mjs';

const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const family=k=>k==='move'?'price-shock':k.startsWith('ma-')||k.endsWith('-ma')?'trend-structure':'peak-rebound';
export const STRUCTURAL_RISK_VERSION='observed-family-qualification-v1';

// Only downward observations qualify. Multiple MA thresholds are one family.
// The qualifying date and its evidence snapshot never borrow subsequent members.
export function qualifyStructuralRisk(rows,options={}){
 const {ticker,from,to,windowSessions=5,minFamilies=2,events=[],moveHits=[]}=options;
 req(Number.isInteger(minFamilies)&&minFamilies>=2&&minFamilies<=3,'독립 유형 수 설정 오류');
 const grouped=groupCompoundEvents(rows,{ticker,from,to,windowSessions,events,moveHits});
 const groups=splitEventRows(rows.filter(r=>r.date<=to)),lookup=new Map();
 groups.forEach((g,seg)=>g.forEach((r,i)=>lookup.set(r.date,{g,seg,i})));
 const candidates=[],unqualified=[];
 for(const c of grouped.clusters.filter(c=>c.direction==='down')){
   const families=new Set(),kinds=new Set(),members=[];
   let qualified=null;
   for(const date of c.signalDates){
     const onDay=c.members.filter(m=>m.availableDate===date);
     for(const m of onDay){members.push(m);families.add(family(m.kind));kinds.add(m.kind);}
     if(families.size>=minFamilies){
       const anchor=lookup.get(date);req(anchor,'복합 충족일 관측 누락');
       qualified={id:['SR',STRUCTURAL_RISK_VERSION,ticker,c.date,date,windowSessions,minFamilies].join('-'),
         ticker,kind:'structural-risk-candidate',firstObservationDate:c.date,qualificationDate:date,
         memberIds:members.map(m=>m.id),families:[...families].sort(),kinds:[...kinds].sort(),
         memberCount:members.length,qualificationClose:anchor.g[anchor.i].close,
         follow:followEvent(anchor.g,anchor.i),calendarVerified:false,firstAvailableVerified:false,
         independentFamiliesVerified:false,causalityVerified:false,modelEligible:false,operationalAlert:false};
       candidates.push(qualified);break;
     }
   }
   if(!qualified)unqualified.push({clusterId:c.id,firstObservationDate:c.date,lastObservationDate:c.lastDate,
       familyCount:families.size,memberCount:members.length});
 }
 return {version:STRUCTURAL_RISK_VERSION,ticker,from,to,windowSessions,minFamilies,
   candidates:candidates.sort((a,b)=>a.qualificationDate.localeCompare(b.qualificationDate)||a.id.localeCompare(b.id)),
   unqualified,coverage:{downwardGroups:candidates.length+unqualified.length,qualifiedGroups:candidates.length,
     unqualifiedGroups:unqualified.length,pendingObservations:grouped.coverage.pending},
   calendarVerified:false,firstAvailableVerified:false,independentFamiliesVerified:false,
   actualPerformanceVerified:false,modelEligible:false,operationalAlert:false,requests:0,databaseWrites:0};
}

// Local supplied prices only. The preset is a research definition, not a calibrated risk score.
export function discoverStructuralRisk(rows,{ticker,from,to,windowSessions=5,minFamilies=2}={}){
 const common={ticker,from,to,asOf:to};
 const moves=discoverMoves(rows,{...common,windows:[1,3,5,10,20],thresholds:[3,5],direction:'down'});
 const daily=movingAverageEvents(rows,{...common,periods:[20,60,120,240]});
 const monthly=monthlyFiveMA(rows,common);
 const structure=discoverMAStructure(rows,{ticker,from,to});
 const peak=discoverPeakRebound(rows,{ticker,from,to});
 return qualifyStructuralRisk(rows,{ticker,from,to,windowSessions,minFamilies,
     events:[...daily.events,...monthly.events,...structure.events,...peak.events],moveHits:moves.hits});
}

// Compare candidates from one lookup. Freeze historical outcomes before the first signal.
export function priorStructuralCases(selected,items,rows){
 const first=rows.findIndex(r=>r.date===selected.firstObservationDate);
 const end=rows.findIndex(r=>r.date===selected.qualificationDate);
 req(first>=0&&end>=first&&rows[end].close===selected.qualificationClose,'충족 구간 불일치');
 const intervals=end-first;
 const changePct=(rows[end].close/rows[first].close-1)*100;
 const key=c=>[...c.families].sort().join('|');
 const prior=items.filter(c=>c.ticker===selected.ticker&&c.qualificationDate<selected.firstObservationDate&&key(c)===key(selected))
  .sort((a,b)=>a.firstObservationDate.localeCompare(b.firstObservationDate)||a.id.localeCompare(b.id));
 const steps=[5,20,60];
 const observed=f=>f?.status==='observed'&&f.date&&f.date<selected.firstObservationDate&&Number.isFinite(f.returnPct)&&Number.isFinite(f.maxDrawdownPct);
 const horizons=steps.map(sessions=>{
  const cases=[];
  let incomplete=0,overlap=0,last=null;
  for(const c of prior){
   const f=c.follow.find(v=>v.sessions===sessions);
   if(!observed(f)){incomplete++;continue;}
   if(last&&c.firstObservationDate<=last){overlap++;continue;}
   cases.push({first:c.firstObservationDate,qualified:c.qualificationDate,end:f.date,returnPct:f.returnPct,maxDrawdownPct:f.maxDrawdownPct});
   last=f.date;
  }
  const median=field=>{
   const sorted=cases.map(c=>c[field]).sort((a,b)=>a-b),n=sorted.length;
   return n?(sorted[Math.floor((n-1)/2)]+sorted[Math.floor(n/2)])/2:null;
  };
  return {sessions,cases,incomplete,overlap,medianReturnPct:median('returnPct'),medianDrawdownPct:median('maxDrawdownPct')};
 });
 // Select once using the entire span. Separate greedy samples need not be nested.
 const common={cases:[],incomplete:0,overlap:0};
 let through=null;
 for(const c of prior){
  const path=steps.map(n=>c.follow.find(f=>f.sessions===n));
  if(!path.every((f,i)=>observed(f)&&f.date>(i?path[i-1].date:c.qualificationDate))){
   common.incomplete++;
   continue;
  }
  if(through&&c.firstObservationDate<=through){common.overlap++;continue;}
  through=path.at(-1).date;
  common.cases.push({first:c.firstObservationDate,qualified:c.qualificationDate,
   path:path.map(({sessions,date,returnPct,maxDrawdownPct})=>({sessions,date,returnPct,maxDrawdownPct}))});
 }
 common.transitions=steps.slice(1).map((to,i)=>{
  const counts={from:steps[i],to,turnedPositive:0,turnedNegative:0,sameSign:0,touchesZero:0};
  for(const {path} of common.cases){
   const a=path[i].returnPct,b=path[i+1].returnPct;
   if(a===0||b===0)counts.touchesZero++;
   else if(Math.sign(a)===Math.sign(b))counts.sameSign++;
   else if(b>0)counts.turnedPositive++;
   else counts.turnedNegative++;
  }
  return counts;
 });
 return {common,intervals,changePct,changePerInterval:intervals?changePct/intervals:null,priorCount:prior.length,horizons,modelEligible:false};
}
