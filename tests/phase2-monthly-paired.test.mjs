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
