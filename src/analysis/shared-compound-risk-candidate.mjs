// D9-C2: descriptive co-occurrence of declared supporting/counter evidence.
// Registry and point-in-time observations are reused; no risk direction inferred from raw values.
import {reviewOverviewRisk} from './overview-risk-review.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {reviewRiskChangeCandidate} from './shared-risk-change-candidate.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
export function reviewCompoundRiskCandidate(packet,{asOf,consent=false,maxAgeDays=7,rapidRule=null}={}){
 const change=reviewRiskChangeCandidate(packet,{asOf,consent,maxAgeDays});
 const risk=reviewOverviewRisk(packet,{now:asOf,consent:true}),current=risk.current.assessment,prior=risk.history.at(-2)?.assessment;
 if(rapidRule!==null)req(rapidRule&&Object.keys(rapidRule).length===2&&Number.isFinite(rapidRule.minIncreasePointsPerDay)&&rapidRule.minIncreasePointsPerDay>0&&Number.isInteger(rapidRule.maxElapsedDays)&&rapidRule.maxElapsedDays>=1&&rapidRule.maxElapsedDays<=30,'급속 변화 연구 기준 오류');
 const timeline=buildRiskTimeline(packet.records,{checkpoints:packet.checkpoints,bindings:packet.bindings});
 const previous=timeline.snapshots.at(-2),now=risk.latest;
 const currentSupport=new Map((current?.support??[]).map(x=>[x.indicatorId,x.note])),currentCounter=new Map((current?.counter??[]).map(x=>[x.indicatorId,x.note]));
 const priorSupport=new Set((prior?.support??[]).map(x=>x.indicatorId));
 const rows=now.indicators.filter(i=>currentSupport.has(i.id)||currentCounter.has(i.id)).map(i=>{
  const p=previous?.indicators.find(x=>x.id===i.id),o=i.latest,q=p?.latest;
  const comparable=i.status==='available-for-review'&&p?.status==='available-for-review'&&o&&q&&i.sourceId===p.sourceId&&i.unit===p.unit;
  const advanced=!!(comparable&&o.observationDate>q.observationDate);
  return {indicatorId:i.id,domainId:i.domainId,label:i.label,sourceId:i.sourceId,evidenceRef:o?.evidenceRef??null,observationDate:o?.observationDate??null,previousObservationDate:q?.observationDate??null,rawDelta:advanced?o.value-q.value:null,unit:i.unit,advancedObservation:advanced,supportNote:currentSupport.get(i.id)??null,counterNote:currentCounter.get(i.id)??null,newSupport:!!prior&&!priorSupport.has(i.id)&&currentSupport.has(i.id),riskDirection:null};
 });
 // Conservative union for identical source or evidence reference; group count is not independence.
 const parent=rows.map((_,i)=>i),root=i=>{while(parent[i]!==i)i=parent[i];return i;},tokens=new Map();
 for(const [i,r] of rows.entries())for(const k of [r.sourceId?'source:'+r.sourceId:null,r.evidenceRef?'evidence:'+r.evidenceRef:null].filter(Boolean)){if(tokens.has(k))parent[root(i)]=root(tokens.get(k));else tokens.set(k,i);}
 const groups=new Map();for(const [i,r] of rows.entries()){const k=root(i),g=groups.get(k)??[];g.push(r.indicatorId);groups.set(k,g);}
 const domains=now.domains.map(d=>({...d,supportIndicatorIds:rows.filter(r=>r.domainId===d.id&&r.supportNote!==null).map(r=>r.indicatorId),counterIndicatorIds:rows.filter(r=>r.domainId===d.id&&r.counterNote!==null).map(r=>r.indicatorId),newObservationSupportIds:rows.filter(r=>r.domainId===d.id&&r.supportNote!==null&&r.advancedObservation).map(r=>r.indicatorId),riskDirection:null}));
 const supportive=domains.filter(d=>d.newObservationSupportIds.length>0);
 const comparable=change.status==='review-candidate';
 const rapidReviewMatch=rapidRule&&comparable&&change.elapsedDays<=rapidRule.maxElapsedDays?change.scoreChangePerCalendarDay>=rapidRule.minIncreasePointsPerDay:null;
 return {change,rows,domains,sourceGroups:[...groups.values()],supportingDomainsWithNewObservations:supportive.map(d=>d.id),compoundReviewCandidate:comparable&&change.scoreDirection==='increased'&&supportive.length>=2,rapidRule:rapidRule?{...rapidRule}:null,rapidReviewMatch,rapidDeterioration:null,independentDomainRiskCount:null,independentSourcesVerified:false,riskScore:null,actualAlertsEnabled:false,popupEligible:false,modelEligible:false,notice:null};
}
