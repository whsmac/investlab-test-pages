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
   return {leadDays:EVENT_RISK_OFFSETS[i],asOf:s.asOf,known:!!known,status:x?.status??'unbound-source',direction:known?x.rawDirection:null,match:known?x.rawDirection===rawDirection:null,value:known?x.latest.value:null,change:known?x.change:null,rate:known?x.changePerCalendarDay:null,streakDays:known?x.streakCalendarDays:null,observationDate:x?.latest?.observationDate??null,availableAt:x?.latest?.availableAt??null};});
  cases.push({id:c.id,status:c.status,overlap:c.overlap,checkpoints:observations,firstObservedLeadDays:observations.find(x=>x.match===true)?.leadDays??null});
 }
 // Same fixed cohort for each outcome stratum; count unknown separately.
 const summary=EVENT_RISK_OFFSETS.map(leadDays=>({leadDays,groups:['threshold-met','threshold-not-met','incomplete'].map(status=>{const a=cases.filter(c=>c.status===status),v=a.map(c=>c.checkpoints.find(x=>x.leadDays===leadDays));return {status,total:a.length,matched:v.filter(x=>x?.match===true).length,oppositeOrFlat:v.filter(x=>x?.match===false).length,unknown:v.filter(x=>x?.match==null).length,overlap:a.filter(x=>x.overlap).length};})}));
 return {seriesId,rawDirection,cases,summary,retrospective:true,firstSignalOnsetVerified:false,sourceVerified:false,modelEligible:false,operationalAlert:false};
}
