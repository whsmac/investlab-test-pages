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
