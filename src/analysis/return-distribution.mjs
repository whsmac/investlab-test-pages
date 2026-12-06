// Empirical return distributions from frozen V2 matches, not forecast guarantees.
import {analyzeComposite,COMPOSITE_V2} from './composite-patterns.mjs';
export const RETURN_HORIZONS=Object.freeze([5,10,20]);
export const UPSIDE_THRESHOLD=10;
const pct=(a,b)=>100*(b/a-1);
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
function quantile(a,q){const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*q,k=Math.floor(i);return s[k]+(s[Math.min(k+1,s.length-1)]-s[k])*(i-k);}
function outcomes(rows,end,h){
 const price=rows[end].close,values=rows.slice(end+1,end+h+1).map(x=>pct(price,x.close));
 if(values.length!==h||values.some(v=>!Number.isFinite(v)))throw Error('invalid outcome');
 return {final:values.at(-1),high:Math.max(0,...values),low:Math.min(0,...values)};
}
function distribution(samples){
 const a=samples.map(s=>s.final),n=a.length;
 return {n,median:quantile(a,.5),p10:quantile(a,.1),p90:quantile(a,.9),positiveFrequency:100*a.filter(x=>x>0).length/n,upsideTouchFrequency:100*samples.filter(x=>x.high>=UPSIDE_THRESHOLD).length/n,downsideTouchFrequency:100*samples.filter(x=>x.low<=-UPSIDE_THRESHOLD).length/n};
}
export function analyzeReturnDistribution(rows,market,{asOf}={}){
 const r=analyzeComposite(rows,market,{asOf}),prefix=rows.filter(x=>x.date<=asOf),byDate=new Map(prefix.map((x,i)=>[x.date,i]));
 const base={status:r.status,observedThrough:r.observedThrough??null,matches:r.matchCount,horizons:null,notificationsEnabled:false};
 if(!r.statistics)return base;
 const horizons={};
 for(const h of RETURN_HORIZONS){
  const samples=r.matches.map(m=>{const end=byDate.get(m.end);if(end===undefined||prefix[end+COMPOSITE_V2.horizon]?.date!==m.outcomeEnd)throw Error('match outcome boundary');return outcomes(prefix,end,h);});
  horizons[h]=distribution(samples);
 }
 return {...base,horizons};
}
function scores(a,field){
 if(!a.length)return {n:0,mae:null,intervalCoverage:null,positiveBrier:null,upsideBrier:null};
 return {n:a.length,mae:mean(a.map(x=>Math.abs(x[field].median-x.actual.final))),intervalCoverage:mean(a.map(x=>Number(x.actual.final>=x[field].p10&&x.actual.final<=x[field].p90))),positiveBrier:mean(a.map(x=>(x[field].positiveFrequency/100-Number(x.actual.final>0))**2)),upsideBrier:mean(a.map(x=>(x[field].upsideTouchFrequency/100-Number(x.actual.high>=UPSIDE_THRESHOLD))**2))};
}
export function evaluateReturnDistribution(rows,market,{asOf,startDate='2020-01-01'}={}){
 const prefix=rows.filter(x=>x.date<=asOf),byDate=new Map(prefix.map((x,i)=>[x.date,i])),results=Object.fromEntries(RETURN_HORIZONS.map(h=>[h,[]]));let total=0;
 for(let i=COMPOSITE_V2.window-1;i+20<prefix.length;i++){
  const day=prefix[i].date;if(day<startDate)continue;total++;
  const r=analyzeComposite(prefix,market,{asOf:day});
  if(r.statistics){
   const baseline=[];
   // Same disjoint 20-session historical grid, all outcomes before query feature window.
   for(let end=i-COMPOSITE_V2.lookback-20;end>=COMPOSITE_V2.lookback-1;end-=20)baseline.push(end);
   if(baseline.length>=COMPOSITE_V2.minMatches){
    const ends=r.matches.map(m=>{const end=byDate.get(m.end);if(end+20>=i-COMPOSITE_V2.lookback+1)throw Error('lookahead');return end;});
    for(const h of RETURN_HORIZONS)results[h].push({date:day,through:prefix[i+h].date,actual:outcomes(prefix,i,h),similar:distribution(ends.map(e=>outcomes(prefix,e,h))),baseline:distribution(baseline.map(e=>outcomes(prefix,e,h)))});
   }
  }
  i+=19;
 }
 return {total,researchOnly:true,horizons:Object.fromEntries(RETURN_HORIZONS.map(h=>[h,{eligible:results[h].length,similar:scores(results[h],'similar'),baseline:scores(results[h],'baseline'),outcomes:results[h]}]))};
}
