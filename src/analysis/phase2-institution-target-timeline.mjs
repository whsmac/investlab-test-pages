import {readTargetDisplayPacket,inspectTargetDisplay} from './phase2-institution-outlook.mjs';
import {PRIORITY_GROUPS} from './phase2-institution-registry.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(ok,m)=>{if(!ok)throw Error(m);};
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const iso=d=>d.toISOString().slice(0,10);
export function targetSpan(target,precision){
 if(precision==='day'){req(day(target),'목표일 오류');return {start:target,end:target};}
 const start=precision==='month'&&/^\d{4}-\d{2}$/.test(target)?target+'-01':precision==='year'&&/^\d{4}$/.test(target)?target+'-01-01':null;
 req(day(start),'목표기간 오류');const d=new Date(start+'T00:00:00Z');d.setUTCMonth(d.getUTCMonth()+(precision==='month'?1:12));d.setUTCDate(0);
 return {start,end:iso(d)};
}
// Input observations and original target values only. No return conversion or future path.
export function buildInstitutionTargetTimeline(records,{asOf,ticker,target='',since=null,observations=[],selectedGroups=null}={}){
 const cutoff=parseResearchInstant(asOf);req(cutoff!==null&&['NDX','SPX'].includes(ticker),'조회 조건 오류');
 const today=iso(new Date(cutoff)),sinceMs=since===null?null:parseResearchInstant(since);req(since===null||sinceMs!==null&&sinceMs<=cutoff,'발표기간 오류');
 const {display:rows}=readTargetDisplayPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true,asOf});
 const r=inspectTargetDisplay(rows,{asOf,ticker,target,unit:'index_points'}),buckets=new Map();
 for(const x of r.latest){const v=x.record,span=targetSpan(v.target,v.precision);if(span.end<today)continue;
  const k=JSON.stringify([v.groupId,v.target,v.precision,v.scenario]);if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push({...x,span});
 }
 const eligible=[],excluded=[];
 for(const list of buckets.values()){
  const x=list[0],v=x.record;
  if(list.length!==1||x.comparisonStatus==='same-time-review'){excluded.push({groupId:v.groupId,target:v.target,scenario:v.scenario,reason:'ambiguous'});continue;}
  if(sinceMs!==null&&parseResearchInstant(v.publishedAt)<sinceMs){excluded.push({groupId:v.groupId,target:v.target,scenario:v.scenario,reason:'outside-publication-window'});continue;}
  eligible.push({...v,...x.span,change:x.change});
 }
 const priority=g=>{const i=PRIORITY_GROUPS.indexOf(g);return i<0?PRIORITY_GROUPS.length:i;};
 const groups=[...new Set(eligible.map(x=>x.groupId))].sort((a,b)=>priority(a)-priority(b)||a.localeCompare(b));
 req(selectedGroups===null||Array.isArray(selectedGroups)&&new Set(selectedGroups).size===selectedGroups.length&&selectedGroups.every(x=>typeof x==='string'),'기관 선택 오류');
 const chosen=selectedGroups===null?groups.slice(0,8):groups.filter(g=>selectedGroups.includes(g));
 req(Array.isArray(observations)&&observations.length<=100000,'관측 자료 범위 오류');
 const seen=new Set();for(const o of observations){req(o&&day(o.date)&&!seen.has(o.date)&&(o.close===null||Number.isFinite(o.close)&&o.close>0),'관측 지수 오류');seen.add(o.date);}
 const observed=observations.filter(o=>o.date<today).slice().sort((a,b)=>a.date.localeCompare(b.date)).slice(-252).map(o=>({date:o.date,value:o.close}));
 const points=eligible.filter(x=>chosen.includes(x.groupId)).sort((a,b)=>a.start.localeCompare(b.start)||groups.indexOf(a.groupId)-groups.indexOf(b.groupId)||a.scenario.localeCompare(b.scenario));
 return {defaultSelection:selectedGroups===null,priorityCount:chosen.filter(g=>PRIORITY_GROUPS.includes(g)).length,ticker,asOf,today,groups,selectedGroups:chosen,points,excluded,observed,verifiedGroups:0,sourceVerified:false,modelEligible:false,forecastPath:null};
}

// The chart's publication filter applies to the selected point. Older originals
// remain accessible as evidence, including ties and range-only publications.
export function targetStatementHistory(records,id,asOf){
 const {display}=readTargetDisplayPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true,asOf});
 const selected=display.find(r=>r.id===id);
 req(selected?.unit==='index_points','조회 시점의 목표 발표 미확인');
 const fields=['groupId','institution','ticker','precision','target','scenario','unit'];
 const time=r=>parseResearchInstant(r.publishedAt);
 const rows=display.filter(r=>fields.every(k=>r[k]===selected[k])&&time(r)<=time(selected))
  .sort((a,b)=>time(b)-time(a)||a.id.localeCompare(b.id));
 const counts=new Map();
 for(const r of rows)counts.set(time(r),(counts.get(time(r))??0)+1);
 return rows.map((record,i)=>{
  const prior=rows[i+1];
  const conflict=counts.get(time(record))>1;
  const comparable=!conflict&&prior&&counts.get(time(prior))===1&&record.value!==null&&prior.value!==null;
  const delta=comparable?record.value-prior.value:null;
  return {record,conflict,delta:Number.isFinite(delta)?delta:null};
 });
}
