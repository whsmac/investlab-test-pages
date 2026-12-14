// Descriptive market environment of declared warning windows, not a forecast of regimes.
import {reviewWarningCohort,warningMetrics} from './phase2-warning-review.mjs';
import {parseResearchInstant as instant} from './phase2-common-contracts.mjs';
export const LOCAL_REGIME_POLICY=Object.freeze({version:'local-regime-v1',trendLookback:60,trendBoundaryPct:5,volLookback:20,volBoundaryPct:25,annualization:252});
export const REGIME_BUCKETS=Object.freeze(['UP_LOWER','UP_HIGH','SIDEWAYS_LOWER','SIDEWAYS_HIGH','DOWN_LOWER','DOWN_HIGH','UNKNOWN']);
const mean=a=>a.reduce((s,v)=>s+v,0)/a.length;
export function classifyLocalRegime(rows,w){
 const unknown=reason=>({bucket:'UNKNOWN',reason,trendReturnPct:null,volPct:null,historyFrom:null,historyThrough:null});
 const past=rows.filter(o=>o.date<=w.anchor).slice(-61);
 if(past.length!==61||past.at(-1).date!==w.anchor)return unknown('insufficient-history');
 // Do not silently skip observations published after the common input cutoff.
 if(past.some(o=>instant(o.availableAt)>instant(w.inputAvailableThrough)))return unknown('late-history');
 const trendReturnPct=100*(past.at(-1).close/past[0].close-1);
 const tail=past.slice(-21),returns=tail.slice(1).map((o,i)=>Math.log(o.close/tail[i].close)),avg=mean(returns);
 const volPct=100*Math.sqrt(returns.reduce((s,v)=>s+(v-avg)**2,0)/(returns.length-1)*LOCAL_REGIME_POLICY.annualization);
 if(!Number.isFinite(trendReturnPct)||!Number.isFinite(volPct))return unknown('nonfinite');
 const trend=trendReturnPct>=5-1e-9?'UP':trendReturnPct<=-5+1e-9?'DOWN':'SIDEWAYS';
 return {bucket:trend+'_'+(volPct>=25?'HIGH':'LOWER'),reason:'local-classified',trendReturnPct,volPct,historyFrom:past[0].date,historyThrough:w.anchor};
}
export function reviewLocalWarningRegimes(packet,opts){
 const base=reviewWarningCohort(packet,opts),windows=new Map(packet.plan.windows.map(w=>[w.anchor,w]));
 const rows=[...packet.observations].sort((a,b)=>a.date.localeCompare(b.date));
 const groups=new Map(REGIME_BUCKETS.map(b=>[b,[]])),assignments=[];
 for(const r of base.audit.filter(a=>a.status==='paired')){
  const classification=classifyLocalRegime(rows,windows.get(r.anchor));
  assignments.push({anchor:r.anchor,...classification});
  groups.get(classification.bucket).push(r);
 }
 const segments=REGIME_BUCKETS.map(bucket=>{
  const r=groups.get(bucket),n=r.length,eventCount=r.filter(x=>x.actual).length;
  return {bucket,n,eventCount,nonEventCount:n-eventCount,minimumSampleMet:bucket!=='UNKNOWN'&&n>=50&&eventCount>=10&&n-eventCount>=10,metrics:warningMetrics(packet.plan.models,r)};
 });
 const unknownCount=groups.get('UNKNOWN').length;
 return {base,policy:LOCAL_REGIME_POLICY,segments,assignments,classifiedCount:base.pairedCount-unknownCount,unknownCount,calendarVerified:false,firstAvailableVerified:false,regimePredictionAccuracy:null,actualEvaluatedWindows:0,modelPromotionAllowed:false};
}
