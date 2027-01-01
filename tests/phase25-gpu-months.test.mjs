import test from 'node:test';
import assert from 'node:assert/strict';
import {GPU_PUBLIC_MONTHS as months,GPU_SOLD_SAMPLE_MONTHS as sold} from '../src/market/phase15-use-followup.mjs';
import {gpuMonthCitations} from '../src/phase25/gpu-months.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';

test('completed listing estimates link to their own month and exclude December MTD',()=>{
 const refs=trackerReference('gpu_price',null,null,'2026-12-29').comparisons;
 const rows=refs.filter(c=>c.gpuMonth);
 assert.deepEqual(rows.map(c=>c.url),months.map(p=>p.sourceUrl).reverse());
 assert.equal(rows[0].comparisonUrl,months.at(-2).sourceUrl);
 assert.match(rows[0].detail,/38,933.*38,798.*\+0.35%.*게시일 미확인/);
 assert.ok(rows.every(c=>!c.detail.includes('42,324')));
 const trade=refs.find(c=>c.url===sold.url);
 assert.equal(trade.comparisonUrl,sold.methodUrl);
 assert.equal(sold.points.reduce((n,p)=>n+p.sample,0),sold.sample);
 for(const p of sold.points)assert.ok(trade.detail.includes('마지막 거래일 '+p.date));
});

test('no change across a gap, duplicate, invalid estimate or unfinished period',()=>{
 const [a,b,c]=months;
 for(const bad of [[],[b,b],[{...b,estimated:false}],[{...b,sourceUrl:a.sourceUrl}],[{...b,value:0}],[{...b,date:'2026-02-10'}]]){
  const rows=gpuMonthCitations(c.date,[a,...bad,c]);
  assert.deepEqual(rows.map(r=>r.gpuMonth),['2026-03','2026-01']);
  assert.ok(!rows[0].comparisonUrl&&!rows[0].detail.includes('대비'));
 }
 assert.equal(gpuMonthCitations('2026-11-29')[0].gpuMonth,'2026-10');
});
