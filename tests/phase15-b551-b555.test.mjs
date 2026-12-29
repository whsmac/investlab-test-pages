import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore,inspectPublicHistoryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {readRunJournal} from '../scripts/phase15-private-run-journal.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {publicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
const at='2027-01-01T00:00:00.000Z',later='2027-01-02T00:00:00.000Z',now=new Date(later);
const filename='tracker-public-research-history.json';
const history=publicResearchHistory([preparePublicResearchNotes({completedAt:at,items:[{id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:at,origin:'archive-review'}]})],{knownAt:at});
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-public-recovery-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function make(s){const p=await s.makeRunDir();await writePrivateBatchArtifacts(p,[],{sqlFor:privateSql});return p;}
async function publish(s,p){return s.publishRun(p,{completedAt:later,priorStatus:'no-unresolved-prior-candidates'});}
async function stage(s){const p=await make(s);await writeFile(join(p,filename),JSON.stringify(history),{mode:0o600});return p;}
test('registered public history recovered before pointer advance, read-only inspection',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let first;
 try{first=await stage(a);}finally{await a.release();}
 const check=await inspectPublicHistoryCheckpoint(state,{recoveryDirs:[first],now});
 assert.equal(check.status,'checkpoint-recovered');assert.equal(check.recovery.recovered,1);
 await assert.rejects(lstat(join(state,filename)),{code:'ENOENT'});
 const b=await beginReviewStateStore(state,{now});
 try{
  assert.equal(b.publicHistoryRecovery.recovered,1);const second=await make(b);
  assert.equal((await publish(b,second)).status,'public-history-pointer-retained');
  assert.equal((await b.savePublicHistory(b.publicHistory.history,{knownAt:later})).status,'checkpoint-history-retained');
  assert.equal(JSON.parse(await readFile(join(state,filename),'utf8')).uniqueReferences,1);
  assert.equal((await publish(b,second)).journalStatus,'journal-cleared');
 }finally{await b.release();}
});
test('registered duplicate is unchanged and corruption preserves prior checkpoint and pending journal',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let first;
 try{await a.savePublicHistory(history,{knownAt:at});first=await stage(a);}finally{await a.release();}
 const path=join(state,filename),before=await readFile(path,'utf8');
 const b=await beginReviewStateStore(state,{now});
 try{
  assert.equal(b.publicHistoryRecovery.duplicates,1);
  assert.equal((await b.savePublicHistory(history,{knownAt:later})).status,'checkpoint-history-unchanged');
 }finally{await b.release();}
 await writeFile(join(first,filename),'bad');
 const c=await beginReviewStateStore(state,{now});
 try{
  assert.equal(c.publicHistoryRecovery.status,'public-history-recovery-review-required');
  assert.equal((await c.savePublicHistory(history,{knownAt:later})).status,'checkpoint-invalid-retained');
  assert.equal((await publish(c,await make(c))).status,'public-history-pointer-retained');
  assert.equal((await readRunJournal(state)).names.length,2);
 }finally{await c.release();}
 assert.equal(await readFile(path,'utf8'),before);
});
