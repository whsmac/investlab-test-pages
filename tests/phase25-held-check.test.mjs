import {test} from 'node:test';
import assert from 'node:assert/strict';
import {heldCheck} from '../scripts/phase25-held-check.mjs';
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
 assert.equal(repo.sources[1].timing,'기준일 종가 이후');
 assert.equal(btc.sources[1].timing,'기준일 종가 이후');
 for(const r of [repo,btc])assert.equal(r.absoluteDifference,undefined);
});

test('conflicting closes retain original dates and separate later confirmation',()=>{
 const cnn=evidence('cnn_fear_greed');
 assert.equal(cnn.date,'2026-12-24');
 assert.deepEqual(cnn.sources.map(s=>s.timing),['이전 보도','기준일 종가 이후']);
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
 assert.equal(evidence('btc').history.at(-1).sources[0].timing,'기준일 종가 이후');
 assert.ok(evidence('cnn_fear_greed').history.every(r=>r.sources[1].timing==='기준일 종가 이후'));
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
