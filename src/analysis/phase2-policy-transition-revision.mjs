// Descriptive matched-window forecast revision review; no ranking or model.
import {reviewPolicyTransitionTiming} from './phase2-policy-transition-timing.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const DAY=86400000;
const req=(v,m)=>{if(!v)throw Error(m)};
function score(actual,f){
 const a=Date.parse(actual),lo=Date.parse(f.expectedFrom),hi=Date.parse(f.expectedTo);
 const signed=a<lo?(a-lo)/DAY:a>hi?(a-hi)/DAY:0;
 return {midpointDistanceDays:Math.abs(a-(lo+hi)/2)/DAY,hit:signed===0,signedOutsideDays:signed,absoluteOutsideDays:Math.abs(signed),intervalWidthDays:(hi-lo)/DAY};
}
function summarize(rows){
 const n=rows.length,mean=(key,field)=>n?rows.reduce((s,r)=>s+r[key][field],0)/n:null;
 const hits=key=>rows.filter(r=>r[key].hit).length;
 const improved=rows.filter(r=>r.latest.absoluteOutsideDays<r.initial.absoluteOutsideDays).length;
 const worsened=rows.filter(r=>r.latest.absoluteOutsideDays>r.initial.absoluteOutsideDays).length;
 const metric=key=>({hits:hits(key),hitRate:n?hits(key)/n:null,meanAbsoluteOutsideDays:mean(key,'absoluteOutsideDays'),meanSignedOutsideDays:mean(key,'signedOutsideDays'),meanIntervalWidthDays:mean(key,'intervalWidthDays')});
 const gained=rows.filter(r=>!r.initial.hit&&r.latest.hit);
 const lost=rows.filter(r=>r.initial.hit&&!r.latest.hit);
 const gainedWider=gained.filter(r=>r.latest.intervalWidthDays>r.initial.intervalWidthDays);
 return {gained:gained.length,lost:lost.length,
  gainedWider:gainedWider.length,
  gainedWiderWithoutCloserMidpoint:gainedWider.filter(r=>r.latest.midpointDistanceDays>=r.initial.midpointDistanceDays).length,
  bothHit:hits('initial')-lost.length,bothMiss:n-hits('initial')-gained.length,
  pairedCount:n,initial:metric('initial'),latest:metric('latest'),improved,worsened,unchanged:n-improved-worsened,widened:rows.filter(r=>r.latest.intervalWidthDays>r.initial.intervalWidthDays).length,narrowed:rows.filter(r=>r.latest.intervalWidthDays<r.initial.intervalWidthDays).length};
}
export function reviewPolicyTransitionRevisions(p,{consent=false,asOf}={}){
 const base=reviewPolicyTransitionTiming(p,{consent,asOf});
 const byId=new Map(p.forecasts.map(f=>[f.id,f])),sources=[];
 for(const sourceId of p.design.sources){
  const audit=[];
  for(const w of base.audit){
   const f=w.forecasts.find(x=>x.sourceId===sourceId);
   const row={windowId:w.windowId,kind:w.kind,status:'pending',initial:null,latest:null,initialForecastId:null,latestForecastId:null,declaredDecisionId:null,declaredDecisionDate:null,revisionLagDays:null};
   audit.push(row);
   if(w.status!=='declared-transition-observed'){row.status=w.status;continue;}
   if(!f||f.status!=='declared'){row.status=f?.status??'no-declared-forecast';continue;}
   if(!f.firstForecastId){row.status='ambiguous-initial';continue;}
   if(f.firstForecastId===f.latestForecastId){row.status='no-distinct-revision';continue;}
   const initial=byId.get(f.firstForecastId),latest=byId.get(f.latestForecastId);
   req(initial&&latest&&initial.sourceId===sourceId&&latest.sourceId===sourceId&&initial.windowId===w.windowId&&latest.windowId===w.windowId,'matched forecast lineage');
   const a=instant(initial.publishedAt),b=instant(latest.publishedAt);
   req(b>a&&instant(initial.availableAt)<=instant(w.anchorAt)&&instant(latest.availableAt)<=instant(w.anchorAt),'revision chronology');
   row.status='paired';row.initial=score(w.firstDeclaredDate,initial);row.latest=score(w.firstDeclaredDate,latest);row.initialForecastId=initial.id;row.latestForecastId=latest.id;row.declaredDecisionId=w.firstDeclaredDecisionId;row.declaredDecisionDate=w.firstDeclaredDate;row.revisionLagDays=(b-a)/DAY;
  }
  const paired=audit.filter(r=>r.status==='paired'),coverage={};for(const r of audit)coverage[r.status]=(coverage[r.status]??0)+1;
  const byKind=Object.fromEntries(['first-hold-after-hike','first-cut','first-hold'].map(k=>[k,summarize(paired.filter(r=>r.kind===k))]));
  sources.push({sourceId,plannedCount:audit.length,coverage,summary:summarize(paired),byKind,audit});
 }
 return {format:'INVESTLAB_POLICY_TRANSITION_REVISION_REVIEW_V1',classification:base.classification,visibility:'private-local-only',asOf,plannedWindowCount:base.plannedCount,sources,comparisonBasis:'same-source-same-window-same-declared-decision',intervalWidthReported:true,firstDeclaredNotFirstActual:true,decisionHistoryCompleteVerified:false,sourceIdentityVerified:false,firstAvailableVerified:false,independentSampleVerified:false,actualForecastSkillVerified:false,causalEffectVerified:false,crossSourceRankingComputed:false,modelEligible:false,alertEligible:false,sharedPublicationAllowed:false,requests:0,databaseWrites:0};
}
