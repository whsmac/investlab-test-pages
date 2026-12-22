// D5/D6: local supplied statements, not independently verified forecasts or empirical performance.
import {readInstitutionPacket,afterInstitutionTarget,premiseWording} from './phase2-institution-outlook.mjs';
import {parseResearchInstant} from './phase2-common-contracts.mjs';
import {RESEARCH_START,splitEventRows} from './phase2-event-discovery.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const instant=parseResearchInstant;
const key=r=>JSON.stringify([r.groupId,r.institution,r.ticker,r.target,r.precision,r.scenario,r.unit,r.unit==='return_pct'?r.baseDate:null,r.unit==='return_pct'?r.baseValue:null]);
const numeric=r=>r.unit!=='qualitative';
import {boundedSessions,scheduledDay} from './phase2-bounded-sessions.mjs';
const closedSession=date=>['weekend','closed'].includes(scheduledDay(date,boundedSessions));
export function buildInstitutionHistory(records,{asOf,ticker,unit='index_points',target='',since=null,observations=[],calendar=null}={}){
 const cutoff=instant(asOf),lower=since===null?null:instant(since);
 req(cutoff!==null&&(since===null||lower!==null&&lower<=cutoff)&&['NDX','SPX'].includes(ticker)&&['index_points','return_pct','qualitative'].includes(unit)&&typeof target==='string','비교 기준 오류');
 const rows=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records},{consent:true});
 splitEventRows(observations);
 // Date-only close is not known intraday. Conservatively use only dates strictly before UTC cutoff date.
 const cutoffDay=new Date(cutoff).toISOString().slice(0,10);
 const actual=new Map(observations.filter(r=>r.date<cutoffDay&&Number.isFinite(r.close)).map(r=>[r.date,r.close]));
 const eligible=rows.filter(r=>r.ticker===ticker&&r.unit===unit&&(!target||r.target===target)&&instant(r.publishedAt)<=cutoff);
 const groups=new Map();
 for(const r of eligible){const k=key(r);if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const histories=[];
 for(const [id,list] of groups){
  list.sort((a,b)=>instant(a.publishedAt)-instant(b.publishedAt)||a.id.localeCompare(b.id));
  const slots=[];
  for(const r of list){const t=instant(r.publishedAt);if(slots.at(-1)?.timestamp===t)slots.at(-1).records.push(r);else slots.push({timestamp:t,records:[r]});}
  // A publication range hides older records only from display, never re-labels the first supplied record.
  if(lower!==null&&!slots.some(s=>s.timestamp>=lower))continue;
  const first=slots[0],last=slots.at(-1),sample=list[0],knownBaseline=unit!=='return_pct'||sample.baseDate!==null&&!['weekend','closed'].includes(scheduledDay(sample.baseDate,calendar))&&actual.has(sample.baseDate)&&Math.abs(actual.get(sample.baseDate)-sample.baseValue)<=1e-8*Math.max(1,sample.baseValue);
  const entries=slots.flatMap((s,i)=>s.records.map(r=>{
   const prev=slots[i-1],p=prev?.records[0],priorDay=p?new Date(prev.timestamp).toISOString().slice(0,10):null,delta=numeric(r)&&s.records.length===1&&prev?.records.length===1&&!afterInstitutionTarget(r)&&!afterInstitutionTarget(p)&&(unit!=='return_pct'||r.baseDate!==null&&r.baseDate<priorDay)?r.value-p.value:null;
   let outcomeStatus='target-precision-unresolved',actualValue=null,error=null;
   if(!numeric(r))outcomeStatus='qualitative';
   else if(r.precision==='day'){
    if(r.target>=cutoffDay)outcomeStatus='target-not-completed';
    else if(new Date(s.timestamp).toISOString().slice(0,10)>=r.target)outcomeStatus='not-prior-day-publication';
    else if(s.records.length!==1)outcomeStatus='ambiguous-publication';
    else if(['closed','weekend'].includes(scheduledDay(r.target,calendar)))outcomeStatus=actual.has(r.target)?'closed-date-conflict':'closed-target';
    else if(!actual.has(r.target))outcomeStatus='target-close-missing';
    else if(!knownBaseline||unit==='return_pct'&&r.baseDate>=new Date(s.timestamp).toISOString().slice(0,10))outcomeStatus='baseline-unconfirmed';
    else {actualValue=unit==='index_points'?actual.get(r.target):100*(actual.get(r.target)/r.baseValue-1);error=r.value-actualValue;outcomeStatus='local-comparison-only';}
   }
   return {record:r,role:i===0?'first-supplied':i===slots.length-1?'latest-supplied':'revision',ambiguous:s.records.length!==1,change:delta,changeUnit:unit==='return_pct'?'percentage-points':unit==='index_points'?'points':null,outcomeStatus,actualValue,error,visible:lower===null||s.timestamp>=lower};
  }));
  histories.push({id,groupId:sample.groupId,institution:sample.institution,target:sample.target,precision:sample.precision,scenario:sample.scenario,unit,firstSuppliedId:first.records.length===1?first.records[0].id:null,latestSuppliedId:last.records.length===1?last.records[0].id:null,entries,forecastPath:null,sourceVerified:false,modelEligible:false});
 }
 histories.sort((a,b)=>instant(b.entries.at(-1).record.publishedAt)-instant(a.entries.at(-1).record.publishedAt)||a.id.localeCompare(b.id));
 return {histories,...(calendar?{calendar}:{}),suppliedGroupCount:new Set(histories.map(h=>h.groupId)).size,verifiedGroupCount:0,sourceVerified:false,performanceVerified:false,forecastPath:null,modelEligible:false};
}

// Descriptive local error by calendar days remaining to the exact target.
// One latest supplied statement per group/department/scenario/target/band; never
// substitute an older statement when the latest is ambiguous or lacks an outcome.
export function summarizeInstitutionHorizonErrors(history){
 const bands=[{id:'1-30',lo:1,hi:30},{id:'31-90',lo:31,hi:90},{id:'91-180',lo:91,hi:180},{id:'181+',lo:181,hi:Infinity}];
 const groups=new Map();
 for(const h of history.histories){
  if(h.unit!=='index_points'||h.precision!=='day')continue;
  const k=JSON.stringify([h.groupId,h.institution,h.scenario]),g=groups.get(k)??{groupId:h.groupId,institution:h.institution,scenario:h.scenario,bands:bands.map(b=>({id:b.id,rows:[]}))};
  for(const [i,b] of bands.entries()){
   // Publication day is UTC, including input timestamps with offsets.
   const candidates=h.entries.filter(e=>e.visible).map(e=>({e,days:(Date.parse(h.target+'T00:00:00Z')-Date.parse(new Date(instant(e.record.publishedAt)).toISOString().slice(0,10)+'T00:00:00Z'))/86400000}));
   const matching=candidates.filter(c=>c.days>=b.lo&&c.days<=b.hi).sort((a,b)=>instant(b.e.record.publishedAt)-instant(a.e.record.publishedAt));
   if(!matching.length)continue;
   const {e,days}=matching[0],ambiguous=matching.filter(c=>instant(c.e.record.publishedAt)===instant(e.record.publishedAt)).length!==1;
   const errorPct=!ambiguous&&e.outcomeStatus==='local-comparison-only'&&e.actualValue>0?100*((e.record.value-e.actualValue)/e.actualValue):null;
   g.bands[i].rows.push({target:h.target,...(e.record.scenarioCondition!=null?{scenarioCondition:e.record.scenarioCondition}:{}),recordId:ambiguous?null:e.record.id,days,status:ambiguous?'ambiguous-publication':Number.isFinite(errorPct)?'local-comparison-only':e.outcomeStatus,errorPct:Number.isFinite(errorPct)?errorPct:null});
  }
  groups.set(k,g);
 }
 return {groups:[...groups.values()].map(g=>{
  const mean=vs=>vs.length?vs.reduce((a,v)=>a+v/vs.length,0):null;
  const bands=g.bands.map(b=>{const values=b.rows.filter(r=>r.errorPct!==null).map(r=>r.errorPct);return {...b,candidates:b.rows.length,n:values.length,meanAbsoluteErrorPct:mean(values.map(Math.abs)),meanSignedErrorPct:mean(values)};});
  const commonBandPairs=[];
  for(let i=0;i<bands.length;i++)for(let j=i+1;j<bands.length;j++){
   const a=bands[i],b=bands[j],left=new Map(a.rows.map(r=>[r.target,r])),right=new Map(b.rows.map(r=>[r.target,r]));
   const targets=[...new Set([...left.keys(),...right.keys()])].sort();
   const rows=targets.map(target=>{const x=left.get(target),y=right.get(target),valid=Number.isFinite(x?.errorPct)&&Number.isFinite(y?.errorPct);
    const paired=valid;
    return {target,paired,...(paired?{wording:premiseWording([x,y])}:{}),leftStatus:x?.status??'missing-band',rightStatus:y?.status??'missing-band',leftId:x?.recordId??null,rightId:y?.recordId??null,leftErrorPct:paired?x.errorPct:null,rightErrorPct:paired?y.errorPct:null};});
   const pairs=rows.filter(r=>r.paired);
   commonBandPairs.push({leftBand:a.id,rightBand:b.id,candidates:rows.length,n:pairs.length,leftMaePct:mean(pairs.map(r=>Math.abs(r.leftErrorPct))),rightMaePct:mean(pairs.map(r=>Math.abs(r.rightErrorPct))),rows});
  }
  return {...g,bands,commonBandPairs};
 }),independentlyVerified:false,actualEvaluatedPairs:0,generalizationVerified:false,rankingAllowed:false,modelEligible:false};
}

