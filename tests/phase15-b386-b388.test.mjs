import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,readdir,rm,chmod,symlink} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {readRunPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {inspectCollectorInputs} from '../scripts/phase15-collector-preflight.mjs';
import {seenEnvelope,parseReuse} from '../scripts/phase15-account-collect.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
const h=JSON.parse(readFileSync(new URL('../docs/phase15-b382-public-research-history-20261230.json',import.meta.url)));
const at='2026-12-30T22:00:00.000Z';
const note=preparePublicResearchNotes({completedAt:at,items:[{id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:at,origin:'archive-review'}]});
test('previous private run reuses cumulative history with explicit input precedence and no writes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-b386-'));
 try{
  const prior=join(dir,'tracker-public-research-history.json'),today=join(dir,'note.json');
  await writeFile(prior,JSON.stringify(h),{mode:0o600});await writeFile(today,JSON.stringify(note));
  const before=await readdir(dir),opts={knownAt:at,previousRunDir:dir};
  const r=await readRunPublicReviewInputs(undefined,today,opts);
  assert.equal(r.historyStatus,'loaded-previous-run');assert.equal(r.mergeStatus,'merged');assert.equal(r.history.days.length,h.days.length+1);
  const pre=await inspectCollectorInputs({PHASE15_REVIEW_PENDING_DIR:dir,PHASE15_PUBLIC_RESEARCH_NOTES:today},{now:new Date(at),checkSeen:seenEnvelope,checkReuse:parseReuse});
  assert.deepEqual(pre.inputs.publicHistory,{status:'loaded-previous-run',notesStatus:'loaded',mergeStatus:'merged',baselineStatus:'merged'});
  assert.equal((await readRunPublicReviewInputs(prior,today,opts)).historyStatus,'loaded');
  assert.equal((await readRunPublicReviewInputs(join(dir,'missing.json'),today,opts)).mergeStatus,'prior-unavailable-not-merged');
  assert.deepEqual(await readdir(dir),before);assert.deepEqual(JSON.parse(await readFile(prior,'utf8')),h);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('absent old file is distinct from invalid or unsafe previous file; never replaces corrupt prior',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-b387-'));
 try{
  const prior=join(dir,'tracker-public-research-history.json'),today=join(dir,'note.json'),opts={knownAt:at,previousRunDir:dir};
  await writeFile(today,JSON.stringify(note));
  assert.equal((await readRunPublicReviewInputs(undefined,today,opts)).historyStatus,'previous-run-no-history');
  await writeFile(prior,'bad',{mode:0o600});
  assert.equal((await readRunPublicReviewInputs(undefined,today,opts)).mergeStatus,'prior-unavailable-not-merged');
  await writeFile(prior,JSON.stringify(h));await chmod(prior,0o644);
  assert.equal((await readRunPublicReviewInputs(undefined,today,opts)).historyStatus,'invalid-or-unreadable');
  await rm(prior);await symlink(today,prior);
  assert.equal((await readRunPublicReviewInputs(undefined,today,opts)).historyStatus,'invalid-or-unreadable');
 }finally{await rm(dir,{recursive:true,force:true});}
});
