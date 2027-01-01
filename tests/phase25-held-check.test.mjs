import {test} from 'node:test';
import assert from 'node:assert/strict';
import {btcPeriodChecks,heldCheck,supplementalSeries} from '../scripts/phase25-held-check.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {referencePlot} from '../src/phase25/reference-history.mjs';
import {publicReference} from '../scripts/phase25-input-transition.mjs';

const day='2026-12-29';
function evidence(id,plot=referencePlot(id,day)){
 const ref=publicReference(id,trackerReference(id,null,null,day),day);
 return heldCheck(id,ref,plot,day);
}

test('equal repo amounts and non-synchronous bitcoin prices do not imply comparable quotes',()=>{
 const repo=evidence('srf'),btc=evidence('btc');
 assert.deepEqual(repo.sources.map(s=>s.value),[0,0]);
 assert.notEqual(repo.sources[0].scope,repo.sources[1].scope);
 assert.equal(repo.sources[1].timing,'기준일 종가 이후 수집 · 최초 공개 시각 미확인');
 assert.equal(btc.sources[1].timing,'기준일 종가 이후 UTC 일말');
 for(const r of [repo,btc])assert.equal(r.absoluteDifference,undefined);
});

test('conflicting closes retain original dates and separate later confirmation',()=>{
 const cnn=evidence('cnn_fear_greed');
 assert.equal(cnn.date,'2026-12-24');
 assert.deepEqual(cnn.sources.map(s=>s.timing),['이전 보도','기준일 이후 대조 · 최초 공개일 미확인']);
 assert.equal(cnn.absoluteDifference,2);
 const id='nasdaq100_futures',plot=referencePlot(id,day);
 assert.equal(evidence(id,plot).absoluteDifference,180.25);
 plot.samples.at(-1).crossCheck.difference=0;
 assert.throws(()=>evidence(id,plot),/불일치/);
});

test('ETF counts separate blank days and differences after rounding',()=>{
 const r=evidence('btc_etf');
 assert.deepEqual([r.common,r.blank,r.exact,r.roundedOnly,r.unresolved],[758,16,690,27,25]);
 assert.ok(r.sources.every(s=>!('value' in s)));
});

test('held histories reconcile paired dates without treating collateral scopes as equivalent',()=>{
 for(const [id,count] of Object.entries({srf:4,btc:9,cnn_fear_greed:7,nasdaq100_futures:6})){
  const {history}=evidence(id);
  assert.equal(history.length,count);
  for(const {sources:[a,b],absoluteDifference} of history){
   assert.notEqual(a.url,b.url);
   assert.equal(absoluteDifference,id==='srf'?undefined:Math.abs(a.value-b.value));
  }
 }
 assert.equal(evidence('btc').history.at(-1).sources[0].timing,'기준일 종가 이후 UTC 일말');
 assert.ok(evidence('cnn_fear_greed').history.every(r=>r.sources[1].timing==='기준일 이후 대조 · 최초 공개일 미확인'));
 const totals=evidence('btc_etf').totals;
 assert.equal(Number((totals.coinBoss-totals.farsideDaily).toFixed(3)),totals.difference);
});

test('older cross-checks reject inconsistent differences, chart values and publication dates',()=>{
 const id='cnn_fear_greed';
 for(const corrupt of [p=>p.crossCheck.difference++,p=>p.value++,p=>p.published='2020-01-01']){
  const plot=structuredClone(referencePlot(id,day));
  corrupt(plot.samples.find(p=>p.crossCheck));
  assert.throws(()=>evidence(id,plot),/불일치/);
 }
});

test('BTC supplemental prices match the secondary series only',()=>{
 const plot=referencePlot('btc',day);
 const points=plot.samples.slice(-2).map(p=>({date:p.date,value:p.crossCheck.value,url:p.crossCheck.url,unit:'USD/BTC'}));
 const run=()=>supplementalSeries('btc',points,plot,day);
 assert.ok(run().observations.every(r=>r.series==='보조 출처'&&r.source.includes('StatMuse')));
 points[0].value=plot.samples.at(-2).value;
 assert.throws(run,/불일치/);
});

test('SOX repeated estimates require dated editions and exact five-year averages',()=>{
 const plot=structuredClone(referencePlot('sox_forward_pe',day));
 const points=plot.samples.slice(-2);
 const run=()=>supplementalSeries('sox_forward_pe',points,plot,day);
 assert.deepEqual(run().dashboard.editions.map(r=>r.date),
  ['2026-09-28','2026-10-28','2026-11-10','2026-12-02','2026-12-15']);
 plot.samples.at(-5).benchmark.average++;
 assert.throws(run,/불일치/);
});

test('equal FactSet estimates do not permit swapped metric labels',async()=>{
 const {annual}=await import('../src/phase25/earnings.mjs');
 const points=['이익 성장률','순이익률'].map((label,i)=>({label,date:annual.published,published:annual.published,
  value:i?annual.margin:annual.earnings,url:annual.url,unit:'%'}));
 const run=()=>supplementalSeries('sp500_growth_margin',points,null,day);
 assert.equal(run().observations[0].source,'FactSet');
 points.reverse();
 assert.throws(run,/불일치/);
});

test('SRF comparison retains the 1.5 receipt for the precise operation day',()=>{
 const plot=structuredClone(referencePlot('srf',day));
 const row=plot.samples.at(-1);
 assert.equal(evidence('srf',plot).sources[1].receiptUrl,row.receipt.url);
 for(const receipt of [plot.samples.at(-2).receipt,{...row.receipt,late:false},undefined]){
  row.receipt=receipt;
  assert.throws(()=>evidence('srf',plot),/불일치/);
 }
});

test('BTC daily and weekly rates use separate continuous source windows including weekends',async()=>{
 const {btcReview}=await import('../src/phase25/btc-daily.mjs');
 const {publicIndexReference,PUBLIC_BTC_ROWS}=await import('../src/market/phase15-index-public-history.mjs');
 const data=publicIndexReference('btc','3y');
 const periods=btcPeriodChecks(referencePlot('btc',day),day);
 const earlier='2026-12-28';
 assert.deepEqual(btcPeriodChecks(referencePlot('btc',earlier),earlier).map(p=>p.days),[1]);
 assert.deepEqual(periods.map(p=>[p.days,p.statMuse.toFixed(2),p.coinMetrics.toFixed(2),p.opposite]),
  [[1,'-1.90','-1.81',false],[7,'0.10','-0.08',true]]);
 const prior=trackerReference('btc',null,null,'2026-12-28');
 assert.ok(!prior.comparisons.some(c=>c.detail.includes('7일 변동률 계산')));
 const missing='2026-12-26';
 const skip=rows=>rows.filter(p=>p.date!==missing);
 assert.equal(btcReview(day,{...data,points:skip(data.points)}).weekPair,undefined);
 const utc=PUBLIC_BTC_ROWS.filter(p=>p.date>='2026-12-22');
 for(const rows of [skip(utc),[...utc,utc[0]],utc.map(p=>p.date===missing?{...p,estimated:true}:p)]){
  const review=btcReview(day,data,rows);
  assert.ok(review.dayPair);
  assert.equal(review.weekPair,undefined);
 }
 const plot=structuredClone(referencePlot('btc',day));
 const point=plot.samples.find(p=>p.date===missing);
 point.crossCheck.value++;
 point.crossCheck.difference=Math.abs(point.value-point.crossCheck.value);
 assert.throws(()=>btcPeriodChecks(plot,day),/불일치/);
});
