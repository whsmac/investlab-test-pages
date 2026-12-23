import {shockThresholdTiming} from './phase2-shock-timing.mjs';
import {shockContext,shockPersistence,shockAnalogues} from './phase2-shock-context.mjs';
// D5 22-33~35: date-scaled observed history and discrete scenario endpoints.
// No interpolated forecast paths; no inference of publication availability.
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {scenarioTargetDate,SCENARIOS,LONG_HORIZONS} from './phase2-long-scenarios.mjs';
import {boundedSessions,scheduledDay} from './phase2-bounded-sessions.mjs';
import {buildInstitutionHistory} from './phase2-institution-history.mjs';
import {targetSpan} from './phase2-institution-target-timeline.mjs';
import {readInstitutionPacket} from './phase2-institution-outlook.mjs';
import {readForecastReview} from './phase2-forecast-review.mjs';
import {splitEventRows} from './phase2-event-discovery.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const time=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)?parseResearchInstant(d+'T00:00:00Z'):null;
const day=d=>time(d)!==null;
function yearsBefore(date,years){
 const d=new Date(time(date)),n=d.getUTCDate();d.setUTCDate(1);d.setUTCFullYear(d.getUTCFullYear()-years);d.setUTCDate(Math.min(n,new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()));return d.toISOString().slice(0,10);
}
export function buildLongHistoryView({ticker,baseDate,rows=[],pastYears=1,futureYears=3,scenario=null,showHistory=true,showScenario=true}={}){
 req(['NDX','SPX'].includes(ticker)&&day(baseDate)&&baseDate>='2000-01-01'&&[1,2].includes(pastYears)&&[1,2,3].includes(futureYears),'지수·조회기간 오류');
 req(Array.isArray(rows)&&rows.length<=12000&&typeof showHistory==='boolean'&&typeof showScenario==='boolean','관측자료 범위 오류');
 const requestedStart=yearsBefore(baseDate,pastYears),start=requestedStart<'2000-01-01'?'2000-01-01':requestedStart,end=scenarioTargetDate(baseDate,futureYears*12);
 const prefix=rows.filter(r=>r.date<=baseDate);splitEventRows(rows);
 const segments=splitEventRows(prefix).map(g=>g.filter(r=>r.date>=start)).filter(g=>g.length).map(g=>g.map(r=>({date:r.date,value:r.close})));
 const flat=segments.flat(),anchor=flat.find(r=>r.date===baseDate)??null;
 let scenarioStatus='not-entered',endpoints=[];
 if(scenario!==null){
  req(scenario.basis==='user-assumption'&&scenario.modelEligible===false&&scenario.ticker===ticker&&scenario.baseDate===baseDate&&LONG_HORIZONS.includes(scenario.months)&&scenario.targetDate===scenarioTargetDate(baseDate,scenario.months)&&Array.isArray(scenario.rows)&&scenario.rows.length===3&&new Set(scenario.rows.map(r=>r.scenario)).size===3&&scenario.rows.every(r=>SCENARIOS.includes(r.scenario)&&(r.indexReturnPct===null||Number.isFinite(r.indexReturnPct)&&r.indexReturnPct>=-100&&r.indexReturnPct<=10000)),'시나리오 기준 불일치');
  if(!anchor)scenarioStatus='base-observation-missing';
  else if(!Number.isFinite(scenario.indexLevel)||Math.abs(scenario.indexLevel-anchor.value)>1e-8*Math.max(1,anchor.value))scenarioStatus='base-level-mismatch';
  else if(scenario.targetDate>end)scenarioStatus='outside-view';
  else {endpoints=scenario.rows.filter(r=>Number.isFinite(r.indexReturnPct)).map(r=>({scenario:r.scenario,date:scenario.targetDate,value:anchor.value*(1+r.indexReturnPct/100),basis:'user-assumption'}));scenarioStatus=endpoints.length?'assumption-endpoints':'assumptions-missing';}
 }
 // Two-point visual guide only; do not materialize any intermediate forecast values.
 const scenarioGuides=showScenario&&anchor?endpoints.map(p=>({scenario:p.scenario,from:{date:anchor.date,value:anchor.value},to:{date:p.date,value:p.value},basis:'user-assumption-endpoint-guide',intermediateForecastValues:null,forecastPath:null})):[];
 return {ticker,baseDate,start,end,requestedStart,historyFloorApplied:start!==requestedStart,pastYears,futureYears,segments:showHistory?segments:[],endpoints:showScenario?endpoints:[],scenarioGuides,anchor,scenarioStatus,observedCount:flat.length,first:flat[0]?.date??null,last:flat.at(-1)?.date??null,calendarVerified:false,sourceVerified:false,modelEligible:false,forecastPath:null};
}

 // Only supplied forecast points; no reconstruction, interpolation to the
 // base close, or assertion that a declared issue was actually published.
