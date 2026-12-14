// D9-C5: compare an explicitly declared rule against the original threshold on identical later rows.
// This is descriptive research, not automatic optimization, verified preregistration or approval.
import {reviewDirectionalWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&instant(v+'T00:00:00Z')!==null;
const diff=(a,b)=>a===null||b===null?null:b-a;
export const DIRECTIONAL_RULE_REVIEW_FORMAT='INVESTLAB_DIRECTIONAL_RULE_REVIEW_LOCAL_V1';
export function compareDirectionalRule(packet,plan,{asOf,consent=false}={}){
 const base=reviewDirectionalWarningCohort(packet,{asOf,consent});
 req(exact(plan,['format','ticker','direction','horizon','movePct','recordedAt','evaluationFrom','evaluationTo','proposedThreshold','rationale'])&&plan.format===DIRECTIONAL_RULE_REVIEW_FORMAT&&plan.ticker===base.ticker&&plan.direction===base.direction&&plan.horizon===base.horizon&&plan.movePct===base.movePct,'변경 검토 대상 불일치');
 req(instant(plan.recordedAt)!==null&&instant(plan.recordedAt)<=instant(asOf)&&day(plan.evaluationFrom)&&day(plan.evaluationTo)&&plan.evaluationFrom<=plan.evaluationTo&&new Date(instant(plan.recordedAt)).toISOString().slice(0,10)<plan.evaluationFrom&&Number.isFinite(plan.proposedThreshold)&&plan.proposedThreshold>0&&plan.proposedThreshold<1&&plan.proposedThreshold!==base.decisionThreshold&&typeof plan.rationale==='string'&&plan.rationale.trim().length>0&&plan.rationale.length<=2000,'변경 연구 기준 또는 시점 오류');
 const eligible=base.audit.filter(r=>r.anchor>=plan.evaluationFrom&&r.end<=plan.evaluationTo);
 const paired=eligible.filter(r=>r.status==='paired');
 const modified=paired.map(r=>({...r,models:r.models.map(m=>({...m,warning:m.probability>=plan.proposedThreshold}))}));
 const before=warningMetrics(packet.plan.models,paired),after=warningMetrics(packet.plan.models,modified),eventCount=paired.filter(x=>x.actual).length;
 const enough=paired.length>=50&&eventCount>=10&&paired.length-eventCount>=10;
 return {ticker:base.ticker,direction:base.direction,mode:base.mode,horizon:base.horizon,movePct:base.movePct,plan:structuredClone(plan),originalThreshold:base.decisionThreshold,proposedThreshold:plan.proposedThreshold,plannedCount:eligible.length,pairedCount:paired.length,eventCount,nonEventCount:paired.length-eventCount,minimumSampleMet:enough,audit:eligible.map(r=>({anchor:r.anchor,end:r.end,status:r.status})),comparisons:before.map((b,i)=>({modelId:b.modelId,version:b.version,before:b,after:after[i],recallChange:diff(b.recall,after[i].recall),falsePositiveRateChange:diff(b.falsePositiveRate,after[i].falsePositiveRate),precisionChange:diff(b.precision,after[i].precision)})),status:enough?'descriptive-review':'insufficient-sample',planPreregistrationVerified:false,independentHoldoutVerified:false,sourceVerified:false,approvalRequired:true,approvalGranted:false,appliedThreshold:base.decisionThreshold,actualAlertsEnabled:false,modelPromotionAllowed:false};
}
