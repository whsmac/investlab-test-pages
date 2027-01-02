import {factors,factorVector} from '../src/analysis/forecast-periods.mjs';
import {forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {commonSample} from './phase25-common-sample.mjs';
import {baselinePath} from '../src/phase25/leader-dip.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {minimumCases} from '../src/analysis/forecast-periods.mjs';
import {validDay} from '../src/market/phase15-model.mjs';

const terms=[20,60,120,240];
const price=x=>Number.isFinite(x)&&x>0;
const ids=new Set(trackerDefinitions.map(v=>v.id));

// One common end every 240 sessions. Reconstruct each forecast from its
// own prefix. Only complete sets enter the comparison, even for short terms.
export function commonCalendar(rows,symbol,replay,span=5760,interval=null,factorData=null){
 const stride=interval??240;
 if(!terms.includes(stride))throw Error('평가 간격 확인');
 const horizons=interval?[stride]:terms;
 if(!['NDX','SPX'].includes(symbol)||span%stride||span<=0||rows.length<=span)throw Error('공통 만기 구간 확인');
 const tail=rows.slice(-span-1);
 if(tail.some((v,i)=>!validDay(v.date)||!price(v.close)||(i&&tail[i-1].date>=v.date)))throw Error('종가 순서 확인');
 const index=symbol==='NDX'?'nasdaq100':'sp500';
 const windows=[],skipped=[],available=[];
 for(let end=rows.length-1-span+stride;end<rows.length;end+=stride){
  const missing=[];
  const points=horizons.map(h=>{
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
   return {date,base,predicted:r.predicted,direct,reference,evidence,path:baselinePath(base,rows.slice(origin+1,end)),
    short:r.held.filter(x=>x.date&&!direct.has(x.id)&&ids.has(x.id)&&x.comparable<r.minimum)
     .map(x=>({id:x.id,date:x.date,source:x.source,estimated:x.estimated,published:x.published,comparable:x.comparable,minimum:r.minimum}))};
  });
  const {date,close}=rows[end];
  available.push({date,close,points});
  if(points.some(v=>!v)){
   skipped.push({date,missing});
   continue;
  }
  const {firstBelow}=points.at(-1).path;
  windows.push({date,close,points,firstBelow});
 }
 const summarize=(h,j,sample)=>{
  let hits=0,up=0,error=0,hold=0,falls=0,fallHits=0;
  const direct={},reference={},latest={},nearest={};
  const cases=sample.map(({date,close,points})=>{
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
 };
 const periods=horizons.map((h,j)=>summarize(h,j,windows));
 if(interval){
  const {cases,...result}=periods[0];
  const ids=['risk','path','trend','wave','consensus'];
  const candidates=factorData?ids.concat(Object.keys(factors)):ids;
  const series=candidates.map(id=>({id,horizon:stride,samples:[]}));
  for(const [i,{points:[point],date,close}] of available.entries()){
   if(!point)continue;
   const history=rows.slice(0,rows.length-span+i*stride);
   if(history.at(-1).date!==point.date)throw Error('모의 시작일 확인');
   for(const row of series){
    let predicted=point.predicted;
    if(row.id!=='consensus'){
     const f=forecast(history,row.id,factors[row.id]?factorData:new Map(),true,stride);
     if(f.cases.some(c=>c.outcomeEnd>=f.actual[0].date||c.futurePathPct.length!==stride))throw Error('모의 구간 중복');
     if(f.estimates.length!==stride)continue;
     if(factors[row.id]){
      const inputs=[];
      factorVector(factorData,row.id)(f.actual[0].date,point.date,0,(key,a,b)=>{
       if(a.date>=f.actual[0].date||b.date>=point.date||a.source!==b.source)throw Error('지표 시점 확인');
       inputs.push(key);
      });
      if(inputs.length!==factors[row.id].length)throw Error('지표 입력 누락');
     }
     predicted=f.estimates.at(-1).close;
    }
    row.samples.push({asOf:point.date,date,actual:close,base:point.base,predicted});
   }
  }
  function compare(ids){
   const comparison=commonSample(series,ids,stride);
   comparison.prior=priorErrorReview(series,ids,stride);
   const origins=series.filter(row=>ids.includes(row.id)).map(row=>new Set(row.samples.map(v=>v.asOf)));
   const matched=available.filter(({points:[p]})=>p&&origins.every(set=>set.has(p.date)));
   if(matched.length!==comparison.n)throw Error('공통 입력 일정 확인');
   const {direct,reference,up,falls}=summarize(stride,0,matched);
   Object.assign(comparison,{direct,reference,up,falls});
   for(const score of comparison.scores??[]){
    const rows=series.find(row=>row.id===score.id).samples.filter(v=>origins.every(set=>set.has(v.asOf)));
    score.fallHits=rows.filter(v=>v.actual<v.base&&v.predicted<v.base).length;
   }
   comparison.scores?.sort((a,b)=>a.error-b.error||b.hits-a.hits);
   comparison.first=matched[0]?.points[0].date;
   comparison.last=matched.at(-1)?.date;
   return comparison;
  }
  const comparison=compare(ids);
  const nine=factorData?compare(candidates):undefined;
  if(nine)for(const row of series){
   const score=nine.scores?.find(v=>v.id===row.id);
   if(score){
    score.available=row.samples.length;
    if(row.id!=='consensus')score.inputs=[...new Set([index,...(factors[row.id]??[])])];
   }
  }
  return {...result,comparison,nine,scheduled:span/stride,from:tail[0].date,asOf:tail.at(-1).date,
   first:cases[0]?.from,last:cases.at(-1)?.date};
 }
 // A missing shorter forecast must not invalidate an independently issued year.
 const independent=terms.map((h,j)=>{
  const {n,hits,up,falls,fallHits,error,hold,direct,reference,cases}=summarize(h,j,available.filter(v=>v.points[j]));
  const extra=cases.filter(c=>!windows.some(v=>v.date===c.date)).map(c=>{
   const p=available.find(v=>v.date===c.date).points[j];
   return {...c,inputs:[{id:index,date:p.date,source:'1.5 및 보관 지수 종가',estimated:false},...p.evidence],
    reference:[...p.reference],short:p.short};
  });
  const paths=available.filter(v=>v.points[j]).map(({points,date,close})=>{
   const p=points[j];
   return {from:p.date,date,...p.path,declined:close<p.base};
  });
  return {h,n,hits,up,falls,fallHits,error,hold,direct,reference,extra,paths};
 });
 // Fixed annual baseline for later estimates of the same closing level.
 // Retain every origin, including false warnings and unremarkable years.
 const annual=windows.map(({date,close,points,firstBelow})=>{
  const base=points.at(-1).base;
  return {date,firstBelow,declined:close<base,points:points.map((p,i)=>({
   h:terms[i],from:p.date,below:p.predicted<base,alreadyBelow:p.base<base,
   relative:+(100*(p.predicted/base-1)).toFixed(4),
   direct:[...p.direct],reference:[...p.reference]
  })).reverse()};
 });
 return {annual,independent,from:tail[0].date,asOf:tail.at(-1).date,scheduled:span/240,skipped,periods};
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

// Use only completed, shared maturities to select a leader. A tie stays
// unranked. Never choose a replacement after seeing the next outcome.
export function priorErrorReview(series,ids,h){
 const pools=ids.map(id=>series.find(s=>s.id===id).samples);
 const lookups=pools.map(rows=>new Map(rows.map(r=>[r.asOf,r])));
 const totals=ids.map(id=>({id,sum:0,hits:0,selected:0}));
 let previous='',prior=0,tied=0,n=0,hits=0,up=0,falls=0,fallHits=0,error=0,hold=0,first,last;
 for(const v of pools[0]){
  const points=lookups.map(m=>m.get(v.asOf));
  if(points.some(p=>!p))continue;
  if(previous>v.asOf||v.date<=v.asOf||points.some(p=>p.date!==v.date||p.actual!==v.actual||p.base!==v.base||!price(p.predicted)))throw Error('선행 만기 확인');
  previous=v.date;
  const eligible=prior>=5;
  const sorted=eligible?[...totals].sort((a,b)=>a.sum-b.sum||b.hits-a.hits):[];
  const leader=eligible&&(sorted[0].sum!==sorted[1].sum||sorted[0].hits!==sorted[1].hits)?sorted[0]:null;
  if(eligible&&!leader)tied++;
  for(const [i,p] of points.entries()){
   const delta=100*Math.abs(p.predicted/v.actual-1);
   const hit=Number(Math.sign(p.predicted-v.base)===Math.sign(v.actual-v.base));
   if(leader===totals[i]){
    first??=v.asOf;last=v.date;
    n++;leader.selected++;hits+=hit;up+=Number(v.actual>v.base);
    error+=delta;hold+=100*Math.abs(v.base/v.actual-1);
    if(v.actual<v.base){falls++;fallHits+=hit;}
   }
   totals[i].sum+=delta;totals[i].hits+=hit;
  }
  prior++;
 }
 return {h,first,last,n,tied,hits,up,falls,fallHits,error:n?+(error/n).toFixed(4):null,hold:n?+(hold/n).toFixed(4):null,
  selected:totals.map(({id,selected})=>({id,n:selected}))};
}
