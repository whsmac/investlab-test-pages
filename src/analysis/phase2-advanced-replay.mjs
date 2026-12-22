import {revealPatternOutcome,reviewOutcomeRepeat} from './phase2-pattern-window.mjs';

// Capture only completed, non-overlapping historical paths. No post-cutoff
// prices enter the snapshot; the caller supplies them only on explicit reveal.
export function freezeAdvancedReplay(result,base){
 const {queryStart,queryEnd,horizon}=result;
 if(result.status!=='RESEARCH_ONLY'||!result.statistics||result.matches.length<3||
   !Number.isInteger(horizon)||horizon<1||horizon>240||base?.date!==queryEnd||
   !Number.isFinite(base.close)||base.close<=0)throw Error('고급 검색 기준과 최소 3개 사례 필요');
 let prior='';
 const matches=[...result.matches].sort((a,b)=>a.start.localeCompare(b.start)).map(m=>{
  if(!(m.start>prior&&m.start<=m.end&&m.end<m.outcomeEnd&&m.outcomeEnd<queryStart)||
     m.futurePathPct.length!==horizon||!m.futurePathPct.every(Number.isFinite))throw Error('사례 중첩 또는 기준 구간 침범');
  prior=m.outcomeEnd;
  return Object.freeze({start:m.start,end:m.end,outcomeEnd:m.outcomeEnd,futurePathPct:Object.freeze([...m.futurePathPct])});
 });
 return Object.freeze({queryStart,queryEnd,horizon,baseClose:base.close,matches:Object.freeze(matches),modelEligible:false});
}

export function revealAdvancedReplay(snapshot,rows){
 const base=rows.findIndex(r=>r.date===snapshot.queryEnd);
 if(base<0||rows[base].close!==snapshot.baseClose)throw Error('기준 종가 변경 · 다시 검색하세요.');
 const actual=revealPatternOutcome(rows,snapshot);
 if(!actual)return null;
 const comparison=reviewOutcomeRepeat(snapshot,actual);
 return {...comparison,steps:comparison.steps.map(s=>{
  const values=snapshot.matches.map(m=>m.futurePathPct[s.offset-1]);
  const low=Math.min(...values),high=Math.max(...values);
  return {...s,low,high,position:s.value<low-1e-9?'below':s.value>high+1e-9?'above':'inside'};
 })};
}

// Compare two frozen selections on one actual path. Common cases require
// identical start, end and follow-up end dates, not just nearby anchors.
export function compareFrozenSelections(selected,price){
 if(['queryStart','queryEnd','baseClose','horizon'].some(k=>selected[k]!==price[k]))throw Error('비교 기준 구간 불일치');
 const id=m=>[m.start,m.end,m.outcomeEnd].join('|');
 const baseline=new Map(price.matches.map(m=>[id(m),m]));
 let common=0;
 for(const m of selected.matches){
  const other=baseline.get(id(m));
  if(!other)continue;
  if(m.futurePathPct.some((x,i)=>Math.abs(x-other.futurePathPct[i])>1e-9))throw Error('공통 사례의 후속 경로 불일치');
  common++;
 }
 return {common,selectedOnly:selected.matches.length-common,priceOnly:price.matches.length-common};
}
export function pairedReplaySteps(selected,price){
 if(!selected||!price||selected.steps.length!==price.steps.length)throw Error('공통 평가 기간 필요');
 return selected.steps.map((x,i)=>{
  const y=price.steps[i];
  if(x.date!==y.date||x.offset!==y.offset||x.value!==y.value||![x.medianPct,y.medianPct].every(Number.isFinite))throw Error('동일한 실제 경로와 충분한 사례 필요');
  const priceError=Math.abs(x.value-y.medianPct),selectedError=Math.abs(x.value-x.medianPct);
  return {priceMedian:y.medianPct,priceError,selectedError,delta:selectedError-priceError};
 });
}
