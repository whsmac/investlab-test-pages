// Local historical structural comparison, using declared vintage eligibility; no predicted values.
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
const roles=new Set(['R01','R02','R04','R05','R06','R07','R12','R13','R14']);
const selected=CORE_INDICATORS.filter(i=>roles.has(i.domainId)),ids=new Set(selected.map(i=>i.id));
export const STRUCTURAL_PERIODS=Object.freeze([3,6,12]);
const extended=Object.freeze([...STRUCTURAL_PERIODS,24,36]);
// Calendar-month cutoff in UTC, clamping to month end; preserve time of day.
export function priorStructureCutoff(asOf,months){
 const ms=parseResearchInstant(asOf);if(ms===null||!extended.includes(months))throw Error('구조 비교 기준시점 오류');
 const d=new Date(ms),day=d.getUTCDate();d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);d.setUTCDate(Math.min(day,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));
 return d.toISOString().slice(0,10)>='2000-01-01'?d.toISOString():null;
}
const view=i=>({status:i?.status??'before-research-floor',observationDate:i?.latestObservationDate??null,value:i?.status==='available-for-review'&&Number.isFinite(i.latest?.value)?i.latest.value:null,unit:i?.unit??null});
// Only called after exact schema, consent and same-index/date checks in reviewLongScenarioRisk.
// Deliberately excludes volatility indicators, including VIX/VXN, from all new historical computations.
export function compareStructuralPeriods(packet,current,horizon=12){
 const checkpoints=(horizon>=24?extended:STRUCTURAL_PERIODS).map(months=>({months,asOf:priorStructureCutoff(packet.asOf,months)}));
 const valid=checkpoints.filter(x=>x.asOf).reverse();
 const prior=valid.length?buildRiskTimeline(packet.records.filter(r=>ids.has(r.seriesId)),{checkpoints:valid.map(x=>({label:String(x.months),asOf:x.asOf})),bindings:packet.bindings.filter(b=>ids.has(b.seriesId))}).snapshots:[];
 const before=new Map(prior.map(s=>[Number(s.label),s])),nowBy=new Map(current.indicators.map(i=>[i.id,i]));
 return checkpoints.map(({months,asOf})=>{
  const by=new Map((before.get(months)?.indicators??[]).map(i=>[i.id,i]));
  const rows=selected.map(i=>{
   const older=view(by.get(i.id)),now=view(nowBy.get(i.id));
   const status=!asOf?'before-research-floor':older.value===null||now.value===null?'unavailable':older.observationDate===now.observationDate?'same-observation':older.observationDate>now.observationDate?'unavailable':'comparable';
   const delta=status==='comparable'?now.value-older.value:null;
   const revision=status==='same-observation'?now.value-older.value:null;
   return {id:i.id,domainId:i.domainId,label:i.label,older,now,revisionDelta:Number.isFinite(revision)?revision:null,status:status==='comparable'&&!Number.isFinite(delta)?'unavailable':status,delta:Number.isFinite(delta)?delta:null};
  });
  return {months,priorAsOf:asOf,currentAsOf:packet.asOf,expected:rows.length,comparable:rows.filter(r=>r.status==='comparable').length,sameObservation:rows.filter(r=>r.status==='same-observation').length,domains:RISK_DOMAINS.filter(d=>roles.has(d.id)).map(d=>({id:d.id,label:d.label,rows:rows.filter(r=>r.domainId===d.id)})),sourceVerified:false,riskScore:null,forecastAdjustment:null,modelEligible:false};
 });
}

// Compare disjoint increments in original units per 30 calendar days.
// Each endpoint retains the vintage that was available at its own cutoff.
export function structuralPace(periods){
 const lookup=new Map(periods.map(p=>[p.months,new Map(p.domains.flatMap(d=>d.rows.map(row=>[row.id,row])))]));
 function rate(a,b){
  if(!a||!b||a.status!=='available-for-review'||b.status!=='available-for-review'||!a.unit||a.unit!==b.unit||
     !Number.isFinite(a.value)||!Number.isFinite(b.value))return null;
  const days=(Date.parse(b.observationDate)-Date.parse(a.observationDate))/86400000;
  const speed=(b.value-a.value)*30/days;
  return days>0&&Number.isFinite(speed)?{from:a.observationDate,to:b.observationDate,days,speed}:null;
 }
 return selected.flatMap(i=>{
  const point=m=>lookup.get(m)?.get(i.id)?.older;
  const now=lookup.get(3)?.get(i.id)?.now;
  if(!now||!point(3)||!point(6))return [];
  const recent=rate(point(3),now),prior=rate(point(6),point(3)),early=rate(point(12),point(6));
  if(!recent&&!prior&&!early)return [];
  let trend='missing';
  if(recent&&prior){
   const a=prior.speed,b=recent.speed;
   if(b===0)trend='flat';
   else if(a===0)trend='started';
   else if(Math.sign(a)!==Math.sign(b))trend='reversed';
   else if(Math.abs(b)===Math.abs(a))trend='steady';
   else trend=Math.abs(b)>Math.abs(a)?'faster':'slower';
  }
  return [{id:i.id,label:i.label,domainId:i.domainId,unit:now.unit??point(3).unit??point(6).unit,early,prior,recent,trend}];
 });
}

// Compare direction counts only on a common set of observations.
// A rise in one series need not mean the same thing as a rise in another.
export function structuralBreadth(periods){
 const pace=new Map(structuralPace(periods).map(r=>[r.id,r]));
 return RISK_DOMAINS.filter(d=>roles.has(d.id)).map(({id,label})=>{
  const members=selected.filter(i=>i.domainId===id);
  const rows=members.map(i=>pace.get(i.id)).filter(r=>r?.prior&&r.recent);
  const counts=key=>{
   const up=rows.filter(r=>r[key].speed>0).length;
   const down=rows.filter(r=>r[key].speed<0).length;
   return {up,down,flat:rows.length-up-down};
  };
  return {id,label,expected:members.length,paired:rows.length,
   prior:counts('prior'),recent:counts('recent'),
   reversed:rows.filter(r=>r.trend==='reversed').map(r=>r.label),
   omitted:members.filter(i=>!rows.some(r=>r.id===i.id)).map(i=>i.label)};
 });
}

// Consecutive annual windows use only the vintage at each checkpoint.
// Keep gaps in place, even when an older and a newer endpoint are both present.
export function annualStructure(periods){
 const years=[36,24,12].map(n=>periods.find(x=>x.months===n));
 if(years.some(y=>!y))return [];
 const points=years.map(y=>new Map(y.domains.flatMap(d=>d.rows.map(r=>[r.id,r]))));
 return selected.map(i=>{
  const series=points.map(m=>m.get(i.id)?.older);
  series.push(points.at(-1).get(i.id)?.now);
  const spans=series.slice(1).map((b,j)=>{
   const a=series[j];
   const missing={status:'missing',delta:null};
   if(!a||!b||!a.unit||a.unit!==b.unit||!Number.isFinite(a.value)||!Number.isFinite(b.value)||
      !a.observationDate||!b.observationDate||a.observationDate>b.observationDate)return missing;
   const delta=b.value-a.value;
   if(!Number.isFinite(delta))return missing;
   if(a.observationDate===b.observationDate)return {status:'same',delta:null,revision:delta,date:a.observationDate};
   return {status:'observed',from:a.observationDate,to:b.observationDate,delta,unit:a.unit};
  });
  return {id:i.id,label:i.label,spans,complete:spans.every(s=>s.status==='observed')};
 });
}
