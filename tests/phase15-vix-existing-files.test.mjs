import test from 'node:test';
import assert from 'node:assert/strict';
import {auditExistingVixFiles} from '../scripts/audit-phase15-vix-existing-files.mjs';
import {VIX_OFFLINE_FILE_CHECK,VIX_OFFLINE_FILE_NOTE} from '../src/market/phase15-vix-policy.mjs';
import {holdSourceReview} from '../src/market/phase15-hold-source-review.mjs';
const c=(rows)=>'DATE,OPEN,HIGH,LOW,CLOSE\n'+rows.join('\n')+'\n';
const f=(rows)=>'observation_date,VIXCLS\n'+rows.join('\n')+'\n';
const day='2026-12-28';
test('VIX offline audit compares matching actual dates and counts OHLC exceptions separately; no series or quote outputs',()=>{
 const v=auditExistingVixFiles(c(['12/03/2026,12,15,10,13','12/04/2026,18,17,10,14','12/07/2026,14,17,13,15','12/08/2026,14,17,13,16','12/09/2026,14,17,13,17']),f(['2026-12-03,13.00','2026-12-04,14.00','2026-12-07,15.00','2026-12-08,16.00','2026-12-09,']),day);
 assert.equal(v.overlap.matchingCloses,4);assert.equal(v.overlap.cboeOnly,1);
 assert.equal(v.fredFormat.missing,1);assert.equal(v.cboeFormat.ohlcRangeExceptions,1);
 assert.equal(v.periods['1d'].available,true);assert.equal(v.periods['1d'].unit,'pt');assert.equal(v.periods['1d'].asOf,'2026-12-08');assert.equal(v.periods['3y'].available,false);
 assert.equal(v.webConnected,false);assert.equal(v.collectionPerformed,false);assert.equal(v.acceptance,false);
 assert.ok(!JSON.stringify(v).includes('"value"'));
});
test('VIX offline audit marks an interior observed discrepancy, refuses to silently roll back from the latest common disagreement',()=>{
 const a=c(['12/01/2026,12,15,10,13','12/02/2026,14,17,13,14','12/07/2026,14,17,13,15','12/08/2026,14,17,13,16']);
 let v=auditExistingVixFiles(a,f(['2026-12-01,13','2026-12-02,15','2026-12-07,15','2026-12-08,16']),day);
 assert.equal(v.overlap.differentCloses,1);assert.equal(v.overlap.interiorUnmatched,1);assert.equal(v.periods['1w'].available,false);assert.equal(v.periods['1d'].available,true);
 v=auditExistingVixFiles(a,f(['2026-12-01,13','2026-12-02,14','2026-12-07,15','2026-12-08,17']),day);
 assert.equal(v.periods['1d'].available,false);assert.equal(v.periods['1d'].asOf,null);
});
test('VIX offline audit rejects duplicate dates, wrong header and future or nonnumeric prices',()=>{
 const fred=f(['2026-12-07,15']);
 for(const bad of [c(['12/07/2026,14,17,13,15','12/07/2026,14,17,13,15']),c(['12/29/2026,14,17,13,15']),c(['12/07/2026,14,17,13,Infinity']),'DATE,CLOSE\n12/07/2026,15']){
  assert.throws(()=>auditExistingVixFiles(bad,fred,day));
 }
 assert.equal(VIX_OFFLINE_FILE_CHECK.webConnected,false);
 assert.ok(VIX_OFFLINE_FILE_NOTE.includes('오프라인'));
 assert.equal(holdSourceReview('vix').status,'hold');assert.ok(holdSourceReview('vix').needed.includes('9,333'));
 assert.equal(holdSourceReview('vxn'),null);
});
