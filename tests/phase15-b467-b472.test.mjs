import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore,inspectPreviousRunSelection} from '../scripts/phase15-review-state-store.mjs';
import {writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {inspectCollectorInputs} from '../scripts/phase15-collector-preflight.mjs';
import {parseReuse,seenEnvelope,privateSql} from '../scripts/phase15-account-collect.mjs';
import {originalPrivateBatch} from '../scripts/prepare-phase15-batch-recovery.mjs';
const at='2026-12-30T23:00:00.000Z',now=new Date('2026-12-30T23:05:00.000Z');
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-pointer-test-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function make(store){const p=await store.makeRunDir();await writePrivateBatchArtifacts(p,[],{sqlFor:privateSql});return p;}
test('normal private run is selected automatically on next locked run; preflight exposes only status',async t=>{
 const state=await dir(t),s=await beginReviewStateStore(state,{now});
 let run;
 try{
  assert.equal(s.previousRunStatus,'pointer-empty');
  run=await make(s);
  assert.equal((await s.publishRun(run,{completedAt:at,priorStatus:'not-configured'})).status,'pointer-retained');
 }finally{await s.release();}
 assert.equal((await stat(join(state,'latest-private-run.json'))).mode&0o077,0);
 assert.equal((await inspectPreviousRunSelection(state,{now})).dir,run);
 const next=await beginReviewStateStore(state,{now});
 try{assert.equal(next.previousRunDir,run);assert.equal(next.previousRunStatus,'pointer-ready');}
 finally{await next.release();}
 const pre=await inspectCollectorInputs({PHASE15_REVIEW_STATE_DIR:state},{now,checkSeen:seenEnvelope,checkReuse:parseReuse,decodeBatch:originalPrivateBatch});
 assert.equal(pre.inputs.previousRun.status,'pointer-ready');assert.equal(pre.inputs.priorBatches.status,'empty-index');
 assert.doesNotMatch(JSON.stringify(pre),/il-daily-|p15-pointer-test-/);
});
test('failed reconciliation never overwrites pointer; unrelated explicit prior cannot replace automatic history',async t=>{
 const state=await dir(t),explicit=await dir(t),s=await beginReviewStateStore(state,{now});let first;
 try{first=await make(s);await s.publishRun(first,{completedAt:at,priorStatus:'not-configured'});}finally{await s.release();}
 const next=await beginReviewStateStore(state,{now});
 try{const p=await make(next);assert.equal((await next.publishRun(p,{completedAt:at,priorStatus:'prior-review-required'})).status,'prior-review-pointer-retained');}finally{await next.release();}
 assert.equal((await inspectPreviousRunSelection(state,{now})).dir,first);
 const override=await beginReviewStateStore(state,{now,fallbackDir:explicit});
 try{
  assert.equal(override.previousRunDir,explicit);assert.equal(override.previousRunStatus,'explicit-previous-run');
  const p=await make(override);assert.equal((await override.publishRun(p,{completedAt:at,priorStatus:'exact-readback-required'})).status,'previous-pointer-retained');
 }finally{await override.release();}
 assert.equal((await inspectPreviousRunSelection(state,{now})).dir,first);
});
test('corrupt or missing previous index cannot be silently replaced; no scan of other run folders',async t=>{
 const state=await dir(t),s=await beginReviewStateStore(state,{now});let first;
 try{first=await make(s);await s.publishRun(first,{completedAt:at,priorStatus:'not-configured'});}finally{await s.release();}
 const pointerFile=join(state,'latest-private-run.json'),before=await readFile(pointerFile,'utf8');
 await writeFile(join(first,'private-batch-index.json'),'broken');
 const next=await beginReviewStateStore(state,{now});
 try{
  assert.equal(next.previousRunStatus,'pointer-invalid-or-unreadable');assert.equal(next.previousRunDir,undefined);
  const p=await make(next);assert.equal((await next.publishRun(p,{completedAt:at,priorStatus:'not-configured'})).status,'previous-pointer-retained');
 }finally{await next.release();}
 assert.equal(await readFile(pointerFile,'utf8'),before);
});
test('unconfigured persistent location keeps run-only workflow and cannot publish after lock release',async t=>{
 const s=await beginReviewStateStore(undefined,{now});
 const p=await s.makeRunDir();t.after(()=>rm(p,{recursive:true,force:true}));
 await writePrivateBatchArtifacts(p,[],{sqlFor:privateSql});
 assert.equal((await s.publishRun(p,{completedAt:at,priorStatus:'not-configured'})).status,'run-directory-only');
 const state=await dir(t),q=await beginReviewStateStore(state,{now});const run=await make(q);await q.release();
 assert.equal((await q.publishRun(run,{completedAt:at,priorStatus:'not-configured'})).status,'checkpoint-not-held-or-run-unknown');
});
import {DRAM_SPOT_PRIOR_REPORT,priorMemorySpotEvidence} from '../src/market/phase15-memory-spot-prior-report.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {evidenceLines} from '../src/market/phase15-public-evidence.mjs';
test('four historical spot values are three dated research coordinates, never new daily prices',async()=>{
 const r=DRAM_SPOT_PRIOR_REPORT,at=PUBLIC_RESEARCH_BASELINES.at(-1).knownAt;
 const prior=await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:new Date(Date.parse(at)-1).toISOString()});
 const latest=await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:at});
 assert.equal(prior.history.uniqueReferences,76);assert.equal(latest.history.uniqueReferences,79);
 assert.equal(latest.history.tracked,47);assert.equal(latest.history.collectionExecuted,false);
 const refs=latest.history.references.filter(x=>x.sourceUrl===r.url);
 assert.equal(refs.length,3);assert.equal(publicResearchReportDate(refs.find(x=>x.asOf==='2026-12-14')),'2026-12-14');
 assert.equal(publicResearchReportDate(refs.find(x=>x.asOf==='2026-12-02')),'2026-12-09');
 const q=preparePublicSourceQueue({knownAt:at,publicHistory:latest.history});
 assert.equal(q.uniqueSourceTasks,71);assert.equal(q.explicitGapCount,14);
 assert.equal(priorMemorySpotEvidence('nand_price').length,0);
 assert.equal(evidenceLines('dram_price').filter(x=>x.url===r.url).length,4);
 assert.equal(r.formalOutcome,null);assert.equal(r.stored,false);
});
