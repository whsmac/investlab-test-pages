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
