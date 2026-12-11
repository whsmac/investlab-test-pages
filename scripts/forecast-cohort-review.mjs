// Fixture-only paired prospective evaluation; no model selection or live forecast.
import {hash,verifyLedger} from './forecast-record-prototype.mjs';
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join('|')===keys.slice().sort().join('|');
const modelKey=x=>hash([x.modelVersion,x.modelCommit,x.parametersHash]);
const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
const ratio=(a,b)=>b?a/b:null;
function require(ok,msg){if(!ok)throw Error(msg);}
export function forecastMetrics(rows,threshold){
 let tp=0,fp=0,tn=0,fn=0;const leads=[];
 for(const {issue,outcome} of rows){
  const yes=issue.prediction.probability>=threshold;
  if(yes&&outcome.actual){tp++;leads.push(outcome.firstHitSession);}
  else if(yes)fp++;else if(outcome.actual)fn++;else tn++;
 }
 return {n:rows.length,tp,fp,tn,fn,recall:ratio(tp,tp+fn),precision:ratio(tp,tp+fp),falsePositiveRate:ratio(fp,fp+tn),
  brier:mean(rows.map(r=>r.outcome.brier)),medianReturnMAE:mean(rows.map(r=>r.outcome.absoluteMedianErrorPct)),
  intervalCoverage:mean(rows.map(r=>Number(r.outcome.intervalHit))),meanIntervalWidthPct:mean(rows.map(r=>r.issue.prediction.returnHighPct-r.issue.prediction.returnLowPct)),
  meanLeadSessions:mean(leads)};
}
function comparable(i){return hash([i.ticker,i.observedThrough,i.horizon,i.prediction.event,i.prediction.thresholdPct,i.referenceClose,i.calendarHash,i.expectedSessions,i.observationCloseAt,i.firstOutcomeOpenAt,i.lastOutcomeCloseAt]);}
function realized(o){return hash([o.observations,o.actual,o.firstHitSession,o.finalReturnPct,o.worstFromReferencePct]);}
export function reviewCohort(records,expectedHead,plan){
 const verification=verifyLedger(records,expectedHead);require(verification.externalCheckpointVerified,'explicit checkpoint required');
 require(exact(plan,['ticker','horizon','eventThresholdPct','decisionThreshold','models','anchors','mode'])&&plan.mode==='SYNTHETIC_PROTOCOL_ONLY','fixture plan');
 require(['NDX','SPX'].includes(plan.ticker)&&[5,10,20,63].includes(plan.horizon)&&Number.isFinite(plan.eventThresholdPct)&&plan.eventThresholdPct>0&&plan.eventThresholdPct<100&&Number.isFinite(plan.decisionThreshold)&&plan.decisionThreshold>0&&plan.decisionThreshold<1,'cohort definition');
 require(Array.isArray(plan.models)&&plan.models.length>=2&&plan.models.length<=10&&plan.models.every(x=>exact(x,['modelVersion','modelCommit','parametersHash'])&&typeof x.modelVersion==='string'&&/^[A-Za-z0-9._-]{1,64}$/.test(x.modelVersion)&&/^[a-f0-9]{40}$/.test(x.modelCommit)&&/^[a-f0-9]{64}$/.test(x.parametersHash)),'model identity');
 const models=plan.models.map(modelKey);require(new Set(models).size===models.length,'duplicate model');
 require(Array.isArray(plan.anchors)&&plan.anchors.length<=30000,'anchor bound');
 let prior='';for(const d of plan.anchors){require(typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d&&d>prior,'anchor order');prior=d;}
 const issues=new Map(),outcomes=new Map();
 for(const r of records){if(r.kind==='ISSUE'){const i=r.payload;if(i.ticker===plan.ticker&&i.horizon===plan.horizon&&i.prediction.thresholdPct===plan.eventThresholdPct&&models.includes(modelKey(i)))issues.set(i.observedThrough+'|'+modelKey(i),{issue:i,issueHash:r.hash});}else outcomes.set(r.payload.issueHash,r.payload.result);}
 const paired=models.map(()=>[]),audit=[];let lastEnd='',blocked=false;
 for(const date of plan.anchors){
  if(blocked){audit.push({date,status:'BLOCKED_BY_EARLIER_ANCHOR'});continue;}
  if(date<lastEnd){audit.push({date,status:'OVERLAPPING_WINDOW'});continue;}
  const group=models.map(m=>issues.get(date+'|'+m));
  if(group.some(x=>!x)){audit.push({date,status:'MISSING_ISSUE'});blocked=true;continue;}
  if(new Set(group.map(x=>comparable(x.issue))).size!==1){audit.push({date,status:'INCOMPARABLE_ISSUE'});blocked=true;continue;}
  const end=group[0].issue.expectedSessions.at(-1);
  const results=group.map(x=>outcomes.get(x.issueHash));
  if(results.some(x=>!x)){audit.push({date,status:'PENDING_OUTCOME'});blocked=true;continue;}
  if(new Set(results.map(realized)).size!==1){audit.push({date,status:'CONFLICTING_OUTCOME'});blocked=true;continue;}
  for(let j=0;j<models.length;j++)paired[j].push({issue:group[j].issue,outcome:results[j]});
  audit.push({date,status:'PAIRED',outcomeEnd:end});lastEnd=end;
 }
 const n=paired[0].length,events=paired[0].filter(x=>x.outcome.actual===1).length;
 // A caller-provided plan is not evidence that it was registered before outcomes.
 return {format:'INVESTLAB_FORECAST_COHORT_FIXTURE_V1',mode:plan.mode,planHash:hash(plan),ledgerHead:verification.head,
  ticker:plan.ticker,horizon:plan.horizon,eventThresholdPct:plan.eventThresholdPct,decisionThreshold:plan.decisionThreshold,
  plannedAnchors:plan.anchors.length,pairedCount:n,eventCount:events,audit,models:plan.models.map((m,j)=>({...m,metrics:forecastMetrics(paired[j],plan.decisionThreshold)})),
  minimumSampleMet:n>=50&&events>=10,planPreregistrationVerified:false,independentSamplesVerified:false,actualEvaluatedWindows:0,backtestEligible:false,actualAlertsEnabled:false,modelPromotionAllowed:false};
}
