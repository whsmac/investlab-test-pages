import test from 'node:test';
import assert from 'node:assert/strict';
import {giwSelectedProof,GIW_B195_RECEIPTS,GIW_HISTORY_SHA} from '../src/market/phase15-giw-local-history.mjs';
test('B243 original receipt vs downloaded repackaged XLSX provenance is not conflated',()=>{
 for(const id of ['nasdaq','sox']){
  const r=GIW_B195_RECEIPTS[id],sheetSha=GIW_HISTORY_SHA[id],selectedSha='a'.repeat(64);
  assert.equal(giwSelectedProof(id,{selectedSha:r.sha,selectedBytes:r.bytes,sheetSha}).kind,'exact-receipt');
  const p=giwSelectedProof(id,{selectedSha,selectedBytes:r.bytes+1,sheetSha});
  assert.equal(p.kind,'giw-sheet');assert.equal(p.selectedSha,selectedSha);assert.equal(p.referenceSha,r.sha);assert.equal(p.selectedBytes,r.bytes+1);
  assert.equal(giwSelectedProof(id,{selectedSha:r.sha,selectedBytes:r.bytes,sheetSha:'b'.repeat(64)}).kind,'unverified');
  assert.throws(()=>giwSelectedProof(id,{selectedSha:'invalid',selectedBytes:r.bytes,sheetSha}));
 }
});
