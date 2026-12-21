import test from 'node:test';
import assert from 'node:assert/strict';
import {reconcilePrivateLedgerLineage as reconcile} from '../src/analysis/phase2-private-ledger-lineage.mjs';
const row=(id,accountId)=>({id,accountId,date:'2020-01-01',amount:987654.321,currency:'KRW',type:'DEPOSIT',brokerage:{seq:1}});
const candidate={format:'INVESTLAB_BROKERAGE_LEDGER_CANDIDATE_V1',status:'local_only_account_mapping_required',ledger:{accounts:[{id:'localA'},{id:'localB'}],entries:[row('x','localA'),row('y','localB')]}};
const current={accounts:[{id:'liveA'},{id:'liveB'}],entries:[row('x','liveA'),row('y','liveB'),{id:'extra',accountId:'liveA',amount:17}]};
test('exact imported rows permit one-to-one mapping but not performance claim or write',()=>{
 const r=reconcile(candidate,current,{priorTestEntryIds:['extra']});assert.equal(r.candidateLinked,true);assert.equal(r.exactExceptAccount,2);assert.equal(r.mappedAccounts,2);assert.equal(r.unlinkedCurrentEntries,1);assert.equal(r.unlinkedPriorTestId,1);assert.equal(r.actualPerformanceVerified,false);assert.equal(r.originalBrokerStatementsIndependentlyVerified,false);assert.equal(r.writeAllowed,false);assert.ok(!JSON.stringify(r).includes('987654.321'));assert.ok(!JSON.stringify(r).includes('liveA'));
});
test('same ID changed amount is not evidence',()=>{const x=structuredClone(current);x.entries[0].amount=1;const r=reconcile(candidate,x);assert.equal(r.changedCandidateEntries,1);assert.equal(r.candidateLinked,false);});
test('missing source entry blocks complete linkage',()=>{const x=structuredClone(current);x.entries.shift();const r=reconcile(candidate,x);assert.equal(r.missingCandidateEntries,1);assert.equal(r.unlinkedCurrentEntries,1);assert.equal(r.candidateLinked,false);});
test('many-to-one account mapping blocks linkage',()=>{const x=structuredClone(current);x.entries[1].accountId='liveA';const r=reconcile(candidate,x);assert.equal(r.mappingConflict,true);assert.equal(r.candidateLinked,false);});
test('duplicate IDs or unknown account fail closed',()=>{const x=structuredClone(current);x.entries.push(x.entries[0]);assert.throws(()=>reconcile(candidate,x));const y=structuredClone(current);y.entries[0].accountId='unknown';assert.throws(()=>reconcile(candidate,y));});
test('unlinked rows with brokerage metadata are not proven; reject incorrect candidate status',()=>{const x=structuredClone(current);x.entries[2].brokerage={seq:1};const r=reconcile(candidate,x);assert.equal(r.unlinkedBrokerageMetadata,1);assert.equal(r.actualPerformanceVerified,false);assert.throws(()=>reconcile({...candidate,status:'verified'},x));});
