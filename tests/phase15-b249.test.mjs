import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';import {join} from 'node:path';import {tmpdir} from 'node:os';
import {planReviewReplay,priorReviewFile,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
const at='2027-01-22T10:00:00.000Z',later='2027-01-23T10:00:00.000Z',last='2027-01-24T10:00:00.000Z';
const finra={format:'P15_FINRA_REVIEW_1',source:'https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics',kind:'보고',unit:'USD 백만',retrievedAt:at,publication:null,additions:[['2026-12',1500000]],revisions:[],gap:false,stored:false};
test('B249 prior private staged candidate survives quiet/replay runs without another pending file',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-replay-state-'));
 try{
  const staged=planReviewReplay('finra',finra).pending;
  const quiet=planReviewReplay('finra',null,staged);assert.equal(quiet.pending,null);
  const state=reviewReplayState({finra:staged,'memory-spot':null},new Date(later));
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(state),{mode:0o600});
  const carried=await priorReviewFile(dir,'finra');assert.deepEqual(carried,staged);
  const third=planReviewReplay('finra',{...finra,retrievedAt:last},carried);
  assert.equal(third.pending,null);assert.equal(third.audit.status,'pending-already-staged');assert.equal(third.audit.stored,false);
  assert.ok(planReviewReplay('finra',{...finra,retrievedAt:last,additions:[['2026-12',1550000]]},carried).pending);
  assert.equal(await priorReviewFile(dir,'memory-spot'),null);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('B249 malformed or future state cannot suppress new candidate; direct file takes precedence',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-replay-state-'));
 try{
  const staged=planReviewReplay('finra',finra).pending;
  const future=reviewReplayState({finra:{...staged,retrievedAt:last}},new Date(later));assert.deepEqual(future.items,{});
  const state=reviewReplayState({finra:staged},new Date(later));
  state.items.finra.additions=[['2026-12',1]];
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(state));
  assert.equal(await priorReviewFile(dir,'finra'),null);
  await writeFile(join(dir,'finra-pending.json'),JSON.stringify(staged));
  assert.deepEqual(await priorReviewFile(dir,'finra'),staged);
  await writeFile(join(dir,'finra-pending.json'),'bad');
  assert.equal(await priorReviewFile(dir,'finra'),null);
 }finally{await rm(dir,{recursive:true,force:true});}
});