// Matched descriptive comparison: one pair per exact target, not a count of
// all revisions. First supplied and last strictly pre-target-day statements
// are selected before looking at the observed result.
// One endpoint pair remains one sample regardless of revision frequency.
function revisionTrail(pre,row){
 let prior=null;
 return pre.map((e,i)=>{
  const {id,publishedAt,value}=e.record;
  const error=Math.abs(100*((value-row.observedClose)/row.observedClose));
  const valid=!e.ambiguous&&e.outcomeStatus==='local-comparison-only'&&
   e.actualValue===row.observedClose&&Number.isFinite(error);
  const step={id,publishedAt,value,visible:e.visible,ambiguous:e.ambiguous,
   absoluteErrorPct:valid?error:null,
   fromFirstPP:valid&&i?Math.abs(row.firstErrorPct)-error:null,
   fromPriorPP:valid&&prior?prior.absoluteErrorPct-error:null,
   priorVisible:prior?.visible??null,
   hoursSincePrior:valid&&prior?(instant(publishedAt)-instant(prior.publishedAt))/3600000:null,
   direction:valid&&prior?(value>prior.value?'up':value<prior.value?'down':'flat'):null};
  prior=valid?step:null;
  return step;
 }).filter(step=>step.visible);
}
// Adjacent changes are descriptive only. Never count a revised target
// twice, bridge an ambiguous release, or import a hidden predecessor.
function visibleRevisionChanges(steps){
 const counts={improved:0,worsened:0,tied:0,unpaired:0};
 let minimum=Infinity,usable=0;
 const epsilon=1e-10;
 for(const [i,step] of steps.entries()){
  if(i){
   const delta=step.fromPriorPP;
   if(!step.priorVisible||delta===null)counts.unpaired++;
   else if(Math.abs(delta)<=epsilon)counts.tied++;
   else if(delta>0)counts.improved++;
   else counts.worsened++;
  }
  if(step.absoluteErrorPct===null)continue;
  usable++;
  minimum=Math.min(minimum,step.absoluteErrorPct);
 }
 const ties=steps.filter(x=>x.absoluteErrorPct!==null&&x.absoluteErrorPct-minimum<=epsilon);
 const last=steps.at(-1);
 const gap=usable>=2&&last.absoluteErrorPct!==null?last.absoluteErrorPct-minimum:null;
 return {...counts,usable,firstBestAt:gap===null?null:ties[0].publishedAt,
  bestCount:gap===null?null:ties.length,lastGapPP:gap===null?null:Math.abs(gap)<=epsilon?0:gap};
}

export function summarizeInstitutionRevisionErrors(history,{includeTrail=false}={}){
 const groups=new Map(),utcDay=t=>new Date(instant(t)).toISOString().slice(0,10);
 const mean=vs=>vs.length?vs.reduce((sum,v)=>sum+v/vs.length,0):null;
 for(const h of history.histories){
  if(h.unit!=='index_points'||h.precision!=='day')continue;
  const k=JSON.stringify([h.groupId,h.institution,h.scenario]),g=groups.get(k)??{groupId:h.groupId,institution:h.institution,scenario:h.scenario,rows:[]};
  const pre=h.entries.filter(e=>utcDay(e.record.publishedAt)<h.target).sort((a,b)=>instant(a.record.publishedAt)-instant(b.record.publishedAt));
  const row={target:h.target,postTargetCount:h.entries.length-pre.length,firstId:null,revisionId:null,status:'no-prior-publication',firstErrorPct:null,revisionErrorPct:null,improvementPctPoints:null,change:null};
  if(pre.length){
   const first=pre[0],last=pre.at(-1),f=first.record,l=last.record;
   row.firstId=first.ambiguous?null:f.id;row.revisionId=last.ambiguous||instant(f.publishedAt)===instant(l.publishedAt)?null:l.id;
   if(first.ambiguous||last.ambiguous)row.status='ambiguous-publication';
   else if(f.id===l.id)row.status='no-prior-revision';
   else if(!last.visible)row.status='revision-outside-range';
   else if(first.outcomeStatus!=='local-comparison-only'||last.outcomeStatus!=='local-comparison-only')row.status=first.outcomeStatus!=='local-comparison-only'?first.outcomeStatus:last.outcomeStatus;
   else if(first.actualValue!==last.actualValue||!(first.actualValue>0))row.status='outcome-unconfirmed';
   else{
    const x=100*((f.value-first.actualValue)/first.actualValue),y=100*((l.value-first.actualValue)/first.actualValue),improvement=Math.abs(x)-Math.abs(y);
    if(![x,y,improvement].every(Number.isFinite))row.status='nonfinite-error';
    else Object.assign(row,{status:'paired-local',firstPublishedAt:f.publishedAt,revisionPublishedAt:l.publishedAt,firstValue:f.value,revisionValue:l.value,observedClose:first.actualValue,firstErrorPct:x,revisionErrorPct:y,improvementPctPoints:improvement,change:Math.abs(improvement)<=1e-10?'unchanged':improvement>0?'improved':'worsened'});
   }
  }
  if(row.status==='paired-local')row.wording=premiseWording(pre.map(e=>e.record));
  if(includeTrail&&row.status==='paired-local'){
   row.steps=revisionTrail(pre,row);
   row.trailSummary=visibleRevisionChanges(row.steps);
  }
  g.rows.push(row);groups.set(k,g);
 }
 return {groups:[...groups.values()].map(g=>{
  const pairs=g.rows.filter(r=>r.status==='paired-local');
  return {...g,candidates:g.rows.length,n:pairs.length,firstMaePct:mean(pairs.map(r=>Math.abs(r.firstErrorPct))),revisionMaePct:mean(pairs.map(r=>Math.abs(r.revisionErrorPct))),meanImprovementPctPoints:mean(pairs.map(r=>r.improvementPctPoints)),improved:pairs.filter(r=>r.change==='improved').length,worsened:pairs.filter(r=>r.change==='worsened').length,unchanged:pairs.filter(r=>r.change==='unchanged').length};
 }),independentlyVerified:false,actualEvaluatedPairs:0,advanceCrashPredictionVerified:false,rankingAllowed:false,modelEligible:false};
}

