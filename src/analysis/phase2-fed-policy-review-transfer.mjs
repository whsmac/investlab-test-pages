// Private local aggregate transfer only. This contract is not authentication.
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
import {reviewFedCohortSensitivity} from './phase2-fed-cohort-sensitivity.mjs';
export const FED_POLICY_REVIEW_FORMAT='INVESTLAB_FED_POLICY_AGGREGATE_LOCAL_V1';
export const MAX_FED_POLICY_REVIEW_BYTES=100000;
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const flags=['sourceIdentityVerified','firstAvailableVerified','votingRosterVerified','stanceClassificationVerified','decisionHistoryCompleteVerified','independentSampleVerified','actualPolicyLeadVerified','causalEffectVerified','optimalThresholdSelected','modelEligible','alertEligible','sharedPublicationAllowed'];
const directions=['easing','tightening'],cells=['tp','fp','fn','tn'];
const factorLimits={lookbackDays:[1,365],minScoreChange:[1,6],minPersistenceDays:[1,365],maxSyncDays:[0,365],minMembers:[2,30],minCoveragePct:[1,100]};
const statuses=['pending','included','multiple-decisions','no-declared-decision','decision-unavailable','mixed-policy-range','insufficient-cohort-coverage','opposing-cohort-changes','unconfirmed-or-unsynchronized-change'];
const integer=(x,min,max)=>Number.isInteger(x)&&x>=min&&x<=max;
const n=(x,max=300)=>integer(x,0,max);
const sum=x=>Object.values(x).reduce((a,b)=>a+b,0);
const counts=m=>Object.fromEntries(directions.map(d=>[d,Object.fromEntries(cells.map(k=>[k,m[d][k]]))]));
function checkCoverage(c,total,included){
 req(c&&typeof c==='object'&&!Array.isArray(c)&&Object.entries(c).every(([k,v])=>statuses.includes(k)&&n(v,total))&&sum(c)===total&&(c.included??0)===included,'coverage arithmetic');
}
function checkMetrics(m,total){
 req(exact(m,directions),'direction count schema');
 for(const d of directions)req(exact(m[d],cells)&&Object.values(m[d]).every(x=>n(x,total))&&sum(m[d])===total,'confusion count arithmetic');
 req(directions.reduce((s,d)=>s+m[d].tp+m[d].fn,0)<=total&&directions.reduce((s,d)=>s+m[d].tp+m[d].fp,0)<=total,'mutually exclusive direction totals');
}
const subset=(a,b)=>directions.every(d=>cells.every(k=>a[d][k]<=b[d][k]));
const rates=m=>Object.fromEntries(directions.map(d=>{const {tp,fp,fn,tn}=m[d];return [d,{tp,fp,fn,tn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,falsePositiveRate:fp+tn?fp/(fp+tn):null}]}));
export function buildFedPolicyReviewTransfer(p,{consent=false,asOf}={}){
 req(consent===true,'explicit consent required');
 const a=reviewFedCohortSensitivity(p,{consent:true,asOf});
 const out={format:FED_POLICY_REVIEW_FORMAT,classification:a.classification,visibility:'private-local-only',asOf:a.asOf,plannedCount:a.plannedCount,baselineIncludedCount:a.baselineIncludedCount,baselineCoverage:a.baselineCoverage,baselineCounts:counts(a.baselineAllIncludedMetrics),variants:a.variants.map(v=>({factor:v.factor,baselineValue:v.baselineValue,variantValue:v.variantValue,variantIncludedCount:v.variantIncludedCount,variantCoverage:v.variantCoverage,overlap:v.coverage,variantCounts:counts(v.variantAllIncludedMetrics),pairedBaselineCounts:counts(v.pairedBaselineMetrics),pairedVariantCounts:counts(v.pairedVariantMetrics),pairedSignalChanges:v.pairedSignalChanges})),exploratoryOnly:true,...Object.fromEntries(flags.map(k=>[k,false])),requests:0,databaseWrites:0};
 readFedPolicyReviewTransfer(out,{consent:true});
 return out;
}
export function readFedPolicyReviewTransfer(p,{consent=false}={}){
 req(consent===true&&exact(p,['format','classification','visibility','asOf','plannedCount','baselineIncludedCount','baselineCoverage','baselineCounts','variants','exploratoryOnly',...flags,'requests','databaseWrites'])&&p.format===FED_POLICY_REVIEW_FORMAT&&p.visibility==='private-local-only'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local transfer consent/schema');
 req(instant(p.asOf)!==null&&p.exploratoryOnly===true&&flags.every(k=>p[k]===false)&&p.requests===0&&p.databaseWrites===0,'unverified-only flags');
 req(integer(p.plannedCount,1,300)&&n(p.baselineIncludedCount,p.plannedCount)&&Array.isArray(p.variants)&&p.variants.length>=1&&p.variants.length<=12,'planned denominator');
 checkCoverage(p.baselineCoverage,p.plannedCount,p.baselineIncludedCount);checkMetrics(p.baselineCounts,p.baselineIncludedCount);
 const seen=new Set(),baselines=new Map();
 const variants=p.variants.map(v=>{
  req(exact(v,['factor','baselineValue','variantValue','variantIncludedCount','variantCoverage','overlap','variantCounts','pairedBaselineCounts','pairedVariantCounts','pairedSignalChanges'])&&Object.hasOwn(factorLimits,v.factor),'variant schema');
  const limits=factorLimits[v.factor],key=v.factor+':'+v.variantValue;
  req(integer(v.baselineValue,...limits)&&integer(v.variantValue,...limits)&&v.baselineValue!==v.variantValue&&!seen.has(key)&&(!baselines.has(v.factor)||baselines.get(v.factor)===v.baselineValue),'declared factor identity');
  seen.add(key);baselines.set(v.factor,v.baselineValue);
  req(n(v.variantIncludedCount,p.plannedCount)&&exact(v.overlap,['both','baselineOnly','variantOnly','neither'])&&Object.values(v.overlap).every(x=>n(x,p.plannedCount))&&sum(v.overlap)===p.plannedCount&&v.overlap.both+v.overlap.baselineOnly===p.baselineIncludedCount&&v.overlap.both+v.overlap.variantOnly===v.variantIncludedCount&&n(v.pairedSignalChanges,v.overlap.both),'paired denominator');
  checkCoverage(v.variantCoverage,p.plannedCount,v.variantIncludedCount);checkMetrics(v.variantCounts,v.variantIncludedCount);checkMetrics(v.pairedBaselineCounts,v.overlap.both);checkMetrics(v.pairedVariantCounts,v.overlap.both);
  req(subset(v.pairedBaselineCounts,p.baselineCounts)&&subset(v.pairedVariantCounts,v.variantCounts)&&directions.every(d=>v.pairedBaselineCounts[d].tp+v.pairedBaselineCounts[d].fn===v.pairedVariantCounts[d].tp+v.pairedVariantCounts[d].fn),'paired outcome/subset mismatch');
  // At least the largest cell count change requires a changed prediction.
  req(directions.every(d=>cells.every(k=>Math.abs(v.pairedBaselineCounts[d][k]-v.pairedVariantCounts[d][k])<=v.pairedSignalChanges)),'paired signal change count');
  const b=rates(v.pairedBaselineCounts),a=rates(v.pairedVariantCounts);
  const deltas=Object.fromEntries(directions.map(d=>[d,Object.fromEntries(['precision','recall','falsePositiveRate'].map(k=>[k,b[d][k]===null||a[d][k]===null?null:a[d][k]-b[d][k]]))]));
  return {factor:v.factor,baselineValue:v.baselineValue,variantValue:v.variantValue,variantIncludedCount:v.variantIncludedCount,variantCoverage:{...v.variantCoverage},overlap:{...v.overlap},variantAllIncludedMetrics:rates(v.variantCounts),pairedBaselineMetrics:b,pairedVariantMetrics:a,pairedMetricDeltas:deltas,pairedSignalChanges:v.pairedSignalChanges};
 });
 return {classification:p.classification,visibility:p.visibility,asOf:p.asOf,plannedCount:p.plannedCount,baselineIncludedCount:p.baselineIncludedCount,baselineCoverage:{...p.baselineCoverage},baselineAllIncludedMetrics:rates(p.baselineCounts),variants,structureChecked:true,originalsAuthenticated:false,actualPolicyLeadVerified:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false};
}
export function parseFedPolicyReviewTransfer(text,{consent=false}={}){
 req(consent===true&&typeof text==='string'&&text.length<=MAX_FED_POLICY_REVIEW_BYTES&&new TextEncoder().encode(text).length<=MAX_FED_POLICY_REVIEW_BYTES,'local transfer size/consent');
 return readFedPolicyReviewTransfer(JSON.parse(text),{consent:true});
}
