// Local comparison of declared warning packets. No risk-score calibration, actual alerts or storage.
import {reviewWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
const req=(v,m)=>{if(!v)throw Error(m);};
const instant=s=>Date.parse(s);
const identity=m=>JSON.stringify([m.id,m.version,m.parametersHash]);
const sameObservation=(a,b)=>a&&b&&a.date===b.date&&a.close===b.close&&a.sourceRef===b.sourceRef&&instant(a.availableAt)===instant(b.availableAt);
// Input closes are already aligned by the caller. No calendar interpolation.
export function observedWarningLosses(reference,closes){
 req(Number.isFinite(reference)&&reference>0&&Array.isArray(closes)&&closes.length>0,'기준 종가와 관측 구간 필요');
 let low=reference,peak=reference,drawdown=0;
 for(const close of closes){
  req(Number.isFinite(close)&&close>0,'관측 종가 누락');
  low=Math.min(low,close);peak=Math.max(peak,close);
  drawdown=Math.max(drawdown,100*(1-close/peak));
 }
 return {anchorLossPct:100*(1-low/reference),peakToTroughPct:drawdown};
}
export function countObservedLosses(periods){
 return [5,10,15,20].map(threshold=>({threshold,n:periods.length,
  fromAnchor:periods.filter(x=>x.anchorLossPct>=threshold-1e-10).length,
  fromPeak:periods.filter(x=>x.peakToTroughPct>=threshold-1e-10).length}));
}
export function reviewWarningMultiHorizon(packets,options={}){
 req(Array.isArray(packets)&&packets.length>=2&&packets.length<=8,'복수 기간 자료 범위 오류');
 const entries=packets.map(p=>({p,r:reviewWarningCohort(p,options),windows:new Map(p.plan.windows.map(w=>[w.anchor,w])),observed:new Map(p.observations.map(o=>[o.date,o])),audit:new Map()})).sort((a,b)=>a.r.horizon-b.r.horizon);
 for(const e of entries)e.audit=new Map(e.r.audit.map(r=>[r.anchor,r]));
 const first=entries[0],q=first.p.plan,models=q.models.map(identity).sort().join('|');
 req(new Set(entries.map(e=>e.r.horizon)).size===entries.length&&entries.every(e=>e.r.ticker===q.ticker&&e.r.mode===q.mode&&e.r.dropPct===q.dropPct&&e.r.decisionThreshold===q.decisionThreshold&&e.p.plan.models.map(identity).sort().join('|')===models),'동일 지수·평가조건·모델 버전 및 서로 다른 기간 필요');
 const anchors=[...new Set(entries.flatMap(e=>[...e.windows.keys()]))].sort(),audit=[],common=[];
 req(anchors.every(d=>d>='2000-01-01'),'2000년 이후 연구기간만 허용');
 for(const anchor of anchors){
  const rows=entries.map(e=>e.audit.get(anchor));
  if(rows.some(r=>!r)){audit.push({anchor,status:'missing-plan'});continue;}
  if(rows.some(r=>r.status!=='paired')){audit.push({anchor,status:'not-paired',periodStatus:rows.map((r,i)=>({horizon:entries[i].r.horizon,status:r.status}))});continue;}
  const longest=entries.at(-1),w=longest.windows.get(anchor);
  const aligned=entries.every(e=>{const x=e.windows.get(anchor);return instant(x.issuedAt)===instant(w.issuedAt)&&instant(x.inputAvailableThrough)===instant(w.inputAvailableThrough)&&x.sessions.every((d,i)=>d===w.sessions[i])&&[anchor,...x.sessions].every(d=>sameObservation(e.observed.get(d),longest.observed.get(d)));});
  if(!aligned){audit.push({anchor,status:'scope-mismatch'});continue;}
  // Close-only losses: anchor-relative minimum and chronological peak-to-trough are distinct.
  const periods=entries.map((e,i)=>{
   const x=e.windows.get(anchor);
   return {horizon:e.r.horizon,end:rows[i].end,...observedWarningLosses(e.observed.get(anchor).close,x.sessions.map(d=>e.observed.get(d).close))};
  });
  common.push({anchor,rows,periods});audit.push({anchor,status:'common'});
 }
 const synchronized=common.filter(c=>c.rows.every(r=>r.timing==='at-issue'));
 return {atIssueCount:synchronized.length,ticker:q.ticker,mode:q.mode,dropPct:q.dropPct,decisionThreshold:q.decisionThreshold,plannedAnchorCount:anchors.length,commonCount:common.length,audit,
  rows:common.map(({anchor,periods})=>({anchor,periods})),
  periods:entries.map((e,i)=>({horizon:e.r.horizon,originalPairedCount:e.r.pairedCount,
   thresholds:countObservedLosses(common.map(c=>c.periods[i])),
   atIssueMetrics:warningMetrics(e.p.plan.models,synchronized.map(c=>c.rows[i])),
   commonCount:common.length,metrics:warningMetrics(e.p.plan.models,common.map(c=>c.rows[i]))})),
  // Shared anchors across horizons are not independent samples. No pooled metric.
  independentHorizonsVerified:false,calendarVerified:false,actualEvaluatedWindows:0,modelPromotionAllowed:false,actualAlertsEnabled:false};
}
