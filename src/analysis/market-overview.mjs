import {validateMacroSummary} from './macro-research-summary.mjs';
import {validateModelReview} from './model-review.mjs';
export const INDEXES=['NDX','SPX'];
export function historicalEvidence(macro,review){
 const m=validateMacroSummary(macro),r=validateModelReview(review);
 if(m.asOf!==r.asOf||m.sourceRun!==r.sourceRun)throw Error('different research samples');
 return {asOf:m.asOf,sourceRun:m.sourceRun,coverage:m.sourceCoverage,series:INDEXES.map(t=>{const p=m.series[t].paired;return {ticker:t,n:p.n,events:p.v4.tp+p.v4.fn,missed:p.v4.fn,detected:p.v4.tp,brier:p.v4.brier,baselineBrier:p.baseline.brier};}),retrospective:true,forecastAvailable:false};
}
export function indexObservation(data,ticker){
 if(!INDEXES.includes(ticker))throw Error('scope');
 const s=data?.series?.[ticker];if(s?.status!=='ok')return null;
 const rows=s.rows,last=rows.at(-1);
 const change=n=>{const p=rows.at(-1-n);return p?{from:p.date,to:last.date,pct:100*(last.close/p.close-1)}:null;};
 return {ticker,date:last.date,close:last.close,changes:{1:change(1),5:change(5),20:change(20)},rows:rows.slice(-252),calendarVerified:false,live:false};
}