export function reviewLongHistoryForecasts(packet,{ticker,baseDate,rows,pastYears=1,asOf,consent=false}={}){
 const v=buildLongHistoryView({ticker,baseDate,rows,pastYears});
 req(consent===true&&parseResearchInstant(asOf)!==null&&time(baseDate)<=parseResearchInstant(asOf),'로컬 전망 자료 이용조건 또는 기준일 오류');
 const data=readForecastReview(packet,{consent,asOf}),obs=new Map(rows.filter(x=>x.date>='2000-01-01'&&x.date<baseDate&&Number.isFinite(x.close)).map(x=>[x.date,x.close]));
 const declared=new Map(data.observations.filter(x=>x.ticker===ticker).map(x=>[x.date,x]));
 const candidates=[];
 for(const series of data.series)for(const r of series){
  if(r.ticker!==ticker||r.mode!=='declared-issued'||r.baseDate<'2000-01-01'||parseResearchInstant(r.recordedAt)>=time(baseDate)||parseResearchInstant(r.issuedAt)>=time(baseDate))continue;
  const o=declared.get(r.baseDate),close=obs.get(r.baseDate);
  if(!o||close!==r.baseClose||o.close!==r.baseClose||parseResearchInstant(o.availableAt)>parseResearchInstant(r.inputAvailableThrough))continue;
  const points=r.points.filter(p=>p.date>=v.start&&p.date<=baseDate);
  if(points.length){
   const comparisons=points.map(p=>{
    const local=obs.get(p.date),o=declared.get(p.date);
    const status=p.date>=baseDate?'target-day-not-completed':local===undefined?'local-close-missing':!o?'packet-close-missing':o.close!==local?'close-conflict':parseResearchInstant(o.availableAt)>=time(baseDate)?'availability-after-cutoff':'paired-local';
    return {date:p.date,predicted:p.value,observed:status==='paired-local'?local:null,errorPoints:status==='paired-local'?p.value-local:null,errorReturnPctPoints:status==='paired-local'?100*(p.value-local)/r.baseClose:null,status};
   });
   candidates.push({id:JSON.stringify([r.seriesId,r.version]),seriesId:r.seriesId,version:r.version,modelId:r.modelId,modelVersion:r.modelVersion,issuedAt:r.issuedAt,recordedAt:r.recordedAt,targetDate:r.targetDate,points,comparisons,pairedCount:comparisons.filter(p=>p.status==='paired-local').length});
  }
 }
 return {candidates,independentlyVerified:false,actualForecastCount:0,modelEligible:false};
}

 // A target is a statement about a date, not a monthly forecast path.
export function reviewLongHistoryInstitutions(packet,{ticker,baseDate,rows,pastYears=1,asOf,consent=false}={}){
 const v=buildLongHistoryView({ticker,baseDate,rows,pastYears});
 const cutoff=parseResearchInstant(asOf);
 req(consent===true&&cutoff!==null&&time(baseDate)<=cutoff,'로컬 기관 자료 이용조건 또는 기준일 오류');
 const records=readInstitutionPacket(packet,{consent}).filter(r=>r.ticker===ticker&&r.unit==='index_points'&&r.precision==='day'&&r.target>=v.start&&r.target<=baseDate&&r.value<=1e12&&parseResearchInstant(r.publishedAt)<time(baseDate)&&new Date(parseResearchInstant(r.publishedAt)).toISOString().slice(0,10)>= '2000-01-01'&&new Date(parseResearchInstant(r.publishedAt)).toISOString().slice(0,10)<r.target);
 const h=buildInstitutionHistory(records,{ticker,asOf:baseDate+'T00:00:00Z',observations:rows.filter(r=>r.date>=v.start&&r.date<baseDate)});
 const candidates=h.histories.map(g=>{
  const first=g.entries[0],last=g.entries.at(-1);
  const point=(e,role)=>e.ambiguous?null:{id:e.record.id,date:g.target,value:e.record.value,publishedAt:e.record.publishedAt,role,actualValue:e.actualValue,error:e.error,outcomeStatus:e.outcomeStatus};
  return {id:g.id,institution:g.institution,groupId:g.groupId,scenario:g.scenario,target:g.target,first:point(first,'first-supplied'),latest:first===last?null:point(last,'latest-supplied'),ambiguousFirst:first.ambiguous,ambiguousLatest:last.ambiguous,revisionCount:g.entries.length,forecastPath:null};
 });
 return {candidates,sourceVerified:false,modelEligible:false,actualEvaluatedPairs:0};
}


 // Compare publication-day statements for one exact target and scenario against
 // supplied observed closes on a calendar day axis. No inferred path or intraday order.
