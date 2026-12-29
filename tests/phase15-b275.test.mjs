import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,stat,symlink,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {beginReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {planReviewReplay,priorReviewFile,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
const at='2027-01-22T15:00:00.000Z',next='2027-01-23T15:00:00.000Z';
const p={format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:at,publication:null,additions:[['2026-12',1400000]],revisions:[],gap:false,stored:false};
test('B275 private checkpoint survives quiet runs and refuses concurrent or backward writes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'phase15-b275-'));
 let first,second;
 try{
  first=await beginReviewStateStore(dir,{now:new Date(at)});assert.equal(first.status,'checkpoint-initial');
  await assert.rejects(beginReviewStateStore(dir,{now:new Date(at)}),/locked/);
  await first.save(reviewReplayState({finra:planReviewReplay('finra',p).carry},new Date(at)));
  assert.equal((await stat(join(dir,REVIEW_STATE_FILE))).mode&0o077,0);
  await first.release();
  second=await beginReviewStateStore(dir,{now:new Date(next)});assert.equal(second.previousDir,dir);
  await writeFile(join(dir,'finra-pending.json'),JSON.stringify(planReviewReplay('finra',{...p,additions:[['2026-12',1500000]]}).carry),{mode:0o600});
  // Stable storage must use only its validated snapshot, not an unrelated delta.
  const prior=await second.prior('finra');assert.equal(prior.additions[0][1],1400000);
  const replay=planReviewReplay('finra',{...p,retrievedAt:next},prior);
  assert.equal(replay.pending,null);
  await second.save(reviewReplayState({finra:replay.carry},new Date(next)));
  assert.equal(JSON.parse(await readFile(join(dir,REVIEW_STATE_FILE),'utf8')).items.finra.retrievedAt,at);
  await assert.rejects(second.save(reviewReplayState({},new Date(next))));
  await assert.rejects(second.save(reviewReplayState({finra:prior},new Date(at))));
 }finally{await first?.release();await second?.release();await rm(dir,{recursive:true,force:true});}
});
test('B275 fallback is explicit, corrupt stable file is not silently replaced',async()=>{
 const none=await beginReviewStateStore(undefined,{fallbackDir:'/legacy'});assert.equal(none.previousDir,'/legacy');
 const dir=await mkdtemp(join(tmpdir(),'phase15-b275-'));
 try{
  await writeFile(join(dir,REVIEW_STATE_FILE),'bad',{mode:0o600});
  await assert.rejects(beginReviewStateStore(dir,{now:new Date(next)}));
  assert.equal(await readFile(join(dir,REVIEW_STATE_FILE),'utf8'),'bad');
 }finally{await rm(dir,{recursive:true,force:true});}
});
