// Local A-01 case review. Source dates are research candidates, never as-of signals.
import {shockThresholdTiming,shockPublicationTiming} from '../src/analysis/phase2-shock-timing.mjs';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {reviewShockAnchorWindows} from './review-shock-anchor-windows.mjs';
import {observedWarningLosses} from '../src/analysis/phase2-warning-multihorizon.mjs';

function segment(points){
 const [base,...rest]=points;
 const path=observedWarningLosses(base.close,rest.map(x=>x.close));
 return {from:base.date,to:points.at(-1).date,intervals:rest.length,
  returnPct:100*(points.at(-1).close/base.close-1),
  ...path,paths:path.paths.map(p=>({...p,firstDate:p.first?points[p.first].date:null,
   recoveryDate:p.recovered?points[p.recovered].date:null}))};
}
function phases(rows,index,n){
 // Exactly n preceding observations, then one candidate-day return, then n returns.
 const previous=rows[index-1],candidate=rows[index];
 return {before:segment(rows.slice(index-n,index)),
  candidateReturnPct:100*(candidate.close/previous.close-1),
  after:segment(rows.slice(index,index+n+1))};
}
export function replayShockPaths(history,cases,cutoff=history.asOf){
 if(cutoff===undefined)cutoff=new Date(Math.max(...['NDX','SPX'].map(t=>Date.parse(history.series[t].rows.at(-1).date)))+86400000).toISOString().slice(0,10);
 if(typeof cutoff!=='string'||!Number.isFinite(Date.parse(cutoff))||new Date(cutoff).toISOString().slice(0,10)!==cutoff)throw Error('비교 마감일 오류');
 const alignment=reviewShockAnchorWindows(history,cases);
 const series=['NDX','SPX'].map(t=>history.series[t].rows);
 const positions=series.map(rows=>new Map(rows.map((r,i)=>[r.date,i])));
 const periods=[5,20,60].map(horizon=>{
  const rows=alignment.rows.map((r,i)=>{
   const date=cases[i].anchor?.date??null;
   const status=r.pairedWindows?.[horizon].status??r.status;
   const row={id:r.id,date,status,publication:shockPublicationTiming(cases[i].anchor),kind:r.anchorKind??null,paths:null};
   if(status!=='observed-dates-match')return row;
   if(series.some((s,k)=>s[positions[k].get(date)+horizon].date>=cutoff))return {...row,status:'cutoff-limited'};
   const [NDX,SPX]=series.map((rows,k)=>phases(rows,positions[k].get(date),horizon));
   const timing=[5,10,15,20].map(threshold=>({
    threshold,...Object.fromEntries(['NDX','SPX'].map((ticker,k)=>[ticker,shockThresholdTiming(series[k],date,horizon,threshold,cutoff)]))
   }));
   return {...row,paths:{NDX,SPX},timing};
  });
  const matched=rows.filter(x=>x.paths);
  // Earliest complete paired window wins, including a shared endpoint.
  let through='';
  const disjoint=[];
  for(const x of [...matched].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id))){
   if(x.timing.some(t=>[t.NDX,t.SPX].some(v=>v.status!=='complete')))continue;
   const {from,to}=x.timing[0].NDX;
   if(from<=through)continue;
   through=to;disjoint.push(x);
  }
  const counts=[5,10,15,20].map((threshold,i)=>{
   const phases={};
   for(const part of ['before','after']){
    const buckets={both:0,ndxOnly:0,spxOnly:0,neither:0};
    for(const {paths} of matched){
     const n=paths.NDX[part].paths[i].first,s=paths.SPX[part].paths[i].first;
     buckets[n?(s?'both':'ndxOnly'):(s?'spxOnly':'neither')]++;
    }
    phases[part]=buckets;
   }
   const timing={};
   for(const ticker of ['NDX','SPX']){
    const groups={before:0,'same-day':0,after:0,none:0,unavailable:0};
    for(const x of matched)groups[x.timing[i][ticker].phase??'unavailable']++;
    timing[ticker]=groups;
   }
   const exposure={};
   for(const ticker of ['NDX','SPX']){
    const items=disjoint.map(x=>x.timing[i][ticker].exposure);
    exposure[ticker]={cases:items.length,reached:items.filter(x=>x.observations>0).length,
     reentered:items.filter(x=>x.reentries>0).length,open:items.filter(x=>x.open).length,
     longest:items.length?Math.max(...items.map(x=>x.longest)):null};
   }
   return {threshold,...phases,timing,exposure};
  });
  return {horizon,matched:matched.length,disjointIds:disjoint.map(x=>x.id),rows,counts};
 });
 return {periods,calendarVerified:false,finalDdayVerified:false,preEventEvidenceEligible:false,
  causalAttribution:false,actualAlertEvaluations:0,modelEligible:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const evidence=new URL('../docs/phase2/financial-shock-anchor-evidence-v2-20261215.json',import.meta.url);
 const {cases}=JSON.parse(await readFile(evidence,'utf8'));
 const history=JSON.parse(await readFile(process.argv[2],'utf8'));
 const result=replayShockPaths(history,cases);
 console.log(JSON.stringify(process.argv.includes('--detail')?result:result.periods.map(({horizon,matched,counts,rows})=>({
  horizon,matched,counts,excluded:rows.filter(r=>!r.paths).map(({id,status})=>({id,status}))
 }))));
}
