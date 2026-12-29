import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {planReviewReplay,priorReviewFile} from '../scripts/phase15-review-replay.mjs';
const at='2027-01-22T10:00:00.000Z',later='2027-01-23T10:00:00.000Z';
const finra={format:'P15_FINRA_REVIEW_1',source:'https://www.finra.org/investors/learn-to-invest/advanced-investing/margin-statistics',kind:'보고',unit:'USD 백만',retrievedAt:at,publication:null,additions:[['2026-12',1500000]],revisions:[],gap:false,stored:false};
const spot={format:'P15_MEMORY_SPOT_REVIEW_1',source:'https://www.dramexchange.com/',kind:'보고',unit:'USD',retrievedAt:at,groups:[{id:'dram_price',board:'DRAM Spot Price',asOf:'2027-01-22T18:00:00+08:00',rows:[['DDR5',10,1]],status:'candidate-review'}],stored:false};
test('B245 equal staged content is not restaged only with prior private pending data; timestamp is not identity',()=>{
 for(const [feed,p] of [['finra',finra],['memory-spot',spot]]){
  const first=planReviewReplay(feed,p);
  assert.equal(first.audit.status,'pending-stage');assert.match(first.pending.reviewIdentity,/^[a-f0-9]{64}$/);
  const next=planReviewReplay(feed,{...p,retrievedAt:later},first.pending);
  assert.equal(next.pending,null);assert.equal(next.audit.status,'pending-already-staged');assert.equal(next.audit.stored,false);
  assert.ok(planReviewReplay(feed,{...p,retrievedAt:later}).pending);
  assert.ok(planReviewReplay(feed,p,{...first.pending,stored:true}).pending);
  assert.ok(planReviewReplay(feed,p,{...first.pending,reviewIdentity:'bad'}).pending);
  // Later B343–B346 replay policy: an identical older response adds no
  // evidence and cannot displace a newer staged candidate.
  const newer={...first.pending,retrievedAt:later};
  const older=planReviewReplay(feed,p,newer);
  assert.equal(older.pending,null);assert.equal(older.carry,newer);assert.equal(older.audit.status,'pending-already-staged');
  assert.equal(planReviewReplay(feed,null,first.pending).audit,null);
 }
});
test('B245 sets of changed rows, new sessions, revisions and gaps must remain candidates',()=>{
 const a=planReviewReplay('finra',finra).pending,b=planReviewReplay('memory-spot',spot).pending;
 assert.ok(planReviewReplay('finra',{...finra,additions:[['2026-12',1600000]]},a).pending);
 const gap={...finra,gap:true,additions:[]};
 assert.ok(planReviewReplay('finra',gap,gap).pending);
 const s=structuredClone(spot);s.groups[0].asOf='2027-01-23T18:00:00+08:00';
 assert.ok(planReviewReplay('memory-spot',s,b).pending);
 s.groups[0].asOf=spot.groups[0].asOf;s.groups[0].rows[0][2]=2;
 assert.ok(planReviewReplay('memory-spot',s,b).pending);
});
test('B245 optional missing/invalid private file cannot suppress a newly found candidate',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-replay-test-'));
 try{
  assert.equal(await priorReviewFile(dir,'finra'),null);
  await writeFile(join(dir,'finra-pending.json'),'not json');
  assert.equal(await priorReviewFile(dir,'finra'),null);
  await writeFile(join(dir,'finra-pending.json'),JSON.stringify(planReviewReplay('finra',finra).pending));
  const prior=await priorReviewFile(dir,'finra');
  assert.equal(planReviewReplay('finra',{...finra,retrievedAt:later},prior).pending,null);
 }finally{await rm(dir,{recursive:true,force:true});}
});
