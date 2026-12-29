import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readdir,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {inspectCollectorInputs} from '../scripts/phase15-collector-preflight.mjs';
import {seenEnvelope,parseReuse} from '../scripts/phase15-account-collect.mjs';
const now=new Date('2026-12-29T18:00:00.000Z');
const prep=env=>inspectCollectorInputs(env,{now,checkSeen:seenEnvelope,checkReuse:parseReuse});
test('absent checkpoint is explicit; tracker default does not initiate collection',async()=>{
 const r=await prep({});
 assert.equal(r.inputs.seen.status,'required-not-supplied');
 assert.equal(r.inputs.sourceGate.status,'tracker-default');
 assert.equal(r.inputs.reviewStore.status,'run-directory-only');
 assert.deepEqual([r.executed,r.stored,r.formalResult],[false,false,null]);
 assert.equal((await prep({PHASE15_INTAKE_MODE:'reviewed'})).inputs.sourceGate.status,'reviewed-empty');
});
test('valid input counts only; private directory unchanged and no lock is made',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-preflight-'));
 try{
  const p=join(dir,'private-checkpoint.json'),s=join(dir,'private-response.json');
  await writeFile(p,JSON.stringify({schemaVersion:1,ownerCount:1,candidateCount:0,keyCount:0,keys:[]}));
  await writeFile(s,JSON.stringify({schemaVersion:1,windowStart:'2026-12-29T17:00:00.000Z',responses:[]}));
  const before=await readdir(dir);
  const r=await prep({PHASE15_SEEN:p,PHASE15_REUSED:'yvix,nq,yvix',PHASE15_REVIEW_STATE_DIR:dir,PHASE15_SHARED_RESPONSES:s});
  assert.deepEqual(r.inputs.seen,{status:'valid',keyCount:0});
  assert.deepEqual(r.inputs.reuse,{status:'valid',feedCount:2});
  assert.equal(r.inputs.sharedResponses.status,'valid');
  assert.equal(r.inputs.reviewStore.status,'checkpoint-initial');
  assert.deepEqual(await readdir(dir),before);
  assert.ok(!JSON.stringify(r).includes(dir));
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('malformed and missing inputs are isolated and do not expose file details',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-preflight-'));
 try{
  const p=join(dir,'private-corrupt.json');await writeFile(p,'{"secret":"unexpected"}');
  const r=await prep({PHASE15_SEEN:p,PHASE15_REUSED:'unknown',PHASE15_SOURCE_GATE:p,PHASE15_SHARED_RESPONSES:p,PHASE15_PUBLIC_RESEARCH_HISTORY:p,PHASE15_REVIEW_STATE_DIR:dir});
  for(const k of ['seen','reuse','sourceGate','sharedResponses','publicHistory'])assert.equal(r.inputs[k].status,'invalid-or-unreadable');
  assert.equal(r.inputs.reviewStore.status,'checkpoint-initial');
  assert.ok(!JSON.stringify(r).includes('unexpected'));
 }finally{await rm(dir,{recursive:true,force:true});}
});
