import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,readdir,rm,stat} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {beginReviewStateStore,inspectPublicHistoryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {readRunPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {inspectCollectorInputs} from '../scripts/phase15-collector-preflight.mjs';
import {seenEnvelope,parseReuse} from '../scripts/phase15-account-collect.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
const h=JSON.parse(readFileSync(new URL('../docs/phase15-b391-public-research-history-20261230.json',import.meta.url)));
const at='2026-12-30T22:00:00.000Z',later='2026-12-31T22:00:00.000Z';
const note=preparePublicResearchNotes({completedAt:at,items:[{id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:at,origin:'archive-review'}]});
test('configured private state automatically carries the previous public history across independent run locks',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-b398-')),p=join(dir,'tracker-public-research-history.json');
 let store;
 try{
  store=await beginReviewStateStore(dir,{now:new Date(at)});
  assert.equal(store.publicHistory.status,'checkpoint-empty');
  assert.equal((await store.savePublicHistory(h,{knownAt:at})).status,'checkpoint-history-retained');
  await store.release();
  assert.equal((await stat(p)).mode&0o777,0o600);
  const first=await readFile(p,'utf8');
  const prep=await inspectCollectorInputs({PHASE15_REVIEW_STATE_DIR:dir},{now:new Date(later),checkSeen:seenEnvelope,checkReuse:parseReuse});
  assert.equal(prep.inputs.publicHistory.status,'loaded-checkpoint');assert.equal(prep.inputs.publicHistory.checkpointStatus,'checkpoint-loaded');
  assert.ok(!JSON.stringify(prep).includes(dir));assert.equal(await readFile(p,'utf8'),first);
  store=await beginReviewStateStore(dir,{now:new Date(later)});
  const r=await readRunPublicReviewInputs(undefined,undefined,{knownAt:later,checkpoint:store.publicHistory});
  assert.equal(r.historyStatus,'loaded-checkpoint');assert.equal(r.history.uniqueReferences,51);
  assert.equal((await store.savePublicHistory(r.history,{knownAt:later})).status,'checkpoint-history-unchanged');
  assert.equal(await readFile(p,'utf8'),first);
  await store.release();
  assert.deepEqual(await readdir(dir),['tracker-public-research-history.json']);
 }finally{await store?.release();await rm(dir,{recursive:true,force:true});}
});
test('explicit file is merged with saved history and invalid input/corruption never substitutes a partial checkpoint',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-b399-')),p=join(dir,'tracker-public-research-history.json'),n=join(dir,'notes.json'),e=join(dir,'explicit.json');
 let store;
 try{
  await writeFile(p,JSON.stringify(h),{mode:0o600});await writeFile(n,JSON.stringify(note));
  await writeFile(e,JSON.stringify(h));
  store=await beginReviewStateStore(dir,{now:new Date(at)});
  const r=await readRunPublicReviewInputs(e,n,{knownAt:at,checkpoint:store.publicHistory});
  assert.equal(r.historyStatus,'loaded-with-checkpoint');assert.equal(r.history.uniqueReferences,51);
  assert.equal(r.history.days.length,2);
  assert.equal((await store.savePublicHistory(r.history,{knownAt:at})).status,'checkpoint-history-retained');
  await store.release();
  const saved=await readFile(p,'utf8');
  store=await beginReviewStateStore(dir,{now:new Date(later)});
  const invalid=await readRunPublicReviewInputs(join(dir,'missing'),undefined,{knownAt:later,checkpoint:store.publicHistory});
  assert.equal(invalid.historyStatus,'invalid-or-unreadable');assert.equal(invalid.history.uniqueReferences,51);
  assert.equal((await store.savePublicHistory(invalid.history,{knownAt:later})).status,'checkpoint-history-unchanged');
  await store.release();assert.equal(await readFile(p,'utf8'),saved);
  await writeFile(p,'damage');
  assert.equal((await inspectPublicHistoryCheckpoint(dir,{now:new Date(later)})).status,'checkpoint-invalid');
  store=await beginReviewStateStore(dir,{now:new Date(later)});
  assert.equal((await readRunPublicReviewInputs(undefined,undefined,{knownAt:later,checkpoint:store.publicHistory})).history,null);
  assert.equal((await store.savePublicHistory(h,{knownAt:later})).status,'checkpoint-invalid-retained');
  assert.equal(await readFile(p,'utf8'),'damage');
 }finally{await store?.release();await rm(dir,{recursive:true,force:true});}
});
