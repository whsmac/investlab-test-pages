// A-01. Read only the existing history member. No individual price or date output.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {discoverPeakRebound,compareFailurePeriods,retestFollowup} from '../src/analysis/phase2-peak-rebound.mjs';
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
const raw=readFileSync(0);
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const {series}=JSON.parse(raw);
for(const ticker of ['NDX','SPX','TQQQ']){
 const {rows,first,last,priceBasis}=series[ticker];
 assert.equal(priceBasis,ticker==='TQQQ'?'split_adjusted_close':'index_close');
 const d=discoverPeakRebound(rows,{ticker,from:first,to:last,adjusted:ticker==='TQQQ'});
 const split=compareFailurePeriods(d,rows,'2024-01-01');
 assert.equal(split.before.total+split.after.total+split.crossing.length+split.excluded,d.episodes.length);
 const summarize=part=>({...part.counts,medianLead:part.medianLead});
 console.log(JSON.stringify({ticker,before:summarize(split.before),after:summarize(split.after),crossing:split.crossing.length}));
 for(const from of ['2024-01-01',first]){
  const study=from===first?d:discoverPeakRebound(rows,{ticker,from,to:last,adjusted:ticker==='TQQQ'});
  for(const n of [1,3,5,10,20,60]){
   const {cases,total,overlap,short,gap,missingPct}=retestFollowup(study,rows,n);
   assert.equal(cases.length+overlap+short+gap,total);
   const count=k=>cases.filter(c=>c.first===k).length;
   assert.equal(count('above')+count('below')+count('neither'),cases.length);
   console.log([ticker,from===first?'all':'recent',n,total,overlap,short,gap,missingPct,count('above'),count('below'),count('neither'),cases.filter(c=>c.sideways).length].join(' '));
  }
 }
}