// Same paired target sample, with a common local reference close strictly
// before the first supplied publication. This is not the institution's
// declared baseline or proof of point-in-time availability.
export function summarizeInstitutionRevisionDirections(history,observations){
 splitEventRows(observations);
 return directionsFromPairs(summarizeInstitutionRevisionErrors(history),observations);
}
function directionsFromPairs(paired,observations){
 const directions=['up','down','flat'];
 const direction=(value,base)=>value>base?'up':value<base?'down':'flat';
 const groups=paired.groups.map(g=>{
  const rows=g.rows.map(p=>{
   const r={target:p.target,firstId:p.firstId,revisionId:p.revisionId,status:p.status,baseDate:null,baseClose:null,actualDirection:null,firstDirection:null,revisionDirection:null,firstHit:null,revisionHit:null};
   if(p.status!=='paired-local')return r;
   const day=new Date(instant(p.firstPublishedAt)).toISOString().slice(0,10);
   // Do not skip an explicitly missing latest prior row. Never use the
   // same UTC day, extrapolate, or replace a distant missing baseline.
   let lo=0,hi=observations.length;
   while(lo<hi){const mid=(lo+hi)>>1;if(observations[mid].date<day)lo=mid+1;else hi=mid;}
   const base=observations[lo-1];
   if(!base){r.status='direction-base-missing';return r;}
   r.baseDate=base.date;
   if(closedSession(base.date)){r.status='direction-base-closed';return r;}
   if(base.close===null){r.status='direction-base-gap';return r;}
   if((Date.parse(day)-Date.parse(base.date))/86400000>7){r.status='direction-base-stale';return r;}
   r.baseClose=base.close;
   const actual=direction(p.observedClose,base.close),first=direction(p.firstValue,base.close),revision=direction(p.revisionValue,base.close);
   return {...r,status:'paired-direction-local',actualDirection:actual,firstDirection:first,revisionDirection:revision,firstHit:first===actual,revisionHit:revision===actual};
  });
  const valid=rows.filter(r=>r.status==='paired-direction-local'),n=valid.length,firstHits=valid.filter(r=>r.firstHit).length,revisionHits=valid.filter(r=>r.revisionHit).length;
  return {groupId:g.groupId,institution:g.institution,scenario:g.scenario,candidates:rows.length,errorPairedCount:g.n,n,firstHits,revisionHits,firstHitRate:n?firstHits/n:null,revisionHitRate:n?revisionHits/n:null,byActualDirection:directions.map(d=>{const sample=valid.filter(r=>r.actualDirection===d);return {direction:d,n:sample.length,firstHits:sample.filter(r=>r.firstHit).length,revisionHits:sample.filter(r=>r.revisionHit).length};}),rows};
 });
 return {groups,baselineRule:'latest-supplied-prior-utc-day-max-7-calendar-days',independentlyVerified:false,calendarVerified:false,historicalAvailabilityVerified:false,actualEvaluatedPairs:0,rankingAllowed:false,modelEligible:false};
}

function publicationWindows(runs,cutoffDay){
 const days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
 // The two sides are separate. A revision may follow one fall and precede another.
 // Count only returns with both closes strictly inside the same side of publication.
 const starts=[],ends=[];
 for(const run of runs)for(let i=1;i<run.length;i++){
  starts.push(run[i-1].date);ends.push(run[i].date);
 }
 function lower(xs,d){
  let a=0,b=xs.length;
  while(a<b){const mid=(a+b)>>1;if(xs[mid]<d)a=mid+1;else b=mid;}
  return a;
 }
 function span(from,to){
  return Math.max(0,lower(ends,shift(to,1))-lower(starts,from));
 }
 function shift(d,n){return new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10);}
 function observationWindow(pub,target){
  const end=[target,shift(cutoffDay,-1),shift(pub,30)].sort()[0];
  return {end:end>pub?end:null,elapsed:Math.max(0,days(end,pub)),
   priorIntervals:span(shift(pub,-30),shift(pub,-1)),nextIntervals:end>pub?span(shift(pub,1),end):0,
   targetLimited:target<shift(pub,30),pending:cutoffDay<=[target,shift(pub,30)].sort()[0]};
 }
 return observationWindow;
}

// Retrospective temporal association, not verified warning skill.
// Each visible prior-target downward revision is a separate research candidate;
// an observed decline can be associated with several revisions, not several events.
// A conflicting close splits the observation run. Removing the row would
// invent a return between the two surrounding sessions.
function eventSessions(history,observations,cutoffDay){
 splitEventRows(observations);
 const rows=[];
 let closedCloseCount=0;
 for(const row of observations){
  if(row.date>=cutoffDay||row.date<RESEARCH_START)continue;
  if(history.calendar&&row.close!==null&&['closed','weekend'].includes(scheduledDay(row.date,history.calendar))){
   rows.push({date:row.date,close:null});
   closedCloseCount++;
  }else rows.push(row);
 }
 const runs=splitEventRows(rows);
 return {runs,closedCloseCount,observedCloseCount:runs.reduce((n,run)=>n+run.length,0)};
}

export function reviewInstitutionDropTiming(history,observations,{asOf,threshold=5}={}){
 const cutoff=instant(asOf),utcDay=t=>new Date(instant(t)).toISOString().slice(0,10),days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
 req(cutoff!==null&&[3,5].includes(threshold),'급락 비교 기준 오류');
 const cutoffDay=utcDay(asOf),{runs}=eventSessions(history,observations,cutoffDay),events=[];
 for(const run of runs)for(let i=1;i<run.length;i++){
  const prev=run[i-1],cur=run[i],returnPct=100*(cur.close/prev.close-1);
  if(Number.isFinite(returnPct)&&returnPct<=-threshold+1e-10)events.push({date:cur.date,baseDate:prev.date,returnPct});
 }
 const observationWindow=publicationWindows(runs,cutoffDay);
 const groups=new Map();
 for(const h of history.histories){
  if(h.unit!=='index_points'||h.precision!=='day')continue;
  const k=JSON.stringify([h.groupId,h.institution,h.scenario]),g=groups.get(k)??{groupId:h.groupId,institution:h.institution,scenario:h.scenario,rows:[],unresolvedChanges:0};
  for(const e of h.entries){
   const publication=utcDay(e.record.publishedAt);
   if(!e.visible||instant(e.record.publishedAt)>cutoff||publication>=h.target||e.role==='first-supplied')continue;
   if(e.ambiguous||!Number.isFinite(e.change)){g.unresolvedChanges++;continue;}
   if(e.change>=0)continue;
   const prior=events.filter(x=>days(publication,x.date)>0&&days(publication,x.baseDate)<=30).at(-1)??null;
   const overlap=events.find(x=>x.date>=publication&&x.baseDate<=publication&&x.date<=h.target&&days(x.date,publication)<=30)??null;
   const next=events.find(x=>x.baseDate>publication&&x.date<=h.target&&days(x.date,publication)<=30)??null;
   const row={window:observationWindow(publication,h.target),bothSides:Boolean(prior&&next),target:h.target,recordId:e.record.id,publishedAt:e.record.publishedAt,changePoints:e.change,prior,overlap,next,status:prior?'after-observed-drop':overlap?'interval-order-unconfirmed':next?'before-observed-drop':'no-linked-drop-in-input',leadCalendarDays:!prior&&!overlap&&next?days(next.date,publication):null,lagCalendarDays:prior?days(publication,prior.date):null};
   g.rows.push(row);
  }
  groups.set(k,g);
 }
 return {threshold,windowCalendarDays:30,observedDropCount:events.length,groups:[...groups.values()].map(g=>({...g,candidates:g.rows.length,before:g.rows.filter(r=>r.status==='before-observed-drop').length,after:g.rows.filter(r=>r.status==='after-observed-drop').length,uncertain:g.rows.filter(r=>r.status==='interval-order-unconfirmed').length,unlinked:g.rows.filter(r=>r.status==='no-linked-drop-in-input').length,uniqueLinkedDropDates:[...new Set(g.rows.flatMap(r=>[r.prior?.date,r.overlap?.date,r.next?.date].filter(Boolean)))].sort()})),calendarVerified:false,coverageVerified:false,historicalAvailabilityVerified:false,independentlyVerified:false,actualEvaluatedWarnings:0,warningHitRate:null,falseAlarmRate:null,advanceCrashPredictionVerified:false,modelEligible:false};
}

