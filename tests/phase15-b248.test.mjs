import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {CDX_REVIEW,cdxSourceEvidence} from '../src/market/phase15-cdx-source-review.mjs';
import {evidenceLines} from '../src/market/phase15-public-evidence.mjs';
test('B248 settlement, same-day trade crosscheck, indexed candidate and wrong series remain separate references',()=>{
 assert.deepEqual(CDX_REVIEW,JSON.parse(readFileSync('docs/phase15-b248-cdx-source-review-20261229.json')));
 const [lch,libella,ig,hy,wrong]=CDX_REVIEW.notes;
 assert.equal(lch.rawPrice,1.019349);assert.equal(lch.asOf,'2026-12-24');assert.equal(lch.publishedAt,'2026-12-28T10:40:00Z');
 assert.equal(libella.status,'same-rounded-crosscheck-not-new-observation');assert.equal(ig.status,'indexed-not-live-verified');assert.equal(hy.status,'unit-discrepancy-not-usable');assert.equal(wrong.status,'different-series-excluded');
 assert.equal(CDX_REVIEW.accountWrites,0);assert.equal(CDX_REVIEW.formalResult,null);
 assert.match(evidenceLines('cdx_hy').at(-2).detail,/105\.96.*혼동 가능/);assert.match(evidenceLines('cdx_ig').at(-1).detail,/유료 필수라고 단정하지 않음/);
 assert.deepEqual(cdxSourceEvidence('vix'),[]);
});
