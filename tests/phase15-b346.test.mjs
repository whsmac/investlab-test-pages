import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {beginReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {planReviewReplay,reviewReplayState,priorReviewFile,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {FINRA_REFERENCE as F} from '../src/market/phase15-finra-reference.mjs';
import {FNG_DEFAULT} from '../src/market/phase15-fng-policy.mjs';
const at='2027-01-22T15:00:00.000Z',later='2027-01-23T15:00:00.000Z',future='2027-01-24T15:00:00.000Z';
const finra={format:'P15_FINRA_REVIEW_1',source:F.url,unit:F.unit,kind:'보고',retrievedAt:at,publication:null,additions:[['2026-12',1400000]],revisions:[],gap:false,stored:false};
const asOf='2027-01-22',fng={format:'P15_FNG_SOURCE_REVIEW_1',kind:'보고',stored:false,source:FNG_DEFAULT,status:'candidate-ready',asOf,retrievedAt:at,rows:[[asOf,'15',String(Date.parse(asOf)/1000),'Extreme Fear']],missingDays:0};
test('partial persistent checkpoint reuses only absent lane from explicit fallback, without overriding an existing lane',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-partial-')),fallback=await mkdtemp(join(tmpdir(),'p15-fallback-'));let first,second;
 try{
  first=await beginReviewStateStore(dir,{now:new Date(at)});
  const a=planReviewReplay('finra',finra).carry;await first.save(reviewReplayState({finra:a},new Date(at)));await first.release();
  const other=planReviewReplay('finra',{...finra,additions:[['2026-12',1500000]]}).carry,b=planReviewReplay('fng-source',fng).carry;
  const legacy=JSON.stringify(reviewReplayState({finra:other,'fng-source':b},new Date(at)));
  await writeFile(join(fallback,REVIEW_STATE_FILE),legacy,{mode:0o600});
  second=await beginReviewStateStore(dir,{now:new Date(later),fallbackDir:fallback});
  assert.deepEqual(await second.prior('finra'),a);assert.deepEqual(await second.prior('fng-source'),b);
  assert.equal((planReviewReplay('fng-source',{...fng,retrievedAt:later},await second.prior('fng-source'))).pending,null);
  await second.save(reviewReplayState({finra:a,'fng-source':b},new Date(later)));
  assert.equal(JSON.parse(await readFile(join(dir,REVIEW_STATE_FILE),'utf8')).items['fng-source'].retrievedAt,at);
  assert.equal(await readFile(join(fallback,REVIEW_STATE_FILE),'utf8'),legacy);
 }finally{await first?.release();await second?.release();await rm(dir,{recursive:true,force:true});await rm(fallback,{recursive:true,force:true});}
});
test('future or malformed explicit fallback cannot suppress a new candidate',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-future-'));
 try{
  const candidate=planReviewReplay('fng-source',{...fng,retrievedAt:future}).carry;
  await writeFile(join(dir,REVIEW_STATE_FILE),JSON.stringify(reviewReplayState({'fng-source':candidate},new Date(future))),{mode:0o600});
  const store=await beginReviewStateStore(undefined,{fallbackDir:dir,now:new Date(later)});
  assert.equal(await store.prior('fng-source'),null);
  await writeFile(join(dir,'fng-source-pending.json'),JSON.stringify(planReviewReplay('fng-source',{...fng,rows:[]}).carry));
  assert.equal(await store.prior('fng-source'),null);
  assert.equal(await priorReviewFile(dir,'fng-source',{knownAt:later}),null);
 }finally{await rm(dir,{recursive:true,force:true});}
});
