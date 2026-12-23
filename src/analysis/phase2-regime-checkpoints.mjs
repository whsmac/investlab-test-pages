// The input is the scoped result of reviewRegimeHistory. Never bridge a missing
// candidate or score. Later assessments are kept outside the decision fields.
import {REGIME_GROUNDS,reviewRegimeHistory} from './phase2-regime-review.mjs';
import {parseResearchInstant as time} from './phase2-common-contracts.mjs';
const floor=Date.UTC(2000,0,1);
const days=(a,b)=>(time(b.asOf)-time(a.asOf))/86400000;
const publication=e=>JSON.stringify([e.source,time(e.publishedAt)]);
function basis(current,previous){
 if(!current)return 'missing';
 if(!previous)return 'first';
 if(current.source!==previous.source)return 'source-change';
 if(publication(current)===publication(previous))return current.direction===previous.direction?'reused':'reinterpretation';
 if(time(current.publishedAt)<time(previous.publishedAt)||time(current.availableAt)<time(previous.availableAt))return 'older';
 return 'updated';
}
function evidenceAt(current,previous){
 const groups=new Map();
 // Availability belongs to a field, but new-release counts must exclude
 // the entire publication when its fields straddle the prior assessment.
 const earlier=new Set(),later=new Set();
 if(previous)for(const e of current.evidence){
  const target=time(e.availableAt)>time(previous.asOf)?later:earlier;
  target.add(publication(e));
 }
 const fields=REGIME_GROUNDS.map(({id,label})=>{
  const now=current.evidence.find(e=>e.ground===id),before=previous?.evidence.find(e=>e.ground===id);
  const state=basis(now,before);
  if(now){
   const key=publication(now);
   if(!groups.has(key))groups.set(key,new Set());
   groups.get(key).add(now.direction);
  }
  return {id,label,state,prior:before?.direction??null,current:now??null,
   ageDays:now?(time(current.asOf)-time(now.availableAt))/86400000:null,
   splitAvailability:!!now&&earlier.has(publication(now))&&later.has(publication(now)),
   newlyAvailable:!!(previous&&now&&time(now.availableAt)>time(previous.asOf))};
 });
 const counts={improving:0,worsening:0,unchanged:0,mixed:0};
 for(const directions of groups.values()){
  const key=directions.size===1?[...directions][0]:'mixed';
  counts[key]++;
 }
 return {fields,counts,publications:groups.size,missing:8-current.evidence.length,
  conflicting:counts.mixed>0||(counts.improving>0&&counts.worsening>0),
  independenceVerified:false,confidenceScore:null};
}
export function regimeCheckpoints(review){
 const records=review.records.filter(r=>time(r.asOf)>=floor);
 const points=records.map((r,i)=>{
  const prev=records[i-1],next=records[i+1];
  const comparable=r.riskScore!==null&&prev&&prev.riskScore!==null;
  const direction=!comparable?'missing':r.riskScore>prev.riskScore?'worsening':r.riskScore<prev.riskScore?'improving':'unchanged';
  const outcome=!next?'pending':!r.candidate||!next.candidate?'unknown':r.candidate===next.candidate?'same':'changed';
  return {id:r.id,asOf:r.asOf,candidate:r.candidate,direction,
   followup:{outcome,asOf:next?.asOf??null,candidate:next?.candidate??null,elapsed:next?days(r,next):null}};
 });
 const summary=['improving','unchanged','worsening','missing'].map(direction=>{
  const counts={changed:0,same:0,unknown:0,pending:0};
  for(const p of points)if(p.direction===direction)counts[p.followup.outcome]++;
  return {direction,...counts,comparable:counts.changed+counts.same};
 });
 return {points,summary};
}
export function inspectRegimeCheckpoint(review,id){
 const scoped=review.records.filter(r=>time(r.asOf)>=floor);
 const index=scoped.findIndex(r=>r.id===id);
 if(index<0)throw Error('조회 가능한 판단 기록 없음');
 const row=scoped[index];
 const history=reviewRegimeHistory(scoped.slice(0,index+1),{ticker:review.ticker,methodVersion:review.methodVersion,asOf:row.asOf});
 return {history,basis:evidenceAt(history.latest,history.previous)};
}

import {monthlyFiveMA,splitEventRows} from './phase2-event-discovery.mjs';
import {drawdownRows,drawdownSummary} from '../market/pilot-visual-performance.mjs';

