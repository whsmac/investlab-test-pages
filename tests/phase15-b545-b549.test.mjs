import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore,inspectIntakeHistoryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
import {readRunJournal} from '../scripts/phase15-private-run-journal.mjs';
const at='2027-01-01T00:00:00.000Z',later='2027-01-02T00:00:00.000Z',now=new Date(later);
const raw=[{feed:'cdx_ig',status:'retry',httpStatus:429,sourceUrl:'https://irates.today/cds_series.json'}];
const audit=(t,rows=raw)=>projectIntakeAudit(rows,{completedAt:t});
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-audit-recovery-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function make(s){const p=await s.makeRunDir();await writePrivateBatchArtifacts(p,[],{sqlFor:privateSql});return p;}
async function publish(s,p){return s.publishRun(p,{completedAt:later,priorStatus:'no-unresolved-prior-candidates'});}
test('registered interrupted audit is recovered once; pointer cannot advance until the recovered history is persisted',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let first;
 try{first=await make(a);const r=await writeRunReviewArtifacts(first,{audit:raw,completedAt:at});assert.equal(r.status,'prepared');}finally{await a.release();}
 const check=await inspectIntakeHistoryCheckpoint(state,{recoveryDirs:[first],now});
 assert.equal(check.recovery.status,'recovered');assert.equal(check.runs,1);
 await assert.rejects(lstat(join(state,'tracker-intake-run-history.json')),{code:'ENOENT'});
 const b=await beginReviewStateStore(state,{now});
 try{
  assert.equal(b.intakeAuditRecovery.recovered,1);const second=await make(b);
  assert.equal((await publish(b,second)).status,'intake-audit-history-pointer-retained');
  const prepared=await b.recordIntakeAudit(audit(later),{persist:false});assert.equal(prepared.history.runs.length,2);
  assert.equal((await b.recordIntakeAudit(audit(later))).status,'checkpoint-history-retained');
  assert.equal((await publish(b,second)).journalStatus,'journal-cleared');
 }finally{await b.release();}
 const c=await beginReviewStateStore(state,{now});
 try{assert.equal(c.intakeAuditRecovery.recovered,0);const r=await c.recordIntakeAudit(audit(later));assert.equal(r.history.runs.length,2);}
 finally{await c.release();}
});
test('conflicting same-time audit blocks history replacement and pointer clearing; prior bytes stay unchanged',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});
 let first;
 try{await a.recordIntakeAudit(audit(at));first=await make(a);await writeRunReviewArtifacts(first,{audit:[],completedAt:at});}finally{await a.release();}
 const path=join(state,'tracker-intake-run-history.json'),before=await readFile(path,'utf8');
 const b=await beginReviewStateStore(state,{now});
 try{
  assert.equal(b.intakeAuditRecovery.status,'intake-audit-recovery-review-required');const second=await make(b);
  assert.equal((await b.recordIntakeAudit(audit(later))).status,'prior-invalid-retained');
  assert.equal((await publish(b,second)).status,'intake-audit-history-pointer-retained');
  assert.equal((await readRunJournal(state)).names.length,2);
 }finally{await b.release();}
 assert.equal(await readFile(path,'utf8'),before);
});
test('valid prior direct audit duplicate leaves one history row; malformed newly registered audit never adopted',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let first;
 try{await a.recordIntakeAudit(audit(at));first=await make(a);await writeRunReviewArtifacts(first,{audit:raw,completedAt:at});}finally{await a.release();}
 const b=await beginReviewStateStore(state,{now});
 try{assert.equal(b.intakeAuditRecovery.duplicates,1);assert.equal(b.intakeAuditRecovery.recovered,0);}finally{await b.release();}
 await writeFile(join(first,'tracker-intake-audit.json'),'bad');
 const c=await beginReviewStateStore(state,{now});
 try{assert.equal(c.intakeAuditRecovery.status,'intake-audit-recovery-review-required');}finally{await c.release();}
});
