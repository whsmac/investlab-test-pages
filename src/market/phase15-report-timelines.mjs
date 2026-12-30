// Descriptive histories of verified/restored individual report facts only.
// Each point is an independently recorded fact, not a reconstructed time series.
// The same report repeated on a later collection day is not a new observation.
import {validDay} from './phase15-model.mjs';
import {byId} from './phase15-registry.mjs';
import {contractLabel} from './phase15-contracts.mjs';
const scalarKinds=new Set(['reported-spot','reported-estimate','forecast-estimate','reported-close','reported-flow','reported-spread','reported-ask','reported-index','user-reported','user-forecast','scenario-estimate']);
const rangeKinds=new Set(['reported-range','forecast-range']);
const factKinds=new Set([...scalarKinds,...rangeKinds,'forecast-direction','forecast-one-sided']);
const text=x=>typeof x==='string'&&x.trim().length>0;
const day=x=>typeof x==='string'&&validDay(x);
const url=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password;}catch{return false;}};
export function reportCoordinate(f){
 if(!f||!text(f.id)||!text(f.label)||!text(f.source)||!text(f.unit)||!factKinds.has(f.kind)||
  !(f.target===null||text(f.target))||!(f.asOf===null||day(f.asOf))||!(f.sourceDate===null||day(f.sourceDate))||!text(f.dateKind)||!url(f.url)||
  !Array.isArray(f.values))return null;
 if(f.id==='dram'||f.id==='ssd_nand'){try{if(contractLabel(f.id,f.target)!==f.label||f.unit!=='% QoQ'||f.id==='dram'&&f.target==='2027-Q2')return null;}catch{return null;}}
 else if(!byId.get(f.id)?.tracker)return null;
 const axis=f.asOf?'observation-reference':f.sourceDate?'report-edition':null;
 if(!axis)return null;
 const date=f.asOf||f.sourceDate;
 const series=[f.id,f.label,f.kind,f.target,f.unit,f.source,axis,axis==='report-edition'?f.dateKind:null];
 // Do not equate dated source report editions with observation dates.
 return {axis,date,seriesKey:JSON.stringify(series)};
}
function numeric(f){
 if(!reportCoordinate(f))return false;
 if(scalarKinds.has(f.kind))return f.values.length===1&&Number.isFinite(f.values[0]);
 return rangeKinds.has(f.kind)&&f.values.length===2&&f.values.every(Number.isFinite)&&f.values[0]<=f.values[1];
}
const valueKey=f=>JSON.stringify(f.values);
const knownId=id=>id==='dram'||id==='ssd_nand'||byId.get(id)?.tracker;
function uncomparableReason(f){
 if(!f||!knownId(f.id))return '지표/품목 식별 불가';
 if(!(f.asOf===null||day(f.asOf))||!(f.sourceDate===null||day(f.sourceDate))||!f.asOf&&!f.sourceDate)return '관측일·발표판 날짜 미확인';
 if(!reportCoordinate(f))return '정의·단위·출처·대상·판본 확인 필요';
 if(['forecast-direction','forecast-one-sided'].includes(f.kind))return '방향 또는 단측 보고: 숫자 범위 대조 불가';
 return '유효한 숫자 또는 범위 미확인';
}
function groupFacts(facts,{numericOnly=false}={}){
 const groups=new Map();
 for(const f of facts){
  const c=reportCoordinate(f);if(!c||numericOnly&&!numeric(f))continue;
  let group=groups.get(c.seriesKey);if(!group){group={id:f.id,label:f.label,source:f.source,unit:f.unit,kind:f.kind,target:f.target,axis:c.axis,dateKind:c.axis==='report-edition'?f.dateKind:null,dates:new Map()};groups.set(c.seriesKey,group);}
  const rows=group.dates.get(c.date)||[];rows.push(f);group.dates.set(c.date,rows);
 }
 return groups;
}
// No artificial gap filling, continuous return, or forecasts treated as realized.
// Same-date differing values quarantine the coordinate, not the other dates.
export function reportTimelines(facts){
 return [...groupFacts(facts,{numericOnly:true}).values()].map(({dates,...group})=>{
  const points=[],conflicts=[];
  for(const [date,rows] of [...dates].sort(([a],[b])=>a.localeCompare(b))){
   if(new Set(rows.map(valueKey)).size!==1){conflicts.push(date);continue;}
   points.push({date,values:rows[0].values.slice(),evidence:rows.map(f=>({url:f.url,asOf:f.asOf,sourceDate:f.sourceDate,dateKind:f.dateKind,note:text(f.note)?f.note:null})).filter((v,i,a)=>a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v))===i)});
  }
  return {...group,points,conflicts,forecast:group.kind.startsWith('forecast')||['user-forecast','scenario-estimate'].includes(group.kind),continuous:false};
 });
}
// A future tracker export may be normalized to the same factual row schema.
// Date and source must match; report-axis comparisons also require the same
// publication link. Unknown/partial ranges are not compared as numeric.
export function comparisonCoordinate(f){
 if(!numeric(f))return null;
 const c=reportCoordinate(f);
 return JSON.stringify([c.seriesKey,c.date,f.sourceDate,f.dateKind,c.axis==='report-edition'?f.url:null]);
}
// One batched comparison; no values are emitted, no formal parity decision.
// Preserve unmatched sides and conflicts instead of accepting one arbitrary row.
export function compareCumulativeReportFacts(tracker,investlab){
 if(!Array.isArray(tracker)||!Array.isArray(investlab))throw Error('누적 대조 자료 형식 오류');
 const index=new Map(),uncomparable=[];
 for(const [side,rows] of [['tracker',tracker],['investlab',investlab]]){
  for(const f of rows){
   const c=comparisonCoordinate(f);
   if(!c){uncomparable.push({side,id:knownId(f?.id)?f.id:null,reason:uncomparableReason(f)});continue;}
   const pair=index.get(c)||{tracker:[],investlab:[]};pair[side].push(f);index.set(c,pair);
  }
 }
 const results=[],unmatchedByDay=new Map();
 for(const pair of index.values()){
  const f=pair.tracker[0]||pair.investlab[0],c=reportCoordinate(f);
  const a=new Set(pair.tracker.map(valueKey)),b=new Set(pair.investlab.map(valueKey));
  const status=a.size>1||b.size>1?'same-date-conflict':!a.size?'investlab-only':!b.size?'tracker-only':a.values().next().value===b.values().next().value?'same-value':'different-value';
  results.push({id:f.id,label:f.label,kind:f.kind,source:f.source,unit:f.unit,target:f.target,axis:c.axis,date:c.date,sourceDate:f.sourceDate,dateKind:f.dateKind,status,trackerRows:pair.tracker.length,investlabRows:pair.investlab.length});
  // Diagnostic candidates only: never pair or compare numbers across distinct
  // exact coordinates, even when one field appears to explain the gap.
  if(status==='tracker-only'||status==='investlab-only'){
   const key=JSON.stringify([f.id,c.axis,c.date]),g=unmatchedByDay.get(key)||{id:f.id,axis:c.axis,date:c.date,tracker:[],investlab:[]};
   g[status==='tracker-only'?'tracker':'investlab'].push(f);unmatchedByDay.set(key,g);
  }
 }
 const counts=Object.fromEntries(['same-value','different-value','same-date-conflict','tracker-only','investlab-only'].map(status=>[status,results.filter(r=>r.status===status).length]));
 // Compare metadata sets, not every cross-product of rows. This remains
 // bounded by input size and does not identify unproven equivalent pairs.
 const basisGaps=[];
 const fields=['label','source','unit','kind','target','sourceDate','dateKind'];
 for(const {tracker,investlab,...g} of unmatchedByDay.values()){
  if(!tracker.length||!investlab.length)continue;
  const dimensions=[...fields,...(g.axis==='report-edition'?['url']:[])].filter(k=>{
   const a=new Set(tracker.map(f=>f[k])),b=new Set(investlab.map(f=>f[k]));
   return a.size!==b.size||[...a].some(x=>!b.has(x));
  }).map(k=>k==='url'?'publication-link':k);
  // When metadata sets are identical in isolation, the combinations can
  // still differ. Explicitly report that rather than assuming a match.
  basisGaps.push({...g,trackerCoordinates:tracker.length,investlabCoordinates:investlab.length,dimensions:dimensions.length?dimensions:['combined-basis']});
 }
 // A literal date shared by opposing unmatched axes is not a shared observation.
 // Expose the date-basis reason without comparing the values or aligning editions.
 for(const obs of unmatchedByDay.values()){
  if(obs.axis!=='observation-reference')continue;
  const edition=unmatchedByDay.get(JSON.stringify([obs.id,'report-edition',obs.date]));
  if(!edition)continue;
  const a=obs.tracker.length&&edition.investlab.length,b=edition.tracker.length&&obs.investlab.length;
  if(!a&&!b)continue;
  basisGaps.push({id:obs.id,axis:'mixed-axis',date:obs.date,
   trackerCoordinates:(a?obs.tracker.length:0)+(b?edition.tracker.length:0),
   investlabCoordinates:(a?edition.investlab.length:0)+(b?obs.investlab.length:0),dimensions:['date-axis']});
 }
 return {results,uncomparable,counts,basisGaps,formalResult:null,formalAccepted:0};
}
