import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {planReviewReplay,reviewReplayState,priorReviewFile,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
import {FINRA_MAX_OLDER_REPORTS as LIMIT} from '../src/market/phase15-finra-conflicts.mjs';
import {renderPrimaryPublicReference} from '../src/ui/phase15-primary-public-reference.mjs';
import {Node} from './helpers/phase15-dom-fixture.mjs';
const time=i=>new Date(Date.parse('2027-03-01T05:00:00.000Z')+i*60000).toISOString();
const p=(additions,i)=>({format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:time(i),publication:null,additions,revisions:[],gap:false,stored:false});
const latest=[['2027-01',1500000],['2026-12',1400000]];
const older=(n,i)=>p([['2026-12',1400000+n]],i);
test('older FINRA correction kept with actual separate retrieval time; repeats never restage or replace latest months',()=>{
 const a=planReviewReplay('finra',p(latest,0)),b=planReviewReplay('finra',older(1,1),a.carry);
 assert.equal(b.audit.status,'older-edition-review');assert.deepEqual(b.carry.additions,latest);assert.equal(b.carry.retrievedAt,time(0));
 const q=parseReviewPreview(b.carry,'finra',Date.parse(time(1)));assert.equal(q.olderReports[0].retrievedAt,time(1));assert.equal(q.olderReports[0].additions[0][1],1400001);
 const c=planReviewReplay('finra',older(1,2),b.carry);assert.equal(c.pending,null);assert.equal(c.audit.status,'older-edition-already-staged');assert.equal(c.carry,b.carry);
 const d=planReviewReplay('finra',p(latest,3),c.carry);assert.equal(d.pending,null);assert.equal(d.carry,b.carry);
 const e=planReviewReplay('finra',p([['2027-02',1550000],...latest],4),d.carry);
 assert.equal(e.carry.olderReports.length,1);assert.equal(e.carry.previousReports,undefined);
 assert.equal(parseReviewPreview(e.carry,'finra',Date.parse(time(4))).olderReports[0].retrievedAt,time(1));
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderPrimaryPublicReference({id:'margin_debt'},'1m',{reviewReader:{view:()=>({status:'ready',data:q})}});assert.match(root.textContent,/이전 기준월 재공표 후보.*최신 월 보관판 유지/);}finally{globalThis.document=old;}
});
test('bounded old edition history survives fallback; cap keeps separate overflow, future provenance rejected',async()=>{
 let r=planReviewReplay('finra',p(latest,0));
 for(let i=1;i<=LIMIT;i++)r=planReviewReplay('finra',older(i,i),r.carry);
 const old=r.carry,overflow=planReviewReplay('finra',older(LIMIT+1,LIMIT+1),old);
 assert.equal(overflow.audit.status,'older-edition-review-capacity');assert.equal(overflow.carry,old);
 assert.equal(parseReviewPreview(overflow.pending,'finra',Date.parse(time(LIMIT+1))).olderConflictOverflow,true);
 const bad=structuredClone(old);bad.olderReports[0].retrievedAt=time(LIMIT+20);
 assert.throws(()=>parseReviewPreview(bad,'finra',Date.parse(time(LIMIT+1))));
 assert.equal(Object.keys(reviewReplayState({finra:old},new Date(time(0))).items).length,0);
 const dir=await mkdtemp(join(tmpdir(),'p15-finra-older-'));
 try{
  await writeFile(join(dir,'finra-pending.json'),JSON.stringify(overflow.pending),{mode:0o600});
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(reviewReplayState({finra:old},new Date(time(LIMIT+1)))),{mode:0o600});
  assert.deepEqual(await priorReviewFile(dir,'finra'),old);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('out-of-order retrieval never displaces the newer private staged candidate',()=>{
 const a=planReviewReplay('finra',p(latest,3));const b=planReviewReplay('finra',older(1,2),a.carry);
 assert.equal(b.carry,a.carry);assert.equal(b.audit.status,'older-retrieval-review');assert.ok(b.pending);
 const c=planReviewReplay('finra',p(latest,1),a.carry);assert.equal(c.carry,a.carry);assert.equal(c.pending,null);
});