// Ex-post observations are separate from assessment inputs. No inferred
// mapping from an economic regime label to an index return direction.
export function regimeAfterPrices(review,id,context){
 const assessment=review.records.find(r=>r.id===id);
 if(!assessment||time(assessment.asOf)<floor||time(assessment.asOf)>time(review.asOf))throw Error('조회 가능한 판단 기록 없음');
 if(!context||context.ticker!==review.ticker)return null;
 return evaluateAfter(assessment,scopedPrices(review,context));
}
function scopedPrices(review,context){
 const today=new Date(time(review.asOf)).toISOString().slice(0,10);
 if(!/^\d{4}-\d{2}-\d{2}$/.test(context.baseDate)||time(context.baseDate+'T00:00:00Z')===null)throw Error('시장 검토 기준일 오류');
 const rows=context.rows.filter(r=>r.date>='2000-01-01'&&r.date<=context.baseDate&&r.date<today);
 splitEventRows(rows);
 return rows;
}
// Use the first worst trough as in drawdownSummary, and the last matching
// high before that trough. A later decline does not erase an observed recovery.
function recoveryWindow(series,n,dd){
 if(dd.mdd===0)return {status:'no-decline'};
 const trough=series.findIndex(r=>r.date===dd.mddDate);
 let peak=0;
 for(let i=1;i<trough;i++)if(series[i].close>=series[peak].close)peak=i;
 for(let i=trough+1;i<=n;i++){
  if(series[i].close>=series[peak].close)return {status:'recovered',peak:series[peak].date,
   recoveredAt:series[i].date,steps:i-trough,declineSteps:trough-peak};
 }
 return {status:'unrecovered',peak:series[peak].date,recoveredAt:null,
  steps:null,declineSteps:trough-peak,followed:n-trough};
}
function evaluateAfter(assessment,rows){
 const day=new Date(time(assessment.asOf)).toISOString().slice(0,10);
 let lo=0,hi=rows.length;
 while(lo<hi){
  const mid=(lo+hi)>>>1;
  if(rows[mid].date<=day)lo=mid+1;else hi=mid;
 }
 const available=rows.slice(lo,lo+61);
 const runs=splitEventRows(available);
 const first=available[0];
 const missing=!first||first.close===null||Date.parse(first.date)-Date.parse(day)>7*86400000;
 const series=missing?[]:runs[0].slice(0,61);
 const periods=[5,20,60].map(n=>{
  const end=series[n];
  if(!end)return {n,status:missing?'missing':available.length>series.length?'gap':'pending'};
  const change=100*(end.close/first.close-1);
  if(!Number.isFinite(change))throw Error('종가 변화율 확인');
  const dd=drawdownSummary(drawdownRows(series.slice(0,n+1),[['portfolio','close']]),end.date);
  return {n,status:'observed',end:end.date,change,drawdown:dd.mdd,recovery:recoveryWindow(series,n,dd),bottom:dd.mdd<0?dd.mddDate:null};
 });
 return {start:missing?null:first.date,periods,modelEligible:false,accuracy:null};
}

// Classify the evidence at the decision, never from a later assessment or a future return.
function evidenceScope(record){
 const e=evidenceAt(record,null);
 const sources=new Set(record.evidence.map(x=>x.source)).size;
 const status=!sources?'missing':e.conflicting?'conflict':sources===1?'single':'multiple';
 return {status,sources,publications:e.publications,grounds:record.evidence.length};
}
function scopeGroups(samples){
 const groups=new Map();
 for(const s of samples){
  const status=s.scope.status;
  if(!groups.has(status))groups.set(status,[]);
  groups.get(status).push(s);
 }
 return Array.from(groups,([status,subset])=>{
  const values=subset.map(x=>x.change).sort((a,b)=>a-b),count=values.length;
  return {status,count,median:values[(count-1)>>1]/2+values[count>>1]/2,
   worst:Math.min(...subset.map(x=>x.drawdown)),negative:values.filter(x=>x<0).length};
 });
}

