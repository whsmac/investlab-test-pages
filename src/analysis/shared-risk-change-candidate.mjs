// D9-C first producer candidate. Declared risk changes are research context only.
// No invented domain score, rapid-deterioration threshold, release, popup or alert publication.
import {reviewOverviewRisk} from './overview-risk-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
export function reviewRiskChangeCandidate(packet,{asOf,consent=false,maxAgeDays=7}={}){
 req(consent===true&&instant(asOf)!==null&&Number.isInteger(maxAgeDays)&&maxAgeDays>=0&&maxAgeDays<=30,'위험 변화 검토 조건 오류');
 const r=reviewOverviewRisk(packet,{consent:true,now:asOf}),current=r.current,prior=r.history.at(-2)??null;
 const ageDays=(instant(asOf)-instant(current.asOf))/86400000;
 const base={sourceModule:'08',ticker:r.ticker,asOf:current.asOf,reviewedAt:asOf,ageDays,maxAgeDays,current:structuredClone(current),prior:structuredClone(prior),declaredScoreChange:null,elapsedDays:null,scoreChangePerCalendarDay:null,previousElapsedDays:null,previousScoreChangePerCalendarDay:null,scoreAccelerationPerCalendarDaySquared:null,accelerationSpanDays:null,levelChange:null,rapidDeterioration:null,independentDomainRiskCount:null,releaseVerified:false,sourceVerified:false,actualLevel:r.actualLevel,actualAlertsEnabled:false,popupEligible:false,modelEligible:false,emailEligible:false,notice:null};
 if(ageDays>maxAgeDays)return {...base,status:'insufficient',reason:'stale-snapshot'};
 if(!current.assessment||!prior?.assessment)return {...base,status:'insufficient',reason:'adjacent-assessment-missing'};
 if(current.assessment.method!==prior.assessment.method)return {...base,status:'insufficient',reason:'method-changed'};
 const elapsedDays=(instant(current.asOf)-instant(prior.asOf))/86400000;
 if(elapsedDays<=0||instant(current.assessment.recordedAt)<instant(prior.assessment.recordedAt))return {...base,status:'insufficient',reason:'record-order-unconfirmed'};
 if(r.reviewPoints.slice(-2).some(p=>p.delayed))return {...base,status:'insufficient',reason:'late-assessment'};
 const delta=current.score-prior.score,rate=delta/elapsedDays;
 const earlier=r.history.at(-3),priorElapsed=earlier?(instant(prior.asOf)-instant(earlier.asOf))/86400000:null;
 const priorRate=earlier?.assessment&&!r.reviewPoints.at(-3).delayed&&earlier.assessment.method===prior.assessment.method&&instant(prior.assessment.recordedAt)>=instant(earlier.assessment.recordedAt)&&priorElapsed>0?(prior.score-earlier.score)/priorElapsed:null;
 const accelerationSpan=Number.isFinite(priorRate)?(elapsedDays+priorElapsed)/2:null;
 const acceleration=accelerationSpan>0?(rate-priorRate)/accelerationSpan:null;
 // A falling declared score does not prove that the recorded release condition was met.
 let first=r.history.length-1;
 while(first>0){
  const x=r.history[first],y=r.history[first-1];
  if(!y.assessment||r.reviewPoints[first-1].delayed||y.assessment.method!==x.assessment.method||
     instant(y.assessment.recordedAt)>instant(x.assessment.recordedAt)||y.score<=x.score)break;
  first--;
 }
 const start=r.history[first],steps=r.history.length-1-first;
 const easing={steps,start:steps?start.asOf:null,drop:steps?start.score-current.score:null,
  spanDays:steps?(instant(current.asOf)-instant(start.asOf))/86400000:null,
  levelFell:steps>0&&start.level!==current.level,
  conditionChanged:current.assessment.releaseCondition!==prior.assessment.releaseCondition,
  previousCondition:prior.assessment.releaseCondition,currentCondition:current.assessment.releaseCondition,
  rebound:delta>0&&priorRate!==null&&priorRate<0,releaseVerified:false};
 const levelChange=current.level===prior.level?'unchanged':delta>0?'increased':'decreased';
 return {...base,easing,status:'review-candidate',reason:'declared-adjacent-score-change',declaredScoreChange:delta,elapsedDays,scoreChangePerCalendarDay:rate,previousElapsedDays:Number.isFinite(priorRate)?priorElapsed:null,previousScoreChangePerCalendarDay:Number.isFinite(priorRate)?priorRate:null,scoreAccelerationPerCalendarDaySquared:Number.isFinite(acceleration)?acceleration:null,accelerationSpanDays:Number.isFinite(acceleration)?accelerationSpan:null,levelChange,scoreDirection:delta>0?'increased':delta<0?'decreased':'unchanged',support:structuredClone(current.assessment.support),counter:structuredClone(current.assessment.counter),releaseCondition:current.assessment.releaseCondition};
}
