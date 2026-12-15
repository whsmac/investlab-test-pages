// Local exploratory, one-factor-at-a-time review. No ranking or optimization.
import {reviewFedCohortPolicyLead} from './phase2-fed-cohort-policy-lead.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const factors=['lookbackDays','minScoreChange','minPersistenceDays','maxSyncDays','minMembers','minCoveragePct'];
function metrics(rows){
 const out={};
 for(const target of ['easing','tightening']){
  let tp=0,fp=0,fn=0,tn=0;
  for(const r of rows){const p=r.signal===target,a=r.actualDirection===target;if(p&&a)tp++;else if(p)fp++;else if(a)fn++;else tn++;}
  out[target]={tp,fp,fn,tn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,falsePositiveRate:fp+tn?fp/(fp+tn):null};
 }
 return out;
}
function compare(base,variant){
 req(base.audit.length===variant.audit.length,'same planned window count');
 const pairedBase=[],pairedVariant=[],coverage={both:0,baselineOnly:0,variantOnly:0,neither:0},changes=[];
 for(let i=0;i<base.audit.length;i++){
  const a=base.audit[i],b=variant.audit[i];
  req(a.anchorAt===b.anchorAt&&a.endAt===b.endAt,'same fixed window');
  const x=a.status==='included',y=b.status==='included';
  const group=x&&y?'both':x?'baselineOnly':y?'variantOnly':'neither';coverage[group]++;
  if(x&&y){
   req(a.decisionId===b.decisionId&&a.actualDirection===b.actualDirection&&a.leadDays===b.leadDays,'same decision outcome');
   pairedBase.push(a);pairedVariant.push(b);
  }
  if(a.status!==b.status||a.signal!==b.signal)changes.push({anchorAt:a.anchorAt,endAt:a.endAt,coverageGroup:group,baselineStatus:a.status,variantStatus:b.status,baselineSignal:a.signal,variantSignal:b.signal});
 }
 const bm=metrics(pairedBase),vm=metrics(pairedVariant),delta={};
 for(const k of ['easing','tightening']){
  delta[k]={};for(const f of ['precision','recall','falsePositiveRate'])delta[k][f]=bm[k][f]===null||vm[k][f]===null?null:vm[k][f]-bm[k][f];
 }
 return {coverage,pairedBaselineMetrics:bm,pairedVariantMetrics:vm,pairedMetricDeltas:delta,pairedSignalChanges:pairedBase.filter((r,i)=>r.signal!==pairedVariant[i].signal).length,changedWindows:changes};
}
export function reviewFedCohortSensitivity(p,{consent=false,asOf}={}){
 req(consent===true&&exact(p,['format','baseline','variants'])&&p.format==='INVESTLAB_FED_COHORT_SENSITIVITY_LOCAL_V1','local sensitivity consent/schema');
 req(Array.isArray(p.variants)&&p.variants.length>=1&&p.variants.length<=12,'declared variants count');
 const b=p.baseline;
 req(Array.isArray(b?.memberEvidence?.records)&&Array.isArray(b?.design?.windows)&&b.memberEvidence.records.length*b.design.windows.length*(p.variants.length+1)<=600000,'bounded comparison workload');
 const seen=new Set();
 for(const v of p.variants){
  req(exact(v,['factor','value'])&&factors.includes(v.factor)&&Number.isInteger(v.value)&&v.value!==b.design[v.factor],'one declared changed factor');
  const key=v.factor+':'+v.value;req(!seen.has(key),'duplicate variant');seen.add(key);
 }
 const baseline=reviewFedCohortPolicyLead(b,{consent:true,asOf});
 const variants=p.variants.map(v=>{
  const candidate=reviewFedCohortPolicyLead({...b,design:{...b.design,[v.factor]:v.value}},{consent:true,asOf});
  return {factor:v.factor,baselineValue:b.design[v.factor],variantValue:v.value,variantIncludedCount:candidate.includedCount,variantCoverage:candidate.coverage,variantAllIncludedMetrics:candidate.metrics,...compare(baseline,candidate)};
 });
 return {format:'INVESTLAB_FED_COHORT_SENSITIVITY_REVIEW_V1',classification:baseline.classification,visibility:'private-local-only',asOf,plannedCount:baseline.plannedCount,baselineIncludedCount:baseline.includedCount,baselineCoverage:baseline.coverage,baselineAllIncludedMetrics:baseline.metrics,variants,comparisonBasis:'same-declared-windows-and-decisions; paired-included-subset-per-variant',exploratoryOnly:true,independentSampleVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,actualPolicyLeadVerified:false,causalEffectVerified:false,optimalThresholdSelected:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}