// Earliest complete interval wins across all categories, independently per horizon.
export function summarizeRegimeOutcomes(review,context){
 return regimeOutcomeComparison(review,context)?.independent??null;
}
export function regimeOutcomeComparison(review,context){
 if(!context||context.ticker!==review.ticker)return null;
 const rows=scopedPrices(review,context);
 const entries=review.records.filter(r=>time(r.asOf)>=floor&&time(r.asOf)<=time(review.asOf))
  .sort((a,b)=>time(a.asOf)-time(b.asOf)).map(r=>({record:r,result:evaluateAfter(r,rows)}));
 const independent=[5,20,60].map((n,i)=>{
  let prior=null;
  const omitted=[];
  const groups=new Map(),excluded={unknown:0,missing:0,gap:0,pending:0,overlap:0};
  for(const {record,result} of entries){
   const item=result.periods[i];
   const reason=!record.candidate?'unknown':item.status!=='observed'?item.status:
    prior&&result.start<=prior.end?'overlap':null;
   if(reason){
    excluded[reason]++;
    omitted.push({id:record.id,asOf:record.asOf,reason,start:result.start,
     end:item.end??null,overlaps:reason==='overlap'?prior:null});
    continue;
   }
   prior={id:record.id,asOf:record.asOf,start:result.start,end:item.end};
   const group=groups.get(record.candidate)??[];
   group.push({id:record.id,asOf:record.asOf,start:result.start,scope:evidenceScope(record),...item});
   groups.set(record.candidate,group);
  }
  const summaries=Array.from(groups,([candidate,samples])=>{
   const values=samples.map(s=>s.change).sort((a,b)=>a-b),count=values.length;
   const median=values[(count-1)>>1]/2+values[count>>1]/2;
   return {candidate,samples,count,median,byEvidence:scopeGroups(samples),worst:Math.min(...samples.map(s=>s.drawdown))};
  });
  return {n,groups:summaries,total:entries.length,excluded,omitted,accuracy:null,modelEligible:false};
 });
 // Select once on the longest complete period, never intersect three
 // independently thinned samples. All horizons have the same initial close.
 const byId=new Map(entries.map(e=>[e.record.id,e.result]));
 const longest=independent.at(-1);
 const paired=longest.groups.map(g=>{
  const samples=g.samples.map(s=>{
   const result=byId.get(s.id);
   if(result.periods.some(p=>p.status!=='observed'))throw Error('공통 관측 구간 불일치');
   return {id:s.id,asOf:s.asOf,start:s.start,scope:s.scope,periods:result.periods};
  });
  const summarize=[5,20,60].map((n,i)=>{
   const periods=samples.map(x=>x.periods[i]);
   const values=periods.map(p=>p.change).sort((a,b)=>a-b);
   const median=values[(values.length-1)>>1]/2+values[values.length>>1]/2;
   const worst=Math.min(...periods.map(p=>p.drawdown));
   const reversals=i===0?null:samples.filter(x=>{
    const a=x.periods[i-1].change,b=x.periods[i].change;
    return (a>0&&b<0)||(a<0&&b>0);
   }).length;
   return {n,median,worst,reversals,byEvidence:scopeGroups(samples.map(s=>({...s.periods[i],scope:s.scope})))};
  });
  const paths=new Map();
  for(const sample of samples){
   const signs=sample.periods.map(p=>Math.sign(p.change));
   const key=signs.join(',');
   if(!paths.has(key))paths.set(key,{signs,ids:[]});
   paths.get(key).ids.push(sample.id);
  }
  return {candidate:g.candidate,count:samples.length,samples,periods:summarize,paths:[...paths.values()]};
 });
 return {independent,paired,count:paired.reduce((n,g)=>n+g.count,0),total:entries.length,accuracy:null};
}

const newRelease=(field,seen)=>field.state==='updated'&&!field.splitAvailability&&field.newlyAvailable&&!seen.has(publication(field.current));
// Each ground is a separate comparison. Never pool correlated publications.
export function compareRegimeUpdates(review,maxDays=null){
 if(maxDays!==null&&(!Number.isSafeInteger(maxDays)||maxDays<1))throw Error('관측 간격 확인 필요');
 const records=review.records.filter(r=>time(r.asOf)>=floor);
 const {points}=regimeCheckpoints(review);
 const groups=REGIME_GROUNDS.map(({id,label})=>({id,label,eligible:0,excluded:0,directions:[]}));
 const seen=new Set();
 for(let i=1;i<records.length;i++){
  for(const e of records[i-1].evidence)seen.add(publication(e));
  const fields=evidenceAt(records[i],records[i-1]).fields;
  fields.forEach((field,j)=>{
   const group=groups[j];
   if(!newRelease(field,seen)){group.excluded++;return;}
   group.eligible++;
   const direction=field.current.direction;
   let bucket=group.directions.find(b=>b.direction===direction);
   if(!bucket){
    bucket={direction,changed:0,same:0,unknown:0,pending:0,comparable:0,minDays:null,maxDays:null};
    group.directions.push(bucket);
   }
   const {outcome,elapsed}=points[i].followup;
   if(maxDays!==null){
    bucket.beforeGap??=0;bucket.afterGap??=0;bucket.skippedChanges??=0;
    const before=days(records[i-1],records[i])>maxDays;
    const after=elapsed!==null&&elapsed>maxDays;
    if(before||after){
     if(before)bucket.beforeGap++;else bucket.afterGap++;
     if(outcome==='changed')bucket.skippedChanges++;
     return;
    }
   }
   bucket[outcome]++;
   if(outcome==='changed'||outcome==='same'){
    bucket.comparable++;
      if(maxDays!==null){
       // Compare changes after a stable candidate separately from a change
       // already visible when the publication was recorded.
       const prior=records[i-1].candidate,start=records[i].candidate,next=records[i+1].candidate;
       const phase=!prior?'unknown':prior===start?'stable':'already-changed';
       bucket.paths??=[];
       let path=bucket.paths.find(p=>p.phase===phase&&p.start===start&&p.next===next);
       if(!path){
        path={phase,start,next,count:0,minDays:elapsed,maxDays:elapsed};
        bucket.paths.push(path);
       }
       path.count++;
       path.minDays=Math.min(path.minDays,elapsed);
       path.maxDays=Math.max(path.maxDays,elapsed);
      }
    bucket.minDays=Math.min(bucket.minDays??elapsed,elapsed);
    bucket.maxDays=Math.max(bucket.maxDays??elapsed,elapsed);
   }
  });
 }
 return groups;
}

