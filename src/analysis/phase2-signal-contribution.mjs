// Declared single-feature ablation on the existing warning common cohort. No causal proof.
import {reviewWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const id=v=>typeof v==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(v);
const hash=v=>typeof v==='string'&&/^[a-f0-9]{64}$/.test(v);
const mean=a=>a.length?a.reduce((n,x)=>n+x,0)/a.length:null;
const delta=(a,b)=>a===null||b===null?null:b-a;
export function reviewSignalContribution(warning,packet,opts={}){
 const base=reviewWarningCohort(warning,opts),now=instant(opts.asOf);
 req(exact(packet,['format','signal','baseline','augmented','evidence'])&&packet.format==='INVESTLAB_SIGNAL_ABLATION_LOCAL_V1','기여도 자료 형식 오류');
 const s=packet.signal;
 req(exact(s,['id','label','definitionHash'])&&id(s.id)&&typeof s.label==='string'&&s.label.trim()===s.label&&s.label.length>0&&s.label.length<=100&&hash(s.definitionHash),'지표 정의 오류');
 const valid=m=>exact(m,['id','version','parametersHash','recipeHash','trainingDataHash','trainingAvailableThrough','features'])&&id(m.id)&&id(m.version)&&[m.parametersHash,m.recipeHash,m.trainingDataHash].every(hash)&&instant(m.trainingAvailableThrough)!==null&&instant(m.trainingAvailableThrough)<=now&&Array.isArray(m.features)&&m.features.length<=100&&m.features.every(id)&&new Set(m.features).size===m.features.length;
 const a=packet.baseline,b=packet.augmented;
 req(valid(a)&&valid(b)&&a.id!==b.id&&a.recipeHash===b.recipeHash&&a.trainingDataHash===b.trainingDataHash&&instant(a.trainingAvailableThrough)===instant(b.trainingAvailableThrough),'동일 학습자료/방법 선언 필요');
 req(!a.features.includes(s.id)&&b.features.length===a.features.length+1&&b.features.includes(s.id)&&a.features.every(x=>b.features.includes(x)),'단일 지표 추가 이외 변경 금지');
 const modelMap=new Map(warning.plan.models.map(m=>[m.id,m]));
 req([a,b].every(m=>modelMap.get(m.id)?.version===m.version&&modelMap.get(m.id)?.parametersHash===m.parametersHash),'기존 급락 예측 모델 정의 불일치');
 const windows=new Map(warning.plan.windows.map(w=>[w.anchor,w])),issues=new Map(warning.issues.map(i=>[i.anchor+'|'+i.modelId,i]));
 req(Array.isArray(packet.evidence)&&packet.evidence.length<=windows.size,'증거 자료 범위 오류');
 const evidence=new Map();
 for(const e of packet.evidence){
  req(exact(e,['anchor','definitionHash','availableAt','evidenceHash','sourceRef','baselineInputHash','augmentedInputHash','commonInputHash','state'])&&windows.has(e.anchor)&&!evidence.has(e.anchor)&&e.definitionHash===s.definitionHash&&[e.baselineInputHash,e.augmentedInputHash,e.commonInputHash].every(hash)&&[true,false,null].includes(e.state),'지표 증거 정의 오류');
  req(e.state===null?e.availableAt===null&&e.evidenceHash===null&&e.sourceRef===null:instant(e.availableAt)!==null&&instant(e.availableAt)<=now&&hash(e.evidenceHash)&&id(e.sourceRef),'지표 가용시점/출처 오류');
  evidence.set(e.anchor,e);
 }
 const audit=[],paired=[];
 for(const r of base.audit){
  const planned=windows.get(r.anchor),supplied=evidence.get(r.anchor);
  const item={anchor:r.anchor,end:r.end,status:r.status,actual:r.actual,state:null,issuedAt:planned.issuedAt,inputAvailableThrough:planned.inputAvailableThrough,trainingAvailableThrough:a.trainingAvailableThrough,evidenceAvailableAt:supplied?.availableAt??null,evidenceSourceRef:supplied?.sourceRef??null,evidenceHash:supplied?.evidenceHash??null,firstAvailableVerified:false};
  if(r.status!=='paired'){audit.push(item);continue;}
  const w=windows.get(r.anchor),e=evidence.get(r.anchor),i=issues.get(r.anchor+'|'+a.id),j=issues.get(r.anchor+'|'+b.id);
  if(instant(a.trainingAvailableThrough)>instant(w.inputAvailableThrough))item.status='training-after-cutoff';
  else if(!e||e.state===null)item.status='evidence-missing';
  else if(instant(e.availableAt)>instant(w.inputAvailableThrough))item.status='evidence-after-cutoff';
  else if(e.baselineInputHash!==i.inputHash||e.augmentedInputHash!==j.inputHash)item.status='input-link-mismatch';
  else{
   item.status='included';item.state=e.state;item.timing=r.timing;
   item.baselineProbability=i.probability;item.augmentedProbability=j.probability;
   item.baselineRecordedAt=i.recordedAt;item.augmentedRecordedAt=j.recordedAt;
   item.baselineWarning=i.probability>=base.decisionThreshold;item.augmentedWarning=j.probability>=base.decisionThreshold;
   item.firstHitDate=r.firstHitDate;item.firstHitSession=r.firstHitSession;
   item.brierImprovement=(i.probability-Number(r.actual))**2-(j.probability-Number(r.actual))**2;
   paired.push(r);
  }
  audit.push(item);
 }
 const [baseline,augmented]=warningMetrics([a,b],paired);
 const n=paired.length,eventCount=paired.filter(r=>r.actual).length;
 const included=audit.filter(r=>r.status==='included'),changed=mean(included.map(r=>r.brierImprovement));
 const states=[true,false].map(state=>{const x=included.filter(r=>r.state===state);return {state,n:x.length,eventCount:x.filter(r=>r.actual).length,brierImprovement:mean(x.map(r=>r.brierImprovement))};});
 return {changes:signalDecisionChanges(audit),ticker:base.ticker,mode:base.mode,horizon:base.horizon,dropPct:base.dropPct,signal:s,baseline,augmented,plannedCount:base.plannedCount,basePairedCount:base.pairedCount,n,eventCount,nonEventCount:n-eventCount,audit,states,brierImprovement:changed,recallChange:delta(baseline.recall,augmented.recall),falsePositiveRateChange:delta(baseline.falsePositiveRate,augmented.falsePositiveRate),minimumSampleMet:n>=50&&eventCount>=10&&n-eventCount>=10&&n===base.pairedCount,independentlyVerified:false,trainingEquivalenceVerified:false,firstAvailableVerified:false,causalityVerified:false,actualEvaluatedWindows:0,modelPromotionAllowed:false};
}

// Use only already admitted windows. No re-selection after timing or state splits.
export function signalDecisionChanges(audit){
 const included=audit.filter(x=>x.status==='included');
 function summarize(rows){
  const event={added:0,lost:0,both:0,neither:0};
  const quiet={added:0,lost:0,both:0,neither:0};
  let changedGain=0,unchangedGain=0;
  for(const x of rows){
   const group=x.actual?event:quiet;
   if(x.baselineWarning===x.augmentedWarning){
    group[x.baselineWarning?'both':'neither']++;
    unchangedGain+=x.brierImprovement;
   }else{
    group[x.augmentedWarning?'added':'lost']++;
    changedGain+=x.brierImprovement;
   }
  }
  const n=rows.length,events=rows.filter(x=>x.actual).length;
  return {n,events,quietCount:n-events,event,quiet,
   changedGain:n?changedGain/n:null,unchangedGain:n?unchangedGain/n:null,
   recallChange:events?(event.added-event.lost)/events:null,
   falsePositiveRateChange:n>events?(quiet.added-quiet.lost)/(n-events):null};
 }
 const byTiming={};
 for(const timing of ['at-issue','delayed','simulation']){
  const rows=included.filter(x=>x.timing===timing);
  byTiming[timing]={met:summarize(rows.filter(x=>x.state===true)),unmet:summarize(rows.filter(x=>x.state===false))};
 }
 return {byTiming,all:summarize(included),atIssue:summarize(included.filter(x=>x.timing==='at-issue')),
  delayed:summarize(included.filter(x=>x.timing==='delayed')),
  simulation:summarize(included.filter(x=>x.timing==='simulation')),
  met:summarize(included.filter(x=>x.state)),unmet:summarize(included.filter(x=>!x.state))};
}
