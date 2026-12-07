// Public index-only projection. Not the raw archive; no account or model secrets.
import {INDEXES,WINDOWS,HORIZONS,THRESHOLDS,METHODS,validDay} from './index-forward-summary.mjs';
const finite=Number.isFinite,keys=(o,a)=>o&&typeof o==='object'&&!Array.isArray(o)&&Object.keys(o).sort().join('|')===a.map(String).sort().join('|'),path=(v,n)=>Array.isArray(v)&&v.length===n&&v.every(x=>finite(x)&&x>=-100&&x<=1e6),int=x=>Number.isSafeInteger(x)&&x>=0;
export const HISTORY_LIMIT=120;
export function validateIndexForwardHistory(d){
 if(!keys(d,['format','notificationsEnabled','totalRecords','records'])||d.format!=='INVESTLAB_INDEX_FORWARD_HISTORY_V1'||d.notificationsEnabled!==false||!int(d.totalRecords)||!Array.isArray(d.records)||d.records.length!==Math.min(d.totalRecords,HISTORY_LIMIT))throw Error('invalid history');
 let prev='';
 for(const r of d.records){if(!keys(r,['session','nextSession','recordedAt','macroAvailable','series'])||!validDay(r.session)||r.session<=prev||!validDay(r.nextSession)||r.nextSession<=r.session||typeof r.recordedAt!=='string'||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(r.recordedAt)||!finite(Date.parse(r.recordedAt))||new Date(r.recordedAt).toISOString()!==r.recordedAt||typeof r.macroAvailable!=='boolean'||!keys(r.series,INDEXES))throw Error('invalid record');prev=r.session;
 for(const k of INDEXES){const s=r.series[k];if(!keys(s,['referenceClose','forecasts','outcomes'])||!finite(s.referenceClose)||s.referenceClose<=0||!keys(s.forecasts,WINDOWS)||!keys(s.outcomes,HORIZONS))throw Error('invalid series');
 for(const w of WINDOWS){if(!keys(s.forecasts[w],METHODS))throw Error('invalid forecast');for(const m of METHODS){const x=s.forecasts[w][m];if(x===null)continue;if(!keys(x,HORIZONS))throw Error('invalid horizon');for(const h of HORIZONS){const v=x[h];if(!keys(v,['n','medianPath','frequency'])||!int(v.n)||v.n<20||!path(v.medianPath,h)||!keys(v.frequency,THRESHOLDS)||THRESHOLDS.some(t=>!finite(v.frequency[t])||v.frequency[t]<0||v.frequency[t]>1)||v.frequency[3]<v.frequency[5]||v.frequency[5]<v.frequency[10])throw Error('invalid path');}}}
 for(const h of HORIZONS){const o=s.outcomes[h];if(o===null)continue;if(!keys(o,['end','actualPath'])||!validDay(o.end)||o.end<r.nextSession||!path(o.actualPath,h))throw Error('invalid outcome');}
 }}
 return d;
}
export function caseComparison(record,k,w,h,t){
 const s=record.series[k],actual=s.outcomes[h]?.actualPath??null;
 return {actual,models:METHODS.map(m=>{const v=s.forecasts[w][m]?.[h];if(!v)return {method:m,path:null,frequency:null,mae:null,status:'NO_FORECAST'};const frequency=v.frequency[t],alert=frequency>=.3,event=actual?actual.some(x=>x<=-t):null;return {method:m,path:v.medianPath,frequency,mae:actual?actual.reduce((sum,x,i)=>sum+Math.abs(x-v.medianPath[i]),0)/h:null,status:actual?(event?(alert?'TP':'FN'):(alert?'FP':'TN')):'PENDING'};})};
}
// Same disjoint selection rule as the aggregate; restricted to the published history window.
export function cumulativeHistory(records,k,w,h,t,macro=false){
 const methods=macro?METHODS:METHODS.slice(0,4),sums=Object.fromEntries(methods.map(m=>[m,{mae:0,brier:0}]));let end='',n=0;const out=[];
 for(const r of records){const o=r.series[k].outcomes[h];if(!o||r.session<end)continue;end=o.end;const c=caseComparison(r,k,w,h,t);if(!methods.every(m=>Number.isFinite(c.models.find(x=>x.method===m)?.mae)))continue;n++;const row={date:r.session,n};const event=Number(c.actual.some(x=>x<=-t));for(const m of methods){const v=c.models.find(x=>x.method===m);sums[m].mae+=v.mae;sums[m].brier+=(v.frequency-event)**2;row[m]=sums[m].mae/n;row[m+'Risk']=sums[m].brier/n;}out.push(row);}
 return out;
}
