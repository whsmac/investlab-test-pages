import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {planReviewReplay,priorReviewFile,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {MEMORY_SPOT as M} from '../src/market/phase15-memory-spot-reference.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
const at='2027-01-22T12:00:00.000Z',next='2027-01-23T12:00:00.000Z',last='2027-01-24T12:00:00.000Z';
const g=(i,date)=>({id:M.groups[i].id,board:M.groups[i].board,asOf:date+'T18:00:00+08:00',rows:M.groups[i].rows,status:'candidate-review'});
const p=(retrievedAt,groups)=>({format:'P15_MEMORY_SPOT_REVIEW_1',source:M.url,unit:M.unit,kind:'보고',retrievedAt,groups,stored:false});
test('B254 partial board updates retain other staged boards and emit only changed board; one checkpoint restores all',async()=>{
 const first=planReviewReplay('memory-spot',p(at,[g(0,'2027-01-22'),g(1,'2027-01-22')]));
 const second=planReviewReplay('memory-spot',p(next,[g(0,'2027-01-23'),g(1,'2027-01-22')]),first.carry);
 assert.equal(second.pending.groups.length,1);
 assert.equal(second.carry.groups.length,2);
 const preview=parseReviewPreview(second.carry,'memory-spot',Date.parse(next));
 assert.deepEqual(preview.groups.map(g=>g.retrievedAt),[next,at]);
 const dir=await mkdtemp(join(tmpdir(),'p15-b254-'));
 try{
  await writeFile(join(dir,'memory-spot-pending.json'),JSON.stringify(second.pending));
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(reviewReplayState({'memory-spot':second.carry},new Date(next))));
  const prior=await priorReviewFile(dir,'memory-spot');assert.equal(prior.groups.length,2);
  const third=planReviewReplay('memory-spot',p(last,[g(1,'2027-01-22')]),prior);
  assert.equal(third.pending,null);assert.equal(third.carry.groups.length,2);
  const behind=planReviewReplay('memory-spot',p(last,[g(0,'2027-01-22')]),prior);
  assert.equal(behind.pending,null);assert.deepEqual(behind.audit.olderBoards,['DRAM Spot Price']);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('B254 FINRA gap stays visible as pending but does not erase last usable candidate',async()=>{
 const f={format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:at,publication:null,additions:[['2026-12',1400000]],revisions:[],gap:false,stored:false};
 const first=planReviewReplay('finra',f);
 const gap=planReviewReplay('finra',{...f,retrievedAt:next,additions:[],gap:true},first.carry);
 assert.equal(gap.pending.gap,true);assert.equal(gap.carry.gap,false);
 const dir=await mkdtemp(join(tmpdir(),'p15-b254-finra-'));
 try{
  await writeFile(join(dir,'finra-pending.json'),JSON.stringify(gap.pending));
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(reviewReplayState({finra:gap.carry},new Date(next))));
  assert.deepEqual(await priorReviewFile(dir,'finra'),first.carry);
 }finally{await rm(dir,{recursive:true,force:true});}
});
