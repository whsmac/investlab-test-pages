// V5 retrospective, vendor-reported volume. No operating model or notification authorization.
// Only dimensionless within-window ratios; no future split-based filtering.
import {checkedPrefix,makeFeatures,outcome,trainLogistic,scoreResearch,COMPOSITE_V2,logisticWalkForward} from './composite-patterns.mjs';
export const VOLUME_TICKERS=Object.freeze(['TSLA','TQQQ','QLD','USD','BITU']);
export const VOLUME_V5=Object.freeze({window:20,lag:1,shortWindow:5,notificationsEnabled:false});
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const day=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function prepare(target,market,volumeRows,splitDates,asOf){
 const a=checkedPrefix(target,asOf),b=checkedPrefix(market,asOf),p=makeFeatures(a,b),v=new Map();let previous='';
 if(!Array.isArray(volumeRows)||!Array.isArray(splitDates)||volumeRows.length>6000||splitDates.length>100)throw Error('volume input');
 for(const r of volumeRows){if(!day(r.date)||r.date<=previous)throw Error('volume date order');if(r.date>asOf)break;if(!Number.isSafeInteger(r.volume)||r.volume<=0||r.volume>1e12)throw Error('volume value');previous=r.date;v.set(r.date,Math.log(r.volume));}
 const splits=new Set(splitDates.filter(d=>day(d)&&d<=asOf));if(splitDates.some(d=>!day(d)))throw Error('split date');
 const features=p.features.map((q,i)=>{
  if(!q||i<20)return null;
  // Only the previous 20 sessions. A split known by the query date invalidates its window.
  const dates=a.slice(i-20,i+1).map(r=>r.date);
  if(dates.some(d=>splits.has(d)))return null;
  const logs=dates.slice(0,-1).map(d=>v.get(d));if(logs.some(x=>!Number.isFinite(x)))return null;
  const center=mean(logs),last5=mean(logs.slice(-5)),last=logs.at(-1),spread=Math.sqrt(mean(logs.map(x=>(x-center)**2)));
  return {base:q.values,values:[...q.values,last-center,last5-center,spread],sourceDate:dates.at(-2)};
 });
 return {...p,volumeFeatures:features,aligned:a.at(-1)?.date===b.at(-1)?.date};
}
function at(p,i){
 const c=COMPOSITE_V2,q=p.volumeFeatures[i],base={status:'INSUFFICIENT_VOLUME_OR_TRAINING',observedThrough:p.target[i]?.date??null,statistics:null,trainingCount:0};
 if(!q)return base;
 const full=[],restricted=[];let lastOutcome=null;
 for(let e=i-c.lookback-c.horizon;e>=c.lookback-1;e-=c.horizon){
  const f=p.volumeFeatures[e];if(!f||p.breaks[e-c.lookback+1]!==p.breaks[e+c.horizon])continue;
  if(!lastOutcome)lastOutcome=p.target[e+c.horizon].date;
  const y=Number(outcome(p,e,c.horizon,c.crashThresholdPct).crashObserved);full.push({x:f.values,y});restricted.push({x:f.base,y});
 }
 const a=trainLogistic(full,q.values),b=trainLogistic(restricted,q.base);
 const info={...base,trainingCount:full.length,latestTrainingOutcome:lastOutcome,sourceDate:q.sourceDate};
 if(!a||!b)return info;
 return {...info,status:'RESEARCH_ONLY',statistics:{v5:a.frequency,restricted:b.frequency,baseline:100*a.trainingEvents/a.trainingCount}};
}
export function analyzeVolume(target,market,volumeRows,splitDates,{asOf}={}){
 const p=prepare(target,market,volumeRows,splitDates,asOf);
 if(!p.aligned||!p.target.length||Date.parse(asOf)-Date.parse(p.target.at(-1).date)>7*86400000)return {status:'STALE_OR_UNALIGNED',statistics:null};
 return at(p,p.target.length-1);
}
export function evaluateVolume(target,market,volumeRows,splitDates,{asOf,startDate='2020-01-01'}={}){
 const p=prepare(target,market,volumeRows,splitDates,asOf),c=COMPOSITE_V2,prior=new Map(logisticWalkForward(target,market,{asOf,startDate}).outcomes.map(x=>[x.date,x])),rows=[];let total=0;
 for(let i=c.window-1;i+c.horizon<p.target.length;i++){
  const date=p.target[i].date;if(date<startDate)continue;total++;
  const a=at(p,i),old=prior.get(date);
  if(a.statistics&&old&&p.breaks[i]===p.breaks[i+c.horizon]){
   const actual=outcome(p,i,c.horizon,c.crashThresholdPct),through=p.target[i+c.horizon].date;
   if(old.through!==through||old.actual!==Number(actual.crashObserved)||old.lead!==actual.lead)throw Error('paired outcome mismatch');
   rows.push({date,through,actual:old.actual,lead:old.lead,v3:old.frequency,...a.statistics,sourceDate:a.sourceDate,latestTrainingOutcome:a.latestTrainingOutcome});
  }
  i+=c.horizon-1;
 }
 return {total,eligible:rows.length,coverage:total?rows.length/total:null,paired:Object.fromEntries(['v3','restricted','v5','baseline'].map(k=>[k,scoreResearch(rows,k)])),outcomes:rows,researchOnly:true,notificationsEnabled:false};
}
