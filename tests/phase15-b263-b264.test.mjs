import test from 'node:test';
import assert from 'node:assert/strict';
import {parseCreditNote,chooseCreditNote} from '../scripts/phase15-credit-note-review.mjs';
import {planReviewReplay,reviewReplayState} from '../scripts/phase15-review-replay.mjs';
import {parseReviewPreview,createReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
const day='2026-12-29',at='2026-12-30T15:00:00.000Z',later='2026-12-30T16:00:00.000Z',last='2026-12-30T17:00:00.000Z';
const note=(ig,stamp)=>chooseCreditNote(parseCreditNote('Series through '+day+' 596 trading days Morning note · data through '+day+' CDX.NA.IG five-year closed at '+ig+' basis points. CDX.NA.HY five-year priced at 105.95, with the equivalent spread at 347.0 basis points. Every number in this note appears in the tables below.',{retrievedAt:stamp,finalThrough:day})).pending;
const file=(name,obj,wait=Promise.resolve())=>{const b=new TextEncoder().encode(JSON.stringify(obj));return {name,size:b.length,arrayBuffer:async()=>{await wait;return b.buffer;}};};
test('B263 CDX same-day changes preserve prior exact reports and rereading either does not resolve the conflict',()=>{
 const a=planReviewReplay('cdx-note',note(56.2,at));
 const b=planReviewReplay('cdx-note',note(57.2,later),a.carry);
 assert.equal(b.audit.status,'same-date-conflict');
 const c=planReviewReplay('cdx-note',note(58.2,last),b.carry);
 const parsed=parseReviewPreview(c.carry,'cdx-note',Date.parse(last));
 assert.equal(parsed.status,'revision-review');
 assert.deepEqual(parsed.previousReports.map(r=>[r.retrievedAt,r.rows[0].value]),[[at,56.2],[later,57.2]]);
 for(const n of [56.2,57.2,58.2]){
  const r=planReviewReplay('cdx-note',note(n,last),c.carry);
  assert.equal(r.pending,null);
  assert.equal(r.audit.status,'unresolved-same-date-conflict');
  assert.deepEqual(r.carry,c.carry);
 }
});
test('B264 earlier rolling preview cannot replace a later individual selection or resurrect a cleared feed',async()=>{
 const jan='2027-01-22T15:00:00.000Z';
 const f={format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:jan,publication:null,additions:[['2026-12',1400000]],revisions:[],gap:false,stored:false};
 const state=reviewReplayState({finra:f,'cdx-note':note(56.2,at)},new Date(jan));
 const reader=createReviewPreview({clock:()=>Date.parse(jan)});
 let release;const hold=new Promise(r=>release=r);
 const older=reader.open('finra',file('review-replay-state.json',state,hold));
 await reader.open('cdx-note',file('cdx-note-pending.json',note(57.2,later)));
 release();await older;
 assert.equal(reader.view('cdx-note').data.rows[0].value,57.2);
 assert.equal(reader.view('finra').data.additions[0][1],1400000);
 let release2;const hold2=new Promise(r=>release2=r);
 const older2=reader.open('finra',file('review-replay-state.json',state,hold2));
 reader.clear('cdx-note');release2();await older2;
 assert.equal(reader.view('cdx-note').data,null);
});