// Consolidate the same local calculations used in detail panels. Denominators
// are deliberately separate: horizon targets may recur across bands, and drop
// timing counts revisions, not independently verified warnings.
// Compare error and direction on precisely the same targets within a department and scenario.
function jointRevisionOutcomes(revision,direction){
 const id=r=>JSON.stringify([r.target,r.firstId,r.revisionId]);
 const matched=new Map(direction.rows.filter(r=>r.status==='paired-direction-local').map(r=>[id(r),r]));
 const cells=['smaller','equal','larger'].map(error=>({error,gained:0,lost:0,bothHit:0,bothMiss:0}));
 const rows=[];
 for(const p of revision.rows){
  const d=matched.get(id(p));
  if(!d||p.status!=='paired-local')continue;
  const before=Math.abs(p.firstValue-p.observedClose),after=Math.abs(p.revisionValue-p.observedClose);
  const cell=cells[after<before?0:after===before?1:2];
  const outcome=d.firstHit?(d.revisionHit?'bothHit':'lost'):(d.revisionHit?'gained':'bothMiss');
  cell[outcome]++;
  rows.push({target:p.target,firstId:p.firstId,revisionId:p.revisionId,error:cell.error,outcome});
 }
 return {n:rows.length,missingDirection:revision.n-rows.length,cells,rows};
}

export function buildInstitutionPerformanceSummary(history,observations,{asOf}={}){
 const horizon=summarizeInstitutionHorizonErrors(history),revision=summarizeInstitutionRevisionErrors(history,{includeTrail:true}),direction=directionsFromPairs(revision,observations),drops=[3,5].map(threshold=>reviewInstitutionDropTiming(history,observations,{asOf,threshold}));
 const key=g=>JSON.stringify([g.groupId,g.institution,g.scenario]),index=result=>new Map(result.groups.map(g=>[key(g),g]));
 const revisions=index(revision),directions=index(direction),dropIndexes=drops.map(index);
 const countStatus=n=>n===0?'no-pairs':n<50?'limited-pairs':'count-reference-met-unverified';
 const groups=horizon.groups.map(g=>{
  const k=key(g),r=revisions.get(k),d=directions.get(k);
  return {groupId:g.groupId,institution:g.institution,scenario:g.scenario,exactTargetCount:r.candidates,joint:jointRevisionOutcomes(r,d),
   horizonBands:g.bands.map(b=>({id:b.id,candidates:b.candidates,n:b.n,meanAbsoluteErrorPct:b.meanAbsoluteErrorPct,sampleStatus:countStatus(b.n)})),
   revision:{n:r.n,candidates:r.candidates,firstMaePct:r.firstMaePct,revisionMaePct:r.revisionMaePct,meanImprovementPctPoints:r.meanImprovementPctPoints,sampleStatus:countStatus(r.n)},
   direction:{n:d.n,errorPairedCount:d.errorPairedCount,firstHits:d.firstHits,revisionHits:d.revisionHits,firstHitRate:d.firstHitRate,revisionHitRate:d.revisionHitRate,sampleStatus:countStatus(d.n)},
   dropTiming:drops.map((result,i)=>{const x=dropIndexes[i].get(k);return {threshold:result.threshold,candidates:x.candidates,before:x.before,after:x.after,uncertain:x.uncertain,unlinked:x.unlinked,unresolvedChanges:x.unresolvedChanges,uniqueLinkedDropCount:x.uniqueLinkedDropDates.length};}),
   independentlyVerifiedPairs:0,independentlyVerifiedWarnings:0,rankingAllowed:false};
 }).sort((a,b)=>key(a).localeCompare(key(b)));
 return {groups,horizon,revision,direction,drops,referenceSampleCount:50,referenceIsStatisticalSufficiency:false,independentSamplesVerified:false,sourceVerified:false,calendarVerified:false,coverageVerified:false,historicalAvailabilityVerified:false,actualEvaluatedPairs:0,actualEvaluatedWarnings:0,rankingAllowed:false,modelEligible:false};
}