import {buildRiskTimeline} from './phase2-risk-timeline.mjs';
import {priorPricePath,comparePricePaths} from './phase2-market-case-compare.mjs';

// Only validated, consented same-page case inputs. Never use outcome labels,
// forward windows or the original case comparison's later snapshots.
export function regimeCaseContext(history,prices,packet){
 if(!history.latest||!prices||!packet||history.ticker!==prices.ticker||
    packet.ticker!==prices.ticker||packet.comparisonDate!==prices.baseDate)return null;
 const asOf=history.latest.asOf,day=new Date(time(asOf)).toISOString().slice(0,10);
 if(day>prices.baseDate||day<'2000-01-01')return null;
 const {records,bindings}=packet.risk;
 const checks=[history.previous,history.latest].filter(r=>r&&time(r.asOf)>=floor)
  .map(r=>({label:r.id,asOf:r.asOf}));
 const snapshots=buildRiskTimeline(records,{bindings,checkpoints:checks}).snapshots;
 const current=snapshots.at(-1),prior=snapshots.at(-2);
 const usable=i=>i?.status==='available-for-review';
 const updates={fresh:0,revised:0,baselineChanged:0,repeated:0,unpaired:0};
 function classify(i,old){
  if(!usable(old))return 'unpaired';
  if(i.latest.observationDate>old.latest.observationDate)return 'fresh';
  if(i.latest.observationDate!==old.latest.observationDate)return 'unpaired';
  if(i.latest.versionId!==old.latest.versionId)return 'revised';
  if(i.prior?.observationDate!==old.prior?.observationDate||i.prior?.versionId!==old.prior?.versionId)
   return 'baselineChanged';
  return 'repeated';
 }
 const domains=current.domains.map(d=>{
  const indicators=current.indicators.filter(i=>i.domainId===d.id&&usable(i)).map(i=>{
   const old=prior?.indicators.find(x=>x.id===i.id);
   const update=classify(i,old);
   updates[update]++;
   return {update,id:i.id,version:i.latest.versionId,priorDate:i.prior?.observationDate??null,
    label:i.label,source:i.sourceId,unit:i.unit,date:i.latest.observationDate,
    availableAt:i.latest.availableAt,value:i.latest.value,direction:i.rawDirection,
    previous:usable(old)?old.rawDirection:null};
  });
  return {label:d.label,id:d.id,expected:d.expected,stale:d.stale,indicators};
 });
 const rows=prices.rows.filter(r=>r.date>= '2000-01-01'&&r.date<day);
 const runs=splitEventRows(rows);
 function pathsBefore(date){
  const g=runs.findLast(run=>run[0].date<date);
  const i=g?.findIndex(r=>r.date>=date);
  const end=i<0?g.length:i;
  const last=g?.[end-1];
  const hit=last&&Date.parse(date)-Date.parse(last.date)<=604800000&&
   !rows.some(r=>r.date>last.date&&r.date<date&&r.close===null)?{g,i:end}:null;
  return [20,60].map(n=>priorPricePath(hit,n));
 }
 const recent=pathsBefore(day);
 const anchors=packet.anchors.filter(a=>a.date<day);
 // Match the D-1 event cutoff. Keep a pre-2000 checkpoint outside the study.
 const cutoffs=anchors.map(a=>({label:a.date,asOf:new Date(Date.parse(a.date+'T00:00:00Z')-1).toISOString()}))
  .filter(x=>time(x.asOf)>=floor).sort((a,b)=>time(a.asOf)-time(b.asOf));
 const priorByDate=new Map(cutoffs.length&&bindings.length?
  buildRiskTimeline(records,{bindings,checkpoints:cutoffs}).snapshots.map(s=>[s.label,s]):[]);
 const cases=anchors.map(a=>({
  evidence:compareCaseIndicators(priorByDate.get(a.date),current,bindings),
  date:a.date,paths:comparePricePaths(pathsBefore(a.date),recent).map(p=>{
   if(p.status!=='complete'||p.overlap)return {window:p.window,status:p.overlap&&p.status==='complete'?'overlap':'missing'};
   return {window:p.window,status:'complete',gap:p.meanAbsoluteGapPct,steps:p.sameSteps,
    start:p.historical.startDate,end:p.historical.endDate,currentStart:p.current.startDate,
    past:p.historical.startDate+' ~ '+p.historical.endDate,current:p.current.startDate+' ~ '+p.current.endDate};
  })
 }));
 return {asOf,domains,updates,cases,samples:regimeCaseSamples(cases),modelEligible:false};
}