export function reviewLongHistoryInstitutionRevisions(packet,{ticker,baseDate,rows,pastYears=1,asOf,consent=false,target,scenario}={}){
 const v=buildLongHistoryView({ticker,baseDate,rows,pastYears}),cutoff=parseResearchInstant(asOf);
 req(consent===true&&cutoff!==null&&time(baseDate)<=cutoff&&day(target)&&target>=v.start&&target<=baseDate&&typeof scenario==='string'&&scenario.length>0,'동일 목표일·시나리오 및 이용조건 필요');
 const utcDay=t=>new Date(parseResearchInstant(t)).toISOString().slice(0,10);
 const records=readInstitutionPacket(packet,{consent}).filter(r=>r.ticker===ticker&&r.unit==='index_points'&&r.precision==='day'&&r.target===target&&r.scenario===scenario&&r.value<=1e12&&parseResearchInstant(r.publishedAt)<time(baseDate)&&utcDay(r.publishedAt)>='2000-01-01'&&utcDay(r.publishedAt)<target);
 const observations=rows.filter(r=>r.date>=v.start&&r.date<=target&&r.date<baseDate);
 const h=buildInstitutionHistory(records,{ticker,asOf:baseDate+'T00:00:00Z',observations,since:v.start+'T00:00:00Z'});
 const series=h.histories.map(g=>{
  const entries=g.entries.map(e=>({id:e.record.id,date:utcDay(e.record.publishedAt),publishedAt:e.record.publishedAt,value:e.record.value,role:e.role,ambiguous:e.ambiguous,visible:e.visible,change:e.change,actualValue:e.actualValue,error:e.error,outcomeStatus:e.outcomeStatus}));
  const segments=[];let segment=[];
  const flush=()=>{if(segment.length)segments.push(segment);segment=[];};
  for(const e of entries){if(!e.visible||e.ambiguous)flush();else segment.push(e);}flush();
  return {id:g.id,institution:g.institution,groupId:g.groupId,firstSuppliedId:g.firstSuppliedId,latestSuppliedId:g.latestSuppliedId,entries,segments};
 }).sort((a,b)=>a.institution.localeCompare(b.institution)||a.id.localeCompare(b.id));
 const dates=series.flatMap(g=>g.entries.filter(e=>e.visible).map(e=>e.date)).sort(),start=dates[0]??v.start;
 const observedSegments=splitEventRows(observations).map(g=>g.filter(r=>r.date>=start).map(r=>({date:r.date,value:r.close}))).filter(g=>g.length);
 const actualAtTarget=observations.find(r=>r.date===target&&Number.isFinite(r.close))?.close??null;
 return {ticker,target,scenario,start,end:target,series,observedSegments,actualAtTarget,sourceVerified:false,publicationVerified:false,calendarVerified:false,forecastPath:null,modelEligible:false,actualEvaluatedPairs:0};
}

 // Reuse the event research engine on the already loaded index history.
