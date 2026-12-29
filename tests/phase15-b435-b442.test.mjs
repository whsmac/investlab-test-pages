import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,readFile,stat,rm} from 'node:fs/promises';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {batchId} from '../scripts/phase15-account-proof.mjs';
import {prepareBatchRecovery,originalPrivateBatch,recoveryVerifySql} from '../scripts/prepare-phase15-batch-recovery.mjs';
import {DAILY,dailyUrl,identityOf} from '../src/market/phase15-account-daily.mjs';
import {accountFeeds} from '../src/market/phase15-account-receipts.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
function doc(day,value=3.52,feed='hy'){
 const {file,id,series,unit}=DAILY[feed],end='2026-12-30',p={format:'P15_DAILY_2',scope:'private-descriptive-only',feed,file,id,series,unit,kind:'관측',asOf:day,value,published:null,state:'observation',end,retrievedAt:'2026-12-30T22:31:00.000Z',receipt:hash(feed),url:dailyUrl(feed,end)};
 return {document_key:'p15obs_'+feed+'_'+day.replaceAll('-','')+'_'+hash(identityOf(p)).slice(0,24),payload:p};
}
const docs=[doc('2026-12-28',21000,'comp'),doc('2026-12-28'),doc('2026-12-29'),doc('2026-12-30')];
function readback(ds,statuses,conflicts=[]){
 const r=ds.map((d,i)=>({key:d.document_key,status:statuses[i],coordinateConflict:conflicts.includes(i)}));
 return {batch_id:batchId(ds),owners:1,expected:ds.length,verified:r.filter(x=>x.status==='exact').length,recovery_items:r,
  daily_review:ds.filter((d,i)=>accountFeeds.includes(d.payload.feed)&&r[i].coordinateConflict).map(d=>d.payload.feed+'@'+d.payload.asOf),
  yahoo_review_days:ds.filter((d,i)=>d.payload.feed==='yvix'&&r[i].coordinateConflict).map(d=>d.payload.asOf),
  daily_proof:ds.filter((d,i)=>accountFeeds.includes(d.payload.feed)&&r[i].status==='exact'&&d.payload.state==='observation').map(({payload:p})=>[p.feed,p.asOf,p.url,p.retrievedAt,p.receipt])};
}
test('partial readback produces SQL for only absent conflict-free documents, original values and retrieval date retained',()=>{
 const pair=privateSql(docs),r=readback(docs,['exact','absent','conflict','absent'],[3]),out=prepareBatchRecovery(pair.append,r);
 assert.deepEqual([out.summary.retained,out.summary.missingPrepared,out.summary.held],[1,1,2]);
 assert.deepEqual(originalPrivateBatch(out.sql.append).docs,[docs[1]]);
 assert.equal(out.summary.finalExactReadbackRequired,true);assert.equal(out.summary.stored,false);assert.equal(out.summary.formalOutcome,null);
 assert.equal(recoveryVerifySql(pair.append),pair.verify);assert.match(pair.verify,/recovery_items/);
 assert.match(pair.verify,/d\.revision=1 and d\.payload=i\.payload then 'exact'/);
});
test('all exact means no retry SQL; competing dates and invalid evidence never advance recovery',()=>{
 const pair=privateSql(docs),all=readback(docs,docs.map(()=> 'exact'));
 assert.equal(prepareBatchRecovery(pair.append,[all]).sql,null);
 for(const mutate of [r=>r.owners=0,r=>r.batch_id='b'.repeat(64),r=>r.verified=0,r=>r.recovery_items.pop(),r=>r.recovery_items[1]=r.recovery_items[0],r=>r.daily_proof.pop(),r=>r.daily_review=['hy@2026-12-30']]){
  const bad=structuredClone(all);mutate(bad);assert.throws(()=>prepareBatchRecovery(pair.append,bad));
 }
 assert.throws(()=>prepareBatchRecovery(pair.append+' select 1;',all));
 const competing=[doc('2026-12-29',3.52),doc('2026-12-29',3.61)];
 const r=prepareBatchRecovery(privateSql(competing).append,readback(competing,['absent','absent']));
 assert.equal(r.sql,null);assert.equal(r.summary.held,2);
});
test('offline private CLI emits no values on stdout and does not modify original files',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-recovery-test-')),a=join(dir,'old-append.sql'),j=join(dir,'verify.json');
 let generated;
 try{
  const pair=privateSql(docs),r=readback(docs,['exact','absent','conflict','absent'],[3]);
  await writeFile(a,pair.append,{mode:0o600});await writeFile(j,JSON.stringify(r),{mode:0o600});
  const exe=promisify(execFile),script=new URL('../scripts/prepare-phase15-batch-recovery.mjs',import.meta.url);
  const {stdout}=await exe(process.execPath,[script.pathname,'--recover',a,j]);
  const out=JSON.parse(stdout);generated=out.dir;
  assert.equal(out.missingPrepared,1);assert.equal(out.stored,false);assert.doesNotMatch(stdout,/document_key|payload|3\.52|p15obs_/);
  assert.equal((await stat(generated)).mode&0o077,0);
  for(const f of ['recovery-plan.json','missing-append.sql','missing-verify.sql'])assert.equal((await stat(join(generated,f))).mode&0o077,0);
  assert.equal(await readFile(a,'utf8'),pair.append);
  assert.deepEqual(originalPrivateBatch(await readFile(join(generated,'missing-append.sql'),'utf8')).docs,[docs[1]]);
 }finally{await rm(dir,{recursive:true,force:true});if(generated)await rm(generated,{recursive:true,force:true});}
});

