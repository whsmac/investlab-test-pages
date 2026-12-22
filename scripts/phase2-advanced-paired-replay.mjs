// Offline comparison, no collection or model changes. Reuse 983–984 observation blocks.
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {buildTechnicalFeatures} from '../src/analysis/technical-patterns.mjs';
import {compareAdvancedPatternFactors} from '../src/analysis/phase2-advanced-pattern-factors.mjs';
import {freezeAdvancedReplay,revealAdvancedReplay} from '../src/analysis/phase2-advanced-replay.mjs';

const mean=a=>a.length?a.reduce((s,x)=>s+x,0)/a.length:null;
export function pairedStats(pairs){
 const changes=pairs.map(x=>Math.abs(x.actual-x.extra)-Math.abs(x.actual-x.price));
 const better=changes.filter(x=>x< -1e-9).length,worse=changes.filter(x=>x>1e-9).length;
 return {n:pairs.length,better,worse,tied:pairs.length-better-worse,
  priceMAE:mean(pairs.map(x=>Math.abs(x.actual-x.price))),
  extraMAE:mean(pairs.map(x=>Math.abs(x.actual-x.extra))),deltaMAE:mean(changes)};
}

export function replayBlocks(series,{start='2023-12-18',end='2026-12-17'}={}){
 const rows=series.rows.filter(r=>r.date>='2000-01-01'&&r.date<=end);
 const first=rows.findIndex(r=>r.date>=start),pairs=[],excluded=[];
 if(first<0)return {pairs,excluded,summary:pairedStats(pairs)};
 for(let i=first+19;i+20<rows.length;i+=40){
  const date=rows[i].date;
  const features=buildTechnicalFeatures(rows.slice(0,i+1),{includeVolume:false});
  const opts={asOf:date,queryEnd:date,window:20,horizon:20,priceBasis:series.priceBasis,searchFrom:'2007-01-01',minMatches:3,maxMatches:10,maxDistancePct:8};
  const run=selected=>compareAdvancedPatternFactors(features,selected,opts);
  const price=run(['price']),extra=run(['price','wave','institution-cycle']);
  if(!price.statistics||!extra.statistics){excluded.push({date,price:price.status,extra:extra.status});continue;}
  const frozen=[price,extra].map(x=>freezeAdvancedReplay(x,rows[i]));
  const [a,b]=frozen.map(x=>revealAdvancedReplay(x,rows)?.steps.at(-1));
  if(!a||!b){excluded.push({date,reason:'incomplete'});continue;}
  if(a.date!==b.date||a.value!==b.value)throw Error('actual path mismatch');
  pairs.push({start:price.queryStart,date,end:a.date,actual:a.value,price:a.medianPct,extra:b.medianPct,
   priceCount:price.matchCount,extraCount:extra.matchCount});
 }
 return {pairs,excluded,summary:pairedStats(pairs)};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const data=JSON.parse(readFileSync(process.argv[2],'utf8'));
 for(const ticker of ['NDX','SPX','TQQQ']){
  const s=data.series[ticker];
  console.log(JSON.stringify({ticker,...(s?.status==='ok'?replayBlocks(s):{status:'unavailable'})}));
 }
}
