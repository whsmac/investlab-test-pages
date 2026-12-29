import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {planReviewReplay,reviewReplayState,priorReviewFile,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {FINRA_MAX_PRIOR_REPORTS as LIMIT} from '../src/market/phase15-finra-conflicts.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
const time=i=>new Date(Date.parse('2027-02-22T12:00:00.000Z')+i*60000).toISOString();
const p=(n,i,extra=[])=>({format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:time(i),publication:null,additions:[...extra,['2026-12',1400000+n]],revisions:[],gap:false,stored:false});
test('B302 same month changed values preserve history; repeated alternative does not resolve or duplicate',()=>{
 const a=planReviewReplay('finra',p(0,0)),b=planReviewReplay('finra',p(1,1),a.carry);
 assert.equal(b.audit.status,'monthly-edition-conflict');assert.equal(b.carry.previousReports[0].retrievedAt,time(0));
 const c=planReviewReplay('finra',p(0,2),b.carry);
 assert.equal(c.pending,null);assert.deepEqual(c.carry,b.carry);
 const next=planReviewReplay('finra',p(1,3,[['2027-01',1500000]]),c.carry);
 assert.equal(next.carry.previousReports.length,1);
 const d=parseReviewPreview(next.carry,'finra',Date.parse(time(3)));
 assert.equal(d.previousReports[0].additions[0][1],1400000);assert.equal(d.additions.length,2);
 const noConflict=planReviewReplay('finra',p(0,1,[['2027-01',1500000]]),a.carry);
 assert.equal(noConflict.carry.previousReports,undefined);
});
test('B303 bounded FINRA conflict keeps existing rolling record and separate overflow; malformed history refused',async()=>{
 let r=planReviewReplay('finra',p(0,0));
 for(let i=1;i<=LIMIT;i++)r=planReviewReplay('finra',p(i,i),r.carry);
 const last=r.carry,overflow=planReviewReplay('finra',p(LIMIT+1,LIMIT+1),last);
 assert.equal(overflow.audit.status,'monthly-edition-conflict-capacity');assert.deepEqual(overflow.carry,last);
 assert.equal(parseReviewPreview(overflow.pending,'finra',Date.parse(time(LIMIT+1))).conflictOverflow,true);
 const invalid=structuredClone(last);invalid.previousReports[0].retrievedAt='2027-04-01T00:00:00.000Z';
 assert.throws(()=>parseReviewPreview(invalid,'finra',Date.parse(time(LIMIT))));
 const dir=await mkdtemp(join(tmpdir(),'p15-b303-'));
 try{
  await writeFile(join(dir,'finra-pending.json'),JSON.stringify(overflow.pending));
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(reviewReplayState({finra:last},new Date(time(LIMIT+1)))));
  assert.deepEqual(await priorReviewFile(dir,'finra'),last);
 }finally{await rm(dir,{recursive:true,force:true});}
});
