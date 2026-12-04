import test from 'node:test';
import assert from 'node:assert/strict';
import {previewStatementAppend,confirmStatementAppend} from '../src/ledger/pilot-statement-append.mjs';
import {saveConfirmedStatement} from '../src/sync/pilot-statement-confirm-save.mjs';
const a='fixture-a',b='fixture-b';
const entry=(id,date,amount,post,ref='1')=>({id,accountId:a,date,created:Number(ref),type:'LINK_IN',currency:'USD',amount,brokerage:{format:'STATEMENT_V1',broker:'samsung',reference:ref,page:1,seq:Number(ref),postCash:{USD:post}}});
const old=entry('legacy','2025-01-03',100,100);delete old.brokerage.reference;delete old.brokerage.broker;old.brokerage.seq=55;old.created=55;
const same=entry('new-id','2025-01-03',100,100),next=entry('next','2025-02-03',20,120);
const ledger=()=>({version:1,accounts:[{id:a,name:'A'},{id:b,name:'B'}],entries:[structuredClone(old),{id:'other',accountId:b,date:'2025-01-03',type:'DEPOSIT',currency:'USD',amount:7}],watchlist:[]});
const req=entries=>({accountId:a,entries});
test('legacy unique source proof match, changed page accepted, new month appended, other account untouched',()=>{
 const db=ledger(),r=req([{...same,brokerage:{...same.brokerage,page:3}},next]);const p=previewStatementAppend(db,r);
 assert.equal(p.addedCount,1);assert.equal(p.duplicateCount,1);assert.deepEqual(p.legacyMatches,[{incomingId:'new-id',existingId:'legacy'}]);assert.deepEqual(p.candidate.entries.slice(0,2),db.entries);assert.equal(db.entries.length,2);
 assert.deepEqual(confirmStatementAppend(db,r,p),p.candidate);
 const repeated=previewStatementAppend(p.candidate,r);assert.equal(repeated.addedCount,0);assert.equal(repeated.duplicateCount,2);
});
test('unmatched source, changed proof, manual record, skipped old record block',()=>{
 const db=ledger();assert.throws(()=>previewStatementAppend(db,req([{...same,amount:99},next])),/겹칩/);
 const manual=ledger();manual.entries[0]={id:'manual',accountId:a,date:'2025-01-03',created:1,type:'DEPOSIT',currency:'USD',amount:100};
 assert.throws(()=>previewStatementAppend(manual,req([same,next])),/겹칩/);
 const skipped=ledger();skipped.entries.push(entry('skipped','2025-01-04',5,105));assert.throws(()=>previewStatementAppend(skipped,req([same,{...next,brokerage:{...next.brokerage,postCash:{USD:125}}}])),/누락/);
 assert.throws(()=>previewStatementAppend(db,req([same,{...same,id:'another',brokerage:{...same.brokerage,reference:'2',seq:2},created:2}])),/중복 후보/);
});
test('same ID with changed page only is duplicate but amount change conflicts',()=>{
 const db=ledger();db.entries[0]=same;const p=previewStatementAppend(db,req([{...same,brokerage:{...same.brokerage,page:9}}]));assert.equal(p.duplicateCount,1);
 assert.throws(()=>previewStatementAppend(db,req([{...same,amount:99}])),/내용/);
});
function mock(db,{remote=db,revision='2025-02-04T00:00:00.000Z',user='owner',race=false}={}){
 let writes=0;const client={auth:{getUser:async()=>({data:{user:{id:user}}})},from:table=>{assert.equal(table,'investlab_pilot_ledger_documents');return {select:()=>({eq:(k,v)=>({maybeSingle:async()=>{assert.equal(k,'user_id');assert.equal(v,'owner');return {data:remote?{payload:remote,updated_at:revision}:null};}})}),update:row=>({eq:(k,v)=>({eq:(k2,v2)=>({select:async()=>{assert.equal(k,'user_id');assert.equal(v,'owner');assert.equal(k2,'updated_at');assert.equal(v2,revision);writes++;return {data:race?[]:[{updated_at:row.updated_at}]};}})})})};}};return {client,writes:()=>writes};
}
test('explicit authenticated compare-and-swap save, no local mutation',async()=>{const db=ledger(),request=req([same,next]),preview=previewStatementAppend(db,request),m=mock(db);const r=await saveConfirmedStatement({client:m.client,owner:'owner',baselineRevision:'2025-02-04T00:00:00.000Z',ledger:db,request,preview,confirmed:true,stillCurrent:()=>true});assert.equal(r.addedCount,1);assert.equal(m.writes(),1);assert.equal(db.entries.length,2);assert.equal(r.payload.entries.length,3);});
test('changed or missing server, auth, no confirmation, stale review and CAS race fail closed',async()=>{const db=ledger(),request=req([same,next]),preview=previewStatementAppend(db,request),base={owner:'owner',baselineRevision:'2025-02-04T00:00:00.000Z',ledger:db,request,preview,confirmed:true,stillCurrent:()=>true};for(const [cfg,over] of [[{remote:null},{}],[{remote:{...db,watchlist:['AAA']}},{}],[{revision:'2025-02-05T00:00:00.000Z'},{}],[{user:'other'},{}],[{},{confirmed:false}],[{},{stillCurrent:()=>false}],[{},{ledger:{...db,watchlist:['AAA']}}]]){const m=mock(db,cfg);await assert.rejects(()=>saveConfirmedStatement({...base,...over,client:m.client}));assert.equal(m.writes(),0);}const m=mock(db,{race:true});await assert.rejects(()=>saveConfirmedStatement({...base,client:m.client}),/재조회/);assert.equal(m.writes(),1);});
