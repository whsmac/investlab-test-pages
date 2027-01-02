import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {minimumCases} from '../src/analysis/forecast-periods.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

const terms=[20,60,120,240];
const price=x=>Number.isFinite(x)&&x>0;
const ids=new Set(trackerDefinitions.map(v=>v.id));

// One common end every 240 sessions. Reconstruct each forecast from its
// own prefix. Only complete sets enter the comparison, even for short terms.
export function commonCalendar(rows,symbol,replay,span=5760){
 if(!['NDX','SPX'].includes(symbol)||span%240||span<=0||rows.length<=span)throw Error('공통 만기 구간 확인');
 const tail=rows.slice(-span-1);
 if(tail.some((v,i)=>!validDay(v.date)||!price(v.close)||(i&&tail[i-1].date>=v.date)))throw Error('종가 순서 확인');
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const windows=[],skipped=[];
 for(let end=rows.length-1-span+240;end<rows.length;end+=240){
  const missing=[];
  const points=terms.map(h=>{
   const origin=end-h,{date,close:base}=rows[origin];
   const r=replay(rows.slice(0,origin+1),h);
   if(r.predicted==null){
    missing.push({h,date,cases:r.cases,minimum:minimumCases[h],inputs:r.inputs.length,groups:r.groups});
    return null;
   }
   if(!price(r.predicted))throw Error('전망값 확인');
   const direct=new Set([index]),reference=new Set(),evidence=[];
   for(const x of r.inputs){
    if(!ids.has(x.id)||!x.source||typeof x.estimated!=='boolean'||!validDay(x.date)||!validDay(x.previousDate)||
       x.previousDate>=x.date||x.date>date||(x.published!=null&&(!validDay(x.published)||x.published>date))||
       !(x.comparable>=r.minimum))throw Error('입력 시점 확인 '+x.id+' '+date);
    direct.add(x.id);
    if(x.id!==index)evidence.push({id:x.id,date:x.date,source:x.source,estimated:x.estimated,published:x.published});
   }
   for(const x of r.held)if(x.date&&ids.has(x.id)&&!direct.has(x.id))reference.add(x.id);
   return {date,base,predicted:r.predicted,direct,reference,evidence,
    short:r.held.filter(x=>x.date&&!direct.has(x.id)&&ids.has(x.id)&&x.comparable<r.minimum)
     .map(x=>({id:x.id,date:x.date,source:x.source,estimated:x.estimated,published:x.published,comparable:x.comparable,minimum:r.minimum}))};
  });
  const {date,close}=rows[end];
  if(points.some(v=>!v)){
   skipped.push({date,missing});
   continue;
  }
  windows.push({date,close,points});
 }
 const periods=terms.map((h,j)=>{
  let hits=0,up=0,error=0,hold=0,falls=0,fallHits=0;
  const direct={},reference={},latest={},nearest={};
  const cases=windows.map(({date,close,points})=>{
   const p=points[j],hit=Math.sign(p.predicted-p.base)===Math.sign(close-p.base);
   const a=100*Math.abs(p.predicted/close-1),b=100*Math.abs(p.base/close-1);
   for(const {id,...v} of p.evidence)latest[id]={...v,asOf:p.date};
   for(const {id,...v} of p.short){
    if(!validDay(v.date)||v.date>p.date||v.published>p.date||!v.source||typeof v.estimated!=='boolean')throw Error('참고 시점 확인 '+id);
    const old=nearest[id];
    if(!old||v.minimum-v.comparable<=old.minimum-old.comparable)nearest[id]={...v,asOf:p.date};
   }
   for(const id of p.direct)direct[id]=(direct[id]??0)+1;
   for(const id of p.reference)reference[id]=(reference[id]??0)+1;
   hits+=Number(hit);up+=Number(close>p.base);error+=a;hold+=b;
   if(close<p.base){falls++;fallHits+=Number(hit);}
   return {from:p.date,date,hit,error:+a.toFixed(4),hold:+b.toFixed(4)};
  });
  const n=cases.length;
  return {h,n,hits,up,falls,fallHits,error:n?+(error/n).toFixed(4):null,hold:n?+(hold/n).toFixed(4):null,direct,reference,latest,nearest,cases};
 });
 // Fixed annual baseline for later estimates of the same closing level.
 // Retain every origin, including false warnings and unremarkable years.
 const annual=windows.map(({date,close,points})=>{
  const base=points.at(-1).base;
  return {date,declined:close<base,points:points.map((p,i)=>({
   h:terms[i],from:p.date,below:p.predicted<base,alreadyBelow:p.base<base,
   relative:+(100*(p.predicted/base-1)).toFixed(4),
   direct:[...p.direct],reference:[...p.reference]
  })).reverse()};
 });
 return {annual,from:tail[0].date,asOf:tail.at(-1).date,scheduled:span/240,skipped,periods};
}

// The twelve schedules overlap each other. Compare ranges, never pool their samples.
export function shiftedCalendars(rows,symbol,replay){
 const runs=Array.from({length:12},(_,i)=>{
  const offset=i*20;
  const study=commonCalendar(rows.slice(0,rows.length-offset),symbol,replay,5520);
  return {offset,asOf:study.asOf,periods:study.periods.map(({h,n,hits,up,error,hold,direct,reference,latest})=>
   ({h,n,hits,up,error,hold,direct,reference,latest}))};
 });
 return terms.map((h,i)=>{
  const samples=runs.map(({offset,asOf,periods})=>({offset,asOf,...periods[i]}));
  const usage={};
  for(const id of ids){
   const count=samples.map(p=>p.direct[id]??0);
   const ref=samples.map(p=>p.reference[id]??0);
   const latest=samples.map(p=>p.latest[id]).filter(Boolean).sort((a,b)=>b.asOf.localeCompare(a.asOf))[0];
   usage[id]={min:Math.min(...count),max:Math.max(...count),active:count.filter(Boolean).length,
    reference:ref.filter(Boolean).length,latest};
  }
  return {h,usage,runs:samples.map(({offset,asOf,n,hits,up,error,hold})=>({offset,asOf,n,hits,up,error,hold}))};
 });
}
