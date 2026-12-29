import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore,inspectReviewCheckpointHandoff} from '../scripts/phase15-review-state-store.mjs';
import {writeReviewCheckpointHandoff} from '../scripts/phase15-review-checkpoint-handoff.mjs';
import {beginIntakeStage} from '../scripts/phase15-intake-stage.mjs';
import {planReviewReplay,reviewReplayState,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {FINRA_URL} from '../src/market/phase15-finra-reference.mjs';
const at='2027-01-22T10:00:00.000Z',later='2027-01-23T10:00:00.000Z',last='2027-01-24T10:00:00.000Z';
const finra={format:'P15_FINRA_REVIEW_1',source:FINRA_URL,kind:'보고',unit:'USD 백만',retrievedAt:at,publication:null,additions:[['2026-12',1500000]],revisions:[],gap:false,stored:false};
const base=reviewReplayState({finra:planReviewReplay('finra',finra).carry},new Date(at));
const next=reviewReplayState({finra:planReviewReplay('finra',{...finra,retrievedAt:later,additions:[['2026-12',1500010]]},base.items.finra).carry},new Date(later));
const marker='review-checkpoint-handoff.json';
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-review-handoff-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function initialized(s){return s.makeRunDir(p=>beginIntakeStage(p,{sqlFor:privateSql}));}
async function interrupted(p,{before=base,after=next,current=base}={}){
 const a=await beginReviewStateStore(p,{now:new Date(later)});
 try{if(current)await a.save(current);const run=await initialized(a);await writeReviewCheckpointHandoff(run,before,after);return run;}
 finally{await a.release();}
}
test('registered exact write-ahead state restores before any next collection, read-only preflight never changes files',async t=>{
 const p=await dir(t),run=await interrupted(p),now=new Date(last),file=join(p,REVIEW_STATE_FILE);
 const b=await readFile(file,'utf8'),m=await readFile(join(run,marker),'utf8');
 assert.equal((await lstat(join(run,marker))).mode&0o077,0);
 assert.deepEqual(await inspectReviewCheckpointHandoff(p,{now}),{status:'handoff-ready',ready:1,applied:0,invalid:0,stored:false});
 assert.equal(await readFile(file,'utf8'),b);assert.equal(await readFile(join(run,marker),'utf8'),m);
 const s=await beginReviewStateStore(p,{now});
 try{
  assert.equal(s.reviewHandoff.status,'handoff-restored');assert.deepEqual(await s.prior('finra'),next.items.finra);
  assert.deepEqual(JSON.parse(await readFile(file,'utf8')),next);
  await assert.rejects(lstat(join(run,marker)),{code:'ENOENT'});
 }finally{await s.release();}
});
test('already committed marker is recognized without replay and valid current checkpoint is preserved',async t=>{
 const p=await dir(t),run=await interrupted(p,{current:next}),now=new Date(last);
 const old=await readFile(join(p,REVIEW_STATE_FILE),'utf8');
 const s=await beginReviewStateStore(p,{now});
 try{assert.equal(s.reviewHandoff.status,'handoff-already-applied');await assert.rejects(lstat(join(run,marker)),{code:'ENOENT'});assert.equal(await readFile(join(p,REVIEW_STATE_FILE),'utf8'),old);}
 finally{await s.release();}
});
test('mismatched predecessor or corrupt marker is retained, blocks automatic save and pointer replacement',async t=>{
 const p=await dir(t),run=await interrupted(p,{before:null}),now=new Date(last);
 const old=await readFile(join(p,REVIEW_STATE_FILE),'utf8');
 const s=await beginReviewStateStore(p,{now});
 try{
  assert.equal(s.reviewHandoff.status,'handoff-review-required');
  assert.deepEqual(await s.prior('finra'),base.items.finra);
  const fresh=await initialized(s);
  assert.equal((await s.save(next,{runDir:fresh})).status,'checkpoint-handoff-review-required');
  assert.equal((await s.publishRun(fresh,{completedAt:last,priorStatus:'not-configured'})).status,'review-handoff-pointer-retained');
 }finally{await s.release();}
 assert.equal(await readFile(join(p,REVIEW_STATE_FILE),'utf8'),old);
 assert.ok((await lstat(join(run,marker))).isFile());
 await writeFile(join(run,marker),'invalid');
 assert.equal((await inspectReviewCheckpointHandoff(p,{now})).status,'handoff-review-required');
});
test('explicit prior choice is binding and new successful lane saves clean only their transient marker',async t=>{
 const p=await dir(t),run=await interrupted(p),now=new Date(last);
 const s=await beginReviewStateStore(p,{now,fallbackDir:run});
 try{assert.equal(s.reviewHandoff.status,'explicit-handoff-review-required');assert.deepEqual(await s.prior('finra'),base.items.finra);}
 finally{await s.release();}
 const b=await beginReviewStateStore(p,{now});
 try{
  assert.equal(b.reviewHandoff.status,'handoff-restored');
  const dir=await initialized(b),same=reviewReplayState(next.items,new Date(last));
  assert.equal((await b.save(same,{runDir:dir})).status,'checkpoint-retained');
  await assert.rejects(lstat(join(dir,marker)),{code:'ENOENT'});
  await assert.rejects(b.save(same,{runDir:run}));
 }finally{await b.release();}
});
test('first-ever checkpoint can be restored only from a registered null-base handoff',async t=>{
 const p=await dir(t),run=await interrupted(p,{before:null,after:base,current:null}),now=new Date(last);
 const s=await beginReviewStateStore(p,{now});
 try{assert.equal(s.reviewHandoff.status,'handoff-restored');assert.deepEqual(await s.prior('finra'),base.items.finra);await assert.rejects(lstat(join(run,marker)),{code:'ENOENT'});}
 finally{await s.release();}
});
