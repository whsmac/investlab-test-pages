// Synthetic protocol: compare future decline and non-decline windows from the same fixed cohort.
import {hash} from './forecast-record-prototype.mjs';
import {reviewCohort} from './forecast-cohort-review.mjs';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.slice().sort().join('|');
const req=(ok,msg)=>{if(!ok)throw Error(msg);};
const hex=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const stamp=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const id=x=>typeof x==='string'&&/^[a-z][a-z0-9_]{0,63}$/.test(x);
const identity=x=>hash([x.modelVersion,x.modelCommit,x.parametersHash]);
const ratio=(n,d)=>d?n/d:null;
const domains=['liquidity','rates','credit','earnings','market','technology'];
function validatePlan(p){
 req(exact(p,['mode','signals','combinations'])&&p.mode==='SYNTHETIC_PROTOCOL_ONLY','fixture signal plan');
 req(Array.isArray(p.signals)&&p.signals.length>=1&&p.signals.length<=32&&p.signals.every(s=>exact(s,['id','domain','definitionHash'])&&id(s.id)&&domains.includes(s.domain)&&hex(s.definitionHash)),'signal definition');
 const ids=new Set(p.signals.map(s=>s.id));req(ids.size===p.signals.length,'duplicate signal');
 req(Array.isArray(p.combinations)&&p.combinations.length<=32,'combination bound');
 for(const c of p.combinations){req(exact(c,['id','rule','members'])&&id(c.id)&&!ids.has(c.id)&&['ALL','ANY'].includes(c.rule)&&Array.isArray(c.members)&&c.members.length>=2&&c.members.length<=p.signals.length&&new Set(c.members).size===c.members.length&&c.members.every(x=>p.signals.some(s=>s.id===x)),'combination definition');ids.add(c.id);}
}
function state(x){
 if(x===null)return 'UNKNOWN';
 return x?'PRESENT':'ABSENT';
}
function combination(rule,values){
 if(rule==='ALL')return values.includes('ABSENT')?'ABSENT':values.every(v=>v==='PRESENT')?'PRESENT':'UNKNOWN';
 return values.includes('PRESENT')?'PRESENT':values.every(v=>v==='ABSENT')?'ABSENT':'UNKNOWN';
}
function metric(rows){
 const count=(actual,status)=>rows.filter(r=>r.actual===actual&&r.status===status).length;
 const tp=count(1,'PRESENT'),fn=count(1,'ABSENT'),fp=count(0,'PRESENT'),tn=count(0,'ABSENT'),unknownEvent=count(1,'UNKNOWN'),unknownNonEvent=count(0,'UNKNOWN');
 const event=tp+fn+unknownEvent,nonEvent=fp+tn+unknownNonEvent,known=tp+fn+fp+tn;
 const recall=ratio(tp,tp+fn),fpr=ratio(fp,fp+tn),presentEventRate=ratio(tp,tp+fp),absentEventRate=ratio(fn,fn+tn),baseline=ratio(tp+fn,known);
 return {n:rows.length,event,nonEvent,tp,fn,fp,tn,unknownEvent,unknownNonEvent,known,coverage:ratio(known,rows.length),eventCoverage:ratio(tp+fn,event),nonEventCoverage:ratio(fp+tn,nonEvent),recall,falsePositiveRate:fpr,precision:presentEventRate,presentEventRate,absentEventRate,knownBaselineEventRate:baseline,
 riskDifference:presentEventRate===null||absentEventRate===null?null:presentEventRate-absentEventRate,lift:presentEventRate===null||!baseline?null:presentEventRate/baseline,
 candidateSampleGate:tp+fn>=10&&fp+tn>=10&&tp+fp>=10&&fn+tn>=10&&known>=50&&known===rows.length,
 // Unknowns remain visible; worst/best possible recall/FPR across all fixed event/non-event windows.
 recallBounds:event?[tp/event,(tp+unknownEvent)/event]:null,falsePositiveBounds:nonEvent?[fp/nonEvent,(fp+unknownNonEvent)/nonEvent]:null};
}
export function reviewSignals(records,expectedHead,cohortPlan,signalPlan,snapshots,expectedPlanHash,expectedSnapshotHash){
 const base=reviewCohort(records,expectedHead,cohortPlan);validatePlan(signalPlan);
 req(hex(expectedPlanHash)&&hash({cohortPlan,signalPlan})===expectedPlanHash,'plan checkpoint mismatch');
 req(Array.isArray(snapshots)&&snapshots.length<=cohortPlan.anchors.length&&hex(expectedSnapshotHash)&&hash(snapshots)===expectedSnapshotHash,'snapshot checkpoint mismatch');
 const allowed=new Set(cohortPlan.anchors),byDate=new Map();
 for(const s of snapshots){
  req(exact(s,['anchor','ticker','calendarHash','capturedAt','values','mode'])&&s.mode==='SYNTHETIC_PROTOCOL_ONLY'&&allowed.has(s.anchor)&&!byDate.has(s.anchor)&&s.ticker===cohortPlan.ticker&&hex(s.calendarHash)&&stamp(s.capturedAt)&&Array.isArray(s.values)&&s.values.length===signalPlan.signals.length,'snapshot scope');
  const ids=new Set();for(const v of s.values){const d=signalPlan.signals.find(d=>d.id===v?.id);
   req(exact(v,['id','definitionHash','value','evidenceHash','observedAt'])&&d&&!ids.has(v.id)&&d.definitionHash===v.definitionHash&&(v.value===null||typeof v.value==='boolean'),'signal snapshot definition');
   req(v.value===null?v.evidenceHash===null&&v.observedAt===null:hex(v.evidenceHash)&&stamp(v.observedAt)&&v.observedAt<=s.capturedAt,'signal evidence chronology');ids.add(v.id);
  }byDate.set(s.anchor,s);
 }
 const models=new Set(cohortPlan.models.map(identity)),issues=new Map(),outcomes=new Map();
 for(const r of records){if(r.kind==='ISSUE'){const i=r.payload;if(i.ticker===cohortPlan.ticker&&i.horizon===cohortPlan.horizon&&i.prediction.thresholdPct===cohortPlan.eventThresholdPct&&models.has(identity(i))){const group=issues.get(i.observedThrough)??[];group.push(r);issues.set(i.observedThrough,group);}}else outcomes.set(r.payload.issueHash,r.payload.result);}
 const windows=[];
 for(const a of base.audit.filter(a=>a.status==='PAIRED')){
  const group=issues.get(a.date),actual=outcomes.get(group[0].hash).actual,s=byDate.get(a.date);
  const status=!s?'MISSING_SNAPSHOT':!group.every(r=>r.payload.calendarHash===s.calendarHash)?'CALENDAR_MISMATCH':!group.every(r=>s.capturedAt<r.payload.issuedAt)?'LATE_SNAPSHOT':'FIXTURE_MATCHED';
  const values=Object.fromEntries(signalPlan.signals.map(d=>[d.id,status==='FIXTURE_MATCHED'?state(s.values.find(v=>v.id===d.id).value):'UNKNOWN']));
  for(const c of signalPlan.combinations)values[c.id]=combination(c.rule,c.members.map(m=>values[m]));
  windows.push({anchor:a.date,outcomeEnd:a.outcomeEnd,actual,snapshotStatus:status,values});
 }
 const definitions=[...signalPlan.signals,...signalPlan.combinations];
 return {format:'INVESTLAB_SIGNAL_CASE_CONTROL_FIXTURE_V1',mode:'SYNTHETIC_PROTOCOL_ONLY',planHash:expectedPlanHash,snapshotHash:expectedSnapshotHash,ledgerHead:base.ledgerHead,ticker:base.ticker,horizon:base.horizon,eventThresholdPct:base.eventThresholdPct,plannedAnchors:base.plannedAnchors,pairedCount:base.pairedCount,eventCount:base.eventCount,nonEventCount:base.pairedCount-base.eventCount,audit:base.audit,windows,
 signals:definitions.map(d=>({...d,metrics:metric(windows.map(w=>({actual:w.actual,status:w.values[d.id]})))})),
 planPreregistrationVerified:false,firstAvailableVerified:false,independentSamplesVerified:false,actualEvaluatedWindows:0,backtestEligible:false,actualAlertsEnabled:false,modelPromotionAllowed:false};
}
