// Declared research hypothesis only. No default risk direction or calibrated thresholds.
import {CORE_INDICATORS} from './phase2-core-indicators.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const INDICATOR_DIRECTION_FORMAT='INVESTLAB_INDICATOR_DIRECTION_REVIEW_V1';
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
const req=(ok,m)=>{if(!ok)throw Error(m);};
const txt=x=>typeof x==='string'&&x.trim()===x&&x.length>0&&x.length<=500;
const finite=Number.isFinite,day=86400000;
// Evidence-bounded research episodes; a missing interval is never an observed release.
function summarizeDirectionEpisodes(points){
 const episodes=[];let episode=null,previousReleaseAt=null;
 const finish=(reason,p=null)=>{
  if(!episode)return;
  episodes.push({...episode,closureReason:reason,nextCheckAt:p?.asOf??null,closureObservationDate:reason==='exit-observed'||reason==='entry-not-confirmed'?p.observationDate:null,observedSpanDays:(instant(episode.lastObservedAt)-instant(episode.firstObservedAt))/day,continuousDurationVerified:false});
  episode=null;
 };
 for(const p of points){
  if(p.continuityBreak||p.state==='unknown'){
   finish(p.continuityBreak??'unavailable-or-incomparable',p);previousReleaseAt=null;
  }
  if(p.state==='unknown')continue;
  if(p.state==='candidate'||p.state==='active'){
   if(!episode)episode={firstObservedAt:p.asOf,lastObservedAt:p.asOf,firstObservationDate:p.observationDate,lastObservationDate:p.observationDate,activatedAt:null,previousReleaseAt:null,checks:0,distinctObservations:0};
   episode.lastObservedAt=p.asOf;episode.lastObservationDate=p.observationDate;episode.checks++;
   if(p.reason==='new-observation')episode.distinctObservations++;
   if(p.state==='active'&&!episode.activatedAt){episode.activatedAt=p.asOf;episode.previousReleaseAt=previousReleaseAt;previousReleaseAt=null;}
   continue;
  }
  if(p.state==='released'&&episode?.activatedAt&&p.reason==='new-observation'){
   finish('exit-observed',p);previousReleaseAt=p.asOf;
  }else if(p.state==='not-met'&&episode)finish('entry-not-confirmed',p);
 }
 finish('open-at-last-check');
 return {episodes,activatedCount:episodes.filter(e=>e.activatedAt!==null).length,observedReleaseCount:episodes.filter(e=>e.closureReason==='exit-observed').length,entryNotConfirmedCount:episodes.filter(e=>e.closureReason==='entry-not-confirmed').length,interruptedCount:episodes.filter(e=>!['exit-observed','entry-not-confirmed','open-at-last-check'].includes(e.closureReason)).length,reentryAfterObservedReleaseCount:episodes.filter(e=>e.previousReleaseAt!==null).length,actualRiskReleaseVerified:false,continuousDurationVerified:false};
}
export function reviewIndicatorDirections(plan,{ticker,snapshots,now}={}){
 const base={ticker,actualRiskDirection:null,actualAlertsEnabled:false,modelEligible:false,sourceVerified:false,preregistrationVerified:false,calendarVerified:false,thresholdValidated:false};
 if(plan===undefined)return {...base,status:'not-declared',rules:[]};
 req(exact(plan,['format','ticker','recordedAt','rules'])&&plan.format===INDICATOR_DIRECTION_FORMAT&&['NDX','SPX'].includes(ticker)&&plan.ticker===ticker&&instant(plan.recordedAt)!==null&&instant(now)!==null&&instant(plan.recordedAt)<instant(snapshots[0].asOf)&&instant(plan.recordedAt)<=instant(now),'방향 가설 기록시점 또는 지수 오류');
 req(Array.isArray(plan.rules)&&plan.rules.length>=1&&plan.rules.length<=40&&new Set(plan.rules.map(r=>r?.indicatorId)).size===plan.rules.length,'방향 가설 범위/중복 오류');
 const rules=plan.rules.map(r=>{
  const reg=CORE_INDICATORS.find(i=>i.id===r?.indicatorId);
  req(exact(r,['indicatorId','sourceId','unit','orientation','baseline','enterPercentile','exitPercentile','minObservations','maxGapDays','rationale'])&&reg&&txt(r.sourceId)&&txt(r.unit)&&['high','low'].includes(r.orientation)&&['pooled','sameCalendarMonth'].includes(r.baseline)&&(r.baseline!=='sameCalendarMonth'||['월간','분기'].includes(reg.frequency))&&finite(r.enterPercentile)&&finite(r.exitPercentile)&&r.exitPercentile>=0&&r.enterPercentile<=100&&r.exitPercentile<r.enterPercentile&&Number.isInteger(r.minObservations)&&r.minObservations>=2&&r.minObservations<=10&&Number.isInteger(r.maxGapDays)&&r.maxGapDays>=1&&r.maxGapDays<=370&&txt(r.rationale),'지표 방향/진입/해제 연구조건 오류');
  let lastDate=null,lastSignature=null,count=0,active=false,state='unknown',lastCheckpoint=null;
  const points=snapshots.map(s=>{
   const i=s.indicators.find(x=>x.id===r.indicatorId),d=i?.historicalDistribution?.[r.baseline],obs=i?.latest;
   const out={asOf:s.asOf,observationDate:obs?.observationDate??null,availableAt:obs?.availableAt??null,versionId:obs?.versionId??null,rawPercentile:null,orientedPercentile:null,distinctObservationCount:0,state:'unknown',reason:null,continuityBreak:null};
   const gap=lastCheckpoint!==null&&(instant(s.asOf)-lastCheckpoint)/day>r.maxGapDays;lastCheckpoint=instant(s.asOf);
   const reset=()=>{count=0;active=false;state='unknown';};
   if(gap){reset();out.continuityBreak='checkpoint-gap';}
   if(i?.sourceId!==r.sourceId||i?.unit!==r.unit||i?.status!=='available-for-review'||d?.status!=='descriptive'||!finite(d.percentile)||!obs){reset();return {...out,reason:'unavailable-or-incomparable',continuityBreak:'unavailable-or-incomparable'};}
   const p=r.orientation==='high'?d.percentile:100-d.percentile;
   out.rawPercentile=d.percentile;out.orientedPercentile=p;
   const date=obs.observationDate,sig=JSON.stringify([obs.versionId,obs.value,obs.availableAt,d.percentile,d.numericCount,d.firstDate,d.lastDate,d.mean,d.sampleStdDev]);
   if(lastDate!==null&&date<=lastDate){
    if(date!==lastDate||sig!==lastSignature){reset();return {...out,reason:'revised-or-nonadvancing',continuityBreak:'revised-or-nonadvancing'};}
    return {...out,distinctObservationCount:count,state,reason:'same-observation-not-counted'};
   }
   if(lastDate!==null&&(Date.parse(date+'T00:00:00Z')-Date.parse(lastDate+'T00:00:00Z'))/day>r.maxGapDays){reset();out.continuityBreak=out.continuityBreak??'observation-gap';}
   lastDate=date;lastSignature=sig;
   if(active&&p<=r.exitPercentile){active=false;count=0;state='released';}
   else if(active){state='active';}
   else if(p>=r.enterPercentile){count++;active=count>=r.minObservations;state=active?'active':'candidate';}
   else{count=0;state='not-met';}
   return {...out,distinctObservationCount:count,state,reason:'new-observation'};
  });
  return {...r,label:reg.label,domainId:reg.domainId,frequency:reg.frequency,points,current:points.at(-1),episodeReview:summarizeDirectionEpisodes(points)};
 });
 return {...base,status:'research-only',recordedAt:plan.recordedAt,rules};
}
