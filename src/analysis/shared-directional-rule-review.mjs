// D9-C5: compare an explicitly declared rule against the original threshold on identical later rows.
// This is descriptive research, not automatic optimization, verified preregistration or approval.
import {reviewDirectionalWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const diff=(a,b)=>a===null||b===null?null:b-a;
// Net rate differences can hide offsetting changes in the underlying events.
function changes(rows,original,candidate,threshold,originalThreshold=threshold){
 const out={n:rows.length,recovered:0,lost:0,removed:0,added:0,examples:[],byTiming:{}};
 for(const r of rows){
  const prior=r.models.find(x=>x.modelId===original),next=r.models.find(x=>x.modelId===candidate);
  const before=prior.warning,after=next.probability>=threshold;
  const timing=r.timing;
  const part=out.byTiming[timing]??={n:0,events:0,recovered:0,lost:0,removed:0,added:0};
  part.n++;
  if(r.actual)part.events++;
  if(before===after)continue;
  const kind=r.actual?(after?'recovered':'lost'):(after?'added':'removed');
  out[kind]++;part[kind]++;
  out.examples.push({anchor:r.anchor,end:r.end,kind,timing,session:r.firstHitSession,
   before:{probability:prior.probability,threshold:originalThreshold,warning:before},
   after:{probability:next.probability,threshold,warning:after}});
 }
 return out;
}
export const DIRECTIONAL_RULE_REVIEW_FORMAT='INVESTLAB_DIRECTIONAL_RULE_REVIEW_LOCAL_V1';
export function compareDirectionalRule(packet,plan,{asOf,consent=false}={}){
 const base=reviewDirectionalWarningCohort(packet,{asOf,consent});
 req(exact(plan,['format','ticker','direction','horizon','movePct','recordedAt','evaluationFrom','evaluationTo','proposedThreshold','rationale'])&&plan.format===DIRECTIONAL_RULE_REVIEW_FORMAT&&plan.ticker===base.ticker&&plan.direction===base.direction&&plan.horizon===base.horizon&&plan.movePct===base.movePct,'변경 검토 대상 불일치');
 req(instant(plan.recordedAt)!==null&&instant(plan.recordedAt)<=instant(asOf)&&day(plan.evaluationFrom)&&day(plan.evaluationTo)&&plan.evaluationFrom<=plan.evaluationTo&&new Date(instant(plan.recordedAt)).toISOString().slice(0,10)<plan.evaluationFrom&&Number.isFinite(plan.proposedThreshold)&&plan.proposedThreshold>0&&plan.proposedThreshold<1&&plan.proposedThreshold!==base.decisionThreshold&&typeof plan.rationale==='string'&&plan.rationale.trim().length>0&&plan.rationale.length<=2000,'변경 연구 기준 또는 시점 오류');
 const eligible=[],outside=[];
 for(const r of base.audit){
  const status=r.end<plan.evaluationFrom?'before':r.anchor>plan.evaluationTo?'after':
   r.anchor<plan.evaluationFrom||r.end>plan.evaluationTo?'crossing':null;
  if(status)outside.push({anchor:r.anchor,end:r.end,status});
  else eligible.push(r);
 }
 const paired=eligible.filter(r=>r.status==='paired');
 const modified=paired.map(r=>({...r,models:r.models.map(m=>({...m,warning:m.probability>=plan.proposedThreshold}))}));
 const before=warningMetrics(packet.plan.models,paired),after=warningMetrics(packet.plan.models,modified),eventCount=paired.filter(x=>x.actual).length;
 const enough=paired.length>=50&&eventCount>=10&&paired.length-eventCount>=10;
 return {ticker:base.ticker,direction:base.direction,mode:base.mode,horizon:base.horizon,movePct:base.movePct,plan:structuredClone(plan),originalThreshold:base.decisionThreshold,proposedThreshold:plan.proposedThreshold,plannedCount:eligible.length,pairedCount:paired.length,eventCount,nonEventCount:paired.length-eventCount,minimumSampleMet:enough,outside,audit:eligible.map(r=>({anchor:r.anchor,end:r.end,status:r.status,coverage:r.coverage})),comparisons:before.map((b,i)=>({modelId:b.modelId,version:b.version,changes:changes(paired,b.modelId,b.modelId,plan.proposedThreshold,base.decisionThreshold),before:b,after:after[i],recallChange:diff(b.recall,after[i].recall),falsePositiveRateChange:diff(b.falsePositiveRate,after[i].falsePositiveRate),precisionChange:diff(b.precision,after[i].precision)})),status:enough?'descriptive-review':'insufficient-sample',planPreregistrationVerified:false,independentHoldoutVerified:false,sourceVerified:false,approvalRequired:true,approvalGranted:false,appliedThreshold:base.decisionThreshold,actualAlertsEnabled:false,modelPromotionAllowed:false};
}

// D10 residual 85: versioned candidate research, not a model approval or tuning engine.
export const MODEL_VERSION_REVIEW_FORMAT='INVESTLAB_WARNING_MODEL_VERSION_REVIEW_LOCAL_V1';
export function compareWarningModelVersions(packet,plan,{asOf,consent=false}={}){
 const base=reviewDirectionalWarningCohort(packet,{asOf,consent}),q=packet.plan;
 req(exact(plan,['format','researchId','ticker','direction','horizon','movePct','baseline','candidate','developmentFrom','developmentThrough','frozenAt','evaluationFrom','evaluationTo','developmentAnchors','evaluationAnchors','rationale'])&&plan.format===MODEL_VERSION_REVIEW_FORMAT&&typeof plan.researchId==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(plan.researchId)&&plan.ticker===q.ticker&&plan.direction===q.direction&&plan.horizon===q.horizon&&plan.movePct===q.movePct,'모델 개선 연구 대상 오류');
 const match=m=>exact(m,['id','version','parametersHash'])&&q.models.some(x=>x.id===m.id&&x.version===m.version&&x.parametersHash===m.parametersHash);
 req(match(plan.baseline)&&match(plan.candidate)&&plan.baseline.id!==plan.candidate.id&&plan.baseline.parametersHash!==plan.candidate.parametersHash,'원본/후보 버전 및 파라미터 참조 오류');
 const frozen=instant(plan.frozenAt),freezeDay=frozen===null?'':new Date(frozen).toISOString().slice(0,10);
 req([plan.developmentFrom,plan.developmentThrough,plan.evaluationFrom,plan.evaluationTo].every(day)&&plan.developmentFrom<=plan.developmentThrough&&plan.developmentThrough<freezeDay&&freezeDay<plan.evaluationFrom&&plan.evaluationFrom<=plan.evaluationTo&&frozen!==null&&frozen<=instant(asOf)&&typeof plan.rationale==='string'&&plan.rationale.trim().length>0&&plan.rationale.length<=2000,'개발/고정/검증 시점 또는 근거 오류');
 const pick=(from,to,anchors)=>{
  const all=q.windows.filter(w=>w.anchor>=from&&w.anchor<=to);
  req(Array.isArray(anchors)&&anchors.length>0&&all.length===anchors.length&&all.every((w,i)=>w.anchor===anchors[i]&&w.sessions.at(-1)<=to),'고정 표본 또는 기간 경계 불일치');
  return all;
 };
 const dev=pick(plan.developmentFrom,plan.developmentThrough,plan.developmentAnchors),ev=pick(plan.evaluationFrom,plan.evaluationTo,plan.evaluationAnchors);
 const obs=new Map(packet.observations.map(o=>[o.date,o])),issues=new Map(packet.issues.map(i=>[i.anchor+'|'+i.modelId,i])),aud=new Map(base.audit.map(r=>[r.anchor,r]));
 req(dev.every(w=>[w.anchor,...w.sessions].every(d=>obs.has(d)&&instant(obs.get(d).availableAt)<=frozen)&&[plan.baseline,plan.candidate].every(m=>{const i=issues.get(w.anchor+'|'+m.id);return i&&instant(i.recordedAt)<=frozen;})),'고정 시점 이전 개발 근거 미확보');
 req(ev.every(w=>instant(w.inputAvailableThrough)>frozen&&instant(w.issuedAt)>frozen),'고정 이전 검증 입력 금지');
 const models=[plan.baseline,plan.candidate];
 function review(windows){
  const audit=windows.map(w=>{
   const r=aud.get(w.anchor),a=issues.get(w.anchor+'|'+models[0].id),b=issues.get(w.anchor+'|'+models[1].id);
   const status=r.status!=='paired'?r.status:a.inputHash!==b.inputHash?'different-input':'paired';
   // Timing applies to the selected pair. Other models do not determine this pair's delay.
   const timing=status!=='paired'?null:q.mode==='historical-simulation'?'simulation':
    [a,b].every(i=>instant(i.recordedAt)===instant(i.issuedAt))?'at-issue':'delayed';
   return {anchor:r.anchor,end:r.end,status,timing,actual:r.actual,firstHitSession:r.firstHitSession,models:status==='paired'?r.models.filter(x=>models.some(m=>m.id===x.modelId)):[],originalInputs:{baseline:a?.inputHash??null,candidate:b?.inputHash??null}};
  });
  const paired=audit.filter(r=>r.status==='paired'),n=paired.length,e=paired.filter(r=>r.actual).length,[before,after]=warningMetrics(models,paired);
  return {changes:changes(paired,plan.baseline.id,plan.candidate.id,q.decisionThreshold),plannedCount:audit.length,pairedCount:n,eventCount:e,nonEventCount:n-e,audit,before,after,recallChange:diff(before.recall,after.recall),falsePositiveRateChange:diff(before.falsePositiveRate,after.falsePositiveRate),brierChange:diff(before.brier,after.brier),complete:n===audit.length,minimumSampleMet:n>=50&&e>=10&&n-e>=10};
 }
 const development=review(dev),evaluation=review(ev),closed=plan.evaluationTo<new Date(instant(asOf)).toISOString().slice(0,10);
 const descriptiveGate=development.complete&&evaluation.complete&&evaluation.minimumSampleMet&&closed&&q.mode==='declared-issued';
 return {plan:structuredClone(plan),mode:q.mode,decisionThreshold:q.decisionThreshold,development,evaluation,status:descriptiveGate?'descriptive-review':'insufficient-or-unverified',descriptiveGate,originalVersion:structuredClone(plan.baseline),candidateVersion:structuredClone(plan.candidate),originalPreserved:true,planPreregistrationVerified:false,independentHoldoutVerified:false,sourceVerified:false,approvalRequired:true,approvalGranted:false,modelPromotionAllowed:false,actualAlertsEnabled:false};
}

// D10 residual 86: append-only local research snapshots, no trusted approval or server storage.
export const MODEL_VERSION_HISTORY_FORMAT='INVESTLAB_WARNING_MODEL_VERSION_HISTORY_LOCAL_V1';
const canonical=x=>JSON.stringify(x,(_,v)=>v&&typeof v==='object'&&!Array.isArray(v)?Object.fromEntries(Object.keys(v).sort().map(k=>[k,v[k]])):v);
const bytes=x=>new TextEncoder().encode(JSON.stringify(x)).length;
const LIMIT=8000000;
function preserves(previous,next){
 req(canonical(previous.plan)===canonical(next.plan),'원본 평가계획 변경 금지');
 for(const [field,key] of [['observations',x=>x.date],['issues',x=>x.anchor+'|'+x.modelId]]){
  const by=new Map(next[field].map(x=>[key(x),x]));
  req(previous[field].every(x=>by.has(key(x))&&canonical(by.get(key(x)))===canonical(x)),'원본 예측/관측 기록 삭제 또는 변경 금지');
 }
}
export function createWarningModelVersionHistory(){
 let runs=[];
 const serialize=list=>({format:MODEL_VERSION_HISTORY_FORMAT,runs:list.map(({asOf,packet,plan})=>({asOf,packet,plan}))});
 function add(list,packet,plan,{asOf,consent=false}={}){
  req(consent===true&&instant(asOf)!==null&&bytes({packet,plan})<=LIMIT,'로컬 이력 이용조건 또는 자료 용량 오류');
  const result=compareWarningModelVersions(packet,plan,{asOf,consent:true});
  const prev=list.at(-1);
  if(prev){
   req(canonical(prev.plan)===canonical(plan),'동일 연구의 고정 계획 변경 금지');
   preserves(prev.packet,packet);
   if(canonical(prev.packet)===canonical(packet)&&prev.asOf===asOf)return {list,duplicate:true};
   req(instant(asOf)>instant(prev.asOf),'검토 시점은 이전보다 늦어야 함');
  }
  req(list.length<10,'연구이력 10건 한도');
  const next=[...list,{version:list.length+1,asOf,packet:structuredClone(packet),plan:structuredClone(plan),result:structuredClone(result)}];
  req(bytes(serialize(next))<=LIMIT,'연구이력 용량 한도');
  return {list:next,duplicate:false};
 }
 return {
  append(packet,plan,options){const r=add(runs,packet,plan,options);runs=r.list;return {snapshot:structuredClone(runs.at(-1)),duplicate:r.duplicate};},
  list(){return structuredClone(runs);},
  compatible(packet,{asOf,consent=false}={}){if(!runs.length)return false;try{req(consent===true,'이용조건 확인');const prev=runs.at(-1);compareWarningModelVersions(packet,prev.plan,{asOf,consent:true});preserves(prev.packet,packet);return true;}catch{return false;}},
  export({consent=false}={}){req(consent===true&&runs.length>0,'연구이력 내보내기 확인 필요');return JSON.stringify(serialize(runs));},
  restore(raw,{asOf,consent=false,referencePacket}={}){
   req(consent===true&&instant(asOf)!==null&&runs.length===0&&exact(raw,['format','runs'])&&raw.format===MODEL_VERSION_HISTORY_FORMAT&&Array.isArray(raw.runs)&&raw.runs.length>=1&&raw.runs.length<=10&&bytes(raw)<=LIMIT,'빈 이력 및 복원 자료 확인');
   let staged=[];
   for(const r of raw.runs){
    req(exact(r,['asOf','packet','plan'])&&instant(r.asOf)!==null&&instant(r.asOf)<=instant(asOf),'복원 시점/필드 오류');
    const next=add(staged,r.packet,r.plan,{asOf:r.asOf,consent:true});req(!next.duplicate,'중복 복원 기록');staged=next.list;
   }
   // Exact match to the separately loaded local reference; not a signature or external attestation.
   req(referencePacket&&canonical(staged.at(-1).packet)===canonical(referencePacket),'현재 연결한 원본자료와 최종 이력 불일치');
   runs=staged;return {restoredCount:runs.length,localReferenceMatched:true,sourceVerified:false,modelPromotionAllowed:false};
  },
  reset(){runs=[];}
 };
}

// Residual 87: read-only evidence checklist. A descriptive advantage never grants approval.
export function reviewWarningModelReadiness(packet,plan,{asOf,consent=false,history=null}={}){
 const r=compareWarningModelVersions(packet,plan,{asOf,consent}),v=r.evaluation;
 const checks=[],push=(id,status,detail)=>checks.push({id,status,detail});
 push('development-coverage',r.development.complete?'local-pass':'missing',r.development.pairedCount+'/'+r.development.plannedCount);
 push('evaluation-coverage',v.complete?'local-pass':'missing',v.pairedCount+'/'+v.plannedCount);
 push('sample-size',v.minimumSampleMet?'local-pass':'missing',v.pairedCount+' / '+v.eventCount+' / '+v.nonEventCount);
 push('period-closed',plan.evaluationTo<new Date(instant(asOf)).toISOString().slice(0,10)?'local-pass':'missing',plan.evaluationTo);
 push('issued-mode',r.mode==='declared-issued'?'declared-only':'missing',r.mode);
 const metrics=[['recall',v.recallChange,1],['false-positive-rate',v.falsePositiveRateChange,-1],['brier',v.brierChange,-1]].map(([id,delta,sign])=>({id,delta,status:delta===null?'unknown':Math.abs(delta)<1e-12?'unchanged':delta*sign>0?'improved':'worsened'}));
 const performance=metrics.some(x=>x.status==='unknown')?'incomplete':metrics.some(x=>x.status==='worsened')?'tradeoff-or-worse':metrics.some(x=>x.status==='improved')?'descriptive-improvement':'unchanged';
 push('performance',performance==='incomplete'?'missing':performance==='descriptive-improvement'?'local-pass':'review',performance);
 let historyCount=0,historyMatched=false;
 if(history!==null){
  // Restore in an independent temporary workspace; no trust in imported metrics or approvals.
  const h=createWarningModelVersionHistory();h.restore(history,{asOf,consent:true,referencePacket:packet});const list=h.list();
  req(canonical(list.at(-1).plan)===canonical(plan),'현재 연구계획과 이력 불일치');
  historyCount=list.length;historyMatched=true;
 }
 push('history',historyMatched?'local-pass':'missing',String(historyCount));
 for(const id of ['source-authenticity','calendar','preregistration','holdout-independence','model-artifact','authorized-approval'])push(id,'external-unverified',null);
 const missingByStatus=Object.fromEntries([...new Set(v.audit.filter(x=>x.status!=='paired').map(x=>x.status))].map(k=>[k,v.audit.filter(x=>x.status===k).length]));
 return {researchId:plan.researchId,originalVersion:r.originalVersion,candidateVersion:r.candidateVersion,asOf,checks,metrics,performance,missingByStatus,historyCount,historyMatched,descriptiveGate:r.descriptiveGate,decision:'retain-original',approvalGranted:false,modelPromotionAllowed:false,actualAlertsEnabled:false,sourceVerified:false};
}
