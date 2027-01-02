import {forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {commonSample} from './phase25-common-sample.mjs';

// Use the intersection of the four factor candidates first. No imputation
// when v3 or any index candidate has insufficient prior examples.
export function compareNine(full,symbol,h,factors,replay){
 const dates=factors.map(row=>new Set(row.samples.map(s=>s.asOf)));
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const ids=['risk','path','trend','wave','consensus'];
 const extra=ids.map(id=>({id,horizon:h,samples:[]}));
 const usage={};
 for(let i=full.length-1-2880;i+h<full.length;i+=h){
  const {date:asOf,close:base}=full[i];
  if(!dates.every(d=>d.has(asOf)))continue;
  const history=full.slice(0,i+1);
  const v=replay(history,h);
  if(v.predicted==null)continue;
  if(v.inputs.some(x=>x.date>asOf||x.published>asOf||x.previousDate>=x.date))throw Error('v3 입력일 확인');
  const estimates=ids.map(id=>{
   if(id==='consensus')return v.predicted;
   const f=forecast(history,id,new Map(),true,h);
   if(f.cases.some(c=>c.outcomeEnd>=f.actual[0].date||c.futurePathPct.length!==h))throw Error('구간 중첩');
   return f.estimates.length===h?f.estimates.at(-1).close:null;
  });
  if(estimates.includes(null))continue;
  for(const id of new Set([index,...v.inputs.map(x=>x.id)]))usage[id]=(usage[id]??0)+1;
  const {date,close:actual}=full[i+h];
  extra.forEach((r,j)=>r.samples.push({asOf,base,date,actual,predicted:estimates[j]}));
 }
 const all=[...factors,...extra],names=all.map(r=>r.id);
 const stats=commonSample(all,names,h);
 const declines=commonSample(all.map(r=>({...r,samples:r.samples.filter(s=>s.actual<s.base)})),names,h);
 const included=new Set(extra[0].samples.map(s=>s.asOf));
 for(const s of stats.scores??[]){
  s.fallHits=declines.scores?.find(v=>v.id===s.id)?.hits??0;
  s.better=all.find(v=>v.id===s.id).samples.filter(v=>included.has(v.asOf)&&Math.abs(v.predicted-v.actual)<Math.abs(v.base-v.actual)).length;
 }
 stats.scores?.sort((a,b)=>a.error-b.error||b.hits-a.hits);
 return {...stats,falls:declines.n,usage};
}
