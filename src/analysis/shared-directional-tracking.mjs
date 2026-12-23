// D9-C4: immutable synthetic pre-window record and later observation checkpoints.
// Dates are explicitly planned observations, not verified exchange sessions.
import {reviewDirectionalForecastCandidate} from './shared-directional-forecast-candidate.mjs';
import {reviewDirectionalWarningCohort} from './phase2-warning-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const exact=(o,k)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).length===k.length&&k.every(x=>Object.hasOwn(o,x));
export const DIRECTIONAL_TRACKING_FORMAT='INVESTLAB_DIRECTIONAL_TRACKING_LOCAL_V1';
export function createDirectionalTracking(packet,{anchor,recordedAt,context,consent=false}={}){
 const r=reviewDirectionalForecastCandidate(packet,{asOf:recordedAt,anchor,context,consent});
 req(r.status==='review-candidate','관측 시작 전 발행 선언 검토 후보만 보존 가능');
 const w=packet.plan.windows.find(x=>x.anchor===anchor);
 const frozen={format:packet.format,plan:{...packet.plan,windows:[w]},observations:packet.observations.filter(x=>x.date===anchor),issues:packet.issues.filter(x=>x.anchor===anchor)};
 const snapshot={format:DIRECTIONAL_TRACKING_FORMAT,recordedAt,anchor,context:structuredClone(context),packet:structuredClone(frozen)};
 // Validate the minimal snapshot independently of the source packet.
 req(reviewDirectionalForecastCandidate(snapshot.packet,{asOf:recordedAt,anchor,context,consent:true}).status==='review-candidate','보존 자료 검증 실패');
 return snapshot;
}
// A gap ends the usable prefix. Only an observed non-hit can close a run.
// These spans describe prices, not independently issued alerts.
function directionalSpans(sessions,by,utcDay,base,direction,limit){
 const runs=[];
 let active=null,count=0,known=-Infinity;
 for(const date of sessions){
  if(date>=utcDay||!by.has(date))break;
  const row=by.get(date);
  known=Math.max(known,instant(row.availableAt));
  count++;
  const change=100*(row.close/base-1),move=direction==='up'?change:-change;
  if(move>=limit-1e-10){
   if(!active){
    active={start:date,startKnownAt:new Date(known).toISOString(),length:0,peakDate:date,
     peakChangePct:change,exit:null,exitKnownAt:null};
    runs.push(active);
   }
   active.length++;
   active.last=date;
   if(move>Math.abs(active.peakChangePct)){
    active.peakDate=date;active.peakChangePct=change;
   }
  }else if(active){
   active.exit=date;active.exitKnownAt=new Date(known).toISOString();active=null;
  }
 }
 const stop=count===sessions.length?'end':sessions[count]>=utcDay?'pending':'gap';
 return {count,through:count?sessions[count-1]:null,stop,next:sessions[count]??null,runs,
  hitCount:runs.reduce((n,x)=>n+x.length,0),longest:Math.max(0,...runs.map(x=>x.length))};
}

