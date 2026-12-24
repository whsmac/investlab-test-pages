// Declared paired ablation with a separate chronological holdout; no training or promotion.
import {CORE_INDICATORS,RISK_DOMAINS} from './phase2-core-indicators.mjs';
import {reviewSignalContribution,signalDecisionChanges} from './phase2-signal-contribution.mjs';
import {reviewWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
import {readForecastReview,reviewForecasts} from './phase2-forecast-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(x,m)=>{if(!x)throw Error(m)};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const day=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&instant(x+'T00:00:00Z')!==null;
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const mean=x=>x.length?x.reduce((a,b)=>a+b,0)/x.length:null;
const diff=(a,b)=>a===null||b===null?null:a-b;
export function reviewSignalHoldoutContribution(p,{consent=false,asOf}={}){
 const now=instant(asOf);req(consent===true&&now!==null&&exact(p,['format','classification','design','warning','ablation','forecast'])&&p.format==='INVESTLAB_SIGNAL_HOLDOUT_LOCAL_V1'&&['synthetic','user-supplied-unverified'].includes(p.classification),'local consent/schema');
 const d=p.design,core=CORE_INDICATORS.map(x=>x.id),domains=RISK_DOMAINS.map(x=>x.id);
 req(exact(d,['developmentFrom','developmentTo','holdoutFrom','holdoutTo','lockedAt','designHash','registryIds','domainIds','minimumWindows','minimumEvents'])&&[d.developmentFrom,d.developmentTo,d.holdoutFrom,d.holdoutTo].every(day)&&d.developmentFrom<=d.developmentTo&&d.developmentTo<d.holdoutFrom&&d.holdoutFrom<=d.holdoutTo&&instant(d.lockedAt)!==null&&instant(d.lockedAt)<Date.parse(d.holdoutFrom+'T00:00:00Z')&&instant(d.lockedAt)<=now&&hash(d.designHash)&&Number.isInteger(d.minimumWindows)&&d.minimumWindows>=1&&d.minimumWindows<=2000&&Number.isInteger(d.minimumEvents)&&d.minimumEvents>=1&&d.minimumEvents<=d.minimumWindows,'declared split and lock');
 const sameIds=(x,y)=>Array.isArray(x)&&x.length===y.length&&new Set(x).size===x.length&&y.every(v=>x.includes(v));
 req(core.length===40&&domains.length===16&&sameIds(d.registryIds,core)&&sameIds(d.domainIds,domains),'preserve existing registry');
 const w=reviewWarningCohort(p.warning,{consent:true,asOf}),a=reviewSignalContribution(p.warning,p.ablation,{consent:true,asOf});
 const variants=[p.ablation.baseline,p.ablation.augmented],ids=variants.map(x=>x.id);
 req(p.warning.plan.models.length===2&&sameIds(p.warning.plan.models.map(x=>x.id),ids)&&!core.includes(p.ablation.signal.id)&&variants.every(v=>instant(v.trainingAvailableThrough)<Date.parse(d.developmentFrom+'T00:00:00Z')),'fixed variants, new feature and training cutoff');
 const f=readForecastReview(p.forecast,{consent:true,asOf}),fr=reviewForecasts(p.forecast,{consent:true,asOf,ticker:w.ticker,mode:w.mode,version:'first'});
 req(f.series.every(s=>s[0].ticker===w.ticker&&s[0].mode===w.mode&&ids.includes(s[0].modelId)),'forecast cohort identity');
 const raw=new Map(f.series.map(s=>[s[0].seriesId,s[0]])),obs=new Map(f.observations.filter(o=>o.ticker===w.ticker).map(o=>[o.date,o])),wo=new Map(p.warning.observations.map(o=>[o.date,o])),windows=new Map(p.warning.plan.windows.map(x=>[x.anchor,x])),issues=new Map(p.warning.issues.map(i=>[i.anchor+'|'+i.modelId,i])),ab=new Map(a.audit.map(x=>[x.anchor,x]));
 const audit=[],paired={development:[],holdout:[]};

 for(const r of w.audit){
  const z={anchor:r.anchor,end:r.end,split:null,status:r.status,warningOutcomeKnown:!!r.outcomeExposureDates,outcomeExposureDates:r.outcomeExposureDates??[]};
  // Keep the warning cohort's original reservations, including missing windows.
  // Attribute overlaps to their split before counting planned vs admitted.
  if(r.anchor>=d.developmentFrom&&r.end<=d.developmentTo)z.split='development';
  else if(r.anchor>=d.holdoutFrom&&r.end<=d.holdoutTo)z.split='holdout';
  else{z.status=r.status==='overlap'?'overlap':'outside-or-crosses-split';audit.push(z);continue}
  if(r.status!=='paired'||ab.get(r.anchor)?.status!=='included'){z.status=ab.get(r.anchor)?.status??r.status;audit.push(z);continue}
  const window=windows.get(r.anchor);
  if(z.split==='holdout'&&instant(window.issuedAt)<=instant(d.lockedAt)){z.status='issue-not-after-lock';audit.push(z);continue}
  const rows=ids.map(id=>fr.rows.filter(x=>x.modelId===id&&x.baseDate===r.anchor&&x.targetDate===r.end));
  if(rows.some(x=>x.length!==1)){z.status='missing-or-duplicate-forecast';audit.push(z);continue}
  const selected=rows.map(x=>x[0]);
  if(selected.some((x,k)=>{const o=raw.get(x.seriesId),i=issues.get(r.anchor+'|'+ids[k]),v=variants[k];return x.status!=='local-target-comparison'||o.modelVersion!==v.version||o.parametersHash!==v.parametersHash||o.inputHash!==i.inputHash||instant(o.issuedAt)!==instant(window.issuedAt)||instant(o.inputAvailableThrough)!==instant(window.inputAvailableThrough)||o.baseClose!==i.referenceClose||w.mode==='declared-issued'&&instant(o.recordedAt)>=Date.parse(window.sessions[0]+'T00:00:00Z')})){z.status='forecast-link-mismatch';audit.push(z);continue}
  if([r.anchor,r.end].some(date=>{const x=obs.get(date),y=wo.get(date);return !x||!y||x.close!==y.close||x.sourceRef!==y.sourceRef||instant(x.availableAt)!==instant(y.availableAt)})){z.status='observation-link-mismatch';audit.push(z);continue}
  if(z.split==='development'){
   // A delayed intermediate close may change the first crossing even if both
   // endpoint closes were available. Respect the original UTC maturity guard.
   const lock=instant(d.lockedAt);
   const recorded=Math.max(...selected.map(x=>instant(x.recordedAt)),
    ...ids.map(id=>instant(issues.get(r.anchor+'|'+id).recordedAt)));
   const available=Math.max(...window.sessions.map(date=>instant(wo.get(date).availableAt)));
   z.lockStatus=recorded>lock?'record-late':available>lock?'close-late':
    r.end>=new Date(lock).toISOString().slice(0,10)?'not-mature':'ready';
  }
  z.timing=w.mode==='historical-simulation'?'simulation':
   r.timing==='at-issue'&&selected.every(x=>instant(x.recordedAt)===instant(x.issuedAt))?'at-issue':'delayed';
  const pairedWarning=ab.get(r.anchor);
  z.brierImprovement=pairedWarning.brierImprovement;
  z.warningChange=Number(pairedWarning.augmentedWarning)-Number(pairedWarning.baselineWarning);
  z.status='included';z.actualWarningEvent=r.actual;z.errors=selected.map(x=>({modelId:x.modelId,errorPctPoints:x.finalErrorReturnPctPoints,directionMatch:x.directionMatch}));paired[z.split].push({row:r,z});audit.push(z);
 }
 const summarize=([split,rows])=>{
  const n=rows.length,events=rows.filter(x=>x.row.actual).length,warning=warningMetrics(variants,rows.map(x=>x.row));
  const forecasts=ids.map(modelId=>{const errors=rows.map(x=>x.z.errors.find(e=>e.modelId===modelId));return {modelId,n,maePctPoints:mean(errors.map(e=>Math.abs(e.errorPctPoints))),meanSignedErrorPctPoints:mean(errors.map(e=>e.errorPctPoints)),directionRate:mean(errors.map(e=>Number(e.directionMatch)))}});
  const planned=audit.filter(x=>x.split===split).length;
  const changes=signalDecisionChanges(rows.map(({row,z})=>({...ab.get(row.anchor),timing:z.timing})));
  const effects=rows.map(({row,z})=>({
   anchor:z.anchor,end:z.end,timing:z.timing,
   mae:Math.abs(z.errors[0].errorPctPoints)-Math.abs(z.errors[1].errorPctPoints),
   brier:ab.get(row.anchor).brierImprovement
  }));
  return {split,changes,sensitivity:effectSensitivity(effects),planned,n,eventCount:events,nonEventCount:n-events,excluded:planned-n,declaredMinimumMet:n>=d.minimumWindows&&events>=d.minimumEvents&&n-events>=d.minimumEvents&&n===planned,forecasts,warning,maeImprovement:diff(forecasts[0].maePctPoints,forecasts[1].maePctPoints),directionRateImprovement:diff(forecasts[1].directionRate,forecasts[0].directionRate),brierImprovement:diff(warning[0].brier,warning[1].brier),recallChange:diff(warning[1].recall,warning[0].recall),falsePositiveRateChange:diff(warning[1].falsePositiveRate,warning[0].falsePositiveRate),missRateChange:diff(warning[1].missRate,warning[0].missRate)}
 };
 const summaries=Object.entries(paired).map(summarize);
 const atLock=summarize(['development',paired.development.filter(x=>x.z.lockStatus==='ready')]);
 // Keep the original rows and reservations. A late record on either side
 // removes the pair from the simultaneous subset, without admitting replacements.
 const atIssue=Object.entries(paired).map(([split,rows])=>
  summarize([split,rows.filter(x=>x.z.timing==='at-issue')]));
 const validation=summaries[1];
 const comparisons=['maeImprovement','directionRateImprovement','brierImprovement','recallChange','falsePositiveRateChange'].map(key=>{
  const scale=key==='falsePositiveRateChange'?-1:1;
  const normalize=x=>x===null?null:Math.abs(x)<1e-12?0:x*scale;
  const before=normalize(atLock[key]),after=normalize(validation[key]);
  return {key,before,after,reversal:before===null||after===null?null:before*after<0};
 });
 return {atLock,atIssue,comparisons,format:'INVESTLAB_SIGNAL_HOLDOUT_REVIEW_V1',classification:p.classification,visibility:'private-local-only',asOf,ticker:w.ticker,mode:w.mode,horizonSessions:w.horizon,registryCount:core.length,domainCount:domains.length,signalId:p.ablation.signal.id,designHash:d.designHash,plannedCount:audit.length,summaries,audit,commonForecastWarningCohort:true,declaredSplitNotIndependentAttestation:true,trainingEquivalenceVerified:false,designLockVerified:false,calendarVerified:false,firstAvailableVerified:false,sourceIdentityVerified:false,statisticalSufficiencyVerified:false,actualEvaluatedWindows:0,modelPromotionAllowed:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0}
}

// Leave one admitted window out without admitting overlapping replacements.
// Positive means lower error for the augmented model, for both measures.
function effectSensitivity(effects){
 const n=effects.length;
 const sign=x=>Math.abs(x)<=1e-12?0:Math.sign(x);
 function metric(name){
  const total=effects.reduce((sum,r)=>sum+r[name],0);
  const full=n?total/n:null;
  if(n<2)return {full,min:null,max:null,reversals:[],ties:[],departures:[]};
  const base=sign(full),reversals=[],ties=[],departures=[];
  let min=Infinity,max=-Infinity;
  for(const x of effects){
   const remaining=(total-x[name])/(n-1),direction=sign(remaining);
   min=Math.min(min,remaining);max=Math.max(max,remaining);
   const item={anchor:x.anchor,end:x.end,remaining};
   if(base*direction<0)reversals.push(item);
   else if(base&&!direction)ties.push(item);
   else if(!base&&direction)departures.push(item);
  }
  return {full,min,max,reversals,ties,departures};
 }
 const discordant=effects.filter(x=>sign(x.mae)*sign(x.brier)<0);
 return {n,mae:metric('mae'),brier:metric('brier'),discordant};
}
