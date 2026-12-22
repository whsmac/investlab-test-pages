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

// Within one horizon, compare each endpoint to its own allocation's base scenario.
export function scenarioDistances(rows){
 const byName=new Map(rows.map(r=>[r.scenario,r]));
 const [high,base,low]=['optimistic','base','pessimistic'].map(k=>byName.get(k));
 if(rows.length!==3||!high||!base||!low)throw Error('같은 기간의 세 가정 필요');
 const amounts=rows.map(r=>r.portfolio);
 const p=base.portfolio;
 if(!p||amounts.some(a=>!a||a.total!==p.total||a.originalCash!==p.originalCash||a.targetCash!==p.targetCash))throw Error('구성 기준 불일치');
 function compare(side,sign){
  const diff=(a,b)=>Number.isFinite(a)&&Number.isFinite(b)?(a===b?0:sign*(a-b)):null;
  const current=diff(side.portfolio.originalProfit,p.originalProfit);
  const adjusted=diff(side.portfolio.newProfit,p.newProfit);
  if(current===null||adjusted===null)throw Error('가상 구성 손익 누락');
  return {indexGap:diff(side.indexReturnPct,base.indexReturnPct),current,adjusted,change:adjusted-current};
 }
 return {up:compare(high,1),down:compare(low,-1)};
}
