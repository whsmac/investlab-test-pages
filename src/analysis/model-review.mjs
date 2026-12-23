import {TICKERS} from './research-dashboard.mjs';
export const COMPARISONS=Object.freeze({V1_V2:['v1','v2','unconditional','volatility'],V2_V3:['v2','v3','unconditional','volatility'],V3_V4:['v3','restricted','v4','baseline'],V3_V5:['v3','restricted','v5','baseline']});
const count=x=>Number.isSafeInteger(x)&&x>=0&&x<=30000;
const ratio=x=>x===null||Number.isFinite(x)&&x>=0&&x<=1;
export function validateMetrics(m,n){
 if(!m||![m.tp,m.fp,m.tn,m.fn].every(count)||m.tp+m.fp+m.tn+m.fn!==n||![m.recall,m.precision,m.falsePositiveRate,m.brier].every(ratio)||(n===0)!==(m.brier===null))throw Error('invalid model metrics');
 const check=(x,a,b)=>b===0?x===null:x!==null&&Math.abs(x-a/b)<1e-5;
 if(!check(m.recall,m.tp,m.tp+m.fn)||!check(m.precision,m.tp,m.tp+m.fp)||!check(m.falsePositiveRate,m.fp,m.fp+m.tn))throw Error('inconsistent model metrics');
}
export function validateModelReview(d){
 if(d?.format!=='INVESTLAB_MODEL_REVIEW_V1'||d.asOf!=='2026-12-04'||d.sourceRun!==47607409680||d.retrospective!==true||d.notificationsEnabled!==false||!d.comparisons)throw Error('invalid review provenance');
 for(const [k,models] of Object.entries(COMPARISONS)){
  const c=d.comparisons[k];if(!c||JSON.stringify(c.models)!==JSON.stringify(models)||!Number.isSafeInteger(c.run)||c.run<=0||!c.series)throw Error('invalid comparison');
  for(const t of TICKERS){
   if(k==='V3_V5'&&['NDX','SPX'].includes(t)){if(c.series[t])throw Error('index volume substitution');continue;}
   const s=c.series[t];if(!s||!count(s.n)||!count(s.total)||s.n>s.total)throw Error('invalid comparison count');
   for(const m of models){validateMetrics(s.metrics[m],s.n);if(s.metrics[m].tp+s.metrics[m].fn!==s.metrics[models[0]].tp+s.metrics[models[0]].fn)throw Error('different outcomes');}
  }
 }
 return d;
}
export function validateForwardReview(d){
 if(d?.format!=='INVESTLAB_FORWARD_REVIEW_V1'||d.notificationsEnabled!==false||d.nonoverlapping!==true||!count(d.recordCount)||(d.recordCount>0?!/^\d{4}-\d{2}-\d{2}$/.test(d.latestSession??''):d.latestSession!==null)||!d.series)throw Error('invalid forward review');
 for(const k of TICKERS){const s=d.series[k];if(!s||!count(s.n)||!count(s.eligibleRecords)||s.n>s.eligibleRecords||s.eligibleRecords>d.recordCount||typeof s.pending!=='boolean')throw Error('invalid forward counts');
  for(const m of ['v2','v3'])validateMetrics(s[m],s.n);
  if(s.v2.tp+s.v2.fn!==s.v3.tp+s.v3.fn)throw Error('different forward outcomes');
 }
 return d;
}

// Compare only within one archived evaluation. Different pairs need not share dates.
export function historicalMetricChanges(review,pair,ticker){
 if(!Object.hasOwn(COMPARISONS,pair)||!TICKERS.includes(ticker))throw Error('비교군 또는 종목 확인 필요');
 const comparison=validateModelReview(review).comparisons[pair],s=comparison.series[ticker];
 if(!s||!s.n)return [];
 const [before,after]=pair.toLowerCase().split('_');
 const current=s.metrics[after];
 const controls=[before,...(comparison.models.includes('restricted')?['restricted']:[]),
  comparison.models.includes('baseline')?'baseline':'unconditional'];
 return controls.map(control=>{
  const ref=s.metrics[control];
  return {control,after,n:s.n,excluded:s.total-s.n,events:current.tp+current.fn,
   falseAlarms:current.fp-ref.fp,missed:current.fn-ref.fn,
   errorReduction:ref.brier-current.brier,
   recallChange:current.recall===null?null:100*(current.recall-ref.recall),
   falsePositiveRateChange:current.falsePositiveRate===null?null:100*(current.falsePositiveRate-ref.falsePositiveRate)};
 });
}
