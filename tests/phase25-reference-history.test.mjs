import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceHistory} from '../src/phase25/reference-history.mjs';

test('saved display histories split observations and subsequent reports',()=>{
 const day='2026-12-29';
 const cnn=referenceHistory('cnn_fear_greed',day);
 assert.equal(cnn.count,143);
 assert.equal(cnn.after,1);
 assert.equal(cnn.late,0);
 const btc=referenceHistory('btc',day);
 assert.equal(btc.kind,'보고/대안');
 assert.equal(btc.last,day);
 assert.equal(btc.late,1);
 assert.equal(referenceHistory('btc','2020-01-01').last,'');
 assert.equal(referenceHistory('btc','2026-02-30'),null);
 assert.equal(referenceHistory('vix',day),null);
});
test('monthly gaps stay visible only within the observed span',()=>{
 for(const id of ['cpi_headline','cpi_core']){
  const h=referenceHistory(id,'2026-12-29');
  assert.equal(h.count,22);
  assert.match(h.label,/2025-10, 2026-10/);
  assert.doesNotMatch(referenceHistory(id,'2026-09-30').label,/2026-10/);
 }
 assert.doesNotMatch(referenceHistory('pce_core','2026-12-29').label,/누락/);
});
