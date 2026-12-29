import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdtemp,rm,readFile,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {preparePriorCandidateRecovery} from '../scripts/phase15-prior-candidate-recovery.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {originalPrivateBatch,prepareRunBatchRecovery} from '../scripts/prepare-phase15-batch-recovery.mjs';
import {readPrivateBatchIndex,readIndexedBatch,writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {DAILY,dailyUrl,identityOf} from '../src/market/phase15-account-daily.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
function doc(day,value=3.52,retrievedAt='2026-12-30T22:31:00.000Z'){
 const feed='hy',{file,id,series,unit}=DAILY[feed],end='2026-12-30',p={format:'P15_DAILY_2',scope:'private-descriptive-only',feed,file,id,series,unit,kind:'관측',asOf:day,value,published:null,state:'observation',end,retrievedAt,receipt:hash(feed),url:dailyUrl(feed,end)};
 return {document_key:'p15obs_'+feed+'_'+day.replaceAll('-','')+'_'+hash(identityOf(p)).slice(0,24),payload:p};
}
const opts=(seen=[])=>({seen:new Set(seen),decode:originalPrivateBatch,sqlFor:privateSql});
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-prior-candidate-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
async function load(p){
 const index=await readPrivateBatchIndex(p),docs=[];
 for(const b of index.batches)docs.push(...originalPrivateBatch((await readIndexedBatch(p,b)).append).docs);
 return {index,docs};
}
test('same-key retransmission reuses original source time, stages missing prior only for exact readback',async t=>{
 const prev=await dir(t),current=await dir(t),old=doc('2026-12-28'),missing=doc('2026-12-29'),fresh=doc('2026-12-30');
 await writePrivateBatchArtifacts(prev,[old,missing],{sqlFor:privateSql});
 const retransmitted=doc('2026-12-28',3.52,'2026-12-30T23:31:00.000Z');
 const {documents,summary}=await preparePriorCandidateRecovery(prev,current,[retransmitted,fresh],opts());
 assert.deepEqual(documents,[fresh]);assert.equal(summary.duplicateCandidates,1);assert.equal(summary.carried,2);
 assert.equal(summary.stored,false);assert.deepEqual((await load(join(current,summary.folder))).docs,[old,missing]);
 assert.equal((await load(prev)).docs[0].payload.retrievedAt,old.payload.retrievedAt);
 assert.doesNotMatch(JSON.stringify(summary),/p15obs_|3\.52|payload/);
});
test('different value at the same coordinate is held in recovery with the older candidate',async t=>{
 const prev=await dir(t),current=await dir(t),old=doc('2026-12-28'),different=doc('2026-12-28',3.61),fresh=doc('2026-12-30');
 await writePrivateBatchArtifacts(prev,[old],{sqlFor:privateSql});
 const x=await preparePriorCandidateRecovery(prev,current,[different,fresh],opts());
 assert.deepEqual(x.documents,[fresh]);assert.equal(x.summary.coordinateReview,1);assert.equal(x.summary.carried,2);
 const p=join(current,x.summary.folder),{index,docs}=await load(p);
 const readback={batch_id:index.batches[0].tag,owners:1,expected:2,verified:0,recovery_items:docs.map(d=>({key:d.document_key,status:'absent',coordinateConflict:false})),daily_review:[],yahoo_review_days:[],daily_proof:[]};
 const recovery=await prepareRunBatchRecovery(p,[readback]);
 assert.equal(recovery.summary.held,2);assert.equal(recovery.retry.length,0);
});
test('carry survives successive runs, but key presence alone is not exact proof',async t=>{
 const prev=await dir(t),current=await dir(t),next=await dir(t),old=doc('2026-12-28'),other=doc('2026-12-29'),fresh=doc('2026-12-30');
 await writePrivateBatchArtifacts(prev,[old,other],{sqlFor:privateSql});
 const first=await preparePriorCandidateRecovery(prev,current,[fresh],opts());
 await writePrivateBatchArtifacts(current,first.documents,{sqlFor:privateSql});
 const second=await preparePriorCandidateRecovery(current,next,[],opts([old.document_key]));
 assert.equal(second.summary.seenKeyReadbackRequired,1);assert.equal(second.summary.stored,false);
 assert.deepEqual((await load(join(next,second.summary.folder))).docs,[fresh,old,other]);
});
test('corrupt previous input is isolated before suppressing any current candidate',async t=>{
 const prev=await dir(t),current=await dir(t),old=doc('2026-12-28');
 await writePrivateBatchArtifacts(prev,[old],{sqlFor:privateSql});
 await writeFile(join(prev,'0-verify.sql'),'invalid');
 const x=await preparePriorCandidateRecovery(prev,current,[old],opts());
 assert.equal(x.summary.status,'prior-review-required');assert.deepEqual(x.documents,[old]);
});
test('preflight describes previous root and carried originals without private keys or mutation',async t=>{
 const {inspectPriorCandidateRecovery}=await import('../scripts/phase15-prior-candidate-recovery.mjs');
 const prev=await dir(t),current=await dir(t),old=doc('2026-12-28'),fresh=doc('2026-12-30');
 await writePrivateBatchArtifacts(prev,[old],{sqlFor:privateSql});
 const first=await preparePriorCandidateRecovery(prev,current,[fresh],opts());
 await writePrivateBatchArtifacts(current,first.documents,{sqlFor:privateSql});
 const pre=await inspectPriorCandidateRecovery(current,opts([fresh.document_key]));
 assert.equal(pre.originalCandidates,2);assert.equal(pre.unseenCandidates,1);assert.equal(pre.seenKeyReadbackRequired,1);
 assert.equal(pre.stored,false);assert.doesNotMatch(JSON.stringify(pre),/p15obs_|payload/);
});
test('key present is retained until explicitly supplied fresh exact readback, then only uncontested originals retire',async t=>{
 const prev=await dir(t),current=await dir(t),next=await dir(t),old=doc('2026-12-28'),missing=doc('2026-12-29'),fresh=doc('2026-12-30');
 const index=await writePrivateBatchArtifacts(prev,[old,missing],{sqlFor:privateSql});
 const checkedAt='2026-12-30T23:31:00.000Z',now=new Date('2026-12-30T23:40:00.000Z');
 const readback={batch_id:index.batches[0].tag,owners:1,expected:2,verified:1,recovery_items:[{key:old.document_key,status:'exact',coordinateConflict:false},{key:missing.document_key,status:'absent',coordinateConflict:false}],daily_review:[],yahoo_review_days:[],daily_proof:[[old.payload.feed,old.payload.asOf,old.payload.url,old.payload.retrievedAt,old.payload.receipt]]};
 const path=join(prev,'readback.json');
 await writeFile(path,JSON.stringify({format:'P15_PRIOR_EXACT_READBACK_1',checkedAt,readbacks:[{readbacks:[readback]}]}),{mode:0o600});
 const result=await preparePriorCandidateRecovery(prev,current,[fresh],{...opts([old.document_key]),readbackPath:path,now});
 assert.equal(result.summary.exactReadbackRetired,1);assert.equal(result.summary.readbackStatus,'readback-validated');assert.equal(result.summary.stored,false);
 assert.deepEqual((await load(join(current,'prior-recovery'))).docs,[missing]);
 const stale=await preparePriorCandidateRecovery(prev,next,[fresh],{...opts([old.document_key]),readbackPath:path,now:new Date('2026-12-31T00:30:00.000Z')});
 assert.equal(stale.summary.exactReadbackRetired,0);assert.equal(stale.summary.readbackStatus,'readback-time-review');
 assert.deepEqual((await load(join(next,'prior-recovery'))).docs,[old,missing]);
});
test('conflicting current coordinate, missing checkpoint key and damaged proof cannot retire prior original',async t=>{
 const prev=await dir(t),current=await dir(t),next=await dir(t),last=await dir(t),old=doc('2026-12-28'),different=doc('2026-12-28',3.61);
 const index=await writePrivateBatchArtifacts(prev,[old],{sqlFor:privateSql});
 const checkedAt='2026-12-30T23:31:00.000Z',now=new Date('2026-12-30T23:40:00.000Z');
 const readback={batch_id:index.batches[0].tag,owners:1,expected:1,verified:1,recovery_items:[{key:old.document_key,status:'exact',coordinateConflict:false}],daily_review:[],yahoo_review_days:[],daily_proof:[[old.payload.feed,old.payload.asOf,old.payload.url,old.payload.retrievedAt,old.payload.receipt]]};
 const path=join(prev,'readback.json'),envelope={format:'P15_PRIOR_EXACT_READBACK_1',checkedAt,readbacks:[readback]};
 await writeFile(path,JSON.stringify(envelope),{mode:0o600});
 const conflict=await preparePriorCandidateRecovery(prev,current,[different],{...opts([old.document_key]),readbackPath:path,now});
 assert.equal(conflict.summary.exactReadbackRetired,0);assert.equal(conflict.summary.coordinateReview,1);
 assert.deepEqual((await load(join(current,'prior-recovery'))).docs,[old,different]);
 const absent=await preparePriorCandidateRecovery(prev,next,[],{...opts(),readbackPath:path,now});
 assert.equal(absent.summary.exactReadbackRetired,0);
 readback.daily_proof=[];
 await writeFile(path,JSON.stringify(envelope),{mode:0o600});
 const bad=await preparePriorCandidateRecovery(prev,last,[],{...opts([old.document_key]),readbackPath:path,now});
 assert.equal(bad.summary.readbackStatus,'readback-invalid-or-unreadable');assert.equal(bad.summary.exactReadbackRetired,0);
});
test('all-run verification keeps normal and recovery query groups separate; explicit timestamp packs exact editor responses',async t=>{
 const {prepareAllRunVerification,packRunReadbacks}=await import('../scripts/prepare-phase15-batch-recovery.mjs');
 const prev=await dir(t),current=await dir(t),old=doc('2026-12-28'),fresh=doc('2026-12-30');
 await writePrivateBatchArtifacts(prev,[old],{sqlFor:privateSql});
 const handoff=await preparePriorCandidateRecovery(prev,current,[fresh],opts());
 await writePrivateBatchArtifacts(current,handoff.documents,{sqlFor:privateSql});
 const groups=await prepareAllRunVerification(current);
 assert.deepEqual(groups.groups.map(g=>g.file),['verify-current-group-0.sql','verify-prior-recovery-group-0.sql']);
 assert.ok(groups.groups.every(g=>!g.sql.includes('insert into')));
 const a=(await readPrivateBatchIndex(current)).batches[0].tag,b=(await readPrivateBatchIndex(join(current,'prior-recovery'))).batches[0].tag;
 const absent=(tag,d)=>({batch_id:tag,owners:1,expected:1,verified:0,recovery_items:[{key:d.document_key,status:'absent',coordinateConflict:false}],daily_review:[],yahoo_review_days:[],daily_proof:[]});
 const checkedAt='2026-12-30T23:31:00.000Z',now=new Date('2026-12-30T23:40:00.000Z');
 const x=absent(a,fresh),y=absent(b,old),envelope=await packRunReadbacks(current,[{readbacks:[x]},{readbacks:[y]}],checkedAt,{now});
 assert.deepEqual(envelope,{format:'P15_PRIOR_EXACT_READBACK_1',checkedAt,readbacks:[x,y]});
 await assert.rejects(packRunReadbacks(current,[x,x],checkedAt,{now}));
 await assert.rejects(packRunReadbacks(current,[x],checkedAt,{now:new Date('2026-12-31T00:31:00.000Z')}));
 await assert.rejects(packRunReadbacks(current,[{...x,owners:0}],checkedAt,{now}));
});