// Source names are user declarations. Group every publication by the same
// exact source for removal, without inferring a reliability score or identity.
export function regimeSourceSensitivity(history){
 const record=history.latest;
 if(!record||time(record.asOf)<floor)return [];
 const sources=new Set(record.evidence.map(e=>e.source));
 return Array.from(sources,source=>{
  const removed=record.evidence.filter(e=>e.source===source);
  const retained=record.evidence.filter(e=>e.source!==source);
  const remaining=evidenceAt({...record,evidence:retained},null);
  const ages=removed.map(e=>(time(record.asOf)-time(e.publishedAt))/86400000);
  const delays=removed.map(e=>(time(e.availableAt)-time(e.publishedAt))/86400000);
  return {source,grounds:REGIME_GROUNDS.filter(g=>removed.some(e=>e.ground===g.id)).map(g=>g.label),
   publications:new Set(removed.map(publication)).size,maxDelay:Math.max(...delays),
   minAge:Math.min(...ages),maxAge:Math.max(...ages),remainingGrounds:retained.length,
   remainingSources:sources.size-1,remainingPublications:remaining.publications,
   counts:remaining.counts,conflicting:remaining.conflicting};
 });
}

// Compare the two observations behind each direction, not just the last value.
// A revised vintage of a shared observation is still overlapping evidence.
function compareCaseIndicators(past,current,bindings){
 if(!past)return null;
 const rows=bindings.map(b=>{
  const find=s=>s.indicators.find(x=>x.id===b.seriesId);
  const a=find(past),z=find(current);
  const usable=x=>x.status==='available-for-review'&&x.rawDirection!==null;
  const base={id:a.id,domain:a.domainId,label:a.label};
  if(!usable(a)||!usable(z))return {...base,status:'missing',pastUsable:usable(a),currentUsable:usable(z)};
  const range=x=>({start:x.prior.observationDate,end:x.latest.observationDate,direction:x.rawDirection});
  const historical=range(a),selected=range(z);
  const overlap=historical.start<=selected.end&&selected.start<=historical.end;
  return {...base,historical,selected,status:overlap?'overlap':a.rawDirection===z.rawDirection?'same':'different'};
 });
 const count=k=>rows.filter(x=>x.status===k).length;
 const same=count('same'),different=count('different');
 return {cutoff:past.asOf,rows,same,different,comparable:same+different,
  overlap:count('overlap'),missing:count('missing')};
}

// Keep price selection independent of evidence coverage and later outcomes.
// Repeated comparisons to the one current assessment are descriptive only.
export function regimeCaseSamples(cases){
 const intersects=(x,y)=>x.start<=y.end&&y.start<=x.end;
 return [20,60].map(window=>{
  const ranked=[],excluded=[],kept=[],indicators=new Map();
  for(const c of cases){
   const path=c.paths.find(x=>x.window===window);
   if(path?.status!=='complete'||!Number.isFinite(path.gap)){
    excluded.push({date:c.date,reason:path?.status==='overlap'?'current':'missing'});continue;
   }
   if(c.date>=path.currentStart){excluded.push({date:c.date,reason:'current'});continue;}
   ranked.push({date:c.date,path,evidence:c.evidence});
  }
  ranked.sort((a,b)=>a.path.gap-b.path.gap||a.date.localeCompare(b.date));
  for(const c of ranked){
   const interval={start:c.path.start,end:c.date};
   const conflict=kept.find(x=>intersects(interval,x.interval));
   if(conflict){excluded.push({date:c.date,reason:'shared',withDate:conflict.date});continue;}
   kept.push({date:c.date,interval,gap:c.path.gap});
   for(const x of c.evidence?.rows??[]){
    if(!['same','different'].includes(x.status))continue;
    const g=indicators.get(x.id)??{id:x.id,label:x.label,domain:x.domain,same:0,different:0,used:[],duplicates:[]};
    const prior=g.used.find(y=>intersects(x.historical,y.interval));
    if(prior)g.duplicates.push({date:c.date,withDate:prior.date});
    else{
     g.used.push({date:c.date,interval:x.historical});
     g[x.status]++;
    }
    indicators.set(x.id,g);
   }
  }
  return {window,kept,excluded,indicators:[...indicators.values()]};
 });
}

