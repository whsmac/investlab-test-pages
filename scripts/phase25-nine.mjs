import {scoreBlock} from './phase25-blocks.mjs';
import {forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {commonSample} from './phase25-common-sample.mjs';

// Shares refer to earlier matched cases only. For v3 use its direction weights.
export function fallShare(cases){
 if(!cases.length||cases.some(c=>!Number.isFinite(c.futurePathPct.at(-1))))throw Error('과거 사례 만기값 확인');
 return cases.filter(c=>c.futurePathPct.at(-1)<0).length/cases.length;
}

export function directionAudit(samples){
 const falls=samples.filter(v=>v.actual<v.base);
 if(samples.some(v=>!(v.downShare>=0&&v.downShare<=1)))throw Error('과거 하락 비중 확인');
 return {
  calls:samples.filter(v=>v.predicted<v.base).length,
  flat:samples.filter(v=>v.predicted===v.base).length,
  up:samples.filter(v=>v.actual>v.base).length,
  upHits:samples.filter(v=>v.actual>v.base&&v.predicted>v.base).length,
  none:falls.filter(v=>v.downShare===0).length,
  minority:falls.filter(v=>v.downShare>0&&v.downShare<.5).length,
  peak:falls.length?Math.max(...falls.map(v=>v.downShare)):null
 };
}

// Use the intersection of the four factor candidates first. No imputation
// when v3 or any index candidate has insufficient prior examples.
export function compareNine(full,symbol,h,factors,replay,blocks=false){
 const dates=factors.map(row=>new Set(row.samples.map(s=>s.asOf)));
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const ids=['risk','path','trend','wave','consensus'];
 const extra=ids.map(id=>({id,horizon:h,samples:[]}));
 const usage={},short={};
 const start=full.length-1-(blocks?5760:2880);
 const periods=blocks?Array.from({length:8},()=>({usage:{},ref:{}})):null;
 for(let i=start;i+h<full.length;i+=h){
  const {date:asOf,close:base}=full[i];
  if(!dates.every(d=>d.has(asOf)))continue;
  const history=full.slice(0,i+1);
  const v=replay(history,h);
  if(v.predicted==null)continue;
  if(v.inputs.some(x=>x.date>asOf||x.published>asOf||x.previousDate>=x.date))throw Error('v3 입력일 확인');
  const shares={consensus:v.downWeight};
  const estimates=ids.map(id=>{
   if(id==='consensus')return v.predicted;
   const f=forecast(history,id,new Map(),true,h);
   if(f.cases.some(c=>c.outcomeEnd>=f.actual[0].date||c.futurePathPct.length!==h))throw Error('구간 중첩');
   if(f.estimates.length===h)shares[id]=fallShare(f.cases);
   return f.estimates.length===h?f.estimates.at(-1).close:null;
  });
  if(estimates.includes(null))continue;
  const used=new Set([index,...v.inputs.map(x=>x.id)]);
  if(blocks){
   const p=periods[Math.floor((i-start)/720)];
   for(const id of used)p.usage[id]=(p.usage[id]??0)+1;
   for(const x of v.held)if(x.date&&!used.has(x.id))p.ref[x.id]=(p.ref[x.id]??0)+1;
  }
  for(const id of used)usage[id]=(usage[id]??0)+1;
  for(const x of v.held)if(x.date&&!used.has(x.id))short[x.id]=(short[x.id]??0)+1;
  const {date,close:actual}=full[i+h];
  extra.forEach((r,j)=>r.samples.push({asOf,base,date,actual,downShare:shares[r.id],predicted:estimates[j]}));
 }
 const all=[...factors,...extra],names=all.map(r=>r.id);
 if(blocks)return periods.map((p,i)=>scoreBlock(all,h,full[start+i*720].date,full[start+(i+1)*720].date,p.usage,p.ref));
 const stats=commonSample(all,names,h);
 const declines=commonSample(all.map(r=>({...r,samples:r.samples.filter(s=>s.actual<s.base)})),names,h);
 const included=new Set(extra[0].samples.map(s=>s.asOf));
 for(const s of stats.scores??[]){
  const down=declines.scores?.find(v=>v.id===s.id);
  s.fallHits=down?.hits??0;
  s.fallError=down?.error??null;
  const rows=all.find(v=>v.id===s.id).samples.filter(v=>included.has(v.asOf));
  s.audit=directionAudit(rows);
  s.better=rows.filter(v=>Math.abs(v.predicted-v.actual)<Math.abs(v.base-v.actual)).length;
 }
 stats.scores?.sort((a,b)=>a.error-b.error||b.hits-a.hits);
 return {...stats,falls:declines.n,fallHold:declines.hold??null,usage,short};
}