// External analysts stay in a separate, explicit local packet. Their source
// identity and publication time are supplied claims, not verified facts.
export function readExternalAnalystPacket(raw,{consent=false}={}){
 const exact=(o,ks)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===ks.length&&ks.every(k=>Object.hasOwn(o,k));
 const text=v=>typeof v==='string'&&v.length>0&&v.length<=160&&v.trim()===v;
 req(consent===true&&exact(raw,['format','selection','records'])&&raw.format==='INVESTLAB_EXTERNAL_ANALYST_LOCAL_V1','외부 분석가 자료 이용 확인 및 형식 필요');
 const p=raw.selection;
 req(exact(p,['institutionGroupId','institution','analystId','analyst','scenario'])&&Object.values(p).every(text),'비교 대상 지정 필요');
 req(Array.isArray(raw.records)&&raw.records.length<=1000,'외부 분석가 자료 범위 오류');
 const fields=['id','analystId','analyst','platform','ticker','publishedAt','target','precision','scenario','unit','value','baseDate','baseValue','sourceUrl','sourceTitle'];
 const mapped=raw.records.map(x=>{
  req(exact(x,fields)&&text(x.analystId)&&text(x.analyst)&&['youtube','x','other'].includes(x.platform),'외부 분석가 식별 오류');
  const {analystId,analyst,platform,...rest}=x;
  return {...rest,groupId:analystId,institution:analyst};
 });
 const validated=readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:mapped},{consent:true});
 return {selection:{...p},records:validated.map((v,i)=>({...v,platform:raw.records[i].platform}))};
}
export function compareExternalAnalystForecasts(institutions,raw,observations,{consent=false,asOf,ticker,target='',since=null}={}){
 const cutoff=instant(asOf),lower=since===null?null:instant(since),utcDay=t=>new Date(instant(t)).toISOString().slice(0,10);
 req(cutoff!==null&&(since===null||lower!==null&&lower<=cutoff)&&['NDX','SPX'].includes(ticker)&&typeof target==='string','외부 비교 조건 오류');
 splitEventRows(observations);
 const packet=readExternalAnalystPacket(raw,{consent}),p=packet.selection,cutoffDay=utcDay(asOf);
 const scoped=(rows,id,name)=>rows.filter(x=>x.groupId===id&&x.institution===name&&x.ticker===ticker&&x.scenario===p.scenario&&(!target||x.target===target)&&instant(x.publishedAt)<=cutoff);
 const left=scoped(readInstitutionPacket({format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:institutions},{consent}),p.institutionGroupId,p.institution);
 const right=scoped(packet.records,p.analystId,p.analyst);
 const valid=x=>x.precision==='day'&&x.unit==='index_points';
 const excluded={institution:left.filter(x=>!valid(x)).length,analyst:right.filter(x=>!valid(x)).length};
 const a=left.filter(valid),b=right.filter(valid),targets=[...new Set([...a,...b].map(x=>x.target))].sort();
 const actual=new Map(observations.filter(x=>x.date<cutoffDay&&x.close!==null).map(x=>[x.date,x.close]));
 const rows=[];
 for(const date of targets){
  const row={target:date,status:'no-common-publication-day',publicationDay:null,institutionId:null,analystId:null,institutionErrorPct:null,analystErrorPct:null,institutionHit:null,analystHit:null,baseDate:null};
  rows.push(row);
  const scopedDay=x=>x.target===date&&utcDay(x.publishedAt)<date&&(lower===null||instant(x.publishedAt)>=lower);
  const aa=a.filter(scopedDay),bb=b.filter(scopedDay),ad=new Set(aa.map(x=>utcDay(x.publishedAt)));
  const common=[...new Set(bb.map(x=>utcDay(x.publishedAt)).filter(d=>ad.has(d)))].sort();
  if(!common.length)continue;
  // Fix earliest common day before examining the outcome; no fallback.
  const day=common[0],choose=xs=>xs.filter(x=>utcDay(x.publishedAt)===day).sort((x,y)=>instant(y.publishedAt)-instant(x.publishedAt));
  const ia=choose(aa),ib=choose(bb),f=ia[0],g=ib[0];
  row.publicationDay=day;
  if(ia.filter(x=>instant(x.publishedAt)===instant(f.publishedAt)).length!==1||ib.filter(x=>instant(x.publishedAt)===instant(g.publishedAt)).length!==1){row.status='ambiguous-publication';continue;}
  Object.assign(row,{institutionId:f.id,analystId:g.id,institutionPublishedAt:f.publishedAt,analystPublishedAt:g.publishedAt,institutionValue:f.value,analystValue:g.value,institutionSource:f.sourceUrl,institutionTitle:f.sourceTitle,analystSource:g.sourceUrl,platform:g.platform});
  if(date>=cutoffDay){row.status='target-not-completed';continue;}
  if(closedSession(date)){row.status=actual.has(date)?'closed-date-conflict':'closed-target';continue;}
  if(!actual.has(date)){row.status='target-close-missing';continue;}
  const close=actual.get(date),x=100*(f.value-close)/close,y=100*(g.value-close)/close;
  if(!Number.isFinite(x)||!Number.isFinite(y)){row.status='nonfinite-error';continue;}
  Object.assign(row,{status:'paired-local',observedClose:close,institutionErrorPct:x,analystErrorPct:y});
  const base=observations.filter(o=>o.date<day).at(-1);
  if(base&&closedSession(base.date))row.directionStatus='direction-base-closed';
  else if(base&&base.close!==null&&(Date.parse(day)-Date.parse(base.date))/86400000<=7){
   const sign=v=>Math.sign(v-base.close);
   Object.assign(row,{baseDate:base.date,baseClose:base.close,institutionHit:sign(f.value)===sign(close),analystHit:sign(g.value)===sign(close)});
  }
 }
 const paired=rows.filter(x=>x.status==='paired-local'),direction=paired.filter(x=>x.institutionHit!==null),mean=xs=>xs.length?xs.reduce((a,v)=>a+v/xs.length,0):null;
 const errorWins={institution:0,analyst:0,tie:0};
 const directionHits={institutionOnly:0,analystOnly:0,both:0,neither:0};
 for(const row of paired){
  const delta=Math.abs(row.institutionErrorPct)-Math.abs(row.analystErrorPct);
  row.absoluteErrorGap=delta;
  errorWins[Math.abs(delta)<1e-10?'tie':delta<0?'institution':'analyst']++;
 }
 for(const row of direction)directionHits[row.institutionHit?(row.analystHit?'both':'institutionOnly'):(row.analystHit?'analystOnly':'neither')]++;
 const byTarget=new Map(rows.map(r=>[r.target,r]));
 const reviewRecords=b.filter(c=>lower===null||instant(c.publishedAt)>=lower).map(c=>{
  const row=byTarget.get(c.target);
  const selected=row.analystId===c.id;
  const pairedClaim=selected&&row.status==='paired-local';
  return {
   claim:{id:c.id,platform:c.platform,publishedAt:c.publishedAt,target:c.target,value:c.value,unit:c.unit},
   evidence:{title:c.sourceTitle,url:c.sourceUrl},
   verification:{status:utcDay(c.publishedAt)>=c.target?'not-before-target':selected||row.analystId===null?row.status:'not-selected',selected,sourceVerified:false,availabilityVerified:false},
   institution:selected?{id:row.institutionId,title:row.institutionTitle,url:row.institutionSource,publishedAt:row.institutionPublishedAt,value:row.institutionValue}:null,
   outcome:pairedClaim?{close:row.observedClose,baseDate:row.baseDate,baseClose:row.baseClose??null,analystErrorPct:row.analystErrorPct,institutionErrorPct:row.institutionErrorPct,analystHit:row.analystHit,institutionHit:row.institutionHit,absoluteErrorGap:row.absoluteErrorGap}:null
  };
 });
 const localReview={format:'INVESTLAB_EXTERNAL_PAIR_REVIEW_V1',visibility:'private-local-only',ticker,asOf,since,target,selection:p,records:reviewRecords,independentlyVerified:false,modelEligible:false,rankingAllowed:false};
 return {localReview,errorWins,directionHits,selection:p,candidates:rows.length,n:paired.length,directionN:direction.length,institutionMaePct:mean(paired.map(x=>Math.abs(x.institutionErrorPct))),analystMaePct:mean(paired.map(x=>Math.abs(x.analystErrorPct))),institutionDirectionRate:mean(direction.map(x=>Number(x.institutionHit))),analystDirectionRate:mean(direction.map(x=>Number(x.analystHit))),excluded,rows,independentlyVerified:false,actualEvaluatedPairs:0,publicationTimeEquivalenceVerified:false,rankingAllowed:false,modelEligible:false};
}

// Manual entries are append-only local statements, not corrections of a
// previously recorded original. Re-import the exported packet after reload.
export function appendExternalAnalystStatement(raw,selection,statement,{consent=false}={}){
 req(consent===true,'외부 분석가 자료 이용 확인 필요');
 if(raw!==null)readExternalAnalystPacket(raw,{consent});
 const prior=raw===null?[]:raw.records;
 const fields=['platform','ticker','publishedAt','target','value','sourceUrl','sourceTitle'];
 req(statement&&Object.keys(statement).length===fields.length&&fields.every(k=>Object.hasOwn(statement,k)),'직접 등록 형식 오류');
 req(selection&&typeof selection==='object','비교 대상 지정 필요');
 const ids=new Set(prior.map(x=>x.id));let n=prior.length+1;while(ids.has('local-'+n))n++;
 const row={id:'local-'+n,analystId:selection.analystId,analyst:selection.analyst,scenario:selection.scenario,...statement,precision:'day',unit:'index_points',baseDate:null,baseValue:null};
 const same=prior.filter(x=>x.analystId===row.analystId);
 req(same.every(x=>x.analyst===row.analyst),'분석가 ID와 이름 불일치');
 req(!same.some(x=>x.ticker===row.ticker&&x.scenario===row.scenario&&x.target===row.target&&x.precision===row.precision&&x.unit===row.unit&&instant(x.publishedAt)===instant(row.publishedAt)),'동일 발표 시각 기록 존재 · 덮어쓰기 금지');
 const next={format:'INVESTLAB_EXTERNAL_ANALYST_LOCAL_V1',selection:{...selection},records:[...prior.map(x=>({...x})),row]};
 readExternalAnalystPacket(next,{consent});
 return next;
}
export function listExternalAnalystStatements(raw,{consent=false}={}){
 const data=readExternalAnalystPacket(raw,{consent}),groups=new Map();
 for(const x of data.records){
  const k=JSON.stringify([x.groupId,x.institution,x.ticker,x.target,x.precision,x.scenario,x.unit,x.baseDate,x.baseValue]),g=groups.get(k)??[];g.push(x);groups.set(k,g);
 }
 return [...groups.values()].flatMap(g=>{
  g.sort((a,b)=>instant(a.publishedAt)-instant(b.publishedAt)||a.id.localeCompare(b.id));
  const first=instant(g[0].publishedAt);
  return g.map(x=>({...x,role:g.filter(y=>instant(y.publishedAt)===instant(x.publishedAt)).length!==1?'ambiguous':instant(x.publishedAt)===first?'first-supplied':'revision'}));
 }).sort((a,b)=>instant(b.publishedAt)-instant(a.publishedAt)||a.id.localeCompare(b.id));
}