import {writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {prepareRunBatchRecovery} from '../scripts/prepare-phase15-batch-recovery.mjs';
test('run index prepares only complete missing batches and isolates missing/tampered proof',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-run-recovery-'));
 try{
  const index=await writePrivateBatchArtifacts(dir,docs,{sqlFor:privateSql,groupSize:2});
  assert.equal(index.batches.length,2);assert.equal(index.documents,4);
  const a=readback(docs.slice(0,2),['exact','absent']),b=readback(docs.slice(2),['absent','exact'],[0]);
  let result=await prepareRunBatchRecovery(dir,[b,a]);
  assert.equal(result.summary.retained,2);assert.equal(result.summary.missingPrepared,1);assert.equal(result.summary.held,1);
  assert.equal(result.retry[0].index,0);assert.deepEqual(originalPrivateBatch(result.retry[0].append).docs,[docs[1]]);
  result=await prepareRunBatchRecovery(dir,[a]);
  assert.equal(result.summary.unverified,2);assert.equal(result.summary.missingPrepared,1);
  await writeFile(join(dir,'1-verify.sql'),'corrupt',{mode:0o600});
  result=await prepareRunBatchRecovery(dir,[a,b]);
  assert.equal(result.summary.unverified,2);assert.equal(result.summary.missingPrepared,1);
  await assert.rejects(prepareRunBatchRecovery(dir,[a,a]));
  await assert.rejects(writePrivateBatchArtifacts(dir,docs,{sqlFor:privateSql,groupSize:2}));
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('competing observations across original batches are held even if one readback is missing',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-cross-recovery-'));
 try{
  const ds=[doc('2026-12-29',3.52),doc('2026-12-29',3.61),doc('2026-12-30')];
  await writePrivateBatchArtifacts(dir,ds,{sqlFor:privateSql,groupSize:1});
  const r=await prepareRunBatchRecovery(dir,[readback([ds[0]],['absent']),readback([ds[2]],['absent'])]);
  assert.equal(r.summary.crossBatchCoordinates,1);assert.equal(r.summary.held,1);assert.equal(r.summary.missingPrepared,1);
  assert.deepEqual(originalPrivateBatch(r.retry[0].append).docs,[ds[2]]);
  await writeFile(join(dir,'1-append.sql'),'damaged',{mode:0o600});
  const unknown=await prepareRunBatchRecovery(dir,[readback([ds[0]],['absent']),readback([ds[2]],['absent'])]);
  assert.equal(unknown.summary.unknownCoordinates,true);assert.equal(unknown.summary.held,2);assert.equal(unknown.retry.length,0);
 }finally{await rm(dir,{recursive:true,force:true});}
});

test('previous batch status distinguishes checkpoint keys from exact readback and detects damaged files',async t=>{
 const {writePrivateBatchArtifacts,inspectPreviousPrivateBatches}=await import('../scripts/phase15-private-batch-index.mjs');
 const dir=await mkdtemp(join(tmpdir(),'p15-prior-test-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 await writePrivateBatchArtifacts(dir,docs,{sqlFor:privateSql,groupSize:2});
 const opts={decode:originalPrivateBatch,seen:new Set([docs[0].document_key])};
 const good=await inspectPreviousPrivateBatches(dir,opts);
 assert.equal(good.status,'exact-readback-needed');
 assert.deepEqual([good.valid,good.seenKeys,good.unseenKeys,good.receiptCount],[2,1,3,0]);
 assert.equal(good.stored,false);
 await writeFile(join(dir,'1-verify.sql'),'changed');
 const bad=await inspectPreviousPrivateBatches(dir,opts);
 assert.deepEqual([bad.status,bad.valid,bad.invalid,bad.validDocuments],['partial-local-review',1,1,2]);
 assert.doesNotMatch(JSON.stringify(bad),/p15obs_|payload/);
});

test('grouped readback prepares bounded read-only queries and accepts editor envelopes without weakening proof',async t=>{
 const {prepareRunBatchVerification,normalizeRunReadbacks,checkRunRecovery}=await import('../scripts/prepare-phase15-batch-recovery.mjs');
 const dir=await mkdtemp(join(tmpdir(),'p15-group-verify-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const {writePrivateBatchArtifacts}=await import('../scripts/phase15-private-batch-index.mjs');
 await writePrivateBatchArtifacts(dir,docs,{sqlFor:privateSql,groupSize:2});
 const group=await prepareRunBatchVerification(dir);
 assert.equal(group.groups.length,1);
 assert.equal(group.summary.prepared,2);
 assert.match(group.groups[0].sql,/jsonb_agg\(result order by ordinal\)/);
 assert.match(group.groups[0].sql,/union all/);
 assert.doesNotMatch(group.groups[0].sql,/insert into/);
 assert.equal((await prepareRunBatchVerification(dir,{maxBatches:1})).groups.length,2);
 assert.equal((await prepareRunBatchVerification(dir,{maxBytes:20})).summary.prepared,0);
 const a=readback(docs.slice(0,2),['exact','exact']),b=readback(docs.slice(2),['exact','exact']);
 assert.deepEqual(normalizeRunReadbacks([{readbacks:[a]},{readbacks:[b]}]),[a,b]);
 const ok=await checkRunRecovery(dir,[{readbacks:[a,b]}]);
 assert.equal(ok.status,'all-exact-readback');assert.equal(ok.stored,false);assert.equal(ok.formalOutcome,null);
 const partial=await checkRunRecovery(dir,[{readbacks:[a]}]);
 assert.equal(partial.status,'unresolved-readback');assert.equal(partial.unverified,2);
 await assert.rejects(checkRunRecovery(dir,[{readbacks:[a,a]}]));
 assert.throws(()=>normalizeRunReadbacks([a,{readbacks:[b]}]));
 await writeFile(join(dir,'1-verify.sql'),'corrupt');
 assert.equal((await prepareRunBatchVerification(dir)).summary.prepared,1);
});
