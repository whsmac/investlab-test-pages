// No provider access, database or scheduler. All observations and results synthetic.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {automaticHistory} from '../src/market/phase15-automatic-history.mjs';
import {LOCAL_HISTORY_SPECS} from '../src/market/phase15-local-history-compare.mjs';
import {dailyUrl,identityOf,DAILY} from '../src/market/phase15-account-daily.mjs';
import {validAccountReceipt,accountFeeds} from '../src/market/phase15-account-receipts.mjs';
import {dailyReviewWorklist,prepareDailyRun} from '../src/market/phase15-daily-review.mjs';
import {auditScheduledReview} from '../src/market/phase15-scheduled-audit.mjs';
import {collect,privateSql} from '../scripts/phase15-account-collect.mjs';
import {dailyPlan,confirmDaily} from '../scripts/phase15-account-proof.mjs';
const first='2026-12-29',last='2026-12-30',now=new Date(last+'T22:31:00Z');
const clock={checkedOn:'2026-12-31',completedAt:last+'T22:34:00.000Z'};
const sha=s=>createHash('sha256').update(s).digest('hex');
const request=async(seen=[],v=3.51)=>collect({now,feeds:['hy'],seen,load:async(k,d)=>({
 url:dailyUrl(k,d),retrievedAt:now.toISOString(),
 body:Buffer.from('observation_date,BAMLH0A0HYM2\n2026-12-24,3.53\n'+first+','+v+'\n'+last+',3.52\n')
})});
const db=docs=>({auth:{getUser:async()=>({data:{user:{id:'a'}}})},from:()=>({
 select(){return this},eq(){return this},like(){return this},order(){return this},
 range(){return {count:docs.length,data:docs.map(d=>({...d,user_id:'a',module:'research_reference',revision:1}))}}
})});
const readback=plan=>plan.batches.map(({tag,size,items})=>({
 append:{batch_id:tag,owners:1,added:size},
 verify:{batch_id:tag,owners:1,expected:size,verified:size,daily_review:[],
  daily_proof:items.map(r=>[r.feed,r.last,r.url,r.collectedAt,r.receipt])}
}));
function ledger(r,manifest){
 const items=dailyReviewWorklist().map(({id})=>({id,outcome:'not-due',observedOn:null,sourceUrl:'https://example.org',receiptKey:null}));
 Object.assign(items.find(e=>e.id===r.id),{outcome:'new-observation',observedOn:r.last,sourceUrl:r.url,receiptKey:r.key});
 return prepareDailyRun({...clock,items},{manifest});
}
test('two missed dates restore with the original metadata, no repeated daily evidence or private values',async()=>{
 const {documents}=await request();
 assert.equal(documents.length,2);
 const plan=dailyPlan(documents,[]),[batch]=plan.batches;
 const {append,verify}=privateSql(documents);
 for(const sql of [append,verify])assert.ok(sql.includes(batch.tag));
 assert.match(verify,/daily_proof/);assert.match(verify,/daily_review/);
 const {receipts,review,issues}=confirmDaily(plan,readback(plan),clock);
 assert.deepEqual([review,issues],[[],[]]);
 assert.deepEqual(receipts.map(r=>r.last),[last,first]);
 assert.ok(receipts.every(validAccountReceipt));
 assert.doesNotMatch(JSON.stringify(receipts),/p15obs_|user_id|document_key|payload|value|3\.51/);
 const restored=await readReleases(db(documents),()=>true,{now:+now,only:['p15obs']});
 const a=automaticHistory(null,restored,LOCAL_HISTORY_SPECS,last,+now);
 assert.deepEqual(a.chunks.find(c=>c.feed==='hy').rows.map(r=>r.date),[first,last]);
 assert.deepEqual((await request(documents)).documents,[]);
 assert.deepEqual(dailyPlan(documents,documents).batches,[]);
});
test('one item can have multiple receipt documents in the same evidence window, no scheduler contact',async()=>{
 const plan=dailyPlan((await request()).documents,[]);
 const {receipts}=confirmDaily(plan,readback(plan),clock);
 const log=[ledger(receipts[0],receipts)];
 assert.equal(log[0].items.length,47);
 const scheduled=last+'T22:30:00Z',head='b'.repeat(40);
 const input={expectedScheduledFor:scheduled,knownAt:last+'T22:45:00Z',reportedLedgerCompletedAt:clock.completedAt,
  checkedHead:head,reportedHead:head,run:{scheduled_for:scheduled,started_at:scheduled,recorded_status:'completed',completed_at:last+'T22:40:00Z'}};
 const a=auditScheduledReview(input,{log,curated:receipts});
 assert.equal(a.ledger.matchedClaimedItems,1);assert.equal(a.ledger.receiptDocumentsInWindow,2);
 assert.equal(a.ledger.receiptItemsInWindow,1);
 // Later tracker-alternative review deliberately prevents full metadata acceptance.
 assert.equal(a.evidenceStatus,'attention');assert.deepEqual(a.auditIssues,['tracker-alternative-definition-review']);
 const later={...input,run:{...input.run,started_at:last+'T22:32:00Z'}};
 assert.equal(auditScheduledReview(later,{log,curated:receipts}).evidenceStatus,'attention');
});
test('mismatched or missing proof isolates the affected batch, including swapped checks with equal counts',async()=>{
 const plan=dailyPlan((await request()).documents,[],1);
 for(const mutate of [a=>a.shift(),a=>a.push(a[0]),a=>a[0].append.added=0,a=>a[0].verify.verified=0,
  a=>a[0].verify.owners=0,a=>a[0].verify.daily_proof[0][4]='b'.repeat(64),a=>a[0].verify.daily_review=['hy@'+last],
  a=>delete a[0].verify.daily_review]){
  const rows=readback(plan);mutate(rows);
  const x=confirmDaily(plan,rows,clock);
  assert.deepEqual(x.receipts.map(r=>r.last),[last]);assert.equal(x.issues.length,1);
 }
 for(const completedAt of [last+'T22:35:00',last+'T24:00:00Z','2026-12-31'])
  assert.throws(()=>confirmDaily(plan,readback(plan),{...clock,completedAt}),/daily-receipt/);
 const [a,b]=readback(plan);
 assert.deepEqual(confirmDaily(plan,[{append:a.append,verify:b.verify},{append:b.append,verify:a.verify}],clock).receipts,[]);
 assert.equal(confirmDaily(plan,[b,a],{...clock,completedAt:last+'T22:30:30Z'}).receipts.length,0);
});
test('previously known, cross-batch and concurrent corrections never become a new success',async()=>{
 const {documents}=await request(),changed=(await request(documents,3.61)).documents;
 assert.equal(changed.length,1);
 const both=dailyPlan([...documents,...changed],[],1);
 const key='hy@'+first;
 assert.deepEqual(both.review,[key]);assert.deepEqual(dailyPlan(changed,documents).review,[key]);
 const plan=dailyPlan(documents,[]),results=readback(plan);
 results[0].verify.daily_review=[key];
 assert.deepEqual(confirmDaily(plan,results,clock).receipts.map(r=>r.last),[last]);
 const rows=await readReleases(db([...documents,...changed]),()=>true,{now:+now,only:['p15obs']});
 assert.deepEqual([...automaticHistory(null,rows,LOCAL_HISTORY_SPECS,last,+now).heldFor(null,'hy')],[first]);
});
test('ten independent routes preserve symbols, date windows and same-indicator source boundaries',()=>{
 const docs=accountFeeds.map(feed=>{
  const {file,id,series,unit}=DAILY[feed];
  const p={format:'P15_DAILY_2',scope:'private-descriptive-only',feed,file,id,series,unit,kind:'관측',
   asOf:first,value:31,published:null,state:'observation',end:last,retrievedAt:now.toISOString(),receipt:sha(feed),url:dailyUrl(feed,last)};
  return {payload:p,document_key:'p15obs_'+feed+'_20261229_'+sha(identityOf(p)).slice(0,24)};
 });
 const plan=dailyPlan(docs,[]);
 const {receipts}=confirmDaily(plan,readback(plan),clock);
 assert.equal(receipts.length,10);assert.equal(new Set(receipts.map(r=>r.id)).size,7);
 assert.equal(receipts.filter(r=>r.id==='nasdaq').length,3);
 for(const r of receipts){
  assert.equal(ledger(r,receipts).items.length,47);
  for(const patch of [{url:'https://example.org/'},{id:'vix'},{value:1},{feed:'yvix'},{last:'2026-12-24'},{kind:'추정'}]){
   const bad={...r,...patch};assert.equal(validAccountReceipt(bad),false);
   assert.throws(()=>ledger(bad,[bad]));
  }
 }
});

