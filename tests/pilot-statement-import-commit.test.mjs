import test from 'node:test';
import assert from 'node:assert/strict';
import {headers,normalizeStatementCsv} from '../src/ledger/pilot-statement-import-preview.mjs';
import {planStatementAppend,buildStatementAppend,commitStatementAppend,stableStatementLedger} from '../src/ledger/pilot-statement-import-commit.mjs';
const db={version:1,accounts:[{id:'a',name:'Demo A'},{id:'b',name:'Demo B'}],entries:[{id:'cash',accountId:'a',date:'2026-01-01',type:'DEPOSIT',currency:'USD',amount:100,created:1},{id:'other',accountId:'b',date:'2026-01-01',type:'DEPOSIT',currency:'USD',amount:50,created:2}]};
const sample=['2026-01-02','BUY','XYZ','2','12.50','USD','','','','0.10','25.10','2','74.90','','1','1','synthetic'];
const rows=normalizeStatementCsv(headers.join(',')+'\n'+sample.join(','),'a');
const snapshot=stableStatementLedger(db),revision='2026-01-01T00:00:00.000Z';
function fixture(overrides={}){
 let writes=0,remote={payload:db,updated_at:revision},nextId=0;
 const args={db,rows,accountId:'a',reviewedSnapshot:snapshot,revision,newId:()=> 'new-'+(++nextId),assertCurrent:async()=>{},read:async()=>remote,conditionalWrite:async(payload,expected)=>{writes++;if(remote.updated_at!==expected)return [];remote={payload,updated_at:'2026-01-02T00:00:00.000Z'};return [{updated_at:remote.updated_at}];},...overrides};
 return {args,writes:()=>writes,remote:()=>remote};
}
test('before/after preview and immutable append',()=>{const p=planStatementAppend(db,rows,'a');assert.ok(p.ready);assert.equal(p.before.cash.USD,100);assert.equal(p.after.cash.USD,74.9);assert.equal(p.after.holdings[0].qty,2);const n=buildStatementAppend(db,rows,'a',snapshot,()=> 'new');assert.deepEqual(n.payload.entries.slice(0,2),db.entries);assert.equal(n.payload.entries[2].id,'new');assert.equal(stableStatementLedger(db),snapshot);});
test('reject stale preview and duplicate generated id',()=>{assert.throws(()=>buildStatementAppend(db,rows,'a','stale',()=> 'new'),/변경/);assert.throws(()=>buildStatementAppend(db,rows,'a',snapshot,()=> 'cash'),/ID/);});
test('one conditional write and duplicate replay blocked',async()=>{const f=fixture();const result=await commitStatementAppend(f.args);assert.equal(result.added,1);assert.equal(f.writes(),1);await assert.rejects(commitStatementAppend(f.args),/변경/);assert.equal(f.writes(),1);});
test('remote conflict stops before any write',async()=>{const f=fixture({read:async()=>({payload:db,updated_at:'other'})});await assert.rejects(commitStatementAppend(f.args),/변경/);assert.equal(f.writes(),0);});
test('changed identity stops before write',async()=>{let calls=0;const f=fixture({assertCurrent:async()=>{if(++calls===2)throw Error('account changed');}});await assert.rejects(commitStatementAppend(f.args),/account changed/);assert.equal(f.writes(),0);});
test('empty write result is not success',async()=>{let attempts=0;const f=fixture({conditionalWrite:async()=>{attempts++;return [];}});await assert.rejects(commitStatementAppend(f.args),/재등록 전/);assert.equal(attempts,1);});
test('write network failure is not retried',async()=>{let attempts=0;const f=fixture({conditionalWrite:async()=>{attempts++;throw Error('network');}});await assert.rejects(commitStatementAppend(f.args),/network/);assert.equal(attempts,1);});
test('requires synced server revision and correct target account',async()=>{const f=fixture({revision:null});await assert.rejects(commitStatementAppend(f.args),/동기화/);assert.equal(f.writes(),0);assert.throws(()=>buildStatementAppend(db,rows,'b',snapshot,()=> 'new'),/검증/);});
