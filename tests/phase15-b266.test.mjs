import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {planReviewReplay,priorReviewFile,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
test('B266 valid rolling checkpoint survives malformed or invalid delta without duplicate candidate generation',async()=>{
 const at='2027-01-22T15:00:00.000Z';
 const p={format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:at,publication:null,additions:[['2026-12',1400000]],revisions:[],gap:false,stored:false};
 const first=planReviewReplay('finra',p);
 const dir=await mkdtemp(join(tmpdir(),'p15-b266-'));
 try{
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(reviewReplayState({finra:first.carry},new Date(at))));
  for(const bad of ['not json',JSON.stringify({...first.pending,reviewIdentity:'invalid'})]){
   await writeFile(join(dir,'finra-pending.json'),bad);
   const old=await priorReviewFile(dir,'finra');
   assert.deepEqual(old,first.carry);
   assert.equal(planReviewReplay('finra',p,old).pending,null);
  }
 }finally{await rm(dir,{recursive:true,force:true});}
});
