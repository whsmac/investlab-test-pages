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
test('all-run recovery never prepares competing current/recovery coordinates, even with both absent',async t=>{
 const {mkdir}=await import('node:fs/promises');
 const {prepareAllRunRecovery,checkAllRunRecovery}=await import('../scripts/prepare-phase15-batch-recovery.mjs');
 const p=await dir(t),q=join(p,'prior-recovery');await mkdir(q,{mode:0o700});
 const first=doc('2026-12-28'),second=doc('2026-12-28',3.61),fresh=doc('2026-12-29');
 const a=await writePrivateBatchArtifacts(p,[first,fresh],{sqlFor:privateSql}),b=await writePrivateBatchArtifacts(q,[second],{sqlFor:privateSql});
 const absent=(tag,docs)=>({batch_id:tag,owners:1,expected:docs.length,verified:0,recovery_items:docs.map(d=>({key:d.document_key,status:'absent',coordinateConflict:false})),daily_review:[],yahoo_review_days:[],daily_proof:[]});
 const x=absent(a.batches[0].tag,[first,fresh]),y=absent(b.batches[0].tag,[second]);
 const plan=await prepareAllRunRecovery(p,[x,y]);
 assert.equal(plan.summary.crossBatchCoordinates,1);assert.equal(plan.summary.held,2);assert.equal(plan.summary.missingPrepared,1);
 assert.deepEqual(originalPrivateBatch(plan.retry[0].append).docs,[fresh]);assert.equal(plan.retry[0].lane,'current');
 assert.equal((await checkAllRunRecovery(p,[x,y])).status,'unresolved-readback');
 // A missing readback does not hide a competing original.
 assert.equal((await prepareAllRunRecovery(p,[x])).summary.held,1);
 // A damaged other lane forbids even otherwise unique missing-only recovery.
 await writeFile(join(q,'0-verify.sql'),'bad');
 const bad=await prepareAllRunRecovery(p,[x,y]);assert.equal(bad.summary.unknownOriginals,true);assert.equal(bad.retry.length,0);
});
test('same original batch in both lanes is verified and recovered once; all-exact readback is not a formal receipt',async t=>{
 const {mkdir}=await import('node:fs/promises');
 const {prepareAllRunRecovery,checkAllRunRecovery,prepareAllRunVerification}=await import('../scripts/prepare-phase15-batch-recovery.mjs');
 const p=await dir(t),q=join(p,'prior-recovery');await mkdir(q,{mode:0o700});
 const d=doc('2026-12-28'),a=await writePrivateBatchArtifacts(p,[d],{sqlFor:privateSql});
 await writePrivateBatchArtifacts(q,[d],{sqlFor:privateSql});
 const v={batch_id:a.batches[0].tag,owners:1,expected:1,verified:1,recovery_items:[{key:d.document_key,status:'exact',coordinateConflict:false}],daily_review:[],yahoo_review_days:[],daily_proof:[[d.payload.feed,d.payload.asOf,d.payload.url,d.payload.retrievedAt,d.payload.receipt]]};
 assert.equal((await prepareAllRunVerification(p)).groups.length,1);
 const result=await checkAllRunRecovery(p,[{readbacks:[v]}]);assert.equal(result.expected,1);assert.equal(result.status,'all-exact-readback');assert.equal(result.stored,false);assert.equal(result.formalOutcome,null);
 await assert.rejects(prepareAllRunRecovery(p,[v,v]));
});
test('registered completed runs survive a retained pointer and roll into the next recovery without duplicate fetch',async t=>{
 const {beginReviewStateStore,inspectPreviousRunSelection}=await import('../scripts/phase15-review-state-store.mjs');
 const {readRunJournal}=await import('../scripts/phase15-private-run-journal.mjs');
 const state=await dir(t),now=new Date('2026-12-30T23:40:00.000Z'),at='2026-12-30T23:31:00.000Z';
 const old=doc('2026-12-28'),other=doc('2026-12-29'),fresh=doc('2026-12-30');let first,second;
 const a=await beginReviewStateStore(state,{now});
 try{first=await a.makeRunDir();await writePrivateBatchArtifacts(first,[old],{sqlFor:privateSql});await a.publishRun(first,{completedAt:at,priorStatus:'not-configured'});}finally{await a.release();}
 const b=await beginReviewStateStore(state,{now});
 try{
  second=await b.makeRunDir();await writePrivateBatchArtifacts(second,[other],{sqlFor:privateSql});
  assert.equal((await b.publishRun(second,{completedAt:at,priorStatus:'prior-review-required'})).journalStatus,'journal-pending');
 }finally{await b.release();}
 const before=await inspectPreviousRunSelection(state,{now});assert.equal(before.dir,first);assert.deepEqual(before.recoveryDirs,[first,second]);
 const c=await beginReviewStateStore(state,{now});
 try{
  const third=await c.makeRunDir(),prepared=await preparePriorCandidateRecovery(c.previousRecoveryDirs,third,[fresh,other],opts());
  assert.deepEqual(prepared.documents,[fresh]);assert.equal(prepared.summary.carried,2);assert.equal(prepared.summary.duplicateCandidates,1);
  await writePrivateBatchArtifacts(third,prepared.documents,{sqlFor:privateSql});
  assert.deepEqual((await load(join(third,'prior-recovery'))).docs,[old,other]);
  assert.equal((await c.publishRun(third,{completedAt:at,priorStatus:prepared.summary.status})).journalStatus,'journal-cleared');
  assert.equal((await inspectPreviousRunSelection(state,{now})).dir,third);
  assert.deepEqual((await readRunJournal(state)).names,[]);
 }finally{await c.release();}
});
test('interrupted unsealed run is registered before writes; damaged journal is never replaced',async t=>{
 const {beginReviewStateStore,inspectPreviousRunSelection}=await import('../scripts/phase15-review-state-store.mjs');
 const {RUN_JOURNAL_FILE}=await import('../scripts/phase15-private-run-journal.mjs');
 const state=await dir(t),now=new Date('2026-12-30T23:40:00.000Z');
 const a=await beginReviewStateStore(state,{now});const interrupted=await a.makeRunDir();await a.release();
 const b=await beginReviewStateStore(state,{now});
 try{
  assert.deepEqual(b.previousRecoveryDirs,[interrupted]);
  const next=await b.makeRunDir(),result=await preparePriorCandidateRecovery(b.previousRecoveryDirs,next,[],opts());
  assert.equal(result.summary.status,'prior-index-or-file-missing');
  await writePrivateBatchArtifacts(next,[],{sqlFor:privateSql});
  assert.equal((await b.publishRun(next,{completedAt:'2026-12-30T23:31:00.000Z',priorStatus:result.summary.status})).pendingRunCount,2);
 }finally{await b.release();}
 const file=join(state,RUN_JOURNAL_FILE);
 await writeFile(file,'broken');
 assert.equal((await inspectPreviousRunSelection(state,{now})).journalStatus,'journal-invalid-or-unreadable');
 await assert.rejects(beginReviewStateStore(state,{now}));assert.equal(await readFile(file,'utf8'),'broken');
});
test('multi-run preflight isolates missing and damaged registrations without exposing private locations',async t=>{
 const {beginReviewStateStore}=await import('../scripts/phase15-review-state-store.mjs');
 const {inspectCollectorInputs}=await import('../scripts/phase15-collector-preflight.mjs');
 const {parseReuse,seenEnvelope}=await import('../scripts/phase15-account-collect.mjs');
 const state=await dir(t),now=new Date('2026-12-30T23:40:00.000Z');
 for(const mode of ['ready','missing','damaged']){
  const store=await beginReviewStateStore(state,{now});
  try{
   const run=await store.makeRunDir();
   if(mode!=='missing')await writePrivateBatchArtifacts(run,[doc('2026-12-28')],{sqlFor:privateSql});
   if(mode==='damaged')await writeFile(join(run,'0-verify.sql'),'bad');
  }finally{await store.release();}
 }
 const p=await inspectCollectorInputs({PHASE15_REVIEW_STATE_DIR:state},{now,checkSeen:seenEnvelope,checkReuse:parseReuse,decodeBatch:originalPrivateBatch});
 assert.deepEqual(p.inputs.priorRunHealth,{status:'run-review-required',runs:3,ready:1,missing:1,invalid:1,uninspected:0,executed:false,stored:false});
 assert.equal(p.inputs.previousRun.pendingRunCount,3);assert.doesNotMatch(JSON.stringify(p),/il-daily-|p15-prior-candidate-|p15obs_/);
});
test('individually valid registered runs report cross-run exact-original conflicts, not false readiness',async t=>{
 const {inspectPriorRunHealth,inspectPriorCandidateRecovery}=await import('../scripts/phase15-prior-candidate-recovery.mjs');
 const a=await dir(t),b=await dir(t),c=await dir(t),old=doc('2026-12-28'),changed=doc('2026-12-28',3.52,'2026-12-30T23:31:00.000Z');
 const first=await writePrivateBatchArtifacts(a,[old],{sqlFor:privateSql}),second=await writePrivateBatchArtifacts(b,[changed],{sqlFor:privateSql});
 await writePrivateBatchArtifacts(c,[old],{sqlFor:privateSql});
 assert.equal(old.document_key,changed.document_key);
 assert.equal((await inspectPriorRunHealth([a,c],opts())).status,'local-originals-ready');
 assert.equal((await inspectPriorCandidateRecovery([a,b,c],opts())).status,'prior-review-required');
 const health=await inspectPriorRunHealth([a,b,c],opts());
 assert.equal(health.ready,3);assert.equal(health.status,'run-review-required');
 assert.equal(health.crossRunDocumentConflicts,1);
 assert.equal(health.crossRunBatchConflicts,Number(first.batches[0].tag===second.batches[0].tag));
 assert.equal(health.stored,false);assert.doesNotMatch(JSON.stringify(health),/p15obs_|payload|3\.52|p15-prior-candidate-/);
 assert.deepEqual((await load(a)).docs,[old]);assert.deepEqual((await load(b)).docs,[changed]);
});
test('preflight exposes combined conflict for pending registered runs despite two valid individual indexes',async t=>{
 const {beginReviewStateStore}=await import('../scripts/phase15-review-state-store.mjs');
 const {inspectCollectorInputs}=await import('../scripts/phase15-collector-preflight.mjs');
 const {parseReuse,seenEnvelope}=await import('../scripts/phase15-account-collect.mjs');
 const state=await dir(t),now=new Date('2026-12-30T23:40:00.000Z');
 for(const retrievedAt of ['2026-12-30T22:31:00.000Z','2026-12-30T23:31:00.000Z']){
  const store=await beginReviewStateStore(state,{now});
  try{const run=await store.makeRunDir();await writePrivateBatchArtifacts(run,[doc('2026-12-28',3.52,retrievedAt)],{sqlFor:privateSql});}
  finally{await store.release();}
 }
 const p=await inspectCollectorInputs({PHASE15_REVIEW_STATE_DIR:state},{now,checkSeen:seenEnvelope,checkReuse:parseReuse,decodeBatch:originalPrivateBatch});
 assert.equal(p.inputs.priorRecovery.status,'prior-review-required');
 assert.equal(p.inputs.priorRunHealth.status,'run-review-required');
 assert.equal(p.inputs.priorRunHealth.ready,2);
 assert.equal(p.inputs.priorRunHealth.crossRunDocumentConflicts,1);
 assert.equal(p.stored,false);assert.equal(p.formalResult,null);
});
