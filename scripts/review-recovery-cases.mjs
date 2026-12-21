// Offline aggregate only. No price series or dated personal output.
import {readFileSync} from 'node:fs';
import {discoverPeakRebound,recoveryCaseReview,reviewFirstLargeGain} from '../src/analysis/phase2-peak-rebound.mjs';
const {series}=JSON.parse(readFileSync(process.argv[2],'utf8'));
for(const [from,to] of [['2023-12-18','2026-12-17'],['2007-01-01','2023-12-17']]){
 for(const ticker of ['NDX','SPX']){
  const rows=series[ticker].rows.filter(r=>r.date<=to);
  const discovery=discoverPeakRebound(rows,{ticker,from,to});
  const {cases,excluded}=recoveryCaseReview(discovery,rows);
  const study=reviewFirstLargeGain(discovery,rows);
  const outcomes=['recovered','lower-low','unresolved','no-gain'];
  console.log(['first-large-gain',from,ticker,study.threshold,study.cases.length,...outcomes.map(k=>study.cases.filter(c=>c.outcome===k).length),study.cases.filter(c=>c.outcome==='lower-low'&&c.status==='recovered').length].join('|'));
  const count=status=>cases.filter(c=>c.status===status).length;
  const leads=cases.flatMap(c=>c.lead===null?[]:[c.lead]).sort((a,b)=>a-b);
  const k=Math.floor(leads.length/2);
  console.log([from,ticker,cases.length,excluded,cases.filter(c=>c.rebound).length,count('recovered'),count('lower-low'),count('expired'),count('gap-interrupted'),count('open'),leads.length,leads.length?(leads[k]+leads[leads.length-1-k])/2:'—'].join('|'));
 }
}
// Original request §3-2. Group by first observed rebound, allowing earlier starts.
// Full follow-up is retrospective through the same fixed end, not known at rebound.
for(const ticker of ['NDX','SPX']){
 const to='2026-12-17',rows=series[ticker].rows.filter(r=>r.date<=to);
 const {cases}=recoveryCaseReview(discoverPeakRebound(rows,{ticker,from:'2000-01-01',to}),rows);
 for(const [first,last] of [[2002,2003],[2009,2009],[2016,2016],[2019,2019],[2020,2020],[2022,2023]]){
  const start=first+'-01-01',end=last+'-12-31';
  if(!rows.length||rows[0].date>start||rows.at(-1).date<end){
   console.log([ticker,first,last,'outside-range'].join('|'));continue;
  }
  const subset=cases.filter(c=>c.rebound&&c.rebound>=start&&c.rebound<=end);
  console.log([ticker,first,last,subset.length,...['recovered','lower-low','expired','gap-interrupted','open'].map(status=>subset.filter(c=>c.status===status).length)].join('|'));
 }
}
