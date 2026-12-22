import {cashCounterfactual} from './phase2-cash-counterfactual.mjs';
// Local counterfactual only. No actual holdings, order, alert, model or execution price.
import {reviewWarningCohort} from './phase2-warning-review.mjs';
const bounded=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;

export function reviewWarningDecisionUtility(packet,options={},scenario={}){
 const base=reviewWarningCohort(packet,options);
 const {cashPct,delaySessions,feeBps,adverseFillBps}=scenario;
 if(!bounded(cashPct,0,100)||!Number.isInteger(delaySessions)||!bounded(delaySessions,1,base.horizon)||!bounded(feeBps,0,1000)||!bounded(adverseFillBps,0,1000))throw Error('가상 비중·지연·비용·불리한 체결 가정 오류');
 const observations=new Map(packet.observations.map(o=>[o.date,o.close]));
 const windows=new Map(packet.plan.windows.map(w=>[w.anchor,w]));
 const rows=base.audit.filter(r=>r.status==='paired').map(r=>{
  const w=windows.get(r.anchor),reference=observations.get(r.anchor),executionDate=w.sessions[delaySessions-1];
  const executionClose=observations.get(executionDate),endClose=observations.get(r.end);
  const holdReturnPct=100*(endClose/reference-1);
  const observedMoveToExecutionPct=100*(executionClose/reference-1);
  const firstHit=r.firstHitSession;
  // Same observation as the first hit is not advance execution evidence.
  const advanceSessions=firstHit===null?null:firstHit-delaySessions;
  const firstClose=observations.get(w.sessions[0]);
  const models=r.models.map(m=>{
   const fraction=m.warning?cashPct/100:0;
   // Same anchor and terminal mark. Signed close movement is distinct from
   // adverse execution and the fee charged on the reduced sale proceeds.
   const firstGrossPct=100*fraction*((firstClose-endClose)/reference);
   const delayEffectPct=100*fraction*((executionClose-firstClose)/reference);
   const fillLossPct=100*fraction*(executionClose/reference)*(adverseFillBps/10000);
   const feePct=100*fraction*(executionClose/reference)*(1-adverseFillBps/10000)*(feeBps/10000);
   return {firstGrossPct,delayEffectPct,fillLossPct,feePct,modelId:m.modelId,warning:m.warning,counterfactualExecuted:fraction>0,
    ...cashCounterfactual(reference,executionClose,endClose,{cashPct:m.warning?cashPct:0,feeBps,adverseFillBps}),
    beforeFirstHit:fraction>0&&advanceSessions!==null?advanceSessions>0:null,
    advanceSessions:fraction>0?advanceSessions:null};
  });
  return {anchor:r.anchor,end:r.end,actual:r.actual,firstHitDate:r.firstHitDate,firstHitSession:firstHit,
   reference,executionDate,executionClose,endClose,observedMoveToExecutionPct,holdReturnPct,models};
 });
 const metrics=base.metrics.map(m=>{
  const all=rows.map(r=>({...r,...r.models.find(x=>x.modelId===m.modelId)}));
  const executed=all.filter(r=>r.counterfactualExecuted),falseWarnings=executed.filter(r=>!r.actual);
  return {modelId:m.modelId,n:all.length,tp:m.tp,fp:m.fp,tn:m.tn,fn:m.fn,meanLeadSessions:m.meanLeadSessions,
   executedCount:executed.length,executionBeforeHitCount:executed.filter(r=>r.beforeFirstHit===true).length,
   executionAtOrAfterHitCount:executed.filter(r=>r.beforeFirstHit===false).length,
   meanFirstGrossPct:mean(all.map(r=>r.firstGrossPct)),meanDelayEffectPct:mean(all.map(r=>r.delayEffectPct)),
   meanFillLossPct:mean(all.map(r=>r.fillLossPct)),meanFeePct:mean(all.map(r=>r.feePct)),
   meanCostPct:mean(all.map(r=>r.costPct)),meanDeltaVsHoldPct:mean(all.map(r=>r.deltaVsHoldPct)),
   falseWarningCount:falseWarnings.length,meanFalseWarningDeltaPct:mean(falseWarnings.map(r=>r.deltaVsHoldPct)),
   meanFalseWarningOpportunityCostPct:mean(falseWarnings.map(r=>-r.deltaVsHoldPct))};
 });
 return {ticker:base.ticker,mode:base.mode,horizon:base.horizon,scenario:{cashPct,delaySessions,feeBps,adverseFillBps},
  plannedCount:base.plannedCount,pairedCount:base.pairedCount,excludedCount:base.plannedCount-base.pairedCount,
  audit:base.audit.map(({anchor,end,status})=>({anchor,end,status})),rows,metrics,
  pricing:'declared-close-with-assumed-adverse-fill',intradayGapVerified:false,calendarVerified:false,
  independentSampleVerified:false,actualEvaluatedWindows:0,actualOrders:false,actualAlertsEnabled:false,modelPromotionAllowed:false};
}