// The sample unit is an assessment with two new releases. A common provider
// or a shared release cannot supply a second distinct source.
export function compareJointReleases(review,maxDays=null){
 if(maxDays!==null&&(!Number.isSafeInteger(maxDays)||maxDays<1))throw Error('관측 간격 확인 필요');
 const records=review.records.filter(r=>time(r.asOf)>=floor);
 const seen=new Set(),rows=[];
 const summary={neither:0,earningsOnly:0,institutionOnly:0,shared:0,sameSource:0,beforeGap:0,afterGap:0,paired:0};
 for(let i=1;i<records.length;i++){
  const prev=records[i-1],item=records[i],next=records[i+1];
  for(const e of prev.evidence)seen.add(publication(e));
  const fields=evidenceAt(item,prev).fields;
  const [a,b]=['earnings','institution'].map(id=>{
   const field=fields.find(x=>x.id===id);
   return newRelease(field,seen)?field.current:null;
  });
  if(!a||!b){summary[a?'earningsOnly':b?'institutionOnly':'neither']++;continue}
  if(publication(a)===publication(b)){summary.shared++;continue}
  if(a.source===b.source){summary.sameSource++;continue}
  if(maxDays!==null&&days(prev,item)>maxDays){summary.beforeGap++;continue}
  if(maxDays!==null&&next&&days(item,next)>maxDays){summary.afterGap++;continue}
  summary.paired++;
  const relation=[a.direction,b.direction].includes('mixed')?'mixed':a.direction===b.direction?'same':'different';
  const outcome=!next?'pending':!item.candidate||!next.candidate?'unknown':item.candidate===next.candidate?'same':'changed';
  const lag=time(b.availableAt)-time(a.availableAt);
  const ready=lag>0?b.availableAt:a.availableAt;
  const phase=!prev.candidate||!item.candidate?'unknown':prev.candidate===item.candidate?'stable':'already-changed';
  rows.push({asOf:item.asOf,earnings:a.direction,institution:b.direction,relation,outcome,
   followup:next?.asOf??null,ready,phase,prior:prev.candidate,current:item.candidate,next:next?.candidate??null,
   order:lag===0?'together':lag>0?'earnings-first':'institution-first',
   separationHours:Math.abs(lag)/3600000,readyToAssessmentHours:(time(item.asOf)-time(ready))/3600000,
   followupDays:next?days(item,next):null});
 }
 const groups=['same','different','mixed'].map(relation=>{
  const sample=rows.filter(x=>x.relation===relation);
  const count=k=>sample.filter(x=>x.outcome===k).length;
  return {relation,changed:count('changed'),comparable:count('changed')+count('same'),unknown:count('unknown'),pending:count('pending')};
 });
 const sequences=['earnings-first','institution-first','together'].map(order=>{
  const sample=rows.filter(x=>x.order===order);
  const stable=sample.filter(x=>x.phase==='stable');
  const count=outcome=>stable.filter(x=>x.outcome===outcome).length;
  return {order,n:sample.length,alreadyChanged:sample.filter(x=>x.phase==='already-changed').length,
   unknown:sample.filter(x=>x.phase==='unknown').length+count('unknown'),pending:count('pending'),
   comparable:count('same')+count('changed'),changed:count('changed')};
 });
 return {rows,summary,groups,sequences};
}

