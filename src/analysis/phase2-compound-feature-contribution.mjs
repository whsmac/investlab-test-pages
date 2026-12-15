// Six declared research variants, common forecast and warning cohort. No training or operational change.
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {reviewWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
import {readForecastReview,reviewForecasts} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const tok=x=>typeof x==='string'&&/^[A-Za-z0-9._-]{1,100}$/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const same=(a,b)=>Array.isArray(a)&&a.length===b.length&&new Set(a).size===a.length&&b.every(x=>a.includes(x));
const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
const diff=(a,b)=>a===null||b===null?null:a-b;
const core=CORE_INDICATORS.map(x=>x.id),domains=RISK_DOMAINS.map(x=>x.id);
export const COMPOUND_GROUPS=Object.freeze({'wave-pattern':Object.freeze(['wave','pattern']),ma:Object.freeze(['ma20','ma60','ma120','ma240']),volume:Object.freeze(['volume']),risk:Object.freeze([...domains,...core])});
const added=Object.values(COMPOUND_GROUPS).flat(),variants=['baseline',...Object.keys(COMPOUND_GROUPS),'compound'];
function source(s,c){let u;try{u=new URL(s)}catch{}req(typeof s==='string'&&s.length<=2048&&u&&u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&(c==='synthetic'?u.hostname==='example.org':u.hostname!=='example.org'),'source declaration')}
export function reviewCompoundFeatureContribution(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','classification','design','models','warning','forecast','evidence','links'])&&p.format==='INVESTLAB_COMPOUND_FEATURE_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design;req(exact(d,['developmentFrom','developmentTo','holdoutFrom','holdoutTo','lockedAt','designHash','definitions','baselineFeatures'])&&[d.developmentFrom,d.developmentTo,d.holdoutFrom,d.holdoutTo].every(day)&&d.developmentFrom<=d.developmentTo&&d.developmentTo<d.holdoutFrom&&d.holdoutFrom<=d.holdoutTo&&instant(d.lockedAt)!==null&&instant(d.lockedAt)<Date.parse(d.holdoutFrom+'T00:00:00Z')&&instant(d.lockedAt)<=now&&hash(d.designHash)&&exact(d.definitions,added)&&added.every(k=>hash(d.definitions[k]))&&Array.isArray(d.baselineFeatures)&&d.baselineFeatures.length>=1&&d.baselineFeatures.length<=100&&d.baselineFeatures.every(x=>tok(x)&&!added.includes(x))&&new Set(d.baselineFeatures).size===d.baselineFeatures.length,'fixed split and feature definitions');
 req(core.length===40&&domains.length===16&&exact(p.models,variants),'registry and variant groups');
 const m=variants.map(k=>p.models[k]),ids=m.map(x=>x?.id);
 req(new Set(ids).size===variants.length,'distinct variants');
 for(let i=0;i<m.length;i++){const x=m[i],k=variants[i],features=[...d.baselineFeatures,...(k==='baseline'?[]:k==='compound'?added:COMPOUND_GROUPS[k])];req(exact(x,['id','version','parametersHash','recipeHash','trainingDataHash','trainingAvailableThrough','features'])&&tok(x.id)&&tok(x.version)&&[x.parametersHash,x.recipeHash,x.trainingDataHash].every(hash)&&instant(x.trainingAvailableThrough)!==null&&instant(x.trainingAvailableThrough)<Date.parse(d.developmentFrom+'T00:00:00Z')&&x.recipeHash===m[0].recipeHash&&x.trainingDataHash===m[0].trainingDataHash&&instant(x.trainingAvailableThrough)===instant(m[0].trainingAvailableThrough)&&same(x.features,features),'same recipe, training and exact feature additions')}
 const w=reviewWarningCohort(p.warning,{consent:true,asOf}),f=readForecastReview(p.forecast,{consent:true,asOf}),fr=reviewForecasts(p.forecast,{consent:true,asOf,ticker:w.ticker,mode:w.mode,version:'first'});
 const declared=new Map(p.warning.plan.models.map(x=>[x.id,x]));
 req(same([...declared.keys()],ids)&&m.every(x=>declared.get(x.id).version===x.version&&declared.get(x.id).parametersHash===x.parametersHash)&&f.series.every(s=>s[0].ticker===w.ticker&&s[0].mode===w.mode&&ids.includes(s[0].modelId)),'model identity');
 const windows=new Map(p.warning.plan.windows.map(x=>[x.anchor,x])),issues=new Map(p.warning.issues.map(x=>[x.anchor+'|'+x.modelId,x])),raw=new Map(f.series.map(s=>[s[0].seriesId,s[0]])),wo=new Map(p.warning.observations.map(x=>[x.date,x])),fo=new Map(f.observations.filter(x=>x.ticker===w.ticker).map(x=>[x.date,x]));
 req(Array.isArray(p.evidence)&&p.evidence.length<=windows.size*added.length&&Array.isArray(p.links)&&p.links.length<=windows.size,'bounded evidence');
 const evidence=new Map(),links=new Map();
 for(const e of p.evidence){req(exact(e,['anchor','feature','definitionHash','evidenceHash','availableAt','sourceUrl'])&&windows.has(e.anchor)&&added.includes(e.feature)&&e.definitionHash===d.definitions[e.feature],'feature identity');const key=e.anchor+'|'+e.feature;req(!evidence.has(key),'duplicate feature');if(e.evidenceHash===null)req(e.availableAt===null&&e.sourceUrl===null,'missing declaration');else{req(hash(e.evidenceHash)&&instant(e.availableAt)!==null&&instant(e.availableAt)<=now,'feature availability');source(e.sourceUrl,p.classification)}evidence.set(key,e)}
 for(const l of p.links){req(exact(l,['anchor','commonInputHash','inputHashes','featureHashes'])&&windows.has(l.anchor)&&!links.has(l.anchor)&&hash(l.commonInputHash)&&exact(l.inputHashes,variants)&&variants.every(k=>hash(l.inputHashes[k]))&&exact(l.featureHashes,added)&&added.every(k=>hash(l.featureHashes[k])),'declared input linkage');links.set(l.anchor,l)}
 const audit=[],paired={development:[],holdout:[]};let reserved='';
 for(const r of w.audit){
  const z={anchor:r.anchor,end:r.end,split:null,status:r.status,excludedFeatures:[],errors:[]};audit.push(z);
  if(r.anchor<reserved){z.status='overlap';continue}reserved=r.end;
  if(r.anchor>=d.developmentFrom&&r.end<=d.developmentTo)z.split='development';else if(r.anchor>=d.holdoutFrom&&r.end<=d.holdoutTo)z.split='holdout';else{z.status='outside-or-crosses-split';continue}
  if(r.status!=='paired')continue;
  const window=windows.get(r.anchor),cut=instant(window.inputAvailableThrough);
  if(z.split==='holdout'&&instant(d.lockedAt)>=cut){z.status='input-before-lock';continue}
  const l=links.get(r.anchor);
  z.excludedFeatures=added.flatMap(feature=>{const e=evidence.get(r.anchor+'|'+feature);return !e||e.evidenceHash===null?[{feature,status:'missing'}]:instant(e.availableAt)>cut?[{feature,status:'late'}]:!l||e.evidenceHash!==l.featureHashes[feature]?[{feature,status:'unlinked'}]:[]});
  if(z.excludedFeatures.length){z.status='incomplete-common-features';continue}
  if(!l||m.some((x,i)=>issues.get(r.anchor+'|'+x.id)?.inputHash!==l.inputHashes[variants[i]])){z.status='input-link-mismatch';continue}
  const rows=ids.map(id=>fr.rows.filter(x=>x.modelId===id&&x.baseDate===r.anchor&&x.targetDate===r.end));
  if(rows.some(x=>x.length!==1)){z.status='missing-or-duplicate-forecast';continue}
  const selected=rows.map(x=>x[0]);
  if(selected.some((x,i)=>{const o=raw.get(x.seriesId),v=m[i],issue=issues.get(r.anchor+'|'+v.id);return x.status!=='local-target-comparison'||o.modelVersion!==v.version||o.parametersHash!==v.parametersHash||o.inputHash!==issue.inputHash||instant(o.issuedAt)!==instant(window.issuedAt)||instant(o.inputAvailableThrough)!==cut||o.baseClose!==issue.referenceClose||w.mode==='declared-issued'&&instant(o.recordedAt)>=Date.parse(window.sessions[0]+'T00:00:00Z')})){z.status='forecast-link-mismatch';continue}
  if([r.anchor,r.end].some(date=>{const x=fo.get(date),y=wo.get(date);return !x||!y||x.close!==y.close||x.sourceRef!==y.sourceRef||instant(x.availableAt)!==instant(y.availableAt)})){z.status='observation-link-mismatch';continue}
  z.status='included';z.errors=selected.map(x=>({modelId:x.modelId,error:x.finalErrorReturnPctPoints,direction:x.directionMatch}));paired[z.split].push({r,z})
 }
 const summaries=Object.entries(paired).map(([split,a])=>{
  const n=a.length,events=a.filter(x=>x.r.actual).length,planned=audit.filter(x=>x.split===split).length,wm=warningMetrics(m,a.map(x=>x.r));
  const results=variants.map((variant,i)=>{const errors=a.map(x=>x.z.errors[i]);return {variant,modelId:m[i].id,n,mae:mean(errors.map(x=>Math.abs(x.error))),directionRate:mean(errors.map(x=>Number(x.direction))),bias:mean(errors.map(x=>x.error)),warning:wm[i]}});
  const b=results[0],c=results.at(-1);
  return {split,planned,n,eventCount:events,nonEventCount:n-events,minimumSampleMet:n>=50&&events>=10&&n-events>=10&&n===planned,results:results.map(x=>({...x,maeImprovement:diff(b.mae,x.mae),directionImprovement:diff(x.directionRate,b.directionRate),brierImprovement:diff(b.warning.brier,x.warning.brier),recallChange:diff(x.warning.recall,b.warning.recall),falsePositiveRateChange:diff(x.warning.falsePositiveRate,b.warning.falsePositiveRate)})),compoundVsGroups:results.slice(1,-1).map(x=>({group:x.variant,maeImprovement:diff(x.mae,c.mae),brierImprovement:diff(x.warning.brier,c.warning.brier)}))}
 });
 return {format:'INVESTLAB_COMPOUND_FEATURE_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,ticker:w.ticker,mode:w.mode,domainCount:domains.length,registryCount:core.length,groups:COMPOUND_GROUPS,plannedCount:audit.length,summaries,audit,groupedWaveAndPattern:true,interactionEffectIdentified:false,trainingEquivalenceVerified:false,inputHashContentVerified:false,firstAvailableVerified:false,calendarVerified:false,sourceIdentityVerified:false,independentHoldoutVerified:false,actualEvaluatedWindows:0,modelPromotionAllowed:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}
