import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {beginReviewStateStore,inspectPublicHistoryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {readScheduledPublicReviewInputs,readRunPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {publicResearchHistory,samePublicResearchContent} from '../src/market/phase15-public-research-history.mjs';
const at='2026-12-30T00:00:00.000Z',now=new Date(at);
const note=preparePublicResearchNotes({completedAt:at,items:[{id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:at,origin:'archive-review'}]});
const history=publicResearchHistory([note],{knownAt:at});
const draft=prepareDailyReviewDraft({audit:[],completedAt:at,publicHistory:history});
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'p15-recovery-connection-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 return dir;
}
const put=(dir,name,p)=>writeFile(join(dir,name),JSON.stringify(p),{mode:0o600});
test('standalone previous-run input recovers the validated draft without writes or explicit file override',async t=>{
 const dir=await fixture(t);
 await put(dir,'tracker-daily-review-draft.json',draft);
 await put(dir,'tracker-intake-audit.json',draft.trackerAudit);
 const before=await readdir(dir);
 const r=await readRunPublicReviewInputs(undefined,undefined,{knownAt:at,previousRunDir:dir});
 assert.equal(r.historyStatus,'loaded-previous-run');assert.ok(samePublicResearchContent(r.history,history));
 assert.deepEqual(await readdir(dir),before);
 const missing=await readRunPublicReviewInputs(join(dir,'explicit-missing.json'),undefined,{knownAt:at,previousRunDir:dir});
 assert.equal(missing.historyStatus,'invalid-or-unreadable');assert.equal(missing.history,null);
 await put(dir,'tracker-public-research-history.json',{bad:true});
 const bad=await readRunPublicReviewInputs(undefined,undefined,{knownAt:at,previousRunDir:dir});
 assert.equal(bad.historyStatus,'invalid-or-unreadable');assert.equal(bad.history,null);
});
test('blocked registered-run recovery stays visible in preflight and execution, without merging new notes or baseline',async t=>{
 const dir=await fixture(t);let store=await beginReviewStateStore(dir,{now});
 const explicit=join(dir,'explicit.json'),notes=join(dir,'notes.json');
 try{
  await store.savePublicHistory(history,{knownAt:at});
  const run=await store.makeRunDir();
  await put(run,'tracker-public-research-history.json',{bad:true});
  await put(dir,'explicit.json',history);await put(dir,'notes.json',note);
  await store.release();
  const checkpoint=await inspectPublicHistoryCheckpoint(dir,{now,recoveryDirs:[run]});
  assert.equal(checkpoint.recovery.status,'public-history-recovery-review-required');
  for(const p of [undefined,explicit]){
   const r=await readScheduledPublicReviewInputs(p,notes,{knownAt:at,checkpoint,previousRunDir:run});
   assert.equal(r.historyStatus,'invalid-or-unreadable');assert.equal(r.mergeStatus,'prior-unavailable-not-merged');
   assert.equal(r.baselineStatus,'private-input-invalid-not-merged');assert.ok(samePublicResearchContent(r.history,history));
  }
  store=await beginReviewStateStore(dir,{now});
  const live=await readScheduledPublicReviewInputs(explicit,notes,{knownAt:at,checkpoint:store.publicHistory});
  assert.equal(live.historyStatus,'invalid-or-unreadable');assert.ok(samePublicResearchContent(live.history,history));
  assert.equal((await store.savePublicHistory(live.history,{knownAt:at})).status,'checkpoint-invalid-retained');
 }finally{await store.release();}
});

import {verifyCurrentReviewCompletion} from '../scripts/phase15-review-completion.mjs';
import {appendIntakeRunHistory} from '../scripts/phase15-intake-run-history.mjs';
import {mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
test('completion rejects an older valid subset when the actual run expects more public reference records',async t=>{
 const dir=await fixture(t);
 const moreNote=preparePublicResearchNotes({completedAt:at,items:[{id:'cdx_ig',sourceUrl:'https://irates.today/cds_series.json',asOf:null,kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:at,origin:'archive-review'}]});
 const expected=mergePublicResearchHistory([history,moreNote],{knownAt:at});
 await put(dir,'tracker-intake-audit.json',draft.trackerAudit);
 await put(dir,'tracker-public-research-history.json',history);
 const options={completedAt:at,intakeHistory:appendIntakeRunHistory(null,draft.trackerAudit),publicHistory:expected,publicExpected:expected,publicRequired:true};
 assert.equal(await verifyCurrentReviewCompletion(dir,options),'current-public-history-not-retained');
 await put(dir,'tracker-public-research-history.json',expected);
 assert.equal(await verifyCurrentReviewCompletion(dir,options),'current-review-retained');
});
