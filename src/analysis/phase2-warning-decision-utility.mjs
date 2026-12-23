import {cashCounterfactual} from './phase2-cash-counterfactual.mjs';
// Local counterfactual only. No actual holdings, order, alert, model or execution price.
import {reviewWarningCohort} from './phase2-warning-review.mjs';
const bounded=(n,min,max)=>typeof n==='number'&&Number.isFinite(n)&&n>=min&&n<=max;
const mean=a=>a.length?a.reduce((s,v)=>s+v,0)/a.length:null;

// Mark both paths at the same supplied closes. The initial reference and the
// pre-sale observations belong to both paths. No cash interest or re-entry.
function comparePaths(path,delay,fraction,costPct){
 let holdPeak=100,cashPeak=100,holdDrawdown=0,cashDrawdown=0;
 let peakBenefit=null,peakCost=null;
 const sale=path[delay-1].value;
 for(const [i,{date,value}] of path.entries()){
  const delta=i+1<delay?0:fraction*(sale-value)-costPct;
  const after=value+delta;
  holdPeak=Math.max(holdPeak,value);
  cashPeak=Math.max(cashPeak,after);
  holdDrawdown=Math.min(holdDrawdown,100*(value/holdPeak-1));
  cashDrawdown=Math.min(cashDrawdown,100*(after/cashPeak-1));
  if(!fraction||i+1<=delay)continue;
  if(delta>0&&delta>(peakBenefit?.points??0))peakBenefit={date,points:delta};
  if(value>sale&&-delta>(peakCost?.points??0))peakCost={date,points:-delta};
 }
 return {holdDrawdown,cashDrawdown,peakBenefit,peakCost};
}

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
  const path=w.sessions.map(date=>({date,value:100*(observations.get(date)/reference)}));
  const thresholdClose=reference*(1-packet.plan.dropPct/100);
  const remainingDropPct=advanceSessions!==null&&advanceSessions<=0?null:100*(1-thresholdClose/executionClose);
  const models=r.models.map(m=>{
   const fraction=m.warning?cashPct/100:0;
   // Same anchor and terminal mark. Signed close movement is distinct from
   // adverse execution and the fee charged on the reduced sale proceeds.
   const firstGrossPct=100*fraction*((firstClose-endClose)/reference);
   const delayEffectPct=100*fraction*((executionClose-firstClose)/reference);
   const fillLossPct=100*fraction*(executionClose/reference)*(adverseFillBps/10000);
   const feePct=100*fraction*(executionClose/reference)*(1-adverseFillBps/10000)*(feeBps/10000);
   const outcome=cashCounterfactual(reference,executionClose,endClose,{cashPct:m.warning?cashPct:0,feeBps,adverseFillBps});
   return {firstGrossPct,delayEffectPct,fillLossPct,feePct,modelId:m.modelId,warning:m.warning,counterfactualExecuted:fraction>0,
    ...outcome,...comparePaths(path,delaySessions,fraction,outcome.costPct),
    beforeFirstHit:fraction>0&&advanceSessions!==null?advanceSessions>0:null,
    advanceSessions:fraction>0?advanceSessions:null};
  });
  return {anchor:r.anchor,end:r.end,actual:r.actual,firstHitDate:r.firstHitDate,firstHitSession:firstHit,
   thresholdClose,remainingDropPct,reference,executionDate,executionClose,endClose,observedMoveToExecutionPct,holdReturnPct,models};
 });
 const metrics=base.metrics.map(m=>{
  const all=rows.map(r=>({...r,...r.models.find(x=>x.modelId===m.modelId)}));
  const executed=all.filter(r=>r.counterfactualExecuted),falseWarnings=executed.filter(r=>!r.actual);
  return {modelId:m.modelId,n:all.length,tp:m.tp,fp:m.fp,tn:m.tn,fn:m.fn,meanLeadSessions:m.meanLeadSessions,
   meanHoldDrawdown:mean(all.map(r=>r.holdDrawdown)),meanCashDrawdown:mean(all.map(r=>r.cashDrawdown)),
   reboundCount:executed.filter(r=>r.peakCost!==null).length,
   reversalCount:executed.filter(r=>r.peakBenefit!==null&&r.deltaVsHoldPct<0).length,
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

// Filter already paired windows for inspection, keeping headline denominators fixed.
export function utilityCaseRows(review,modelId,kind){
 const tests={
  all:()=>true,hit:(r,m)=>m.warning&&r.actual,falseAlarm:(r,m)=>m.warning&&!r.actual,
  missed:(r,m)=>!m.warning&&r.actual,quiet:(r,m)=>!m.warning&&!r.actual,
  late:(_,m)=>m.beforeFirstHit===false,
  reversal:(_,m)=>m.peakBenefit!==null&&m.deltaVsHoldPct<0,
  rise:(_,m)=>m.peakCost!==null
 };
 if(!Object.hasOwn(tests,kind)||!review.metrics.some(m=>m.modelId===modelId))throw Error('비교 모델 또는 분류 오류');
 return review.rows.filter(r=>tests[kind](r,r.models.find(m=>m.modelId===modelId)));
}