// Inventory of locally supplied evidence, not a source-verification service.
// Rebuild history separately for each source type; IDs need not be globally
// unique across the two packets. No input can grant verification/model use.
export function reviewForecastEvidenceReadiness(institutions,externalRaw,observations,{consent=false,asOf,ticker,unit='index_points',target='',since=null}={}){
 req(consent===true,'자료 이용 확인 필요');
 const opts={asOf,ticker,unit,target,since,observations,calendar:boundedSessions};
 const institutionHistory=buildInstitutionHistory(institutions,opts);
 let externalHistory={histories:[]};
 if(externalRaw!==null){
  const packet=readExternalAnalystPacket(externalRaw,{consent});
  externalHistory=buildInstitutionHistory(packet.records.map(({platform,...record})=>record),opts);
 }
 const rows=[];
 for(const [sourceType,result] of [['institution',institutionHistory],['external-analyst',externalHistory]]){
  for(const h of result.histories)for(const e of h.entries){
   if(!e.visible)continue;
   const r=e.record,available=e.outcomeStatus==='local-comparison-only'&&Number.isFinite(e.actualValue)&&Number.isFinite(e.error);
   const blockers=['original-source-not-independently-verified','publication-availability-not-verified','usage-rights-not-independently-verified','empirical-contribution-not-verified'];
   if(e.ambiguous)blockers.push('ambiguous-publication');
   if(!available)blockers.push('outcome-comparison-unavailable');
   else blockers.push('outcome-source-not-independently-verified');
   rows.push({sourceType,id:r.id,groupId:r.groupId,name:r.institution,ticker:r.ticker,scenario:r.scenario,target:r.target,precision:r.precision,publishedAt:r.publishedAt,sourceTitle:r.sourceTitle,sourceUrl:r.sourceUrl,
    sourceStatus:'reference-supplied',publicationStatus:'timestamp-supplied',outcomeStatus:e.outcomeStatus,localOutcomeAvailable:available,ambiguous:e.ambiguous,originalVerified:false,publicationVerified:false,outcomeVerified:false,rightsVerified:false,contributionVerified:false,researchStatus:available?'local-outcome-review-only':'local-source-review-only',blockers,modelEligible:false});
  }
 }
 const groups=['institution','external-analyst'].map(sourceType=>{
  const r=rows.filter(x=>x.sourceType===sourceType);
  return {sourceType,records:r.length,localOutcomeRecords:r.filter(x=>x.localOutcomeAvailable).length,ambiguousRecords:r.filter(x=>x.ambiguous).length,verifiedOriginals:0,verifiedPublicationTimes:0,verifiedOutcomes:0,modelEligibleRecords:0};
 });
 return {groups,rows,modelEligible:false,verifiedModelInputs:0,independentlyVerified:false};
}

// Retrospective links to supplied price intervals, not verified events or advance warnings.
// Keep first supplied statements distinct from revisions and all price directions separate.
export function reviewInstitutionEventTiming(history,observations,{asOf,threshold=5}={}){
 const cutoff=instant(asOf);
 req(cutoff!==null&&[3,5].includes(threshold),'시장 이벤트 비교 기준 오류');
 const day=t=>new Date(t).toISOString().slice(0,10),cutoffDay=day(cutoff),days=(a,b)=>(Date.parse(a)-Date.parse(b))/86400000;
 const {runs}=eventSessions(history,observations,cutoffDay),events=[];
 for(const run of runs)for(let i=1;i<run.length;i++){
  const a=run[i-1],b=run[i],returnPct=100*(b.close/a.close-1);
  if(Number.isFinite(returnPct)&&Math.abs(returnPct)+1e-10>=threshold)events.push({baseDate:a.date,date:b.date,returnPct,direction:returnPct>0?'up':'down'});
 }
 const observationWindow=publicationWindows(runs,cutoffDay);
 const groups=new Map();
 for(const h of history.histories){
  if(h.unit!=='index_points'||h.precision!=='day')continue;
  const k=JSON.stringify([h.groupId,h.institution,h.scenario]),g=groups.get(k)??{groupId:h.groupId,institution:h.institution,scenario:h.scenario,rows:[],excluded:[]};
  for(const e of h.entries){
   const t=instant(e.record.publishedAt),publication=day(t);
   if(!e.visible||t>cutoff)continue;
   const row={recordId:e.record.id,target:h.target,publishedAt:e.record.publishedAt,value:e.record.value,sourceUrl:e.record.sourceUrl,role:e.role==='first-supplied'?'first-supplied':'revision',changePoints:e.change};
   if(publication>=h.target||e.ambiguous||row.role==='revision'&&!Number.isFinite(e.change)){g.excluded.push({...row,reason:publication>=h.target?'not-prior-day-publication':e.ambiguous?'ambiguous-publication':'revision-change-unconfirmed'});continue;}
   row.window=observationWindow(publication,h.target);
   row.revisionDirection=row.role==='first-supplied'?null:e.change>0?'up':e.change<0?'down':'unchanged';
   row.links=['up','down'].map(direction=>{
    const eligible=events.filter(x=>x.direction===direction&&x.date<=h.target);
    const prior=eligible.filter(x=>x.date<publication&&days(publication,x.baseDate)<=30).at(-1)??null;
    const overlap=eligible.find(x=>x.baseDate<=publication&&x.date>=publication&&days(x.date,publication)<=30)??null;
    const next=eligible.find(x=>x.baseDate>publication&&days(x.date,publication)<=30)??null;
    return {direction,prior,overlap,next,lagCalendarDays:prior?days(publication,prior.date):null,leadCalendarDays:next?days(next.date,publication):null};
   });
   g.rows.push(row);
  }
  groups.set(k,g);
 }
 return {threshold,windowCalendarDays:30,observedEventCount:events.length,groups:[...groups.values()].map(g=>({...g,firstCount:g.rows.filter(x=>x.role==='first-supplied').length,revisionCount:g.rows.filter(x=>x.role==='revision').length,uniqueLinkedEventCount:new Set(g.rows.flatMap(x=>x.links.flatMap(y=>[y.prior,y.overlap,y.next].filter(Boolean).map(z=>z.baseDate+'|'+z.date+'|'+z.direction)))).size})),calendarVerified:false,coverageVerified:false,publicationCoverageVerified:false,independentlyVerified:false,modelEligible:false,actualEvaluatedWarnings:0};
}

