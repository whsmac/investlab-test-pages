// D9-C3: preview declared pre-window forecast records only; never emit a notice.
import {reviewDirectionalWarningCohort} from './phase2-warning-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const note=v=>typeof v==='string'&&v.trim().length>0&&v.length<=2000;
export function reviewDirectionalForecastCandidate(packet,{asOf,anchor,consent=false,context,maxAgeDays=7}={}){
 const r=reviewDirectionalWarningCohort(packet,{asOf,consent});
 req(Number.isInteger(maxAgeDays)&&maxAgeDays>=0&&maxAgeDays<=30&&context&&Object.keys(context).length===(Object.hasOwn(context,"expectedMove")?4:3)&&note(context.rationale)&&note(context.counterEvidence)&&note(context.invalidation),'전망 검토 근거 및 무효화 조건 필요');
 if(Object.hasOwn(context,'expectedMove')){
  const x=context.expectedMove;
  req(x&&Object.keys(x).length===3&&Number.isFinite(x.lowPct)&&Number.isFinite(x.highPct)&&
   x.lowPct>-100&&x.lowPct<=x.highPct&&note(x.uncertainty),'기간 말 예상 범위와 불확실성을 모두 확인하세요.');
 }
 const w=packet.plan.windows.find(x=>x.anchor===anchor);req(w,'전망 기준일 확인 필요');
 const base={ticker:r.ticker,direction:r.direction,mode:r.mode,anchor,reviewedAt:asOf,issuedAt:w.issuedAt,horizon:r.horizon,targetFrom:w.sessions[0],targetTo:w.sessions.at(-1),eventMovePct:r.movePct,decisionThreshold:r.decisionThreshold,context:structuredClone(context),declaredModelResults:[],comparison:null,actualProbability:null,actualRange:null,sourceVerified:false,independentlyVerified:false,actualAlertsEnabled:false,popupEligible:false,emailEligible:false,modelEligible:false,notice:null};
 if(r.mode!=='declared-issued')return {...base,status:'insufficient',reason:'historical-simulation'};
 const audit=r.audit.find(x=>x.anchor===anchor);
 if(audit?.status==='overlap')return {...base,status:'insufficient',reason:'overlap'};
 if(audit?.status==='baseline-unavailable')return {...base,status:'insufficient',reason:'incomplete-model-or-baseline',coverage:audit.coverage};
 if(!audit||audit.status!=='pending'||new Date(instant(asOf)).toISOString().slice(0,10)>=w.sessions[0])return {...base,status:'insufficient',reason:'not-pre-window'};
 if((instant(asOf)-instant(w.issuedAt))/86400000>maxAgeDays)return {...base,status:'insufficient',reason:'stale-issue'};
 const observed=packet.observations.find(x=>x.date===anchor),issues=packet.issues.filter(x=>x.anchor===anchor);
 if(!observed||instant(observed.availableAt)>instant(w.inputAvailableThrough)||issues.length!==packet.plan.models.length||issues.some(x=>x.referenceClose!==observed.close||instant(x.recordedAt)>instant(asOf)))return {...base,status:'insufficient',reason:'incomplete-model-or-baseline',coverage:audit.coverage};
 // The event boundary is fixed by the plan. It is not an estimated target.
 const boundary=observed.close*(1+(r.direction==='up'?1:-1)*r.movePct/100);
 const range=context.expectedMove;
 if(range)for(const value of [range.lowPct,range.highPct]){
  const close=observed.close*(1+value/100);
  req(Number.isFinite(close)&&close>0&&close<=1e12,'예상 범위를 지수 값으로 환산할 수 없습니다.');
 }
 const sameInput=new Set(issues.map(i=>i.inputHash)).size===1;
 const atIssue=issues.every(i=>instant(i.recordedAt)===instant(w.issuedAt));
 const met=issues.filter(i=>i.probability>=r.decisionThreshold).length;
 const comparison={boundary,inputAvailableThrough:w.inputAvailableThrough,sourceRef:observed.sourceRef,
  sameInput,atIssue,agreement:!sameInput||!atIssue?null:met===0?'none':met===issues.length?'all':'split'};
 return {...base,comparison,status:'review-candidate',reason:'declared-before-window',referenceClose:observed.close,declaredModelResults:issues.map(x=>({modelId:x.modelId,modelVersion:x.modelVersion,parametersHash:x.parametersHash,inputHash:x.inputHash,recordedAt:x.recordedAt,declaredProbability:x.probability,thresholdMet:x.probability>=r.decisionThreshold})),independentProbabilityCalibration:false};
}
