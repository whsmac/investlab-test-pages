import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readdir,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {beginReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {beginIntakeStage,readIntakeStage,completeIntakeCandidateStage} from '../scripts/phase15-intake-stage.mjs';
import {inspectPriorCandidateRecovery,preparePriorCandidateRecovery} from '../scripts/phase15-prior-candidate-recovery.mjs';
import {readPrivateBatchIndex} from '../scripts/phase15-private-batch-index.mjs';
import {readRunJournal} from '../scripts/phase15-private-run-journal.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {originalPrivateBatch} from '../scripts/prepare-phase15-batch-recovery.mjs';
import {DAILY,dailyUrl,identityOf} from '../src/market/phase15-account-daily.mjs';
const now=new Date('2026-12-30T23:40:00.000Z'),at='2026-12-30T23:31:00.000Z',lanes=['daily','weekly','fsr','gpu','pairs','annual','chips','inventory','research'];
const sha=x=>createHash('sha256').update(x).digest('hex');
const opts={seen:new Set(),decode:originalPrivateBatch,sqlFor:privateSql};
function doc(day){
 const feed='hy',{file,id,series,unit}=DAILY[feed],end='2026-12-30',p={format:'P15_DAILY_2',scope:'private-descriptive-only',feed,file,id,series,unit,kind:'관측',asOf:day,value:3.52,published:null,state:'observation',end,retrievedAt:at,receipt:sha(feed),url:dailyUrl(feed,end)};
 return {document_key:'p15obs_'+feed+'_'+day.replaceAll('-','')+'_'+sha(identityOf(p)).slice(0,24),payload:p};
}
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-initial-review-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function initialized(store){let stage;const run=await store.makeRunDir(async p=>{stage=await beginIntakeStage(p,{sqlFor:privateSql});});return {run,stage};}
test('new run journal never advertises an uninitialized stage; failed init leaves no registration',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});let run;
 try{
  await assert.rejects(a.makeRunDir(async d=>{await beginIntakeStage(d,{sqlFor:privateSql});assert.equal((await readRunJournal(p)).names.length,0);throw Error('synthetic interrupted initialization');}));
  assert.equal((await readRunJournal(p)).names.length,0);
  assert.equal((await readdir(p)).filter(x=>x.startsWith('il-daily-')).length,0);
  ({run}=await initialized(a));assert.equal((await readRunJournal(p)).names.length,1);
 }finally{await a.release();}
 const b=await beginReviewStateStore(p,{now});
 try{
  assert.deepEqual(b.previousRecoveryDirs,[run]);
  assert.deepEqual(await readIntakeStage(run),{status:'interrupted',lanes:[]});
  const check=await inspectPriorCandidateRecovery(b.previousRecoveryDirs,opts);assert.equal(check.status,'prior-candidates-available');assert.equal(check.originalCandidates,0);
  const next=await initialized(b);const recovery=await preparePriorCandidateRecovery(b.previousRecoveryDirs,next.run,[],opts);
  assert.equal(recovery.summary.status,'no-unresolved-prior-candidates');
 }finally{await b.release();}
});
test('unresolved original keeps the new staged candidates but emits no normal batch/daily or Yahoo input',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});let old;
 try{old=await a.makeRunDir();}finally{await a.release();}
 const b=await beginReviewStateStore(p,{now});
 let run;
 try{
  // A previously registered legacy run without an index is a real ambiguity.
  const x=await initialized(b);run=x.run;
  const d=doc('2026-12-29');
  for(const lane of lanes)await x.stage.record(lane,lane==='daily'?[d]:[]);
  const prior=await preparePriorCandidateRecovery(b.previousRecoveryDirs,run,[d],opts);
  assert.equal(prior.summary.status,'prior-index-or-file-missing');
  const result=await completeIntakeCandidateStage(run,x.stage,prior,opts);
  assert.deepEqual(result.documents,[]);assert.equal(result.privateBatches.documents,0);
  assert.equal(result.intakeStage.status,'intake-stage-retained-for-prior-review');assert.equal(result.intakeStage.heldCandidates,1);
  assert.equal((await readPrivateBatchIndex(run)).documents,0);
  assert.equal((await inspectPriorCandidateRecovery(run,opts)).originalCandidates,1);
  assert.equal((await b.publishRun(run,{completedAt:at,priorStatus:prior.summary.status})).status,'prior-review-pointer-retained');
 }finally{await b.release();}
 assert.equal((await readRunJournal(p)).names.length,2);
 assert.equal((await readIntakeStage(run)).status,'interrupted');
 assert.equal((await readdir(old)).length,0);
});
test('reconciled candidate stage still finalizes existing private batch contract and pointer',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});
 try{
  const {run,stage}=await initialized(a),d=doc('2026-12-29');
  for(const lane of lanes)await stage.record(lane,lane==='daily'?[d]:[]);
  const prior=await preparePriorCandidateRecovery(a.previousRecoveryDirs,run,[d],opts);
  const result=await completeIntakeCandidateStage(run,stage,prior,opts);
  assert.deepEqual(result.documents,[d]);assert.equal(result.privateBatches.documents,1);
  assert.equal(result.intakeStage.status,'intake-stage-finalized');
  assert.equal((await a.publishRun(run,{completedAt:at,priorStatus:prior.summary.status})).status,'pointer-retained');
 }finally{await a.release();}
});
