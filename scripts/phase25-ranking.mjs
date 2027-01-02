// Convert a frozen offline replay to a traceable research priority, never an issue.
import {commonSample} from './phase25-common-sample.mjs';
import {readFileSync} from 'node:fs';
import {researchIds,horizons} from '../src/analysis/phase25-market-forecast.mjs';
import {publishedOutlooks} from '../src/phase25/outlooks.mjs';
const {results,from,asOf,rolling}=JSON.parse(readFileSync(process.argv[2]));
if(publishedOutlooks.some(r=>r.modelEligible||r.precision!=='year-end'))throw Error('기관 전망 만기 재검토 필요');
const round=x=>Math.round(x*1000)/1000;
const ranking=researchIds.map(id=>{
 const stats={};
 let score=0;
 for(const symbol of ['NDX','SPX']){
  stats[symbol]=horizons.map(h=>{
   const r=results[symbol].find(v=>v.id===id&&v.horizon===h);
   if(!r&&id!=='institution')throw Error(id);
   const n=r?.samples.length??0,slots=720/h;
   if(r&&n+r.held.length!==slots)throw Error('표본 누락');
   const hit=n?r.hits/n:0;
   const accuracy=n&&r.holdMape>0?Math.max(0,1-r.mape/(2*r.holdMape)):0;
   // Reduce the influence of a perfect hit on a single observation.
   const reliability=Math.min(1,n/5);
   const points=(30*hit+30*accuracy)*reliability+15*n/slots+(r?.ready?10:0)
     +(r?10:0)+(r?5:0);
   score+=points/8;
   return {h,n,up:r?.samples.filter(v=>v.actual>v.base).length??0,hits:r?.hits??0,error:n?round(r.mape):null,hold:n?round(r.holdMape):null,ready:!!r?.ready,points:round(points)};
  });
 }
 return {id,score:round(score),stats};
}).sort((a,b)=>b.score-a.score||a.id.localeCompare(b.id));
const shown=ranking.slice(0,3).map(r=>r.id);
const common=Object.fromEntries(['NDX','SPX'].map(symbol=>[symbol,horizons.map(h=>commonSample(results[symbol],shown,h,true))]));
// Rolling origins can overlap. Count up days only on each model's own sample.
function diagnostics(h){
 return Object.fromEntries(Object.entries(rolling).map(([symbol,rows])=>[symbol,
  Object.fromEntries(rows.filter(r=>r.horizon===h).map(r=>[r.id,{
   n:r.samples.length,hits:r.hits,up:r.samples.filter(v=>v.actual>v.base).length,
   error:r.mape===null?null:round(r.mape),hold:r.holdMape===null?null:round(r.holdMape)
  }]))]));
}
const annual=diagnostics(240),halfYear=diagnostics(120);
console.log('// Frozen offline study. Regenerate with scripts/phase25-ranking.mjs after review.');
console.log('export const study='+JSON.stringify({from,asOf,ranking,common,annual,halfYear},null,1)+';');