// Descriptive, symmetric supplied-observation windows. No publication-day close
// or event return interval is included in either side of the comparison.
export function reviewInstitutionEventPaths(history,observations,{asOf}={}){
 return eventPathsFromTiming(history,observations,asOf,[3,5].map(threshold=>reviewInstitutionEventTiming(history,observations,{asOf,threshold})));
}
function eventPathsFromTiming(history,observations,asOf,timing){
 const cutoff=instant(asOf);req(cutoff!==null,'시장 흐름 비교 기준 오류');
 const day=t=>new Date(t).toISOString().slice(0,10),cutoffDay=day(cutoff),gap=(a,b)=>(Date.parse(b)-Date.parse(a))/86400000;
 const {runs}=eventSessions(history,observations,cutoffDay),flat=[],byDate=new Map();
 for(const run of runs)run.forEach((row,i)=>{const x={row,run,i};flat.push(x);byDate.set(row.date,x);});
 const lower=(date,inclusive)=>{let lo=0,hi=flat.length;while(lo<hi){const m=(lo+hi)>>1;if(flat[m].row.date<date||inclusive&&flat[m].row.date===date)lo=m+1;else hi=m;}return lo;};
 const windows=[1,3,5,10,20];
 function metric(rows){
  const first=rows[0],last=rows.at(-1),returnPct=100*(last.close/first.close-1);
  if(!Number.isFinite(returnPct))return null;
  let peak=first.close,peakDate=first.date,mdd=0,drawdownPeak=null,drawdownPeakDate=null,troughDate=null,recoveryDate=null;
  for(const r of rows.slice(1)){
   if(r.close>peak){peak=r.close;peakDate=r.date;}
   const dd=100*(r.close/peak-1);
   if(dd<mdd){mdd=dd;drawdownPeak=peak;drawdownPeakDate=peakDate;troughDate=r.date;recoveryDate=null;}
   else if(drawdownPeak!==null&&recoveryDate===null&&r.close>=drawdownPeak)recoveryDate=r.date;
  }
  return {from:first.date,to:last.date,returnPct,maxDrawdownPct:mdd,drawdownPeakDate,troughDate,recoveryDate,recoveryStatus:drawdownPeak===null?'no-drawdown':recoveryDate?'recovered':'not-recovered'};
 }
 function pair(before,after,target,n){
  if(!before||!after||after.row.date>target)return {n,status:'anchor-missing',before:null,after:null};
  if(before.run!==after.run)return {n,status:'anchor-gap',before:null,after:null};
  const pre=before.i>=n?metric(before.run.slice(before.i-n,before.i+1)):null;
  const post=after.i+n<after.run.length&&after.run[after.i+n].date<=target?metric(after.run.slice(after.i,after.i+n+1)):null;
  return {n,status:pre&&post?'paired-local':!pre&&!post?'both-unavailable':!pre?'before-unavailable':'after-unavailable',before:pre,after:post};
 }
 const groupKey=g=>JSON.stringify([g.groupId,g.institution,g.scenario]);
 const five=new Map(timing[1].groups.map(g=>[groupKey(g),g]));
 const groups=timing[0].groups.map(g=>{
  const eventMap=new Map(),other=new Map((five.get(groupKey(g))?.rows??[]).map(x=>[x.recordId,x]));
  const statements=g.rows.map(x=>{
   const publication=day(instant(x.publishedAt));let before=flat[lower(publication,false)-1],after=flat[lower(publication,true)];
   if(before&&gap(before.row.date,publication)>7)before=undefined;
   if(after&&gap(publication,after.row.date)>7)after=undefined;
   for(const [threshold,record] of [[3,x],[5,other.get(x.recordId)]])for(const link of record?.links??[])for(const e of [link.prior,link.overlap,link.next]){
    if(!e)continue;
    const k=JSON.stringify([x.target,e.baseDate,e.date,e.direction]);
    const v=eventMap.get(k)??{...e,target:x.target,recordIds:new Set(),thresholds:new Set()};
    v.recordIds.add(x.recordId);v.thresholds.add(threshold);eventMap.set(k,v);
   }
   return {recordId:x.recordId,target:x.target,publishedAt:x.publishedAt,role:x.role,revisionDirection:x.revisionDirection,windows:windows.map(n=>pair(before,after,x.target,n))};
  });
  const events=[...eventMap.values()].map(e=>({...e,recordIds:[...e.recordIds].sort(),thresholds:[...e.thresholds].sort((a,b)=>a-b),windows:windows.map(n=>pair(byDate.get(e.baseDate),byDate.get(e.date),e.target,n))}));
  return {groupId:g.groupId,institution:g.institution,scenario:g.scenario,statements,events,excludedCount:g.excluded.length,counts:windows.map(n=>({n,statementPairs:statements.filter(x=>x.windows.find(w=>w.n===n).status==='paired-local').length,eventPairs:events.filter(x=>x.windows.find(w=>w.n===n).status==='paired-local').length}))};
 });
 return {windows,groups,calendarVerified:false,independentSamplesVerified:false,independentlyVerified:false,actualEvaluatedPairs:0,modelEligible:false};
}

// Condition the existing exact-target paired outcomes on observed events
// relative to the latest supplied pre-target revision. Retrospective only.
export function reviewInstitutionEventPerformance(history,observations,{asOf}={}){
 return eventPerformanceFromTiming(history,observations,asOf,[3,5].map(threshold=>reviewInstitutionEventTiming(history,observations,{asOf,threshold})));
}
function eventPerformanceFromTiming(history,observations,asOf,timings){
 const cutoff=instant(asOf);req(cutoff!==null,'이벤트 성과 비교 기준 오류');
 const cutoffDay=new Date(cutoff).toISOString().slice(0,10);
 splitEventRows(observations);
 const closes=new Map(observations.filter(x=>x.date<cutoffDay&&x.close!==null).map(x=>[x.date,x.close]));
 const errors=summarizeInstitutionRevisionErrors(history),directions=summarizeInstitutionRevisionDirections(history,observations);
 const key=g=>JSON.stringify([g.groupId,g.institution,g.scenario]);
 const directionGroups=new Map(directions.groups.map(g=>[key(g),g]));
 const categories=['revision-before-event','revision-after-event','events-both-sides','overlapping-event','no-linked-event','timing-unavailable','outcome-unavailable'];
 const mean=a=>a.length?a.reduce((s,v)=>s+v/a.length,0):null;
 const results=timings.flatMap(timing=>{
  const {threshold}=timing;
  const timingGroups=new Map(timing.groups.map(g=>[key(g),g]));
  return ['up','down'].map(eventDirection=>{
   const groups=errors.groups.map(g=>{
    const tm=new Map((timingGroups.get(key(g))?.rows??[]).map(x=>[x.recordId,x]));
    const dm=new Map((directionGroups.get(key(g))?.rows??[]).map(x=>[x.target,x]));
    const rows=g.rows.map(p=>{
     const x=tm.get(p.revisionId),link=x?.links.find(l=>l.direction===eventDirection),d=dm.get(p.target);
     const outcomeOk=p.status==='paired-local'&&p.target<cutoffDay&&instant(p.firstPublishedAt)<=cutoff&&instant(p.revisionPublishedAt)<=cutoff&&closes.get(p.target)===p.observedClose;
     const directionOk=outcomeOk&&d?.status==='paired-direction-local'&&d.firstId===p.firstId&&d.revisionId===p.revisionId;
     let category='outcome-unavailable';
     if(outcomeOk)category=!link?'timing-unavailable':link.overlap?'overlapping-event':link.prior&&link.next?'events-both-sides':link.prior?'revision-after-event':link.next?'revision-before-event':'no-linked-event';
     return {target:p.target,firstId:p.firstId,revisionId:p.revisionId,category,outcomeStatus:outcomeOk?'paired-local':p.status==='paired-local'?'outcome-cutoff-or-input-mismatch':p.status,directionStatus:directionOk?'paired-direction-local':outcomeOk?d?.status??'direction-unavailable':'outcome-unavailable',revisionPublishedAt:outcomeOk?p.revisionPublishedAt:null,revisionDirection:x?.revisionDirection??null,link:link??null,firstErrorPct:outcomeOk?p.firstErrorPct:null,revisionErrorPct:outcomeOk?p.revisionErrorPct:null,improvementPctPoints:outcomeOk?p.improvementPctPoints:null,firstHit:directionOk?d.firstHit:null,revisionHit:directionOk?d.revisionHit:null};
    });
    const segments=categories.map(category=>{
     const a=rows.filter(x=>x.category===category),e=a.filter(x=>x.outcomeStatus==='paired-local'),d=e.filter(x=>x.directionStatus==='paired-direction-local');
     return {category,candidates:a.length,errorPairs:e.length,directionPairs:d.length,firstMaePct:mean(e.map(x=>Math.abs(x.firstErrorPct))),revisionMaePct:mean(e.map(x=>Math.abs(x.revisionErrorPct))),meanImprovementPctPoints:mean(e.map(x=>x.improvementPctPoints)),firstHitRate:mean(d.map(x=>Number(x.firstHit))),revisionHitRate:mean(d.map(x=>Number(x.revisionHit))),uniqueLinkedEvents:new Set(a.flatMap(x=>[x.link?.prior,x.link?.overlap,x.link?.next].filter(Boolean).map(z=>z.baseDate+'|'+z.date))).size};
    });
    return {groupId:g.groupId,institution:g.institution,scenario:g.scenario,candidates:rows.length,errorPairs:rows.filter(x=>x.outcomeStatus==='paired-local').length,directionPairs:rows.filter(x=>x.directionStatus==='paired-direction-local').length,segments,rows};
   });
   return {threshold,eventDirection,groups};
  });
 });
 return {results,windowCalendarDays:30,referenceSampleCount:50,retrospectiveOnly:true,calendarVerified:false,coverageVerified:false,independentSamplesVerified:false,independentlyVerified:false,actualEvaluatedPairs:0,advanceCrashPredictionVerified:false,rankingAllowed:false,modelEligible:false};
}

