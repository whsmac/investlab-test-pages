import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile,symlink,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {readCollectorJson} from '../scripts/phase15-local-input.mjs';
import {inspectCollectorInputs} from '../scripts/phase15-collector-preflight.mjs';
import {seenEnvelope,parseReuse} from '../scripts/phase15-account-collect.mjs';
import {beginReviewStateStore,inspectReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {reviewReplayState,planReviewReplay,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
const now=new Date('2027-01-23T15:00:00.000Z'),at='2027-01-22T15:00:00.000Z';
const finra={format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:at,publication:null,additions:[['2026-12',1400000]],revisions:[],gap:false,stored:false};
const prep=env=>inspectCollectorInputs(env,{now,checkSeen:seenEnvelope,checkReuse:parseReuse});
test('bounded local read rejects invalid size, directory and private symlink',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-input-'));
 try{
  const file=join(dir,'input.json'),link=join(dir,'link.json');await writeFile(file,'{"a":1}',{mode:0o600});await symlink(file,link);
  assert.deepEqual(await readCollectorJson(file,10,{privateFile:true}),{a:1});
  await assert.rejects(readCollectorJson(file,3));await assert.rejects(readCollectorJson(dir));await assert.rejects(readCollectorJson(link,10,{privateFile:true}));
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('preflight confirms reusable benchmark and fallback without paths, values or writes',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-prep-'));
 try{
  const file=join(dir,'benchmark.json'),observations=[];
  for(const [ticker,source_symbol] of [['NDX','^NDX'],['SPX','^GSPC']])for(let i=0;i<20;i++)observations.push({ticker,source_symbol,date:new Date(Date.UTC(2027,0,i+1)).toISOString().slice(0,10),unit:'index_points',currency:'USD',price_basis:'index_close',close:12345});
  await writeFile(file,JSON.stringify({mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,writes_performed:0,row_count:40,observations}));
  const state=reviewReplayState({finra:planReviewReplay('finra',finra).carry},new Date(at));
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(state),{mode:0o600});
  const before=await readdir(dir),r=await prep({PHASE15_BENCHMARKS:file,PHASE15_REVIEW_PENDING_DIR:dir});
  assert.deepEqual(r.inputs.benchmarks,{status:'valid',seriesCount:2,rowCount:40});
  assert.deepEqual(r.inputs.pendingFallback,{status:'usable-candidates',usableFeeds:1});
  assert.deepEqual(await readdir(dir),before);
  assert.ok(!JSON.stringify(r).includes(dir));assert.ok(!JSON.stringify(r).includes('12345'));
  await writeFile(file,'{}');assert.equal((await prep({PHASE15_BENCHMARKS:file})).inputs.benchmarks.status,'invalid-or-stale');
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('schema-valid digest alone cannot authorize invalid source checkpoint or suppress new data',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-invalid-'));
 try{
  const bad=reviewReplayState({finra:planReviewReplay('finra',{...finra,unit:'incorrect'}).carry},new Date(at));
  const raw=JSON.stringify(bad),file=join(dir,REVIEW_STATE_FILE);await writeFile(file,raw,{mode:0o600});
  assert.equal((await inspectReviewStateStore(dir,{now})).status,'checkpoint-invalid');
  assert.equal((await prep({PHASE15_REVIEW_PENDING_DIR:dir})).inputs.pendingFallback.status,'no-usable-candidates');
  await assert.rejects(beginReviewStateStore(dir,{now}));assert.equal(await readFile(file,'utf8'),raw);
  assert.deepEqual(await readdir(dir),[REVIEW_STATE_FILE]);
 }finally{await rm(dir,{recursive:true,force:true});}
});
