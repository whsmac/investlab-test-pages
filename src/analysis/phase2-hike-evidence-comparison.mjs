import {readEventRiskPacket,EVENT_RISK_OFFSETS} from './phase2-event-risk-study.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
// For descriptive retrospective comparison only. Raw change is not a validated risk signal.
export function compareHikeEvidence(review,packet,{consent=false,ids,seriesId,rawDirection}={}){
 req(review&&Array.isArray(review.cases)&&Array.isArray(ids)&&ids.length<=20&&new Set(ids).size===ids.length&&ids.every(id=>review.cases.some(c=>c.id===id)),'사례 선택 오류');
 req(['increasing','decreasing'].includes(rawDirection),'사전 연구 방향 오류');
 const p=readEventRiskPacket(packet,{consent});req(p.bindings.some(b=>b.seriesId===seriesId),'선택 지표 출처 미연결');
 const cases=[];
 for(const c of review.cases.filter(c=>ids.includes(c.id))){
  if(!['threshold-met','threshold-not-met','incomplete'].includes(c.status)){cases.push({id:c.id,status:c.status,overlap:c.overlap,checkpoints:[],firstObservedLeadDays:null});continue;}
  const instant=parseResearchInstant(c.publishedAt);req(instant!==null,'발표시각 오류');
  // Rolling pre-announcement cutoffs, each exactly N*24h before announcement.
  const checkpoints=EVENT_RISK_OFFSETS.map(n=>({label:'D-'+n,asOf:new Date(instant-n*86400000).toISOString()}));
  const r=buildRiskTimeline(p.records,{bindings:p.bindings,checkpoints});
  const observations=r.snapshots.map((s,i)=>{const x=s.indicators.find(a=>a.id===seriesId);const known=x?.status==='available-for-review'&&x.rawDirection!==null;
   const basis=known?[x.prior,x.latest].map(v=>[v.observationDate,v.versionId,v.availableAt,v.value]):null;
   return {basis,leadDays:EVENT_RISK_OFFSETS[i],asOf:s.asOf,known:!!known,status:x?.status??'unbound-source',direction:known?x.rawDirection:null,match:known?x.rawDirection===rawDirection:null,value:known?x.latest.value:null,change:known?x.change:null,rate:known?x.changePerCalendarDay:null,streakDays:known?x.streakCalendarDays:null,observationDate:x?.latest?.observationDate??null,availableAt:x?.latest?.availableAt??null};});
  cases.push({id:c.id,status:c.status,overlap:c.overlap,checkpoints:observations,firstObservedLeadDays:observations.find(x=>x.match===true)?.leadDays??null});
 }
 // Same fixed cohort for each outcome stratum; count unknown separately.
 const summary=EVENT_RISK_OFFSETS.map(leadDays=>({leadDays,groups:['threshold-met','threshold-not-met','incomplete'].map(status=>{const a=cases.filter(c=>c.status===status),v=a.map(c=>c.checkpoints.find(x=>x.leadDays===leadDays));return {status,total:a.length,matched:v.filter(x=>x?.match===true).length,oppositeOrFlat:v.filter(x=>x?.match===false).length,unknown:v.filter(x=>x?.match==null).length,overlap:a.filter(x=>x.overlap).length};})}));
 return {seriesId,rawDirection,cases,summary,retrospective:true,firstSignalOnsetVerified:false,sourceVerified:false,modelEligible:false,operationalAlert:false};
}

// Multiple predeclared raw-direction criteria, all required; no risk interpretation or fitted threshold.
export function compareCompoundHikeEvidence(review,packet,{consent=false,ids,rules}={}){
 req(Array.isArray(rules)&&rules.length>=2&&rules.length<=5&&new Set(rules.map(r=>r?.seriesId)).size===rules.length,'서로 다른 지표 2~5개 필요');
 const reviews=rules.map(r=>compareHikeEvidence(review,packet,{consent,ids,seriesId:r.seriesId,rawDirection:r.rawDirection}));
 const cases=reviews[0].cases.map((c,i)=>({id:c.id,status:c.status,overlap:c.overlap,checkpoints:c.checkpoints.map((p,j)=>{
  const parts=reviews.map((r,k)=>({seriesId:rules[k].seriesId,...r.cases[i].checkpoints[j]}));
  const matched=parts.filter(x=>x.match===true).length,unknown=parts.filter(x=>x.match===null).length;
  return {leadDays:p.leadDays,matched,unknown,notMatched:parts.length-matched-unknown,allMatch:unknown?null:matched===parts.length,parts};
 })}));
 const summary=EVENT_RISK_OFFSETS.map(leadDays=>({leadDays,groups:['threshold-met','threshold-not-met','incomplete'].map(status=>{const a=cases.filter(c=>c.status===status),v=a.map(c=>c.checkpoints.find(x=>x.leadDays===leadDays));return {status,total:a.length,allMatched:v.filter(x=>x?.allMatch===true).length,notAllMatched:v.filter(x=>x?.allMatch===false).length,unknown:v.filter(x=>x?.allMatch==null).length};})}));
 // Compare adjacent snapshots within one event. A revised prior can change direction
 // without a new observation, even when the latest value is unchanged.
 const transitions=EVENT_RISK_OFFSETS.slice(1).map((to,i)=>{
  const rows=cases.filter(c=>c.checkpoints.length).map(c=>{
   const a=c.checkpoints[i],b=c.checkpoints[i+1];
   const state=a.allMatch===null||b.allMatch===null?'unknown':
    a.allMatch?(b.allMatch?'both':'lost'):(b.allMatch?'gained':'neither');
   const changes=b.parts.map((part,k)=>{
    const old=a.parts[k];
    const update=!part.known||!old.known?'unknown':
     part.observationDate>old.observationDate?'new':
     JSON.stringify(part.basis)===JSON.stringify(old.basis)?'same':'changed';
    return {seriesId:part.seriesId,update,from:old.match,to:part.match,rate:part.rate,streakDays:part.streakDays};
   });
   return {id:c.id,status:c.status,overlap:c.overlap,state,changes};
  });
  const groups=['threshold-met','threshold-not-met'].map(status=>{
   const selected=rows.filter(r=>r.status===status);
   const counts={overlap:0,unknown:0,both:0,lost:0,gained:0,neither:0};
   for(const r of selected)counts[r.overlap?'overlap':r.state]++;
   return {status,...counts,paired:selected.length-counts.overlap-counts.unknown};
  });
  return {from:EVENT_RISK_OFFSETS[i],to,rows,groups};
 });
 return {transitions,rules:rules.map(r=>({...r})),cases,summary,retrospective:true,sourceVerified:false,modelEligible:false,operationalAlert:false};
}
