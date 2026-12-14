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

// Calendar-month view anchored on each index's last observation, not the wall clock.
// Period coverage is descriptive; observed rows are not an independently verified session calendar.
export const MARKET_INDEX_NAMES=Object.freeze({NDX:'나스닥100',SPX:'S&P500'});
export const MARKET_VIEW_MONTHS=Object.freeze([1,3,6,12,36,60]);
export const MARKET_MA_PERIODS=Object.freeze([20,60,120,240]);
const DAY=86400000;
function subtractMonths(day,months){
 const d=new Date(day+'T00:00:00Z'),n=d.getUTCDate();
 d.setUTCDate(1);d.setUTCMonth(d.getUTCMonth()-months);
 const end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate();
 d.setUTCDate(Math.min(n,end));return d.toISOString().slice(0,10);
}
const pct=(a,b)=>100*(a/b-1);
export function marketHistoryView(data,ticker,{months=12,maPeriods=[]}={}){
 if(!INDEXES.includes(ticker)||!MARKET_VIEW_MONTHS.includes(months)||!Array.isArray(maPeriods)||new Set(maPeriods).size!==maPeriods.length||maPeriods.some(n=>!MARKET_MA_PERIODS.includes(n)))throw Error('조회조건 오류');
 const s=data?.series?.[ticker];if(s?.status!=='ok')return null;
 const rows=s.rows;
 if(!Array.isArray(rows)||!rows.length||rows.some((r,i)=>!/^\d{4}-\d{2}-\d{2}$/.test(r.date)||!Number.isFinite(Date.parse(r.date+'T00:00:00Z'))||new Date(r.date+'T00:00:00Z').toISOString().slice(0,10)!==r.date||!Number.isFinite(r.close)||r.close<=0||(i&&r.date<=rows[i-1].date)))throw Error('관측자료 오류');
 const last=rows.at(-1),from=subtractMonths(last.date,months),yearFrom=subtractMonths(last.date,12),prefix=[0];
 for(const r of rows)prefix.push(prefix.at(-1)+r.close);
 const allRows=rows.map((r,i)=>({...r,...Object.fromEntries(maPeriods.map(n=>['ma'+n,i+1>=n?(prefix[i+1]-prefix[i+1-n])/n:null]))}));const visible=allRows.filter(r=>r.date>=from);
 const extrema=arr=>{let high=arr[0],low=arr[0];for(const r of arr){if(r.close>=high.close)high=r;if(r.close<=low.close)low=r;}return {high:{date:high.date,close:high.close},low:{date:low.date,close:low.close}};};
 const year=rows.filter(r=>r.date>=yearFrom),{high:peak}=extrema(year),ext=extrema(visible),prior=rows.at(-21);
 return {ticker,months,requestedFrom:from,observedFrom:visible[0].date,through:last.date,close:last.close,partialStart:rows[0].date>from,observedCount:visible.length,rows:visible,allRows,...ext,
  twenty:prior?{from:prior.date,to:last.date,pct:pct(last.close,prior.close)}:null,
  peak:{...peak,requestedFrom:yearFrom,observedFrom:year[0].date,through:last.date,partialStart:rows[0].date>yearFrom,pct:pct(last.close,peak.close),elapsedCalendarDays:Math.round((Date.parse(last.date)-Date.parse(peak.date))/DAY)},
  live:false,calendarVerified:false};
}
export function marketRiskReadiness(){
 return {level:'판단 보류',issuedAt:null,durationDays:null,history:[],reason:'검증된 현재 경보 및 위험수준 산정 근거 미연결',actualAlertsEnabled:false,modelEligible:false};
}