import {compareMarketCases} from './phase2-market-case-compare.mjs';
export function reviewLongHistoryCases(packet,{ticker,baseDate,rows,consent=false,asOf}={}){
 const cutoff=time(baseDate),now=parseResearchInstant(asOf);
 req(consent===true&&['NDX','SPX'].includes(ticker)&&cutoff!==null&&baseDate>='2000-01-01'&&now!==null&&cutoff<=now&&packet?.ticker===ticker&&packet?.comparisonDate===baseDate,'동일 지수·비교 기준일 및 이용조건 확인 필요');
 splitEventRows(rows);
 const data={series:{[ticker]:{status:'ok',rows:rows.filter(r=>r.date<=baseDate)}}};
 const result=compareMarketCases(packet,data,{consent:true,asOf:baseDate+'T00:00:00Z'});
 const shockTiming=result.cases.map(c=>({id:c.id,date:c.date,
  timing:shockThresholdTiming(rows,c.date,result.horizon,result.thresholdPct,baseDate)}));
 for(const a of shockTiming)a.overlap=a.timing.status==='complete'&&shockTiming.some(b=>a!==b&&b.timing.status==='complete'&&a.timing.from<=b.timing.to&&a.timing.to>=b.timing.from);
 return {analogues:shockAnalogues(result),shockPersistence:result.cases.map(c=>({id:c.id,...shockPersistence(c.rules,result.current.rules)})),shockTiming,shockContext:shockContext(packet,result),ticker,baseDate,horizon:result.horizon,thresholdPct:result.thresholdPct,summary:result.pathComparisonSummary,cases:result.cases.map(c=>({id:c.id,date:c.date,outcome:c.outcome,observed:c.observed,minReturnPct:c.minReturnPct,overlap:c.overlap,agreementPct:c.pathComparison.descriptiveAgreementPct,domainCount:c.pathComparison.domainCount,sourceGroupCount:c.pathComparison.sourceGroupCount,unknownChecks:c.pathComparison.unknownChecks,expectedChecks:c.pathComparison.expectedChecks})),sourceVerified:false,calendarVerified:false,modelEligible:false,forecastAdjustment:null,probability:null};
}

function observationContext(observations,calendar){
 const exact=new Map(observations.map(x=>[x.date,x.close]));
 const dates=observations.filter(x=>x.close!==null).map(x=>x.date);
 return function(target){
  let lo=0,hi=dates.length;
  while(lo<hi){const mid=(lo+hi)>>1;if(dates[mid]<target)lo=mid+1;else hi=mid;}
  const schedule=scheduledDay(target,calendar);
  const closed=schedule==='closed'||schedule==='weekend';
  const state=!exact.has(target)?'absent':exact.get(target)===null?'missing':'observed';
  return {schedule,closed,state,previous:dates[lo-1]??null,next:dates[lo+(state==='observed'?1:0)]??null};
 };
}

function revisionComparison(entries){
 const first=entries[0],last=entries.at(-1);
 if(entries.length<2||first.ambiguous||last.ambiguous)return null;
 if(first.status==='final-local'&&last.status==='final-local'){
  return {stage:'final',difference:Math.abs(first.finalErrorPoints)-Math.abs(last.finalErrorPoints),from:first.id,to:last.id};
 }
 if(first.status==='interim-reference-only'&&last.status===first.status&&first.referenceDate===last.referenceDate){
  return {stage:'interim',difference:Math.abs(first.distanceToTargetPoints)-Math.abs(last.distanceToTargetPoints),from:first.id,to:last.id};
 }
 return null;
}

 // Period-aware review of supplied first and revised institution targets.
 // Interim reference is not a realized target or forecast error.