import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
import {scheduledSourceGate,guardedLoader} from '../scripts/phase15-source-gate.mjs';
const windowStart=last+'T22:30:00.000Z';
const saved=(via,price=3.51)=>{
 const body=Buffer.from('observation_date,BAMLH0A0HYM2\n2026-12-24,3.53\n'+first+','+price+'\n'+last+',3.52\n');
 return {url:dailyUrl('hy',last),via,retrievedAt:last+'T22:30:02.000Z',status:200,free:true,sha256:sha(body),bodyBase64:body.toString('base64')};
};
const bundle=responses=>({schemaVersion:1,windowStart,responses});
const noRequest=async()=>{throw Error('unexpected-network')};
test('same raw operating, tracker or phase-one response is read once without a second fetch or storage',async()=>{
 for(const via of ['phase1','operating','tracker','public']){
  const row=saved(via),shared=sharedResponseLoader(bundle([row,{...row,retrievedAt:now.toISOString()}]),noRequest,now);
  const read=guardedLoader(scheduledSourceGate(undefined,{mode:'tracker',now}),shared.load);
  const run=seen=>collect({now,seen,feeds:['hy'],load:(k,d)=>read(dailyUrl(k,d),2000000)});
  const {documents}=await run([]);
  assert.equal(documents.length,2);
  assert.ok(documents.every(d=>d.payload.retrievedAt===row.retrievedAt&&d.payload.receipt===row.sha256));
  assert.equal((await run(documents)).documents.length,0);
  assert.deepEqual(shared.report().reused,{[via]:1});
  assert.ok(!JSON.stringify(shared.report()).includes('https:'));
  assert.equal((await collect({now,feeds:['hy'],reuse:['hy'],load:noRequest})).audit[0].status,'phase1-reuse');
 }
});
test('a conflict is isolated, query symbols are distinct, stale or paid bodies do not enter the parser',async()=>{
 const row=saved('tracker'),{url}=row;
 const fallback=async url=>({url,body:Buffer.from('public')});
 for(const other of [saved('operating',4),{...row,sha256:'a'.repeat(64)}]){
  const shared=sharedResponseLoader(bundle([row,other]),fallback,now);
  await assert.rejects(shared.load(url,2000000),/shared-response-review/);
  assert.equal((await shared.load(dailyUrl('sox',last),2000000)).body.toString(),'public');
 }
 for(const patch of [{retrievedAt:first+'T22:30:01.000Z'},{free:false},{retrievedAt:clock.completedAt},{status:403}]){
  const shared=sharedResponseLoader(bundle([{...row,...patch}]),fallback,now);
  assert.equal((await shared.load(url,2000000)).body.toString(),'public');
  assert.equal(shared.report().ignored,1);
 }
 const shared=sharedResponseLoader(bundle([row]),fallback,now);
 await assert.rejects(shared.load(url,1),/shared-response-size/);
 const gate=scheduledSourceGate({schemaVersion:1,runDay:clock.checkedOn,rules:[]},{now,mode:'tracker'});
 await assert.rejects(guardedLoader(gate,shared.load)(url,2000000));
 assert.deepEqual(shared.report().reused,{});
});