// Publication age is measured at the chosen assessment. A late arrival does
// not reset the publication clock. Reuse the existing publication grouping.
export function regimeAgeReview(history,maxDays){
 const r=history.latest;
 if(!r||time(r.asOf)<floor||!Number.isSafeInteger(maxDays)||maxDays<0)
  throw Error('판단 시점과 발표 경과일 확인 필요');
 const at=time(r.asOf);
 const items=r.evidence.map(e=>{
  const age=(at-time(e.publishedAt))/86400000;
  const sinceAvailable=(at-time(e.availableAt))/86400000;
  return {ground:e.ground,age,sinceAvailable,delay:(time(e.availableAt)-time(e.publishedAt))/86400000,
   excluded:age>maxDays,lateArrival:age>maxDays&&sinceAvailable<=maxDays};
 });
 const retained=r.evidence.filter((_,i)=>!items[i].excluded);
 const after=evidenceAt({...r,evidence:retained},null);
 // Apply the age rule first. An expired publication must never reappear
 // when removing a source. Empty evidence cannot resolve a disagreement.
 const bySource=regimeSourceSensitivity({latest:{...r,evidence:retained}}).map(x=>({
  ...x,conflicting:x.remainingGrounds?x.conflicting:null,
  effect:!x.remainingGrounds?'empty':x.conflicting?'persists':after.conflicting?'sensitive':'clear'
 }));
 // These are input thresholds at a fixed assessment, not a timeline of releases.
 const limits=[...new Set(items.map(x=>Math.ceil(x.age)))].sort((a,b)=>a-b);
 const thresholds=limits.map(days=>{
  const evidence=r.evidence.filter((_,i)=>items[i].age<=days);
  const result=evidenceAt({...r,evidence},null);
  return {days,grounds:evidence.length,publications:result.publications,
   sources:new Set(evidence.map(e=>e.source)).size,conflicting:result.conflicting};
 });
 return {items,bySource,thresholds,conflicts:publicationConflicts(retained),remaining:retained.length,publications:after.publications,
  sources:new Set(retained.map(e=>e.source)).size,counts:after.counts,
  conflicting:retained.length?after.conflicting:null,
  late:items.filter(x=>x.lateArrival).length,confidenceScore:null};
}

// Explain disagreement at the publication level, never as votes per ground.
function publicationConflicts(retained){
 const groups=new Map();
 for(const e of retained){
  const key=publication(e);
  if(!groups.has(key))groups.set(key,{source:e.source,publishedAt:e.publishedAt,fields:[]});
  groups.get(key).fields.push({ground:e.ground,direction:e.direction});
 }
 const releases=Array.from(groups.values(),g=>{
  const directions=new Set(g.fields.map(e=>e.direction));
  return {...g,direction:directions.size>1?'mixed':g.fields[0].direction,
   disagreement:directions.size>1};
 });
 const pairs=[];
 for(const [i,a] of releases.entries()){
  if(!['improving','worsening'].includes(a.direction))continue;
  for(let j=i+1;j<releases.length;j++){
   const b=releases[j];
   if(b.direction===(a.direction==='improving'?'worsening':'improving'))
    pairs.push({i,j,sameSource:a.source===b.source});
  }
 }
 return {releases,pairs};
}

// Historical context only. Exclude the assessment day and all later observations,
// including next-month confirmation, before splitting the last continuous run.
export function regimeMonthlyContext(review,id,context){
 const assessment=review.records.find(r=>r.id===id);
 if(!assessment||time(assessment.asOf)<floor||time(assessment.asOf)>time(review.asOf))throw Error('조회 가능한 판단 기록 없음');
 if(!context||context.ticker!==review.ticker)return null;
 const day=new Date(time(assessment.asOf)).toISOString().slice(0,10);
 const rows=context.rows.filter(r=>r.date>= '2000-01-01'&&r.date<day&&r.date<=context.baseDate);
 const run=splitEventRows(rows).at(-1);
 if(!run||!rows.at(-1)?.close)return {status:'missing'};
 const through=run.at(-1).date;
 const {series,events}=monthlyFiveMA(run,{ticker:review.ticker,from:run[0].date,to:through,asOf:through});
 const last=series.at(-1);
 if(!last||last.ma===null)return {status:'pending',through};
 const crossing=events.find(e=>e.date===last.date);
 return {status:'observed',through,date:last.date,confirmed:last.confirmationDate,
  side:last.close>last.ma?'above':last.close<last.ma?'below':'equal',
  direction:crossing?.direction??null,comparable:series.at(-2)?.ma!=null};
}


// Compare each selected release with its own past use, including non-adjacent uses.
export function regimePublicationTrail(review){
 const rows=review.records.filter(r=>time(r.asOf)>=floor);
 const current=rows.at(-1);
 if(!current)return [];
 const groups=new Map();
 for(const e of current.evidence){
  const key=publication(e);
  if(!groups.has(key))groups.set(key,{source:e.source,publishedAt:e.publishedAt,
   first:null,lastPrior:null,uses:0,fields:[]});
  const group=groups.get(key);
  group.fields.push({ground:e.ground,direction:e.direction,prior:null,changes:0,availabilityChanges:0});
 }
 for(const row of rows){
  const counted=new Set();
  for(const e of row.evidence){
   const group=groups.get(publication(e));
   if(!group)continue;
   if(!counted.has(group)){
    counted.add(group);
    group.first??=row.asOf;
    group.uses++;
    if(row!==current)group.lastPrior=row.asOf;
   }
   const field=group.fields.find(f=>f.ground===e.ground);
   if(!field)continue;
   if(field.prior){
    if(field.prior.direction!==e.direction)field.changes++;
    if(time(field.prior.availableAt)!==time(e.availableAt))field.availabilityChanges++;
   }
   if(row!==current)field.prior={asOf:row.asOf,direction:e.direction,availableAt:e.availableAt};
  }
 }
 return [...groups.values()];
}

