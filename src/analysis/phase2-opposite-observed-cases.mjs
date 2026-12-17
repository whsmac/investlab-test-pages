import {splitEventRows,followEvent,discoverMoves,FOLLOW_WINDOWS} from './phase2-event-discovery.mjs';
import {classifyEventFollowup} from './phase2-event-notebook.mjs';
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x&&x>='2000-01-01';
const prevDay=d=>new Date(Date.parse(d+'T00:00:00Z')-86400000).toISOString().slice(0,10);
const end=e=>[e.date,e.lastDate,e.confirmationDate,e.qualificationDate,e.to].filter(date).sort().at(-1);
const start=e=>[e.date,e.from,e.firstObservationDate,e.firstCrossDate].filter(d=>date(d)&&d<=e.date).sort()[0];
const moveConditions=e=>new Set((e.hits??[]).filter(h=>h.date===e.date).map(h=>h.window+'|'+h.threshold));
function sameCondition(a,b){
 if(a.ticker!==b.ticker||a.kind!==b.kind||a.direction!==b.direction||!['up','down'].includes(a.direction))return false;
 if(a.kind==='move'){const m=moveConditions(a);return [...moveConditions(b)].some(k=>m.has(k));}
 if(['daily-ma','monthly-ma','ma-pair','ma-sequence','ma-failure','ma-slope','ma-order','ma-gap'].includes(a.kind)){
  return JSON.stringify([a.period??null,a.longPeriod??null,a.periods??null,a.threshold??null])===JSON.stringify([b.period??null,b.longPeriod??null,b.periods??null,b.threshold??null]);}
 return false; // no price-only equivalence invented for compound, manual or structural-risk candidates
}
export function oppositeObservedCases(rows,selected,explorationCandidates=[],{sessions=20,limit=5}={}){
 if(!selected||!date(selected.date)||!['NDX','SPX'].includes(selected.ticker)||!FOLLOW_WINDOWS.includes(sessions)||!Number.isInteger(limit)||limit<1||limit>20)throw Error('사건 및 동일 관측기간 확인');
 const segments=splitEventRows(rows),positions=new Map();for(const g of segments)for(let i=0;i<g.length;i++)positions.set(g[i].date,{g,i});
 const cutoff=start(selected),priorEnd=prevDay(cutoff),at=positions.get(selected.date);
 const supported=selected.kind==='move'?moveConditions(selected).size>0:['daily-ma','monthly-ma','ma-pair','ma-sequence','ma-failure','ma-slope','ma-order','ma-gap'].includes(selected.kind);
 if(!at)throw Error('선택 사건일 관측 미확보');
 const outcome=(pos)=>{if(!pos||pos.i+sessions>=pos.g.length)return null;const slice=pos.g.slice(pos.i,pos.i+sessions+1),f=followEvent(slice,0).find(x=>x.sessions===sessions),p=classifyEventFollowup(slice,0,f);return p&&Number.isFinite(f.returnPct)&&Number.isFinite(f.maxDrawdownPct)?{...f,direction:p.direction,pathType:p.pathType}:null;};
 let pool=explorationCandidates,scope='current-exploration';
 if(selected.kind==='move'&&supported&&priorEnd>='2000-01-01'){const hits=(selected.hits??[]).filter(h=>h.date===selected.date),windows=[...new Set(hits.map(h=>h.window))],thresholds=[...new Set(hits.map(h=>h.threshold))];pool=discoverMoves(rows,{ticker:selected.ticker,from:'2000-01-01',to:priorEnd,asOf:priorEnd,windows,thresholds,direction:selected.direction}).events;scope='all-supplied-move-history';}
 const current=outcome(at),counts={compatible:0,observed:0,up:0,down:0,'within-band':0,unavailable:0,overlap:0},examples=[];
 if(supported)for(const e of pool){
  if(!date(e.date)||e.id===selected.id||e.date>=cutoff||!sameCondition(selected,e))continue;
  counts.compatible++;
  const pos=positions.get(e.date);
  if(end(e)>=cutoff||pos?.g[pos.i+sessions]?.date>=cutoff){counts.overlap++;continue;}
  const p=outcome(pos);if(!p){counts.unavailable++;continue;}
  counts.observed++;counts[p.direction]++;examples.push({event:e,outcome:p});
 }
 const opposite=current?.direction==='up'?'down':current?.direction==='down'?'up':null;const sort=(a,b)=>b.event.date.localeCompare(a.event.date)||a.event.id.localeCompare(b.event.id);
 return {scope,supported,sessions,cutoff,current,counts,oppositeDirection:opposite,oppositeCount:opposite?counts[opposite]:null,oppositeExamples:opposite?examples.filter(x=>x.outcome.direction===opposite).sort(sort).slice(0,limit):[],alternatives:opposite?[]:examples.sort(sort).slice(0,limit),firstSupplied:segments[0]?.[0]?.date??null,lastSupplied:segments.at(-1)?.at(-1)?.date??null,sourceVerified:false,causalSimilarityVerified:false,modelEligible:false};
}
