// V4 is an isolated retrospective research hypothesis; the daily V2/V3 model is unchanged.
import {checkedPrefix,makeFeatures,outcome,trainLogistic,scoreResearch,COMPOSITE_V2,logisticWalkForward} from './composite-patterns.mjs';
export const MACRO_V4=Object.freeze({lagSessions:1,featureOffsets:[1,6,21],regimeThresholds:[20,30],source:'Yahoo Finance unofficial chart endpoint',notificationsEnabled:false});
const keys=['VIX','TNX'],symbols={VIX:'^VIX',TNX:'^TNX'};
export function validateMacroData(d,asOf){
 if(d?.format!=='INVESTLAB_MACRO_RESEARCH_V1'||d.source!==MACRO_V4.source||d.asOf!==asOf||d.database_writes!==0||!d.series)throw Error('macro source mismatch');
 for(const k of keys){const s=d.series[k];if(s?.status!=='ok'||s.symbol!==symbols[k]||s.unit!==(k==='VIX'?'index_points':'yield_percent')||!Array.isArray(s.rows)||s.rows.length<100||s.rows.length>6000||s.count!==s.rows.length)throw Error('macro unavailable: '+k);checkedPrefix(s.rows,asOf);if(s.rows.some(r=>r.date>asOf||!Number.isFinite(r.close)||r.close<=0||r.close>(k==='VIX'?200:20)))throw Error('macro value/date invalid');}
 return d;
}
function prepare(target,market,macro,asOf){
 const a=checkedPrefix(target,asOf),b=checkedPrefix(market,asOf),p=makeFeatures(a,b);
 const vix=new Map(checkedPrefix(macro.VIX,asOf).map(x=>[x.date,x.close])),tnx=new Map(checkedPrefix(macro.TNX,asOf).map(x=>[x.date,x.close]));
 const f=p.features.map((q,i)=>{
  if(!q)return null;
  // Prior equity trading session only; no same-session macro close or forward fill.
  const dates=MACRO_V4.featureOffsets.map(k=>a[i-k].date),v=dates.map(d=>vix.get(d)),y=dates.map(d=>tnx.get(d));
  if(v.some(x=>!Number.isFinite(x)||x<=0||x>200)||y.some(x=>!Number.isFinite(x)||x<=0||x>20))return null;
  return {values:[...q.values,Math.log(v[0]/20),Math.log(v[0]/v[1]),Math.log(v[0]/v[2]),y[0]/4,(y[0]-y[1]),(y[0]-y[2])],base:q.values,sourceDate:dates[0],vix:v[0],yieldPct:y[0],regime:v[0]<20?'LOW':v[0]<30?'MID':'HIGH'};
 });
 return {...p,macroFeatures:f,alignedLatest:a.at(-1)?.date===b.at(-1)?.date};
}
function at(p,i){
 const c=COMPOSITE_V2,q=p.macroFeatures[i],base={status:'INSUFFICIENT_MACRO_OR_TRAINING',observedThrough:p.target[i]?.date??null,statistics:null,trainingCount:0};
 if(!q)return base;
 const full=[],restricted=[];let latestTrainingOutcome=null;
 for(let e=i-c.lookback-c.horizon;e>=c.lookback-1;e-=c.horizon){
  const x=p.macroFeatures[e];if(!x||p.breaks[e-c.lookback+1]!==p.breaks[e+c.horizon])continue;
  if(latestTrainingOutcome===null)latestTrainingOutcome=p.target[e+c.horizon].date;
  const y=Number(outcome(p,e,c.horizon,c.crashThresholdPct).crashObserved);
  full.push({x:x.values,y});restricted.push({x:x.base,y});
 }
 const a=trainLogistic(full,q.values),b=trainLogistic(restricted,q.base);
 const info={...base,trainingCount:full.length,latestTrainingOutcome,macroSourceDate:q.sourceDate,vix:q.vix,yieldPct:q.yieldPct,regime:q.regime};
 if(!a||!b)return info;
 return {...info,status:'RESEARCH_ONLY',statistics:{experimentalScorePct:a.frequency,restrictedV3ScorePct:b.frequency,baselineFrequency:100*a.trainingEvents/a.trainingCount}};
}
export function analyzeMacro(target,market,macro,{asOf}={}){
 const p=prepare(target,market,macro,asOf),last=p.target.at(-1)?.date;
 if(!last||!p.alignedLatest||Date.parse(asOf)-Date.parse(last)>7*86400000)return {status:'STALE_OR_UNALIGNED',statistics:null};
 return at(p,p.target.length-1);
}
export function evaluateMacro(target,market,macro,{asOf,startDate='2020-01-01'}={}){
 const c=COMPOSITE_V2,p=prepare(target,market,macro,asOf),v3=logisticWalkForward(target,market,{asOf,startDate}),old=new Map(v3.outcomes.map(x=>[x.date,x])),rows=[];let total=0;
 for(let i=c.window-1;i+c.horizon<p.target.length;i++){
  const date=p.target[i].date;if(date<startDate)continue;total++;
  const r=at(p,i),prior=old.get(date);
  if(r.statistics&&prior&&p.breaks[i]===p.breaks[i+c.horizon]){
   const actual=outcome(p,i,c.horizon,c.crashThresholdPct),through=p.target[i+c.horizon].date;
   if(prior.through!==through||prior.actual!==Number(actual.crashObserved)||prior.lead!==actual.lead)throw Error('paired outcome mismatch');
   rows.push({date,through,actual:prior.actual,lead:prior.lead,v3:prior.frequency,restricted:r.statistics.restrictedV3ScorePct,v4:r.statistics.experimentalScorePct,baseline:r.statistics.baselineFrequency,regime:r.regime,macroSourceDate:r.macroSourceDate,latestTrainingOutcome:r.latestTrainingOutcome,trainingCount:r.trainingCount});
  }
  i+=c.horizon-1;
 }
 const compare=a=>({n:a.length,...Object.fromEntries(['v3','restricted','v4','baseline'].map(k=>[k,scoreResearch(a,k)]))});
 return {total,eligible:rows.length,coverage:total?rows.length/total:null,paired:compare(rows),regimes:Object.fromEntries(['LOW','MID','HIGH'].map(k=>[k,compare(rows.filter(x=>x.regime===k))])),outcomes:rows,researchOnly:true,notificationsEnabled:false};
}
