import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,lstat} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {beginReviewStateStore,inspectReviewCheckpointHandoff} from '../scripts/phase15-review-state-store.mjs';
import {writeReviewCheckpointHandoff} from '../scripts/phase15-review-checkpoint-handoff.mjs';
import {planReviewReplay,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {FINRA_URL} from '../src/market/phase15-finra-reference.mjs';
const at='2027-01-22T10:00:00.000Z',bAt='2027-01-23T10:00:00.000Z',cAt='2027-01-24T10:00:00.000Z',dAt='2027-01-25T10:00:00.000Z';
const raw={format:'P15_FINRA_REVIEW_1',source:FINRA_URL,kind:'보고',unit:'USD 백만',retrievedAt:at,publication:null,additions:[['2026-12',1500000]],revisions:[],gap:false,stored:false};
const state=(p,time,value)=>reviewReplayState({finra:planReviewReplay('finra',{...raw,retrievedAt:time,additions:[['2026-12',value]]},p?.items.finra).carry},new Date(time));
const a=state(null,at,1500000),b=state(a,bAt,1500010),c=state(b,cAt,1500020),d=state(c,dAt,1500030);
const marker='review-checkpoint-handoff.json';
async function fixture(t,{broken=false,tail=false}={}){
 const dir=await mkdtemp(join(tmpdir(),'p15-anchored-handoff-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const runs=[];
 // Register all before writing markers, otherwise opening the next lock
 // would correctly recover the first marker immediately.
 for(let i=0;i<(tail?3:2);i++){
  const s=await beginReviewStateStore(dir,{now:new Date(dAt)});
  try{if(i===0)await s.save(c);runs.push(await s.makeRunDir());}finally{await s.release();}
 }
 await writeReviewCheckpointHandoff(runs[0],a,b);
 await writeReviewCheckpointHandoff(runs[1],broken?a:b,c);
 if(tail)await writeReviewCheckpointHandoff(runs[2],c,d);
 return {dir,runs};
}
test('two committed contiguous markers anchored by current checkpoint are cleaned without rewriting state',async t=>{
 const {dir,runs}=await fixture(t),now=new Date(dAt),file=join(dir,REVIEW_STATE_FILE),before=await readFile(file,'utf8');
 const p=await inspectReviewCheckpointHandoff(dir,{now});
 assert.equal(p.status,'handoff-already-applied');assert.equal(p.applied,2);assert.equal(p.ready,0);
 for(const r of runs)assert.ok((await lstat(join(r,marker))).isFile());
 const s=await beginReviewStateStore(dir,{now});
 try{assert.equal(s.reviewHandoff.status,'handoff-already-applied');assert.equal(await readFile(file,'utf8'),before);for(const r of runs)await assert.rejects(lstat(join(r,marker)),{code:'ENOENT'});}
 finally{await s.release();}
});
test('anchored prefix plus new eligible tail restores only the tail',async t=>{
 const {dir,runs}=await fixture(t,{tail:true}),now=new Date(dAt);
 const p=await inspectReviewCheckpointHandoff(dir,{now});assert.equal(p.applied,2);assert.equal(p.ready,1);
 const s=await beginReviewStateStore(dir,{now});
 try{assert.equal(s.reviewHandoff.status,'handoff-restored');assert.deepEqual(await s.prior('finra'),d.items.finra);for(const r of runs)await assert.rejects(lstat(join(r,marker)),{code:'ENOENT'});}
 finally{await s.release();}
});
test('unlinked prior marker never discarded just because later marker matches current state',async t=>{
 const {dir,runs}=await fixture(t,{broken:true}),now=new Date(dAt),file=join(dir,REVIEW_STATE_FILE),before=await readFile(file,'utf8');
 assert.equal((await inspectReviewCheckpointHandoff(dir,{now})).status,'handoff-review-required');
 const s=await beginReviewStateStore(dir,{now});
 try{assert.equal(s.reviewHandoff.status,'handoff-review-required');assert.equal(await readFile(file,'utf8'),before);for(const r of runs)assert.ok((await lstat(join(r,marker))).isFile());}
 finally{await s.release();}
});
