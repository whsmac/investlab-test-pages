import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {beginIntakeStage} from '../scripts/phase15-intake-stage.mjs';
import {beginReviewLaneStaging} from '../scripts/phase15-review-lane-staging.mjs';
import {planReviewReplay,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {parseCreditNote,chooseCreditNote} from '../scripts/phase15-credit-note-review.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {FINRA_URL} from '../src/market/phase15-finra-reference.mjs';
const at='2027-01-22T10:00:00.000Z',later='2027-01-23T10:00:00.000Z',last='2027-01-24T10:00:00.000Z';
const finra={format:'P15_FINRA_REVIEW_1',source:FINRA_URL,kind:'보고',unit:'USD 백만',retrievedAt:at,publication:null,additions:[['2026-12',1500000]],revisions:[],gap:false,stored:false};
const cdx=chooseCreditNote(parseCreditNote('Series through 2027-01-21 Morning note · data through 2027-01-21 CDX.NA.IG five-year closed at 56.2 basis points. CDX.NA.HY five-year priced at 105.95 with the equivalent spread at 347.0 basis points. Every number in this note',{retrievedAt:later,finalThrough:'2027-01-21'})).pending;
const clock=x=>()=>new Date(x);
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-review-early-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function initialized(s){return s.makeRunDir(p=>beginIntakeStage(p,{sqlFor:privateSql}));}
test('first review lane is retained before unrelated lanes or batch finalization and seed carries remain',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now:new Date(at)});
 const old=planReviewReplay('finra',finra).carry;
 try{await a.save(reviewReplayState({finra:old},new Date(at)));}finally{await a.release();}
 const b=await beginReviewStateStore(p,{now:new Date(later)});let run;
 try{
  run=await initialized(b);const staging=await beginReviewLaneStaging(run,b,{clock:clock(later)});
  assert.equal((await staging.record('cdx-note',cdx)).status,'pending-stage');
  const v=JSON.parse(await readFile(join(run,REVIEW_STATE_FILE),'utf8'));
  assert.deepEqual(v.items.finra,old);assert.equal(v.items['cdx-note'].retrievedAt,later);
  assert.equal((await readdir(run)).includes('cdx-note-pending.json'),true);
  await assert.rejects(staging.finish());
 }finally{await b.release();}
 const c=await beginReviewStateStore(p,{now:new Date(last)});
 try{
  assert.deepEqual(await c.prior('finra'),old);
  const note=await c.prior('cdx-note');assert.equal(note.retrievedAt,later);
  const next=await initialized(c),staging=await beginReviewLaneStaging(next,c,{clock:clock(last)});
  assert.equal((await staging.record('cdx-note',{...cdx,retrievedAt:last})).status,'pending-already-staged');
  await staging.record('finra',null);await staging.record('memory-spot',null);await staging.record('fng-source',null);
  assert.equal((await staging.finish()).feeds,2);
  assert.equal((await readdir(next)).includes('cdx-note-pending.json'),false);
  assert.equal(JSON.parse(await readFile(join(next,REVIEW_STATE_FILE),'utf8')).items['cdx-note'].retrievedAt,later);
 }finally{await c.release();}
});
test('persistent checkpoint failure retains independently written delta and complete run-only rolling file',async t=>{
 const p=await dir(t),store={prior:async()=>null,save:async()=>{throw Error('synthetic checkpoint failure')}};
 const stage=await beginReviewLaneStaging(p,store,{clock:clock(later)});
 await assert.rejects(stage.record('cdx-note',cdx),/synthetic checkpoint failure/);
 assert.equal(JSON.parse(await readFile(join(p,'cdx-note-pending.json'),'utf8')).asOf,cdx.asOf);
 assert.equal(JSON.parse(await readFile(join(p,REVIEW_STATE_FILE),'utf8')).items['cdx-note'].asOf,cdx.asOf);
});
