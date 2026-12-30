import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {batchId} from '../scripts/phase15-account-proof.mjs';
import {prepareRunBatchRecovery,checkRunRecovery,originalPrivateBatch} from '../scripts/prepare-phase15-batch-recovery.mjs';
import {writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {weeklyIdentity,weeklyKey,weeklyUrl} from '../src/market/phase15-account-weekly.mjs';
const digest=s=>createHash('sha256').update(s).digest('hex');
const at='2026-12-31T00:00:00.000Z',end='2026-12-31';
function doc(symbol,value=100){
 const rows=[['2026-12-30',value]],payload={format:'P15_WEEK_1',scope:'private-descriptive-only',symbol,rows,url:weeklyUrl(symbol,end,true),end,retrievedAt:at,published:null,receipt:digest(symbol)};
 return {document_key:weeklyKey(symbol,rows[0][0],digest(weeklyIdentity(symbol,rows))),payload};
}
function readback(docs,status='absent'){
 return {batch_id:batchId(docs),owners:1,expected:docs.length,verified:status==='exact'?docs.length:0,recovery_items:docs.map(d=>({key:d.document_key,status,coordinateConflict:false})),daily_review:[],yahoo_review_days:[],daily_proof:[]};
}
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-single-recovery-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
test('single-run recovery holds missing non-daily originals when another append is unreadable, keeps exact observed rows',async t=>{
 const p=await dir(t),a=doc('WRESBAL'),b=doc('WTREGEN');
 await writePrivateBatchArtifacts(p,[a,b],{sqlFor:privateSql,groupSize:1});
 let good=await prepareRunBatchRecovery(p,[readback([a])]);
 assert.equal(good.summary.missingPrepared,1);assert.deepEqual(originalPrivateBatch(good.retry[0].append).docs,[a]);
 await writeFile(join(p,'1-append.sql'),'damaged');
 let bad=await prepareRunBatchRecovery(p,[readback([a])]);
 assert.equal(bad.summary.unknownOriginals,true);assert.equal(bad.summary.held,1);assert.equal(bad.retry.length,0);
 bad=await prepareRunBatchRecovery(p,[readback([a],'exact')]);
 assert.equal(bad.summary.retained,1);assert.equal((await checkRunRecovery(p,[readback([a],'exact')])).status,'unresolved-readback');
});
test('single-run recovery flags a repeated weekly key in distinct original batches even without the competing readback',async t=>{
 const p=await dir(t),a=doc('WRESBAL'),b=doc('WTREGEN'),different={...a,payload:{...a.payload,retrievedAt:'2026-12-31T01:00:00.000Z'}};
 // Construct two independently valid original batches with a repeated key,
 // equivalent to an inconsistent existing index, not a new write path.
 const batches=[];
 for(const [i,d] of [a,different,b].entries()){
  const {append,verify}=privateSql([d]);
  await writeFile(join(p,i+'-append.sql'),append,{mode:0o600});
  await writeFile(join(p,i+'-verify.sql'),verify,{mode:0o600});
  batches.push({index:i,tag:batchId([d]),size:1,appendSha:digest(append),verifySha:digest(verify)});
 }
 await writeFile(join(p,'private-batch-index.json'),JSON.stringify({format:'P15_PRIVATE_BATCH_INDEX_1',documents:3,batches,executed:false,stored:false,formalOutcome:null}),{mode:0o600});
 const r=await prepareRunBatchRecovery(p,[readback([a]),readback([b])]);
 assert.equal(r.summary.crossBatchKeys,1);assert.equal(r.summary.held,1);assert.equal(r.summary.missingPrepared,1);
 assert.deepEqual(originalPrivateBatch(r.retry[0].append).docs,[b]);
});
