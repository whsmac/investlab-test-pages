// Read-only local adoption review. No authority, application, or registry mutation.
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {reviewSignalHoldoutContribution} from './phase2-signal-holdout-contribution.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const note=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=1000;
const clone=x=>JSON.parse(JSON.stringify(x));
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
function registry(r){
 req(exact(r,['models','coreIds','domainIds','weightsHash'])&&hash(r.weightsHash)&&Array.isArray(r.models)&&r.models.length===6&&r.models.every(m=>exact(m,['id','version','parametersHash'])&&tok(m.id)&&tok(m.version)&&hash(m.parametersHash))&&new Set(r.models.map(m=>m.id)).size===6,'declared six-model snapshot');
 const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x));
 req(same(r.coreIds,CORE_INDICATORS.map(x=>x.id))&&same(r.domainIds,RISK_DOMAINS.map(x=>x.id)),'existing registry must be preserved');
 return clone(r)
}
export function reviewResearchAdoptionLedger(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','classification','registry','candidate','attempts','history'])&&p.format==='INVESTLAB_RESEARCH_ADOPTION_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const original=registry(p.registry),c=p.candidate;
 req(exact(c,['id','signalId','definitionHash','baselineModelId','candidateModelId','proposedVersion','proposedParametersHash','registeredAt','hypothesis'])&&[c.id,c.signalId,c.baselineModelId,c.candidateModelId,c.proposedVersion].every(tok)&&hash(c.definitionHash)&&hash(c.proposedParametersHash)&&instant(c.registeredAt)!==null&&instant(c.registeredAt)<=now&&note(c.hypothesis)&&!original.coreIds.includes(c.signalId)&&original.models.some(m=>m.id===c.baselineModelId)&&!original.models.some(m=>m.id===c.candidateModelId),'candidate must remain separate from declared existing models');
 req(Array.isArray(p.attempts)&&p.attempts.length<=10&&Array.isArray(p.history)&&p.history.length<=100&&new TextEncoder().encode(JSON.stringify(p)).length<=8000000,'bounded local ledger');
 const baseline=original.models.find(m=>m.id===c.baselineModelId),attempts=new Map(),seen=new Map(),knownExcluded=new Map();let prev=instant(c.registeredAt);
 for(const a of p.attempts){
  req(exact(a,['id','reviewedAt','evidence'])&&tok(a.id)&&!attempts.has(a.id)&&instant(a.reviewedAt)!==null&&instant(a.reviewedAt)>prev&&instant(a.reviewedAt)<=now,'ordered review attempts');prev=instant(a.reviewedAt);
  const e=a.evidence;
  req(e?.classification===p.classification&&e.ablation?.signal?.id===c.signalId&&e.ablation.signal.definitionHash===c.definitionHash&&e.ablation.baseline.id===baseline.id&&e.ablation.baseline.version===baseline.version&&e.ablation.baseline.parametersHash===baseline.parametersHash&&e.ablation.augmented.id===c.candidateModelId&&e.ablation.augmented.version===c.proposedVersion&&e.ablation.augmented.parametersHash===c.proposedParametersHash,'research/registry version linkage');
  const result=reviewSignalHoldoutContribution(e,{consent:true,asOf:a.reviewedAt});
  const holdout=result.summaries.find(x=>x.split==='holdout'),development=result.summaries.find(x=>x.split==='development');
  // Normalize all directions so positive means an improvement. Compare
  // against only development observations known when the design was locked.
  const effects=[...result.comparisons,{key:'missRateChange',
   before:result.atLock.missRateChange===null?null:-result.atLock.missRateChange,
   after:holdout.missRateChange===null?null:-holdout.missRateChange}].map(({key,before,after})=>{
   const direction=v=>v===null?'unknown':Math.abs(v)<=1e-12?'tie':v>0?'better':'worse';
   return {key,before,after,direction:direction(after),
    reversal:before===null||after===null?null:Math.abs(before)>1e-12&&Math.abs(after)>1e-12&&Math.sign(before)!==Math.sign(after)};
  });
  // Fixed conservative descriptive floor, not statistical validation.
  const coverage=[development,holdout].every(x=>x.declaredMinimumMet&&x.n>=50&&x.eventCount>=10&&x.nonEventCount>=10);
  // Match actual session dates rather than declared range endpoints. A prior
  // development result also counts as prior exposure, even under a new design.
  const planned=new Map(e.warning.plan.windows.map(w=>[w.anchor,w.sessions]));
  const current=result.audit.filter(z=>z.status==='included');
  const dates=seen.get(result.ticker)??new Map(),reuse=[];
  for(const z of current){
   if(z.split!=='holdout')continue;
   const matches=planned.get(z.anchor).filter(date=>dates.has(date)).map(date=>({date,...dates.get(date)}));
   if(matches.length)reuse.push({anchor:z.anchor,matches});
  }
  // A warning outcome may already be visible even when a forecast or signal
  // was missing. Keep that exposure separate from scored observations.
  const excluded=knownExcluded.get(result.ticker)??new Map(),priorOutcomes=[];
  for(const z of current){
   if(z.split!=='holdout')continue;
   const matches=planned.get(z.anchor).filter(date=>excluded.has(date)).map(date=>({date,...excluded.get(date)}));
   if(matches.length)priorOutcomes.push({anchor:z.anchor,matches});
  }
  for(const z of result.audit){
   if(!z.warningOutcomeKnown||z.status==='included')continue;
   for(const date of z.outcomeExposureDates){
    if(!excluded.has(date))excluded.set(date,{attemptId:a.id,anchor:z.anchor,split:z.split,status:z.status,
     partial:z.outcomeExposureDates.length<planned.get(z.anchor).length});
   }
  }
  knownExcluded.set(result.ticker,excluded);
  // Keep the first known exposure even after several studies reuse a date.
  for(const z of current)for(const date of planned.get(z.anchor)){
   if(!dates.has(date))dates.set(date,{attemptId:a.id,split:z.split,anchor:z.anchor});
  }
  seen.set(result.ticker,dates);
  // Descriptive only. Excluding exposed windows cannot rescue a failed gate.
  const exposed=new Set(reuse.map(r=>r.anchor));
  const fresh=current.filter(z=>z.split==='holdout'&&!exposed.has(z.anchor));
  const previouslyKnown=new Set(priorOutcomes.map(x=>x.anchor));
  const unseen=fresh.filter(x=>!previouslyKnown.has(x.anchor));
  const noPriorOutcome={n:unseen.length,events:unseen.filter(x=>x.actualWarningEvent).length};
  const untouched={
   n:fresh.length,
   events:fresh.filter(z=>z.actualWarningEvent).length,
   maeImprovement:fresh.length?fresh.reduce((sum,{errors:[base,candidate]})=>
    sum+(Math.abs(base.errorPctPoints)-Math.abs(candidate.errorPctPoints)),0)/fresh.length:null
  };
  // Same paired forecasts as MAE. A missing class supplies no rate.
  const average=(rows,value)=>rows.length?rows.reduce((sum,row)=>sum+value(row),0)/rows.length:null;
  const firstUseEffects={
   directionRateImprovement:average(fresh,z=>Number(z.errors[1].directionMatch)-Number(z.errors[0].directionMatch)),
   brierImprovement:average(fresh,z=>z.brierImprovement),
   recallChange:average(fresh.filter(z=>z.actualWarningEvent),z=>z.warningChange),
   falsePositiveRateReduction:average(fresh.filter(z=>!z.actualWarningEvent),z=>-z.warningChange)
  };
  const delayed=current.filter(x=>x.timing==='delayed').map(x=>({anchor:x.anchor,split:x.split}));
  const timing={delayed,priorOutcomes,noPriorOutcome,untouched,firstUseEffects,registeredByLock:instant(c.registeredAt)<=instant(e.design.lockedAt),
   developmentKnown:result.atLock.n,reuse,holdoutReused:reuse.map(z=>z.anchor)};
  const closed=Date.parse(e.design.holdoutTo+'T00:00:00Z')+86400000<=instant(a.reviewedAt);
  const timingChecksPassed=timing.registeredByLock&&timing.developmentKnown===development.n&&!reuse.length&&!priorOutcomes.length&&!delayed.length;
  const reasons=[];
  if(!timing.registeredByLock)reasons.push('late-registration');
  if(timing.developmentKnown!==development.n)reasons.push('late-development');
  if(reuse.length)reasons.push('reuse');
  if(priorOutcomes.length)reasons.push('previously-known-outcome');
  if(delayed.length)reasons.push('delayed-record');
  if(!closed)reasons.push('open-holdout');
  for(const s of [development,holdout]){
   if(s.n<s.planned)reasons.push(s.split+'-missing');
   if(s.n<Math.max(50,e.design.minimumWindows)||Math.min(s.eventCount,s.nonEventCount)<Math.max(10,e.design.minimumEvents))reasons.push(s.split+'-small');
  }
  if(effects.some(x=>x.direction==='unknown'))reasons.push('undefined-metric');
  const outcome=!timingChecksPassed||!coverage||!closed||reasons.length?'insufficient':
   effects.some(x=>x.direction==='worse')?'tradeoff-or-worse':
   effects.some(x=>x.direction==='better')?'descriptive-improvement':'no-improvement';
  attempts.set(a.id,{id:a.id,reviewedAt:a.reviewedAt,designHash:result.designHash,mode:result.mode,ticker:result.ticker,timing,timingChecksPassed,atIssue:result.atIssue,effects,reasons,development,holdout,outcome,coverage,closed,actualVerified:false})
 }
 const events=[],reviewed=new Set();let last=instant(c.registeredAt),latest=null,state='registered',request=null;
 for(const e of p.history){
  req(exact(e,['sequence','action','recordedAt','attemptId','reason','proposedEffectiveDate','reference'])&&e.sequence===events.length+1&&['review','retain-research','request-approval','withdraw-request','record-external-reference'].includes(e.action)&&instant(e.recordedAt)!==null&&instant(e.recordedAt)>last&&instant(e.recordedAt)<=now&&attempts.has(e.attemptId)&&note(e.reason),'ordered local history');
  last=instant(e.recordedAt);const a=attempts.get(e.attemptId);req(instant(a.reviewedAt)<=last,'review must precede history');
  if(e.action==='review'){req(!reviewed.has(a.id)&&a.id===[...attempts.keys()][reviewed.size]&&e.proposedEffectiveDate===null&&e.reference===null,'append review in order');reviewed.add(a.id);latest=a;request=null;state='reviewed'}
  else{
   req(latest?.id===a.id,'action must refer to latest review');
   if(e.action==='retain-research'){req(e.proposedEffectiveDate===null&&e.reference===null,'retain research fields');request=null;state='retained-research'}
   if(e.action==='request-approval'){req(state==='reviewed'&&a.outcome==='descriptive-improvement'&&a.mode==='declared-issued'&&p.classification==='user-supplied-unverified'&&day(e.proposedEffectiveDate)&&Date.parse(e.proposedEffectiveDate+'T00:00:00Z')>last&&e.reference===null,'approval request readiness only');request=e.sequence;state='approval-request-recorded'}
   if(e.action==='withdraw-request'){req(request!==null&&state==='approval-request-recorded'&&e.proposedEffectiveDate===null&&e.reference===null,'withdraw pending request');request=null;state='request-withdrawn'}
   if(e.action==='record-external-reference'){req(request!==null&&state==='approval-request-recorded'&&tok(e.reference)&&e.proposedEffectiveDate===null,'unverified approval reference only');state='external-reference-unverified';request=null}
  }
  events.push(clone(e))
 }
 req(reviewed.size===attempts.size,'every attempt must remain in history');
 return {format:'INVESTLAB_RESEARCH_ADOPTION_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,candidate:clone(c),originalRegistry:original,retainedRegistry:clone(original),attempts:[...attempts.values()],history:events,state,unverifiedExternalRequirements:['source-authenticity','rights','calendar','preregistration','holdout-independence','model-artifact','authorized-approval','operational-application'],decision:'retain-original',actualEffectiveDate:null,approvalGranted:false,registryIdentityVerified:false,weightsHashVerified:false,historyImmutableVerified:false,modelPromotionAllowed:false,modelEligible:false,alertEligible:false,actualAlertsEnabled:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}

// Positional comparison of two validated local ledgers. Object property order
// is immaterial; array order and original evidence (not just totals) matter.
function equalRecord(a,b){
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equalRecord(a[k],b[k]));
}
export function compareAdoptionLedgers(previous,current,options){
 reviewResearchAdoptionLedger(previous,options);
 reviewResearchAdoptionLedger(current,options);
 const blocked={approvalGranted:false,modelPromotionAllowed:false,historyImmutableVerified:false,
  decision:'retain-original',actualEffectiveDate:null};
 const fields=(a,b)=>Object.keys(a).filter(k=>!equalRecord(a[k],b[k]));
 const changes={
  classification:previous.classification!==current.classification,
  registry:fields(previous.registry,current.registry),
  candidate:fields(previous.candidate,current.candidate)
 };
 if(changes.classification||changes.registry.length||changes.candidate.length)
  return {...blocked,status:'different-context',changes};
 function compareRows(key){
  const before=previous[key],after=current[key],changed=[];
  for(let i=0;i<Math.min(before.length,after.length);i++){
   const diff=fields(before[i],after[i]);
   if(diff.length)changed.push({position:i+1,fields:diff});
  }
  return {before:before.length,after:after.length,changed,
   missing:Math.max(0,before.length-after.length),extra:Math.max(0,after.length-before.length)};
 }
 const attempts=compareRows('attempts'),history=compareRows('history');
 const last=previous.history.at(-1)?.recordedAt??previous.candidate.registeredAt;
 const earlier=current.attempts.slice(attempts.before).filter(a=>instant(a.reviewedAt)<=instant(last)).map(a=>a.id);
 const status=[attempts,history].some(x=>x.changed.length||x.missing)?'modified':
  earlier.length?'backdated':attempts.extra||history.extra?'extended':'same';
 return {...blocked,status,attempts,history,earlier,last};
}
