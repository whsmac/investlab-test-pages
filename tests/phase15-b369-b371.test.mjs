import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,readdir,rm} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {readRunPublicReviewInputs,writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
import {inspectCollectorInputs} from '../scripts/phase15-collector-preflight.mjs';
import {seenEnvelope,parseReuse} from '../scripts/phase15-account-collect.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
const h=JSON.parse(readFileSync(new URL('../docs/phase15-b328-public-research-history-20261230.json',import.meta.url)));
const at='2026-12-30T22:00:00.000Z';
const note=preparePublicResearchNotes({completedAt:at,items:[{id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:at,origin:'archive-review'}]});
test('explicit history and new note can be preflighted without writing; artifact is standalone and digest verified',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-run-history-'));
 try{
  const a=join(dir,'previous.json'),b=join(dir,'today.json');await writeFile(a,JSON.stringify(h));await writeFile(b,JSON.stringify(note));
  const before=await readdir(dir);
  const pre=await inspectCollectorInputs({PHASE15_PUBLIC_RESEARCH_HISTORY:a,PHASE15_PUBLIC_RESEARCH_NOTES:b},{now:new Date(at),checkSeen:seenEnvelope,checkReuse:parseReuse});
  assert.deepEqual(pre.inputs.publicHistory,{status:'loaded',notesStatus:'loaded',mergeStatus:'merged',baselineStatus:'merged'});assert.deepEqual(await readdir(dir),before);
  const r=await readRunPublicReviewInputs(a,b,{knownAt:at});assert.equal(r.history.days.length,2);
  const receipt=await writeRunReviewArtifacts(dir,{audit:[],completedAt:at,publicHistory:r.history});
  const f=receipt.files.find(x=>x.name==='tracker-public-research-history.json'),bytes=await readFile(join(dir,f.name));
  assert.equal(f.sha256,createHash('sha256').update(bytes).digest('hex'));assert.equal(receipt.stored,false);
  assert.deepEqual(JSON.parse(bytes),r.history);assert.deepEqual(JSON.parse(await readFile(a)),h);
  assert.equal((await readRunPublicReviewInputs(join(dir,f.name),b,{knownAt:at})).history.uniqueReferences,h.uniqueReferences);
  assert.equal((await writeRunReviewArtifacts(dir,{audit:[],completedAt:at,publicHistory:r.history})).status,'artifact-error');
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('invalid or wrong-day note retains good prior; corrupt configured prior cannot be silently replaced by partial history',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-run-history-'));
 try{
  const a=join(dir,'previous.json'),b=join(dir,'today.json');await writeFile(a,JSON.stringify(h));await writeFile(b,JSON.stringify(note));
  const wrong=await readRunPublicReviewInputs(a,b,{knownAt:'2027-01-01T00:00:00.000Z'});
  assert.equal(wrong.notesStatus,'invalid-or-wrong-day');assert.deepEqual(wrong.history,h);
  await writeFile(a,'invalid');const invalid=await readRunPublicReviewInputs(a,b,{knownAt:at});
  assert.equal(invalid.mergeStatus,'prior-unavailable-not-merged');assert.equal(invalid.history,null);
  const first=await readRunPublicReviewInputs(undefined,b,{knownAt:at});assert.equal(first.mergeStatus,'notes-only');assert.equal(first.history.uniqueReferences,1);
 }finally{await rm(dir,{recursive:true,force:true});}
});
