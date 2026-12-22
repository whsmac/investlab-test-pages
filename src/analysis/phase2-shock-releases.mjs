// On-demand retrospective view of a previously validated case packet.
// End of UTC day only. No intraday precedence or inferred alert.
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {EVENT_RISK_OFFSETS} from './phase2-event-risk-study.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
const allowed=new Set(CORE_INDICATORS.filter(i=>i.domainId!=='R03').map(i=>i.id));
const day=86400000;
const identity=r=>JSON.stringify([r.observationDate,r.versionId,r.value,instant(r.publishedAt),instant(r.availableAt),r.evidenceRef]);
function relation(i,previous){
 if(!previous)return 'initial';
 if(i.latest.observationDate!==previous.latest.observationDate)return 'new';
 if(identity(i.latest)!==identity(previous.latest))return 'revision';
 if(identity(i.prior)!==identity(previous.prior))return 'prior-revision';
 return 'carried';
}
export function reviewShockReleases(packet,date){
 const at=instant(date+'T00:00:00Z'),cutoff=instant(packet.comparisonDate+'T00:00:00Z');
 if(at===null||cutoff===null||at>=cutoff||!packet.anchors.some(a=>a.date===date))throw Error('사례 기준일 오류');
 const rules=packet.rules.filter(x=>allowed.has(x.indicatorId));
 const ids=new Set(rules.map(r=>r.indicatorId));
 const bindings=packet.risk.bindings.filter(b=>ids.has(b.seriesId));
 const records=packet.risk.records.filter(r=>ids.has(r.seriesId));
 const offsets=[...EVENT_RISK_OFFSETS.map(n=>-n),0,...[...EVENT_RISK_OFFSETS].reverse()];
 const checkpoints=offsets.map(offset=>({label:'D'+(offset>0?'+':'')+offset,offset,asOf:new Date(at+(offset+1)*day-1).toISOString()}))
  .filter(c=>c.asOf>='2000-01-01'&&instant(c.asOf)<cutoff);
 const {snapshots}=buildRiskTimeline(records,{bindings,checkpoints});
 return rules.map(rule=>{
  let previous=null;
  const points=snapshots.map((snapshot,k)=>{
   const {offset,label}=checkpoints[k];
   const i=snapshot.indicators.find(x=>x.id===rule.indicatorId);
   if(i.status!=='available-for-review'||!i.prior||!i.rawDirection){
    previous=null;
    return {offset,label,state:'unknown',reason:i.status==='available-for-review'?'missing-prior':i.status};
   }
   const update=relation(i,previous);previous=i;
   // A later revision of the denominator can change the direction.
   const lastInput=instant(i.prior.availableAt)>instant(i.latest.availableAt)?i.prior:i.latest;
   const availableDay=new Date(instant(lastInput.availableAt)).toISOString().slice(0,10);
   return {offset,label,state:i.rawDirection===rule.direction?'match':'different',update,
    direction:i.rawDirection,observationDate:i.latest.observationDate,priorDate:i.prior.observationDate,
    inputDate:lastInput.observationDate,publishedAt:lastInput.publishedAt,availableAt:lastInput.availableAt,
    availabilityPhase:availableDay<date?'before':availableDay===date?'same-day':'after'};
  });
  const first=points.find(p=>p.state==='match');
  return {id:rule.indicatorId,label:snapshots[0].indicators.find(x=>x.id===rule.indicatorId).label,
   direction:rule.direction,points,firstMatch:first?.label??null,
   preEventMatches:points.filter(p=>p.offset<0&&p.state==='match').map(p=>p.label),
   unknown:points.filter(p=>p.state==='unknown').length,modelEligible:false};
 });
}