export function reviewLongHistoryInstitutionEvaluations(packet,{ticker,baseDate,rows,pastYears=1,futureYears=3,asOf,consent=false,calendar=boundedSessions}={}){
 const v=buildLongHistoryView({ticker,baseDate,rows,pastYears,futureYears}),cutoff=parseResearchInstant(asOf);
 req(consent===true&&cutoff!==null&&time(baseDate)<=cutoff,'로컬 기관 자료 이용조건 또는 기준일 오류');
 const utcDay=t=>new Date(parseResearchInstant(t)).toISOString().slice(0,10);
 const excluded=[],records=[];
 for(const r of readInstitutionPacket(packet,{consent})){
  const publishedDay=utcDay(r.publishedAt);
  // Future publications are not surfaced even in the exclusion audit.
  if(r.ticker!==ticker||r.unit!=='index_points'||r.value>1e12||parseResearchInstant(r.publishedAt)>=time(baseDate)||publishedDay<'2000-01-01')continue;
  const span=targetSpan(r.target,r.precision);
  if(span.end<v.start||span.start>v.end)continue;
  if(publishedDay>=span.end){
   excluded.push({id:r.id,groupId:r.groupId,institution:r.institution,target:r.target,precision:r.precision,scenario:r.scenario,publishedAt:r.publishedAt,reason:publishedDay===span.end?'target-end-day':'after-target-end'});
   continue;
  }
  records.push(r);
 }
 excluded.sort((a,b)=>parseResearchInstant(a.publishedAt)-parseResearchInstant(b.publishedAt)||a.id.localeCompare(b.id));
 const observations=rows.filter(r=>r.date>=v.start&&r.date<baseDate);
 const lookup=observationContext(observations,calendar);
 const reference=observations.at(-1)??null,referenceStatus=!reference?'reference-missing':reference.close===null?'reference-gap':(time(baseDate)-time(reference.date))/86400000>7?'reference-stale':'reference-local';
 const h=buildInstitutionHistory(records,{ticker,asOf:baseDate+'T00:00:00Z',observations,calendar});
 const candidates=h.histories.map(g=>{
  const span=targetSpan(g.target,g.precision),completed=span.end<baseDate,evaluationStage=completed?'final':'interim';
  const targetContext=completed&&g.precision==='day'?lookup(g.target):null;
  const referenceContext=!completed&&reference?{schedule:scheduledDay(reference.date,calendar)}:null;
  const entries=g.entries.map(e=>{
   const p=e.record,prior=referenceStatus==='reference-local'&&reference.date>utcDay(p.publishedAt);
   const status=e.ambiguous?'ambiguous-publication':completed?g.precision!=='day'?'final-target-precision-unresolved':e.outcomeStatus==='local-comparison-only'?'final-local':e.outcomeStatus:referenceStatus!=='reference-local'?referenceStatus:['closed','weekend'].includes(referenceContext.schedule)?'closed-reference':!prior?'reference-not-after-publication':'interim-reference-only';
   return {id:p.id,publishedAt:p.publishedAt,role:e.role,ambiguous:e.ambiguous,targetValue:p.value,change:e.change,status,evaluationStage,
    referenceDate:!completed&&status==='interim-reference-only'?reference.date:null,
    referenceClose:!completed&&status==='interim-reference-only'?reference.close:null,
    distanceToTargetPoints:!completed&&status==='interim-reference-only'?p.value-reference.close:null,
    actualValue:status==='final-local'?e.actualValue:null,
    finalErrorPoints:status==='final-local'?e.error:null};
  });
  return {targetContext,referenceContext,comparison:revisionComparison(entries),id:g.id,institution:g.institution,groupId:g.groupId,target:g.target,precision:g.precision,scenario:g.scenario,evaluationStage,firstSuppliedId:g.firstSuppliedId,latestSuppliedId:g.latestSuppliedId,entries};
 });
 return {ticker,baseDate,checkpoints:observations.map(({date,close})=>({date,close})),candidates,excludedPublications:excluded,eligiblePublicationCount:records.length,forecastPath:null,sourceVerified:false,publicationVerified:false,calendarVerified:false,actualEvaluatedPairs:0,modelEligible:false};
}


// 22-9. Retrospective distance to published endpoints at an observed close.
// A later revision cannot be shown at an earlier checkpoint.
export function institutionDistanceHistory(candidate,observations,baseDate,calendar=boundedSessions){
 const end=targetSpan(candidate.target,candidate.precision).end;
 const entries=candidate.entries.map(e=>({...e,day:new Date(parseResearchInstant(e.publishedAt)).toISOString().slice(0,10)}));
 const rows=[];
 let next=0;
 for(const o of observations){
  if(o.date>=baseDate||o.date>=end)continue;
  while(next<entries.length&&entries[next].day<o.date)next++;
  if(!next)continue;
  const blocked=['closed','weekend'].includes(scheduledDay(o.date,calendar));
  const status=blocked?'closed':o.close===null?'missing':'observed';
  const distance=e=>({id:e.id,publishedAt:e.publishedAt,ambiguous:e.ambiguous,
   target:e.ambiguous?null:e.targetValue,gap:status==='observed'&&!e.ambiguous?e.targetValue-o.close:null});
  const first=distance(entries[0]),latest=next===1?null:distance(entries[next-1]);
  rows.push({date:o.date,close:status==='observed'?o.close:null,status,first,latest,
   reduction:first.gap!==null&&latest&&latest.gap!==null?Math.abs(first.gap)-Math.abs(latest.gap):null});
 }
 return rows;
}
