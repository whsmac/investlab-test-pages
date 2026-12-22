import test from 'node:test';
import assert from 'node:assert/strict';
import {pairedBreaks} from '../scripts/review-monthly-paired.mjs';
const opts={ticker:'SPX',from:'2020-09-30',to:'2020-11-01'};
function prices(prev,final){
 return Array.from({length:366},(_,i)=>{
  const date=new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10);
  return {date,close:date<'2020-04-01'?prev:date<'2020-09-01'?100:date<'2020-11-01'?90:final};
 });
}
test('same-month daily crossing counts once and a later drop cannot alter the signal',()=>{
 const s=pairedBreaks(prices(100,80),opts).results[0];
 assert.equal(s.bothDeclined,1);
 assert.equal(s.combinedCorrect,1);
 assert.equal(pairedBreaks(prices(100,90),opts).results[0].bothOther,1);
});
test('filter removes false positives and sacrifices true declines on the same denominator',()=>{
 const a=pairedBreaks(prices(200,95),opts).results[0];
 assert.deepEqual([a.n,a.monthlyCorrect,a.combinedCorrect,a.onlyOther],[1,0,1,1]);
 const b=pairedBreaks(prices(200,80),opts).results[0];
 assert.deepEqual([b.n,b.monthlyCorrect,b.combinedCorrect,b.onlyDeclined],[1,1,0,1]);
});
test('no incomplete return or insufficient daily warmup treated as non-decline',()=>{
 const data=prices(100,80);
 const [s]=pairedBreaks(data,{...opts,to:'2020-10-31'}).results;
 assert.equal(s.pending,1);
 assert.equal(s.n,0);
 assert.equal(pairedBreaks(data.slice(90),opts).warmupExcluded,1);
});
test('selection ends at signal month but outcome waits until the next confirmation is available',()=>{
 const data=prices(200,95),scope={...opts,to:'2020-09-30'};
 const [early]=pairedBreaks(data,{...scope,asOf:'2020-10-31'}).results;
 assert.deepEqual([early.n,early.pending],[0,1]);
 const [late]=pairedBreaks(data,{...scope,asOf:'2020-11-01'}).results;
 assert.deepEqual([late.n,late.netCorrect],[1,1]);
});
test('same denominator accounts for gains, misses and ties exactly',()=>{
 for(const prev of [100,200])for(const final of [80,90,110]){
  const [s]=pairedBreaks(prices(prev,final),opts).results;
  assert.equal(s.n,1);
  assert.equal(s.netCorrect,s.combinedCorrect-s.monthlyCorrect);
  assert.equal(s.netCorrect,prev===100?0:final<90?-1:1);
 }
});
