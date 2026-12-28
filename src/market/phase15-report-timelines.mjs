// Descriptive histories of verified/restored individual report facts only.
// Each point is an independently recorded fact, not a reconstructed time series.
// The same report repeated on a later collection day is not a new observation.
import {validDay} from './phase15-model.mjs';
import {byId} from './phase15-registry.mjs';
import {contractLabel} from './phase15-contracts.mjs';
const scalarKinds=new Set(['reported-spot','reported-estimate','forecast-estimate','reported-close','reported-flow','reported-index','user-reported','user-forecast','scenario-estimate']);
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
   points.push({date,values:rows[0].values.slice(),evidence:rows.map(f=>({url:f.url,asOf:f.asOf,sourceDate:f.sourceDate,dateKind:f.dateKind})).filter((v,i,a)=>a.findIndex(x=>JSON.stringify(x)===JSON.stringify(v))===i)});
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
   if(!c){uncomparable.push({side,id:typeof f?.id==='string'?f.id:null,reason:'기준·정의·판본 또는 숫자 범위 미확인'});continue;}
   const pair=index.get(c)||{tracker:[],investlab:[]};pair[side].push(f);index.set(c,pair);
  }
 }
 const results=[];
 for(const pair of index.values()){
  const f=pair.tracker[0]||pair.investlab[0],c=reportCoordinate(f);
  const a=new Set(pair.tracker.map(valueKey)),b=new Set(pair.investlab.map(valueKey));
  const status=a.size>1||b.size>1?'same-date-conflict':!a.size?'investlab-only':!b.size?'tracker-only':a.values().next().value===b.values().next().value?'same-value':'different-value';
  results.push({id:f.id,label:f.label,kind:f.kind,source:f.source,unit:f.unit,target:f.target,axis:c.axis,date:c.date,sourceDate:f.sourceDate,dateKind:f.dateKind,status,trackerRows:pair.tracker.length,investlabRows:pair.investlab.length});
 }
 const counts=Object.fromEntries(['same-value','different-value','same-date-conflict','tracker-only','investlab-only'].map(status=>[status,results.filter(r=>r.status===status).length]));
 return {results,uncomparable,counts,formalResult:null,formalAccepted:0};
}
