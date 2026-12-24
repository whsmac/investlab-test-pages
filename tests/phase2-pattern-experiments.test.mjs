import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewExperiments,pairedErrors} from '../src/analysis/phase2-pattern-experiments.mjs';
const rows=Array.from({length:500},(_,i)=>({date:new Date(Date.UTC(2021,0,i+1)).toISOString().slice(0,10),close:100+i%10,volume:100+i%12}));
const opts={ticker:'NDX',window:20,horizon:10,maPeriods:[5,20],lookback:5,priceBasis:'index_close',caseCount:5,threshold:10};
test('19-14 disjoint return windows, no volume substitute, no forced winner',()=>{
 const x=reviewExperiments(rows,opts);
 assert.equal(x.rows.length,5);
 assert.equal(x.summary[0].paired,5);
 assert.equal(x.summary[1].paired,0);
 assert.ok(x.summary.every(s=>s.common===0&&s.commonMae===null));
 for(const [i,r] of x.rows.entries()){
  if(i)assert.equal(r.target,x.rows[i-1].anchor);
  assert.match(r.results[5].reason,/지수 거래량.*경제지표.*기관 수급/);
 }
 assert.equal(x.modelEligible||x.firstAvailableVerified||x.alertEnabled,false);
});
test('19-14 changed target changes errors but never past selections or estimates',()=>{
 const config={...opts,ticker:'QLD',priceBasis:'split_adjusted_close'};
 const x=reviewExperiments(rows,config);
 const prices=structuredClone(rows);prices.at(-1).close*=2;
 const y=reviewExperiments(prices,config);
 assert.equal(x.summary[1].paired,5);
 assert.deepEqual(x.rows.slice(1),y.rows.slice(1));
 assert.deepEqual(x.rows[0].results.map(r=>r.median),y.rows[0].results.map(r=>r.median));
 assert.notEqual(x.rows[0].results[0].error,y.rows[0].results[0].error);
});
test('19-14 a missing outcome is not flat and is excluded from every pair',()=>{
 const x=reviewExperiments([...rows.slice(0,-9),rows.at(-1)],opts);
 assert.equal(x.rows[0].actual,null);
 assert.equal(x.summary[0].paired,4);
 assert.ok(x.rows[0].results.every(r=>r.error===undefined));
});
test('19-14 compare each pair on matching dates separately from all-six intersection',()=>{
 const x=pairedErrors([[4,2,1,1,1,0],[6,0,1,null,1,5],[100,null,3,1,1,5],[null,8,1,1,1,5]].map(a=>({results:a.map(error=>({error}))})));
 assert.deepEqual([x[1].paired,x[1].baseline,x[1].mae],[2,5,1]);
 assert.ok(x.every(s=>s.common===1));
 assert.deepEqual(x.map(s=>s.commonMae),[4,2,1,1,1,0]);
});