// Audit the existing retrospective sample without promoting it to independent
// evidence. A shared event or overlapping evaluation interval is dependence risk.
export function auditInstitutionEventPerformance(history,observations,{asOf}={}){
 return eventAuditFromPerformance(history,observations,asOf,reviewInstitutionEventPerformance(history,observations,{asOf}));
}
function eventAuditFromPerformance(history,observations,asOf,review){
 const cutoff=instant(asOf);req(cutoff!==null,'이벤트 검증 기준 오류');
 const utc=t=>new Date(t).toISOString().slice(0,10),cutoffDay=utc(cutoff),dayMs=86400000;
 const {runs}=eventSessions(history,observations,cutoffDay);
 const records=new Map(history.histories.flatMap(h=>h.entries.map(e=>[e.record.id,e.record])));
 const panels=review.results.map(panel=>{
  const pairs=[],events=new Map(),excludedReasons={};
  for(const g of panel.groups)for(const x of g.rows){
   if(x.outcomeStatus!=='paired-local'){excludedReasons[x.outcomeStatus]=(excludedReasons[x.outcomeStatus]??0)+1;continue;}
   const first=records.get(x.firstId),revision=records.get(x.revisionId),start=instant(first?.publishedAt),end=Date.parse(x.target+'T00:00:00Z'),revised=instant(revision?.publishedAt);
   const eventKeys=[...new Set([x.link?.prior,x.link?.overlap,x.link?.next].filter(Boolean).map(e=>e.baseDate+'|'+e.date))];
   const publication=revised===null?null:utc(revised),lo=publication===null?null:utc(Date.parse(publication)-30*dayMs),hi=publication===null?null:utc(Date.parse(publication)+30*dayMs);
   const orderValid=start!==null&&revised!==null&&start<revised&&revised<end&&end<Date.parse(cutoffDay);
   const linksValid=[x.link?.prior,x.link?.overlap,x.link?.next].every((e,i)=>!e||publication!==null&&e.baseDate<e.date&&e.date<=x.target&&e.date<cutoffDay&&e.date>=lo&&e.date<=hi&&(i===0?e.date<publication:i===1?e.baseDate<=publication&&e.date>=publication:e.baseDate>publication));
   let coverage='input-range-or-gap';
   if(hi===null||hi>x.target||hi>=cutoffDay)coverage='target-or-cutoff-truncated';
   else if(runs.some(run=>run[0].date<=lo&&run.at(-1).date>=hi))coverage='continuous-supplied-range';
   const row={groupId:g.groupId,institution:g.institution,scenario:g.scenario,target:x.target,firstId:x.firstId,revisionId:x.revisionId,start,end,orderValid,linksValid,coverage,category:x.category,directionStatus:x.directionStatus,eventKeys,overlappingWindow:false,sharedEvent:false,publicationAvailabilityVerified:false};
   pairs.push(row);
   for(const k of eventKeys){if(!events.has(k))events.set(k,[]);events.get(k).push(row);}
  }
  const ordered=pairs.filter(x=>x.orderValid).sort((a,b)=>a.start-b.start||a.end-b.end);
  let maxEnd=-Infinity;
  for(let i=0;i<ordered.length;i++){const x=ordered[i];x.overlappingWindow=maxEnd>x.start||i+1<ordered.length&&ordered[i+1].start<x.end;maxEnd=Math.max(maxEnd,x.end);}
  const repeated=[...events.entries()].filter(([,a])=>a.length>1);
  for(const [,a] of repeated)for(const x of a)x.sharedEvent=true;
  return {threshold:panel.threshold,eventDirection:panel.eventDirection,candidateCount:panel.groups.reduce((n,g)=>n+g.candidates,0),pairedCount:pairs.length,excludedReasons,overlapPairCount:pairs.filter(x=>x.overlappingWindow).length,sharedEventPairCount:pairs.filter(x=>x.sharedEvent).length,uniqueEventCount:events.size,repeatedEventCount:repeated.length,chronologyFailureCount:pairs.filter(x=>!x.orderValid||!x.linksValid).length,coverageCounts:Object.fromEntries(['continuous-supplied-range','input-range-or-gap','target-or-cutoff-truncated'].map(k=>[k,pairs.filter(x=>x.coverage===k).length])),pairs};
 });
 return {panels,retrospectiveOnly:true,publicationAvailabilityVerified:false,observationAvailabilityVerified:false,calendarVerified:false,independenceVerified:false,actualEvaluatedPairs:0,modelEligible:false};
}

// Single local research snapshot for all four detail areas. The public
// standalone functions remain compatible and never accept injected results.
export function buildInstitutionEventResearch(history,observations,{asOf}={}){
 const cutoff=instant(asOf);req(cutoff!==null,'통합 연구 기준 오류');
 const cutoffDay=new Date(cutoff).toISOString().slice(0,10);
 const timing=[3,5].map(threshold=>reviewInstitutionEventTiming(history,observations,{asOf,threshold}));
 const paths=eventPathsFromTiming(history,observations,asOf,timing);
 const performance=eventPerformanceFromTiming(history,observations,asOf,timing);
 const audit=eventAuditFromPerformance(history,observations,asOf,performance);
 const anchor=performance.results[0],groups=anchor?.groups??[];
 const {observedCloseCount,closedCloseCount}=eventSessions(history,observations,cutoffDay);
 const overview={historyCount:history.histories.length,observedCloseCount,closedCloseCount,exactTargetCandidates:groups.reduce((n,g)=>n+g.candidates,0),errorPairs:groups.reduce((n,g)=>n+g.errorPairs,0),directionPairs:groups.reduce((n,g)=>n+g.directionPairs,0),eventCounts:timing.map(t=>({threshold:t.threshold,observedEventCount:t.observedEventCount})),actualEvaluatedPairs:0,modelEligible:false};
 return {overview,timing,paths,performance,audit,retrospectiveOnly:true,independentlyVerified:false,modelEligible:false};
}

// Count supplied statements, including revisions. Never use this as a score sample.
export function summarizeInstitutionCoverage(histories){
 const precision={day:0,month:0,year:0},pending=new Map();
 let total=0,comparable=0;
 for(const h of histories)for(const e of h.entries){
  if(!e.visible)continue;
  total++;
  precision[h.precision]++;
  if(e.outcomeStatus==='local-comparison-only'&&h.precision==='day'&&Number.isFinite(e.error)&&Number.isFinite(e.actualValue)){
   comparable++;
   continue;
  }
  const reason=e.outcomeStatus==='local-comparison-only'?'invalid-outcome':e.outcomeStatus;
  pending.set(reason,(pending.get(reason)??0)+1);
 }
 return {total,precision,comparable,pending:Object.fromEntries(pending)};
}
