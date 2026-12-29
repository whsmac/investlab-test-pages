import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {planReviewReplay,priorReviewFile,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {MEMORY_SPOT as M} from '../src/market/phase15-memory-spot-reference.mjs';
import {MEMORY_SPOT_MAX_PRIOR_REPORTS as LIMIT} from '../src/market/phase15-memory-spot-conflicts.mjs';
const time=i=>new Date(Date.parse('2026-12-30T12:00:00.000Z')+i*60000).toISOString();
const group=(n,session='2026-12-30T18:00:00+08:00')=>({...M.groups[0],asOf:session,status:'candidate-review',rows:M.groups[0].rows.map((r,i)=>i?r:[r[0],r[1]+n,r[2]])});
const p=(n,i,session)=>({format:'P15_MEMORY_SPOT_REVIEW_1',source:M.url,unit:M.unit,kind:'보고',retrievedAt:time(i),groups:[group(n,session)],stored:false});
test('B299 same session alternatives are retained; repeated values cannot resolve conflict',()=>{
 const a=planReviewReplay('memory-spot',p(1,0)),b=planReviewReplay('memory-spot',p(2,1),a.carry);
 assert.equal(b.audit.status,'same-session-conflict');assert.deepEqual(b.audit.ids,['dram_price']);assert.equal(b.carry.groups[0].previousReports.length,1);
 assert.equal(b.carry.groups[0].previousReports[0].retrievedAt,time(0));
 const c=planReviewReplay('memory-spot',p(1,2),b.carry);
 assert.equal(c.pending,null);assert.equal(c.audit.status,'unresolved-same-session-conflict');assert.deepEqual(c.carry,b.carry);
 const d=planReviewReplay('memory-spot',p(3,3),c.carry),preview=parseReviewPreview(d.carry,'memory-spot',Date.parse(time(3)));
 assert.equal(preview.groups[0].previousReports.length,2);
 assert.deepEqual(preview.groups[0].previousReports.map(x=>x.retrievedAt),[time(0),time(1)]);
 const forged=structuredClone(d.carry);forged.groups[0].previousReports[1].rows=forged.groups[0].rows;
 assert.throws(()=>parseReviewPreview(forged,'memory-spot',Date.parse(time(3))));
 const newSession=planReviewReplay('memory-spot',p(4,4,'2026-12-30T19:00:00+08:00'),d.carry);
 assert.equal(newSession.carry.groups[0].previousReports,undefined);assert.equal(newSession.audit.status,'pending-stage');
});
test('B300 capacity preserves complete rolling candidate, stages overflow separately and old folder loader uses rolling history',async()=>{
 let r=planReviewReplay('memory-spot',p(0,0));
 for(let i=1;i<=LIMIT;i++)r=planReviewReplay('memory-spot',p(i,i),r.carry);
 const last=r.carry,overflow=planReviewReplay('memory-spot',p(LIMIT+1,LIMIT+1),last);
 assert.equal(overflow.audit.status,'same-session-conflict-capacity');
 assert.deepEqual(overflow.carry,last);assert.equal(overflow.pending.groups[0].conflictOverflow,true);
 assert.equal(parseReviewPreview(overflow.pending,'memory-spot',Date.parse(time(LIMIT+1))).groups[0].conflictOverflow,true);
 const dir=await mkdtemp(join(tmpdir(),'p15-b300-'));
 try{
  await writeFile(join(dir,'memory-spot-pending.json'),JSON.stringify(overflow.pending));
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(reviewReplayState({'memory-spot':last},new Date(time(LIMIT+1)))));
  assert.deepEqual(await priorReviewFile(dir,'memory-spot'),last);
 }finally{await rm(dir,{recursive:true,force:true});}
});
