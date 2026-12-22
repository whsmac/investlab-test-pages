// D4 risk evidence timeline (23-60,67,74~76,81,139). Exact as-of instants required.
// Numeric observations only; an explicit source/unit binding is not proof of rights or provenance.
// Observed raw changes are not risk direction, causation, calibrated thresholds or alerts.
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {selectObservationVintages} from './phase2-vintage-selection.mjs';
import {describeHistoricalDistribution} from './phase2-risk-historical-distribution.mjs';
import {parseResearchInstant,researchAvailability} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const text=v=>typeof v==='string'&&v.trim()===v&&v.length>0&&v.length<=500;
const dateOK=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&parseResearchInstant(d+'T00:00:00Z')!==null;
const RESEARCH_START='2000-01-01',RESEARCH_START_MS=Date.parse(RESEARCH_START+'T00:00:00Z');
const dayms=86400000,days=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/dayms;
const dir=v=>v>0?'increasing':v<0?'decreasing':'unchanged';
const ids=new Set(CORE_INDICATORS.map(r=>r.id));
export const RISK_TIMELINE_VERSION='point-in-time-v1';
export function buildRiskTimeline(records,{checkpoints,bindings=[],includeHistory=false}={}){
 req(Array.isArray(records)&&records.length<=250000,'관측자료 범위 오류');
 req(Array.isArray(checkpoints)&&checkpoints.length>=1&&checkpoints.length<=61,'시점 범위 오류');
 let previous=-Infinity;
 for(const c of checkpoints){const instant=parseResearchInstant(c?.asOf);req(instant!==null&&instant>=RESEARCH_START_MS&&instant>previous&&text(c.label),'시점은 2000년 이후 시간대가 포함된 오름차순 발표 기준이어야 합니다.');previous=instant;}
 req(Array.isArray(bindings)&&bindings.length<=40&&new Set(bindings.map(b=>b?.seriesId)).size===bindings.length,'출처 바인딩 오류');
 for(const b of bindings)req(ids.has(b?.seriesId)&&text(b.sourceId)&&text(b.unit)&&(b.maxAgeDays===undefined||Number.isInteger(b.maxAgeDays)&&b.maxAgeDays>=0&&b.maxAgeDays<=1000),'출처·단위·자료기간 정의 오류');
 const bound=new Map(bindings.map(b=>[b.seriesId,b])),byId=new Map(bindings.map(b=>[b.seriesId,[]]));
 let unboundRecords=0,otherSourceRecords=0;
 for(const r of records){const b=bound.get(r?.seriesId);if(!b){unboundRecords++;continue;}if(r.sourceId!==b.sourceId){otherSourceRecords++;continue;}byId.get(r.seriesId).push(r);}
 const snapshots=checkpoints.map(c=>{
  const cutoff=parseResearchInstant(c.asOf),utcDay=new Date(cutoff).toISOString().slice(0,10);
  const indicators=CORE_INDICATORS.map(i=>{
   const b=bound.get(i.id),empty={...i,sourceId:b?.sourceId??null,unit:b?.unit??null,latest:null,prior:null,ageDays:null,rawDirection:null,change:null,changePerCalendarDay:null,previousChangePerCalendarDay:null,accelerationPerCalendarDaySquared:null,accelerationSpanDays:null,changePct:null,streakStartDate:null,streakObservations:null,streakCalendarDays:null,modelEligible:false,riskDirection:null,historicalDistribution:null};
   if(!b)return {...empty,status:'unbound-source',excluded:{}};
   const rows=byId.get(i.id);
   const known=[],excluded={};
   function reject(reason){excluded[reason]=(excluded[reason]??0)+1;}
   for(const r of rows){
    if(!dateOK(r.observationDate)){reject('invalid-observation-date');continue;}
    if(r.observationDate<RESEARCH_START){reject('before-research-floor');continue;}
    if(r.firstAvailableVerified!==true){reject('unverified-availability');continue;}
    const gate=researchAvailability(r,c.asOf);
    if(!gate.eligible){reject(gate.reason);continue;}
    if(parseResearchInstant(r.publishedAt)===null){reject('unknown-publication');continue;}
    if(Date.parse(r.observationDate+'T00:00:00Z')>parseResearchInstant(r.availableAt)){reject('future-observation');continue;}
    // Keep unusable values/identities in known so a bad latest observation cannot silently fall back.
    known.push(r);
   }
   if(!known.length)return {...empty,status:'no-eligible-vintage',excluded};
   const selection=selectObservationVintages(known,c.asOf,{includeHistory});
   for(const [reason,count] of Object.entries(selection.excluded))excluded[reason]=(excluded[reason]??0)+count;
   const dates=[...new Set(known.map(r=>r.observationDate))].sort();
   const invalidDates=new Set(known.filter(r=>!text(r.versionId)||!text(r.evidenceRef)).map(r=>r.observationDate));
   const selected=new Map(selection.selected.filter(r=>!invalidDates.has(r.observationDate)).map(r=>[r.observationDate,r]));
   const latestDate=dates.at(-1),latest=selected.get(latestDate);
   if(!latest)return {...empty,status:'latest-unusable',latestObservationDate:latestDate,excluded};
   const ageDays=days(latest.observationDate,utcDay),stale=b.maxAgeDays!==undefined&&ageDays>b.maxAgeDays;
   const status=stale?'stale-observation':'available-for-review';
   const base={...empty,status,latest,latestObservationDate:latestDate,ageDays,excluded,historicalDistribution:describeHistoricalDistribution({dates,selected,latest,status,frequency:i.frequency})};
   const prior=selected.get(dates.at(-2));
   if(!prior)return base; // missing/conflicting preceding observation breaks the streak and comparison
   const change=latest.value-prior.value,elapsed=days(prior.observationDate,latest.observationDate);
   if(!Number.isFinite(change)||elapsed<=0)return base;
   const rate=change/elapsed;if(!Number.isFinite(rate))return base;
   // Difference of adjacent slopes divided by distance between their interval midpoints.
   // A missing immediately preceding value blocks acceleration, not the current slope.
   const earlier=selected.get(dates.at(-3)),priorElapsed=earlier?days(earlier.observationDate,prior.observationDate):null;
   const priorRate=priorElapsed>0?(prior.value-earlier.value)/priorElapsed:null;
   const span=Number.isFinite(priorRate)?(elapsed+priorElapsed)/2:null;
   const acceleration=span>0?(rate-priorRate)/span:null;
   const direction=dir(change);let start=dates.length-2;
   for(let j=dates.length-2;j>0;j--){const x=selected.get(dates[j]),p=selected.get(dates[j-1]);if(!x||!p||!Number.isFinite(x.value-p.value)||dir(x.value-p.value)!==direction)break;start=j-1;}
   const pct=prior.value>0&&latest.value>=0?100*(latest.value/prior.value-1):null;
   return {...base,prior,rawDirection:direction,change,changePerCalendarDay:rate,previousChangePerCalendarDay:Number.isFinite(priorRate)?priorRate:null,accelerationPerCalendarDaySquared:Number.isFinite(acceleration)?acceleration:null,accelerationSpanDays:Number.isFinite(acceleration)?span:null,changePct:Number.isFinite(pct)?pct:null,streakStartDate:dates[start],streakObservations:dates.length-start,streakCalendarDays:days(dates[start],latestDate)};
  });
  const domains=RISK_DOMAINS.map(d=>{const members=indicators.filter(i=>i.domainId===d.id);return {...d,expected:members.length,availableForReview:members.filter(i=>i.status==='available-for-review').length,stale:members.filter(i=>i.status==='stale-observation').length,unavailable:members.filter(i=>!['available-for-review','stale-observation'].includes(i.status)).length,riskScore:null,modelEligible:false};});
  return {label:c.label,asOf:c.asOf,indicators,domains,modelEligible:false};
 });
 return {version:RISK_TIMELINE_VERSION,snapshots,unboundRecords,otherSourceRecords,calendarVerified:false,modelEligible:false,operationalAlert:false};
}