export function reviewDirectionalTracking(snapshot,observations,{asOf,consent=false}={}){
 req(consent===true&&exact(snapshot,['format','recordedAt','anchor','context','packet'])&&snapshot.format===DIRECTIONAL_TRACKING_FORMAT&&instant(asOf)!==null&&instant(snapshot.recordedAt)!==null&&instant(snapshot.recordedAt)<=instant(asOf),'추적 자료 또는 시점 오류');
 const p=snapshot.packet,anchor=snapshot.anchor;
 req(p?.plan?.windows?.length===1&&p.plan.windows[0].anchor===anchor&&p.observations?.length===1&&p.observations[0].date===anchor&&p.issues?.every(i=>i.anchor===anchor),'보존 범위 오류');
 const pre=reviewDirectionalForecastCandidate(p,{asOf:snapshot.recordedAt,anchor,context:snapshot.context,consent:true});
 req(pre.status==='review-candidate','사전 기록 재검증 실패');
 const sessions=p.plan.windows[0].sessions,allowed=new Set(sessions);
 req(Array.isArray(observations)&&observations.length<=sessions.length&&observations.every(o=>allowed.has(o?.date)),'관측 계획 외 자료 금지');
 const full={...structuredClone(p),observations:[...p.observations,...structuredClone(observations)]};
 const cohort=reviewDirectionalWarningCohort(full,{asOf,consent:true}),base=p.observations[0].close,by=new Map(observations.map(o=>[o.date,o])),utcDay=new Date(instant(asOf)).toISOString().slice(0,10);
 const n=sessions.length,limits=[...new Set([5,10,20,60,120,240,n].filter(v=>v<=n))].sort((a,b)=>a-b);
 const checkpoints=limits.map((count,index)=>{
  const dates=sessions.slice(0,count),end=dates.at(-1),rows=dates.map(d=>by.get(d)),missing=rows.filter(x=>!x).length;
  const status=end>=utcDay?'pending':missing?'missing-observation':'observed-candidate';
  const returns=status==='observed-candidate'?rows.map(o=>100*(o.close/base-1)):[];
  // An absent future date is not a data gap. Today's UTC session remains provisional.
  const gaps=dates.filter((d,i)=>d<utcDay&&!rows[i]);
  const openCount=dates.filter(d=>d>=utcDay).length;
  const prev=index?limits[index-1]:0;
  let movement=null;
  if(returns.length){
   const sign=pre.direction==='up'?1:-1;
   const crosses=x=>sign*x>=pre.eventMovePct-1e-10;
   const hit=returns.findIndex(crosses);
   const state=hit<0?'not-reached':crosses(returns.at(-1))?'at-end':'inside-only';
   const dateOf=value=>dates[returns.indexOf(value)];
   movement={state,firstHit:hit<0?null:dates[hit],minimumDate:dateOf(Math.min(...returns)),maximumDate:dateOf(Math.max(...returns)),
    intervalStart:prev?dates[prev-1]:anchor,intervalReturnPct:100*(rows.at(-1).close/(prev?rows[prev-1].close:base)-1),
    knownAt:new Date(Math.max(...rows.map(x=>instant(x.availableAt)))).toISOString()};
  }
  return {count,end,status,missingCount:gaps.length,firstMissing:gaps[0]??null,openCount,movement,terminalReturnPct:returns.length?returns.at(-1):null,minimumReturnPct:returns.length?Math.min(...returns):null,maximumReturnPct:returns.length?Math.max(...returns):null};
 });
 // All checkpoints belong to one predeclared alert, scored only at its original horizon.
 const outcome=cohort.audit[0];
 const decisions=outcome.status==='paired'?outcome.models.map(m=>{
  const declared=pre.declaredModelResults.find(x=>x.modelId===m.modelId);
  return {modelId:m.modelId,version:declared.modelVersion,warning:m.warning,recordedAt:m.recordedAt,
   leadHours:m.warning&&outcome.actual?m.hoursToAvailability:null,
   result:m.warning?(outcome.actual?'hit':'false-alarm'):(outcome.actual?'miss':'correct-negative'),
   hoursToConfirmation:outcome.actual?(instant(outcome.confirmedAt)-instant(m.recordedAt))/3600000:null};
 }):[];
 const expected=pre.context.expectedMove;
 const terminal=checkpoints.at(-1).terminalReturnPct;
 const rangeReview=expected?{...expected,terminal,
  result:!Number.isFinite(terminal)?'unknown':terminal<expected.lowPct-1e-10?'below':
   terminal>expected.highPct+1e-10?'above':'inside'}:null;
 const spans=directionalSpans(sessions,by,utcDay,base,pre.direction,pre.eventMovePct);
 return {original:pre,spans,rangeReview,ticker:pre.ticker,direction:pre.direction,movePct:pre.eventMovePct,decisions,anchor,recordedAt:snapshot.recordedAt,asOf,checkpoints,cohort,sourceVerified:false,calendarVerified:false,actualTrackedAlerts:0,actualAlertsEnabled:false,modelEligible:false};
}

// Observation import is explicitly bound to ticker, original anchor and planned horizon.
// Source declarations still need independent attestation; file labels alone are not proof.
export const TRACKING_OBSERVATION_FORMAT='INVESTLAB_TRACKING_OBSERVATIONS_LOCAL_V1';
export function readTrackingObservationPacket(snapshot,p,{asOf,consent=false}={}){
 req(exact(p,['format','ticker','anchor','horizon','observations'])&&p.format===TRACKING_OBSERVATION_FORMAT&&p.ticker===snapshot?.packet?.plan?.ticker&&p.anchor===snapshot?.anchor&&p.horizon===snapshot?.packet?.plan?.horizon,'추적 대상 지수·기준일·기간 불일치');
 return reviewDirectionalTracking(snapshot,p.observations,{asOf,consent});
}

// A batch may repeat previously accepted observations but cannot revise them.
// The caller keeps this state only for the currently selected frozen snapshot.
export function extendTrackingObservations(snapshot,previous,incoming,options){
 const before=readTrackingObservationPacket(snapshot,previous,options);
 readTrackingObservationPacket(snapshot,incoming,options);
 const byDate=new Map(previous.observations.map(o=>[o.date,o]));
 const last=previous.observations.map(o=>o.date).sort().at(-1);
 let added=0,backfilled=0;
 for(const o of incoming.observations){
  const old=byDate.get(o.date);
  if(old){
   req(old.close===o.close&&old.sourceRef===o.sourceRef&&instant(old.availableAt)===instant(o.availableAt),
    o.date+' 기존 종가·출처·가용시각과 충돌합니다. 이전 자료를 유지합니다.');
   continue;
  }
  if(last&&o.date<last)backfilled++;
  byDate.set(o.date,o);added++;
 }
 const packet=structuredClone({...previous,observations:[...byDate.values()].sort((a,b)=>a.date.localeCompare(b.date))});
 const review=readTrackingObservationPacket(snapshot,packet,options);
 const completed=review.checkpoints.filter((c,i)=>c.movement&&!before.checkpoints[i].movement).map(c=>c.count);
 return {packet,review,added,backfilled,repeated:incoming.observations.length-added,completed};
}
