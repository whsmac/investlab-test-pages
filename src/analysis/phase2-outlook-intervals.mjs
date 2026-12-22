import {LONG_HORIZONS,scenarioTargetDate} from './phase2-scenario-calendar.mjs';

// Ratios of user-supplied endpoints. Never chain assumptions or fill an absent term.
export function endpointRatio(from,to){
 if(from===null||to===null)return {status:'missing',pct:null};
 if(![from,to].every(v=>Number.isFinite(v)&&v>=0))throw Error('시점별 가정값 확인');
 if(from===0)return {status:'zero-start',pct:null};
 const pct=100*((to-from)/from);
 if(!Number.isFinite(pct))throw Error('비교 범위 확인');
 return {status:'available',pct};
}
export function adjacentOutlooks(records){
 const pairs=[];
 for(let i=1;i<LONG_HORIZONS.length;i++){
  const a=records.get(LONG_HORIZONS[i-1]),b=records.get(LONG_HORIZONS[i]);
  if(!a||!b)continue;
  if(a.ticker!==b.ticker||a.baseDate!==b.baseDate||a.indexLevel!==b.indexLevel||
     !['NDX','SPX'].includes(a.ticker)||a.months!==LONG_HORIZONS[i-1]||b.months!==LONG_HORIZONS[i]||
     [a,b].some(r=>r.targetDate!==scenarioTargetDate(r.baseDate,r.months)))throw Error('동일 지수·기준일·기간 확인');
  pairs.push({from:a,to:b});
 }
 return pairs;
}
