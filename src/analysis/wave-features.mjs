// Descriptive features only. All indicators reset after missing expected observations.
import {analyzeMultiTimeframeWaves,buildCompletedWaveBars} from './wave-timeframes.mjs';
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
function ema(values,n){
 let e=null;
 return values.map((v,i)=>{if(i<n-1)return null;if(i===n-1)e=avg(values.slice(0,n));else e+=2/(n+1)*(v-e);return e;});
}
function indicators(rows){
 const v=rows.map(r=>r.close),fast=ema(v,12),slow=ema(v,26),out=new Map();let gain=0,loss=0;
 for(let i=0;i<v.length;i++){
  const change=i?v[i]-v[i-1]:0,g=Math.max(change,0),l=Math.max(-change,0);
  if(i<=14){gain+=g/14;loss+=l/14;}else{gain=(gain*13+g)/14;loss=(loss*13+l)/14;}
  const rsi=i<14?null:loss===0?(gain===0?50:100):100-100/(1+gain/loss);
  out.set(rows[i].date,{rsi,macd:slow[i]===null?null:fast[i]-slow[i]});
 }return out;
}
function divergence(pivots,ind,kind){
 const p=pivots.filter(x=>x.kind===kind).slice(-2);
 if(p.length<2)return null;
 const [a,b]=p,ia=ind.get(a.date),ib=ind.get(b.date);
 if(!ia||!ib)return null;
 const higher=kind==='HIGH'?b.close>a.close:b.close<a.close;
 const direction=kind==='HIGH'?'BEARISH':'BULLISH';
 const compare=k=>ia[k]===null||ib[k]===null?null:{prior:ia[k],latest:ib[k],divergence:higher&&(kind==='HIGH'?ib[k]<ia[k]:ib[k]>ia[k])};
 return {direction,priorDate:a.date,latestDate:b.date,availableDate:b.confirmedDate,priceCondition:higher,rsi:compare('rsi'),macd:compare('macd')};
}
function wedge(pivots){
 const highs=pivots.filter(p=>p.kind==='HIGH').slice(-2),lows=pivots.filter(p=>p.kind==='LOW').slice(-2);
 if(highs.length<2||lows.length<2)return null;
 const line=([a,b])=>{const slope=(Math.log(b.close)-Math.log(a.close))/(b.sessionIndex-a.sessionIndex);return {slope,at:x=>Math.log(a.close)+slope*(x-a.sessionIndex)};};
 const h=line(highs),l=line(lows),start=Math.max(highs[0].sessionIndex,lows[0].sessionIndex),end=Math.max(highs[1].sessionIndex,lows[1].sessionIndex);
 const initialGap=h.at(start)-l.at(start),finalGap=h.at(end)-l.at(end);
 return {highDates:highs.map(p=>p.date),lowDates:lows.map(p=>p.date),availableDate:[...highs,...lows].map(p=>p.confirmedDate).sort().at(-1),highLogSlopePerBar:h.slope,lowLogSlopePerBar:l.slope,initialLogGap:initialGap,finalLogGap:finalGap,risingConvergence:initialGap>0&&finalGap>0&&end>start&&h.slope>0&&l.slope>h.slope&&finalGap<initialGap};
}
function retracement(active,close,asOf){
 const p=active.pivots.slice(-2);if(p.length<2)return null;
 const [a,b]=p,move=b.close-a.close;if(!move)return null;
 return {direction:move>0?'UP':'DOWN',startDate:a.date,endDate:b.date,availableDate:b.confirmedDate,asOf,ratio:(b.close-close)/move,referenceLevels:[.382,.5,.618].map(ratio=>({ratio,close:b.close-ratio*move})),interpretation:'DESCRIPTIVE_NOT_PRICE_TARGET'};
}
export function researchWaveFeatures(input){
 const multi=analyzeMultiTimeframeWaves(input),frames=[];
 for(const f of multi.frames){
  const rows=f.frame==='DAY'?input.rows:buildCompletedWaveBars(input,f.frame).rows;
  const frameFeatures=[];
  for(const scale of f.scales){
   const a=scale.active;
   if(!a){frameFeatures.push({thresholdPct:scale.thresholdPct,status:'MISSING_LATEST_BAR',features:null});continue;}
   const segment=rows.filter(r=>r.date>=a.startDate&&r.date<=a.endDate),ind=indicators(segment),current=segment.at(-1);
   const periods=f.frame==='DAY'?[20,60,120]:f.frame==='WEEK'?[200]:[];
   const ma=periods.map(period=>{const level=segment.length>=period?avg(segment.slice(-period).map(r=>r.close)):null;return {period,level,deviationPct:level===null?null:100*(current.close/level-1)};});
   frameFeatures.push({thresholdPct:scale.thresholdPct,status:'DESCRIPTIVE',features:{asOf:current.date,upComparison:a.comparisons.up,downComparison:a.comparisons.down,highDivergence:divergence(a.pivots,ind,'HIGH'),lowDivergence:divergence(a.pivots,ind,'LOW'),risingWedgeCandidate:wedge(a.pivots),retracement:retracement(a,current.close,current.date),movingAverages:ma}});
  }
  frames.push({frame:f.frame,asOf:f.asOf,durationUnit:f.durationUnit,scales:frameFeatures});
 }
 return {format:'INVESTLAB_WAVE_FEATURES_V1',ticker:input.ticker,asOf:input.asOf,frames,calendarVerified:false,firstAvailableVerified:false,modelEligible:false,alertsEnabled:false,probability:null};
}
