import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore,inspectPreviousRunSelection} from '../scripts/phase15-review-state-store.mjs';
import {writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {writePrivatePendingCandidate} from '../scripts/phase15-private-pending.mjs';
import {PENDING_ARCHIVE,inspectPendingArchive} from '../scripts/phase15-pending-archive.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {readRunJournal} from '../scripts/phase15-private-run-journal.mjs';
const at='2027-01-01T00:00:00.000Z',now=new Date(at);
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-pending-archive-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function make(s){const p=await s.makeRunDir();await writePrivateBatchArtifacts(p,[],{sqlFor:privateSql});return p;}
async function publish(s,p){return s.publishRun(p,{completedAt:at,priorStatus:'no-unresolved-prior-candidates'});}
test('previous interrupted review-only artifacts are carried across pointer advances without DB or rolling-state promotion',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let first;
 const payload={format:'synthetic-review',privateField:'not-in-preflight',stored:false};
 try{first=await make(a);await writePrivatePendingCandidate(first,'cdx-note',payload);await writePrivatePendingCandidate(first,'cdx',[{sample:true}]);}finally{await a.release();}
 const b=await beginReviewStateStore(state,{now});let second;
 try{
  second=await make(b);await writePrivatePendingCandidate(second,'cdx-note',payload);
  assert.deepEqual(await inspectPendingArchive(b.previousRecoveryDirs),{status:'pending-artifacts-available',count:2,stored:false,formalOutcome:null});
  const r=await publish(b,second);assert.equal(r.journalStatus,'journal-cleared');assert.equal(r.pendingArchive.count,2);
 }finally{await b.release();}
 const archive=JSON.parse(await readFile(join(second,PENDING_ARCHIVE),'utf8'));
 assert.equal(archive.records.length,2);assert.equal((await lstat(join(second,PENDING_ARCHIVE))).mode&0o077,0);
 assert.equal(archive.records.find(x=>x.feed==='cdx-note').body,await readFile(join(first,'cdx-note-pending.json'),'utf8'));
 const ptr=JSON.parse(await readFile(join(state,'latest-private-run.json'),'utf8'));assert.equal(ptr.format,'P15_PRIVATE_RUN_POINTER_3');
 const c=await beginReviewStateStore(state,{now});
 try{
  assert.equal(c.previousRunDir,second);assert.equal(await c.prior('cdx-note'),null);
  const third=await make(c);assert.equal((await publish(c,third)).pendingArchive.count,2);
  assert.deepEqual(JSON.parse(await readFile(join(third,PENDING_ARCHIVE),'utf8')),archive);
 }finally{await c.release();}
});
test('malformed pending file blocks pointer advance and journal clearing, without deleting originals',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let first;
 try{first=await make(a);await writeFile(join(first,'finra-pending.json'),'invalid',{mode:0o600});}finally{await a.release();}
 const b=await beginReviewStateStore(state,{now});
 try{
  const second=await make(b),r=await publish(b,second);
  assert.equal(r.status,'pending-archive-pointer-retained');
  assert.equal((await readRunJournal(state)).names.length,2);
  assert.equal(await readFile(join(first,'finra-pending.json'),'utf8'),'invalid');
 }finally{await b.release();}
});
test('pointer seal detects changed or removed archive; legacy v2 still works without an archive',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let first;
 try{first=await make(a);await publish(a,first);}finally{await a.release();}
 assert.equal(JSON.parse(await readFile(join(state,'latest-private-run.json'),'utf8')).format,'P15_PRIVATE_RUN_POINTER_2');
 const b=await beginReviewStateStore(state,{now});let second;
 try{second=await make(b);await writePrivatePendingCandidate(second,'cdx',[{sample:true}]);await publish(b,second);}finally{await b.release();}
 const path=join(second,PENDING_ARCHIVE),original=await readFile(path,'utf8');
 await writeFile(path,original+' ');
 assert.equal((await inspectPreviousRunSelection(state,{now})).status,'pointer-invalid-or-unreadable');
 await writeFile(path,original);assert.equal((await inspectPreviousRunSelection(state,{now})).dir,second);
 await rm(path);assert.equal((await inspectPreviousRunSelection(state,{now})).status,'pointer-invalid-or-unreadable');
});
test('blocked pointer skips redundant archive copies while registered review originals remain recoverable',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let first,second,third;
 const payload={format:'synthetic-review',privateField:'pending-original',stored:false};
 try{first=await make(a);await writePrivatePendingCandidate(first,'cdx-note',payload);assert.equal((await publish(a,first)).status,'pointer-retained');}
 finally{await a.release();}
 const b=await beginReviewStateStore(state,{now});
 try{
  second=await make(b);await writePrivatePendingCandidate(second,'finra',{sample:true});
  const r=await b.publishRun(second,{completedAt:at,priorStatus:'prior-review-required'});
  assert.equal(r.status,'prior-review-pointer-retained');assert.equal(r.pendingArchive.status,'deferred-pointer-blocked');
  await assert.rejects(lstat(join(second,PENDING_ARCHIVE)),{code:'ENOENT'});
  assert.equal((await readRunJournal(state)).names.length,1);
 }finally{await b.release();}
 const c=await beginReviewStateStore(state,{now});
 try{
  assert.deepEqual(c.previousRecoveryDirs,[first,second]);
  third=await make(c);const r=await publish(c,third);
  assert.equal(r.journalStatus,'journal-cleared');assert.equal(r.pendingArchive.count,2);
  const archive=JSON.parse(await readFile(join(third,PENDING_ARCHIVE),'utf8'));
  assert.deepEqual(archive.records.map(x=>x.feed),['cdx-note','finra']);
  assert.equal(archive.records[1].body,await readFile(join(second,'finra-pending.json'),'utf8'));
 }finally{await c.release();}
});
