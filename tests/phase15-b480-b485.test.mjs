import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {beginIntakeStage,readIntakeStage,INTAKE_STAGE_FOLDER} from '../scripts/phase15-intake-stage.mjs';
import {beginReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {preparePriorCandidateRecovery,inspectPriorCandidateRecovery} from '../scripts/phase15-prior-candidate-recovery.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {originalPrivateBatch,prepareAllRunVerification,prepareAllRunRecovery,checkAllRunRecovery,packRunReadbacks} from '../scripts/prepare-phase15-batch-recovery.mjs';
import {readPrivateBatchIndex,readIndexedBatch,writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {DAILY,dailyUrl,identityOf} from '../src/market/phase15-account-daily.mjs';
const sha=s=>createHash('sha256').update(s).digest('hex');
function doc(day,value=3.52,retrievedAt='2026-12-30T22:31:00.000Z'){
 const feed='hy',{file,id,series,unit}=DAILY[feed],end='2026-12-30',p={format:'P15_DAILY_2',scope:'private-descriptive-only',feed,file,id,series,unit,kind:'관측',asOf:day,value,published:null,state:'observation',end,retrievedAt,receipt:sha(feed),url:dailyUrl(feed,end)};
 return {document_key:'p15obs_'+feed+'_'+day.replaceAll('-','')+'_'+sha(identityOf(p)).slice(0,24),payload:p};
}
const opts={seen:new Set(),decode:originalPrivateBatch,sqlFor:privateSql};
const now=new Date('2026-12-30T23:40:00.000Z'),at='2026-12-30T23:31:00.000Z';
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-intake-stage-test-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function load(p){const i=await readPrivateBatchIndex(p);return Promise.all(i.batches.map(async b=>originalPrivateBatch((await readIndexedBatch(p,b)).append).docs)).then(x=>x.flat());}
test('completed daily lane survives interruption before weekly, without a normal batch index',async t=>{
 const state=await dir(t),a=await beginReviewStateStore(state,{now}),old=doc('2026-12-28');let run;
 try{run=await a.makeRunDir();const stage=await beginIntakeStage(run,{sqlFor:privateSql});await stage.record('daily',[old]);}
 finally{await a.release();}
 const b=await beginReviewStateStore(state,{now});
 try{
  assert.deepEqual(b.previousRecoveryDirs,[run]);
  const pre=await inspectPriorCandidateRecovery(b.previousRecoveryDirs,opts);assert.equal(pre.originalCandidates,1);assert.equal(pre.interruptedRuns,1);assert.equal(pre.stagedLanes,1);
  const fresh=doc('2026-12-29'),next=await b.makeRunDir(),x=await preparePriorCandidateRecovery(b.previousRecoveryDirs,next,[old,fresh],opts);
  assert.deepEqual(x.documents,[fresh]);assert.equal(x.summary.duplicateCandidates,1);
  assert.deepEqual(await load(join(next,'prior-recovery')),[old]);
 }finally{await b.release();}
});
test('finalized lane checkpoints are not counted as a second set; original receipts stay authoritative',async t=>{
 const p=await dir(t),stage=await beginIntakeStage(p,{sqlFor:privateSql}),old=doc('2026-12-28'),original=doc('2026-12-28',3.52,'2026-12-30T22:30:00.000Z');
 await stage.record('daily',[old]);
 for(const lane of ['weekly','fsr','gpu','pairs','annual','chips','inventory','research'])await stage.record(lane,[]);
 await writePrivateBatchArtifacts(p,[original],{sqlFor:privateSql});
 assert.equal((await stage.finalize()).status,'intake-stage-finalized');
 assert.equal((await readIntakeStage(p)).status,'finalized');
 assert.equal((await inspectPriorCandidateRecovery(p,opts)).originalCandidates,1);
 const groups=await prepareAllRunVerification(p);assert.equal(groups.summary.intakeStage,'finalized');assert.equal(groups.groups[0].lane,'current');
 // Corrupting root index cannot revive the staged alternative.
 await writeFile(join(p,'private-batch-index.json'),'broken');
 assert.equal((await inspectPriorCandidateRecovery(p,opts)).status,'prior-review-required');
});
test('interrupted stage readback can be prepared, packed and checked without asserting full run completion',async t=>{
 const p=await dir(t),stage=await beginIntakeStage(p,{sqlFor:privateSql}),d=doc('2026-12-28');await stage.record('daily',[d]);
 const source=join(p,INTAKE_STAGE_FOLDER,'daily'),index=await readPrivateBatchIndex(source);
 const v={batch_id:index.batches[0].tag,owners:1,expected:1,verified:1,recovery_items:[{key:d.document_key,status:'exact',coordinateConflict:false}],daily_review:[],yahoo_review_days:[],daily_proof:[[d.payload.feed,d.payload.asOf,d.payload.url,d.payload.retrievedAt,d.payload.receipt]]};
 const groups=await prepareAllRunVerification(p);assert.equal(groups.summary.intakeStage,'interrupted');assert.equal(groups.groups[0].file,'verify-stage-daily-group-0.sql');
 assert.equal((await packRunReadbacks(p,[v],at,{now})).readbacks.length,1);
 const check=await checkAllRunRecovery(p,[v]);assert.equal(check.status,'staged-originals-exact-readback');assert.equal(check.stored,false);
 // An index digest mismatch must not let a foreign candidate be adopted.
 const path=join(p,INTAKE_STAGE_FOLDER,'stage-index.json'),raw=JSON.parse(await readFile(path,'utf8'));raw.lanes[0].sha='0'.repeat(64);await writeFile(path,JSON.stringify(raw));
 assert.equal((await inspectPriorCandidateRecovery(p,opts)).status,'prior-review-required');
 const bad=await prepareAllRunRecovery(p,[]);assert.equal(bad.summary.unknownOriginals,true);assert.equal(bad.retry.length,0);
});
test('pointer seals finalized stage; cannot promote an unfinished or changed stage marker',async t=>{
 const {inspectPreviousRunSelection}=await import('../scripts/phase15-review-state-store.mjs');
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let run;
 try{
  run=await a.makeRunDir();const stage=await beginIntakeStage(run,{sqlFor:privateSql});
  await stage.record('daily',[]);
  await writePrivateBatchArtifacts(run,[],{sqlFor:privateSql});
  assert.equal((await a.publishRun(run,{completedAt:at,priorStatus:'not-configured'})).status,'pointer-save-failed');
  for(const lane of ['weekly','fsr','gpu','pairs','annual','chips','inventory','research'])await stage.record(lane,[]);
  await stage.finalize();
  assert.equal((await a.publishRun(run,{completedAt:at,priorStatus:'not-configured'})).status,'pointer-retained');
 }finally{await a.release();}
 const file=join(state,'latest-private-run.json'),raw=JSON.parse(await readFile(file,'utf8'));
 assert.equal(raw.format,'P15_PRIVATE_RUN_POINTER_2');assert.match(raw.stage,/^[a-f0-9]{64}$/);
 const stageFile=join(run,INTAKE_STAGE_FOLDER,'stage-index.json'),s=JSON.parse(await readFile(stageFile,'utf8'));
 s.final=null;await writeFile(stageFile,JSON.stringify(s));
 assert.equal((await inspectPreviousRunSelection(state,{now})).status,'pointer-invalid-or-unreadable');
 assert.equal(JSON.parse(await readFile(file,'utf8')).stage,raw.stage);
});
test('existing v1 pointer without an intake stage remains readable',async t=>{
 const {inspectPreviousRunSelection}=await import('../scripts/phase15-review-state-store.mjs');
 const state=await dir(t),a=await beginReviewStateStore(state,{now});let run;
 try{run=await a.makeRunDir();await writePrivateBatchArtifacts(run,[],{sqlFor:privateSql});await a.publishRun(run,{completedAt:at,priorStatus:'not-configured'});}finally{await a.release();}
 const file=join(state,'latest-private-run.json'),r=JSON.parse(await readFile(file,'utf8'));
 const {stage,...legacy}=r;assert.equal(stage,null);
 await writeFile(file,JSON.stringify({...legacy,format:'P15_PRIVATE_RUN_POINTER_1'}));
 assert.equal((await inspectPreviousRunSelection(state,{now})).dir,run);
});
