import {agreement} from '../analysis/phase25-market-forecast.mjs';
import {proximityWeights} from './rolling.mjs';
// Owner-only research from the same B194/B147 files as sessionRisk.
// Use the previous trading session throughout, including historical windows.
// The archive has observation dates, not point-in-time release guarantees.
import {riskSignals} from './session-risk.mjs';
import {farsideB174Disposition} from '../market/phase15-btc-farside-audit.mjs';
import {weightedMedian} from './tracker-model.mjs';

const usable=r=>r&&Number.isFinite(r.value)&&!r.private&&!r.estimated&&!r.provisional&&
 !r.breakBefore&&r.state!=='revision'&&r.modelEligible!==false&&r.historicalPointInTimeEligible!==false;

export function laggedWindow(dates,end,credit,flows){
 const daily=[];
 if(!Number.isInteger(end)||end<19||end>=dates.length)return daily;
 for(let i=end-18;i<end;i++){
  const before=dates[i-1],day=dates[i];
  const a=credit.get(before),b=credit.get(day),f=flows.get(day);
  const gap=Date.parse(day)-Date.parse(before);
  const spread=gap>0&&gap<=4*86400000&&usable(a)&&usable(b)&&a.value>=0&&b.value>=0?
   Math.sign(a.value-b.value):null;
  const flow=usable(f)&&f.value!==0&&farsideB174Disposition(day)==='not-flagged'?Math.sign(f.value):null;
  daily.push({spread,flow});
 }
 return daily;
}

export function windowScore(latest,past){
 if(latest.length!==18||past.length!==18)return null;
 let paired=0,spread=0,flow=0;
 for(let i=0;i<18;i++){
  const a=latest[i],b=past[i];
  if([a.spread,a.flow,b.spread,b.flow].some(v=>![-1,0,1].includes(v)))continue;
  paired++;
  spread+=a.spread*b.spread;
  flow+=a.flow*b.flow;
 }
 // Each series has the same fixed denominator. Missing pairs stay neutral.
 return paired>=12?{paired,factor:1+(spread+flow)/72}:null;
}

// Reserve the most recent pair for the signal itself. Earlier missing
// observations do not grant extra weight to the ones that remain.
export function flowConfirmation(latest){
 if(latest.length!==18)return null;
 const valid=r=>[-1,0,1].includes(r.spread)&&[-1,1].includes(r.flow);
 const current=latest.at(-1),prior=latest.slice(0,-1).filter(valid);
 if(!valid(current)||prior.length<12)return null;
 const share=key=>current[key]===0?0:prior.filter(v=>v[key]===current[key]).length/17;
 return {pairs:prior.length,hy_spread:share('spread'),btc_etf:share('flow')};
}

export function laggedReaders(chunks,dates,items,now){
 if(items.get('hy_spread')?.rows?.length||items.get('btc_etf')?.rows?.length)return null;
 if(dates.length<20||dates.some((d,i)=>i&&dates[i-1]>=d))return null;
 const verified=riskSignals(chunks,dates,now);
 if(!verified)return null;
 const maps=['fred-hy_spread-b194','btc-b147'].map(key=>{
  const rows=chunks.find(c=>c.key===key).rows;
  const map=new Map(rows.map(r=>[r.date,r]));
  return map.size===rows.length?map:null;
 });
 if(maps.some(m=>!m))return null;
 const positions=new Map(dates.map((d,i)=>[d,i]));
 const read=end=>laggedWindow(dates,positions.get(end),...maps);
 const latest=read(dates.at(-1));
 return {confirmation:flowConfirmation(latest),sources:verified.map(({id,source,url,date,classification})=>({id,source,url,date,classification})),
  compare:({start,end})=>positions.get(end)-positions.get(start)===19&&end<dates.at(-20)?
   windowScore(latest,read(end)):null};
}

export function laggedProjection(reader,matches,combined,close){
 if(!reader||!Number.isFinite(close)||close<=0||matches.length!==combined.weights.length)return null;
 const scores=matches.map(reader.compare);
 const used=scores.filter(Boolean);
 if(used.length<Math.max(10,Math.ceil(matches.length/2)))return null;
 const weights=combined.weights.map((w,i)=>w*(scores[i]?.factor??1));
 const nearby=proximityWeights(matches,weights);
 const estimate=(r,w)=>close*(1+weightedMedian(r,w)/100);
 const path=matches[0].futurePathPct.map((_,i)=>{
  const returns=matches.map(m=>m.futurePathPct[i]);
  const consensus=agreement(returns,nearby);
  return {session:i+1,prior:estimate(returns,combined.weights),close:estimate(returns,weights),
   consensus,adjusted:close*(1+weightedMedian(returns,nearby)*consensus/100)};
 });
 return {confirmation:reader.confirmation,sources:reader.sources,comparable:used.length,pairs:used.reduce((n,s)=>n+s.paired,0),
  changed:used.filter(r=>r.factor!==1).length,total:combined.used.length+2,path};
}

// Owner-only descriptive join. UTC close and US flow share a calendar
// label, not a valuation time. This output has no path back into weights.
export function bitcoinContext(item,chunk,dates){
 if(!item?.rows?.length||item.estimated||item.archiveCoverage?.complete!==true||
    chunk?.key!=='btc-b147'||chunk.proof!=='exact-receipt'||dates.length!==20)return null;
 const prices=new Map(item.rows.map(r=>[r.date,r]));
 const flows=new Map(chunk.rows.map(r=>[r.date,r]));
 if(prices.size!==item.rows.length||flows.size!==chunk.rows.length||
    dates.some((d,i)=>i&&dates[i-1]>=d))return null;
 const counts=[{up:0,down:0,flat:0},{up:0,down:0,flat:0}],common=[];
 for(const date of dates.slice(1,-1)){
  const flow=flows.get(date);
  if(!usable(flow)||flow.value===0||farsideB174Disposition(date)!=='not-flagged')continue;
  const previous=new Date(Date.parse(date)-86400000).toISOString().slice(0,10);
  const a=prices.get(previous),b=prices.get(date);
  if(![a,b].every(r=>r?.source==='Coin Metrics'&&Number.isFinite(r.value)&&r.value>0)||b.breakBefore)continue;
  counts[Number(flow.value>0)][b.value>a.value?'up':b.value<a.value?'down':'flat']++;
  common.push(date);
 }
 if(common.length<12)return null;
 return {first:common[0],last:common.at(-1),count:common.length,outflow:counts[0],inflow:counts[1]};
}