// Each stratum holds the same ground, source, candidate and current opinion.
// Follow only the next observation. A repeated release is not a new event.
export function regimeUpdateContrast(review,maxDays,{matchIntervals=false}={}){
 if(!Number.isSafeInteger(maxDays)||maxDays<1)throw Error('관측 간격 확인 필요');
 const rows=review.records.filter(r=>time(r.asOf)>=floor);
 const seen=new Set(),groups=new Map();
 const excluded={gap:0,unknown:0,transition:0,pending:0};
 const counts=()=>({total:0,changed:0,days:0});
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i],c=rows[i+1];
  for(const e of a.evidence)seen.add(publication(e));
  if(!c){excluded.pending++;continue;}
  if(days(a,b)>maxDays||days(b,c)>maxDays){excluded.gap++;continue;}
  if(!a.candidate||!b.candidate||!c.candidate){excluded.unknown++;continue;}
  if(a.candidate!==b.candidate){excluded.transition++;continue;}
  for(const field of evidenceAt(b,a).fields){
   const e=field.current;
   if(!e)continue;
   const prior=a.evidence.find(x=>x.ground===e.ground);
   const fresh=newRelease(field,seen);
   if(!fresh&&(field.state!=='reused'||time(e.availableAt)!==time(prior.availableAt)||e.note!==prior.note))continue;
   const intervals=matchIntervals?[days(a,b),days(b,c)]:null;
   const key=JSON.stringify([field.id,e.source,b.candidate,e.direction,intervals]);
   if(!groups.has(key))groups.set(key,{label:field.label,source:e.source,candidate:b.candidate,
    direction:e.direction,intervals,updated:counts(),retained:counts()});
   const group=groups.get(key);
   const bucket=fresh?group.updated:group.retained;
   bucket.total++;
   bucket.days+=days(b,c);
   if(c.candidate!==b.candidate)bucket.changed++;
  }
 }
 const paired=[...groups.values()].filter(x=>x.updated.total&&x.retained.total);
 return {paired,unpaired:groups.size-paired.length,excluded,modelEligible:false,leadingVerified:false};
}

// One observed candidate change per adjacent pair. Attach only releases first
// observed during a prior, stable assessment. Do not attribute the outcome to them.
export function regimeTransitionLeads(review,maxDays){
 if(!Number.isSafeInteger(maxDays)||maxDays<1)throw Error('관측 간격 확인 필요');
 const rows=review.records.filter(r=>time(r.asOf)>=floor);
 const seen=new Set(),changes=[];
 let pending=[],interrupted=0,skipped=0;
 for(let i=1;i<rows.length;i++){
  const a=rows[i-1],b=rows[i];
  for(const item of a.evidence)seen.add(publication(item));
  if(!a.candidate||!b.candidate||days(a,b)>maxDays){
   interrupted+=pending.length;
   pending=[];skipped++;
   continue;
  }
  if(a.candidate!==b.candidate){
   const leads=pending.map(x=>({...x,checks:i-x.index,
    assessmentDays:days(rows[x.index],b),availableDays:(time(b.asOf)-time(x.availableAt))/86400000}));
   changes.push({from:a.candidate,to:b.candidate,lastPrior:a.asOf,asOf:b.asOf,id:b.id,leads});
   pending=[];
   continue;
  }
  const current=new Map();
  for(const field of evidenceAt(b,a).fields){
   if(!newRelease(field,seen))continue;
   const e=field.current,key=publication(e);
   if(!current.has(key))current.set(key,{index:i,id:b.id,asOf:b.asOf,source:e.source,
    publishedAt:e.publishedAt,availableAt:e.availableAt,grounds:[]});
   const x=current.get(key);
   if(time(x.availableAt)<time(e.availableAt))x.availableAt=e.availableAt;
   x.grounds.push({label:field.label,direction:e.direction});
  }
  pending.push(...current.values());
 }
 return {changes,withLeads:changes.filter(x=>x.leads.length).length,skipped,interrupted,
  waiting:pending.length,leadingVerified:false,modelEligible:false};
}
