import test from 'node:test';
import assert from 'node:assert/strict';
import {planReviewReplay} from '../scripts/phase15-review-replay.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
import {FNG_DEFAULT} from '../src/market/phase15-fng-policy.mjs';
const time=i=>new Date(Date.parse('2027-03-01T00:00:00.000Z')+i*60000).toISOString();
const finra=(n,i)=>({format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:time(i),publication:null,additions:[['2026-12',n]],revisions:[],gap:false,stored:false});
test('out-of-order FINRA report already retained as a distinct edition does not restage',()=>{
 const a=planReviewReplay('finra',finra(1400000,1)),b=planReviewReplay('finra',finra(1500000,3),a.carry);
 assert.equal(b.carry.previousReports.length,1);
 const repeat=planReviewReplay('finra',finra(1400000,2),b.carry);
 assert.equal(repeat.pending,null);assert.equal(repeat.carry,b.carry);assert.equal(repeat.audit.status,'unresolved-monthly-edition-conflict');
 const novel=planReviewReplay('finra',finra(1600000,2),b.carry);
 assert.ok(novel.pending);assert.equal(novel.audit.status,'older-retrieval-review');assert.equal(novel.carry,b.carry);
});
const asOf='2027-03-01',fng=(v,i)=>({format:'P15_FNG_SOURCE_REVIEW_1',kind:'보고',stored:false,source:FNG_DEFAULT,status:'candidate-ready',asOf,retrievedAt:time(i),rows:[[asOf,String(v),String(Date.parse(asOf)/1000),'Extreme Fear']],missingDays:0});
test('out-of-order sentiment already retained as one source/date edition stays unresolved; new value stages',()=>{
 const a=planReviewReplay('fng-source',fng(15,1)),b=planReviewReplay('fng-source',fng(16,3),a.carry);
 assert.equal(b.carry.status,'same-date-conflict');
 assert.equal(planReviewReplay('fng-source',fng(15,2),b.carry).pending,null);
 assert.ok(planReviewReplay('fng-source',fng(17,2),b.carry).pending);
 assert.ok(planReviewReplay('fng-source',{...fng(15,2),missingDays:1},b.carry).pending);
});
import {MEMORY_SPOT as M} from '../src/market/phase15-memory-spot-reference.mjs';
import {parseCreditNote,chooseCreditNote} from '../scripts/phase15-credit-note-review.mjs';
const memory=(n,i)=>({format:'P15_MEMORY_SPOT_REVIEW_1',source:M.url,unit:M.unit,kind:'보고',retrievedAt:time(i),stored:false,groups:[{...M.groups[0],asOf:'2027-03-01T08:00:00+08:00',status:'candidate-review',rows:M.groups[0].rows.map((r,j)=>j?r:[r[0],r[1]+n,r[2]])}]});
test('out-of-order memory board report matches only the retained same session and rows',()=>{
 const a=planReviewReplay('memory-spot',memory(1,1)),b=planReviewReplay('memory-spot',memory(2,3),a.carry);
 assert.equal(planReviewReplay('memory-spot',memory(1,2),b.carry).pending,null);
 assert.ok(planReviewReplay('memory-spot',memory(3,2),b.carry).pending);
});
const cdx=(v,i)=>chooseCreditNote(parseCreditNote('Series through 2027-02-26 596 trading days Morning note · data through 2027-02-26 CDX.NA.IG five-year closed at '+v+' basis points. CDX.NA.HY five-year priced at 105.95, with the equivalent spread at 347.0 basis points. Every number in this note appears in the tables below.',{retrievedAt:time(i),finalThrough:'2027-02-26'})).pending;
test('out-of-order credit note dedup retains both reported price and estimated spread; new mismatch is not suppressed',()=>{
 const a=planReviewReplay('cdx-note',cdx(56.2,1)),b=planReviewReplay('cdx-note',cdx(57.2,3),a.carry);
 assert.equal(planReviewReplay('cdx-note',cdx(56.2,2),b.carry).pending,null);
 assert.ok(planReviewReplay('cdx-note',cdx(58.2,2),b.carry).pending);
 assert.ok(planReviewReplay('cdx-note',{...cdx(56.2,2),mismatch:['cdx_ig']},b.carry).pending);
});
