// Local historical structural comparison, using declared vintage eligibility; no predicted values.
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const roles=new Set(['R01','R02','R04','R05','R06','R07','R12','R13','R14']);
const selected=CORE_INDICATORS.filter(i=>roles.has(i.domainId)),ids=new Set(selected.map(i=>i.id));
export const STRUCTURAL_PERIODS=Object.freeze([3,6,12]);
// Calendar-month cutoff in UTC, clamping to month end; preserve time of day.
export function priorStructureCutoff(asOf,months){
 const ms=parseResearchInstant(asOf);if(ms===null||!STRUCTURAL_PERIODS.includes(months))throw Error('구조 비교 기준시점 오류');
 const d=new Date(ms),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
 return d.toISOString().slice(0,10)>='2000-01-01'?d.toISOString():null;
}
const view=i=>({status:i?.status??'before-research-floor',observationDate:i?.latestObservationDate??null,value:i?.status==='available-for-review'&&Number.isFinite(i.latest?.value)?i.latest.value:null,unit:i?.unit??null});
// Only called after exact schema, consent and same-index/date checks in reviewLongScenarioRisk.
// Deliberately excludes volatility indicators, including VIX/VXN, from all new historical computations.
export function compareStructuralPeriods(packet,current){
 const checkpoints=STRUCTURAL_PERIODS.map(months=>({months,asOf:priorStructureCutoff(packet.asOf,months)}));
 const valid=checkpoints.filter(x=>x.asOf).reverse();
 const prior=valid.length?buildRiskTimeline(packet.records.filter(r=>ids.has(r.seriesId)),{checkpoints:valid.map(x=>({label:String(x.months),asOf:x.asOf})),bindings:packet.bindings.filter(b=>ids.has(b.seriesId))}).snapshots:[];
 const before=new Map(prior.map(s=>[Number(s.label),s])),nowBy=new Map(current.indicators.map(i=>[i.id,i]));
 return checkpoints.map(({months,asOf})=>{
  const by=new Map((before.get(months)?.indicators??[]).map(i=>[i.id,i]));
  const rows=selected.map(i=>{
   const older=view(by.get(i.id)),now=view(nowBy.get(i.id));
   const status=!asOf?'before-research-floor':older.value===null||now.value===null?'unavailable':older.observationDate===now.observationDate?'same-observation':older.observationDate>now.observationDate?'unavailable':'comparable';
   const delta=status==='comparable'?now.value-older.value:null;
   return {id:i.id,domainId:i.domainId,label:i.label,older,now,status:status==='comparable'&&!Number.isFinite(delta)?'unavailable':status,delta:Number.isFinite(delta)?delta:null};
  });
  return {months,priorAsOf:asOf,currentAsOf:packet.asOf,expected:rows.length,comparable:rows.filter(r=>r.status==='comparable').length,sameObservation:rows.filter(r=>r.status==='same-observation').length,domains:RISK_DOMAINS.filter(d=>roles.has(d.id)).map(d=>({id:d.id,label:d.label,rows:rows.filter(r=>r.domainId===d.id)})),sourceVerified:false,riskScore:null,forecastAdjustment:null,modelEligible:false};
 });
}
