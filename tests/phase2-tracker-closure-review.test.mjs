import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewTrackerClosures} from '../src/analysis/phase2-tracker-closure-review.mjs';
import {trackerClosureFixture} from './fixtures/tracker-closure-review.mjs';
const opts={consent:true,asOf:'2024-02-03T00:00:00Z'};
test('22-20 existing Pilot backups reconcile closure holdings and funding; only same window without funding grouped',()=>{
 const {tracker,pilot}=trackerClosureFixture(),before=JSON.stringify([tracker,pilot]);
 const result=reviewTrackerClosures(tracker,pilot,opts);
 assert.deepEqual(result.rows.map(r=>r.status),['ledger-linked','ledger-linked','ledger-linked']);
 assert.deepEqual(result.rows.map(r=>r.declaredReturnPct),[10,10,10]);
 assert.deepEqual(result.rows.map(r=>r.actualIncreasePct),[-100,-100,-100]);
 assert.deepEqual(result.rows.map(r=>r.estimateIncreasePct),tracker.document.strategies.map(s=>(s.closure.estimateQuantity/s.baseline.quantity-1)*100));
 assert.deepEqual(result.rows.map(r=>r.externalFunding),[false,false,true]);assert.deepEqual(result.comparisonGroups,[['s-a','s-b']]);
 assert.equal(result.marketPriceVerified,false);assert.equal(result.ownerAuthenticated,false);assert.equal(result.actualPerformanceVerified,false);assert.equal(result.writeAllowed,false);
 assert.equal(JSON.stringify([tracker,pilot]),before);assert.doesNotMatch(JSON.stringify(result),/synthetic-owner|a-sell|b-buy|grossValueUsd|netFundingUsd|accountId/);
});
test('wrong owner, no consent, wrong backup type, future export and missing ledger rejected',()=>{
 const {tracker,pilot}=trackerClosureFixture();
 for(const p of [{...pilot,ownerId:'other'},{...pilot,format:'wrong'},{...pilot,exportedAt:'2024-10-01T00:00:00Z'},{...pilot,online:{...pilot.online,ledger:null}}])assert.throws(()=>reviewTrackerClosures(tracker,p,opts));
 assert.throws(()=>reviewTrackerClosures(tracker,pilot,{...opts,consent:false}));
});
test('changed opening/closure, wrong arithmetic, future closure or differing interval never treated as equivalent',()=>{
 for(const mutate of [
  ({pilot})=>pilot.online.ledger.entries.find(e=>e.id==='a-buy').price=19,
  ({tracker})=>tracker.document.strategies[0].closure.returnPct=99,
  ({tracker})=>tracker.document.strategies[0].closure.endedAt='2024-02-03T00:00:00Z',
  ({tracker})=>tracker.document.strategies[0].netFundingUsd=1,
  ({tracker})=>tracker.document.strategies[0].closure.assets[0].quantity=4
 ]){
  const f=trackerClosureFixture();mutate(f);const r=reviewTrackerClosures(f.tracker,f.pilot,opts);
  assert.equal(r.rows[0].status,'review-required');assert.equal(r.rows[0].declaredReturnPct,null);assert.deepEqual(r.comparisonGroups,[]);assert.equal(r.rows[1].status,'ledger-linked');
 }
 const {tracker,pilot}=trackerClosureFixture();tracker.document.strategies[0].closure.endedAt='2024-02-01T12:01:00Z';
 const r=reviewTrackerClosures(tracker,pilot,opts);assert.equal(r.rows[0].status,'ledger-linked');assert.deepEqual(r.comparisonGroups,[]);
});
test('duplicate actual origin blocks both without preventing unrelated record; missing actual origin stays unresolved',()=>{
 const {tracker,pilot}=trackerClosureFixture(),a=tracker.document.strategies[0];
 tracker.document.strategies.push({...structuredClone(a),id:'copy',name:'copy'});
 let r=reviewTrackerClosures(tracker,pilot,opts);assert.equal(r.rows[0].status,'review-required');assert.equal(r.rows.at(-1).status,'review-required');assert.equal(r.rows[1].status,'ledger-linked');
 delete tracker.document.strategies[3].actualOrigin;r=reviewTrackerClosures(tracker,pilot,opts);assert.equal(r.rows.at(-1).status,'review-required');assert.match(r.rows.at(-1).reason,/최초 실제 거래/);
});
