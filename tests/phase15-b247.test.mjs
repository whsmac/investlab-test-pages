import test from 'node:test';import assert from 'node:assert/strict';
import {createLocalFileBatch,LOCAL_BATCH_GROUPS,LOCAL_BATCH_LIMITS} from '../src/market/phase15-local-file-batch.mjs';
const file=(name,data)=>Object.assign(new Blob([data]),{name});
const fixture=()=>{
 const state=new Map(),clears=[];
 const readers=Object.fromEntries(Object.keys(LOCAL_BATCH_GROUPS).map(k=>[k,{
  open:async()=>state.set(k,'ready'),clear:()=>{clears.push(k);state.delete(k);},status:()=>state.get(k)||'idle'
 }]));
 const batch=createLocalFileBatch({readers});return {state,clears,readers,batch};
};
const pair=()=>[file('VIX_History.csv','a'),file('VIXCLS.csv','b')];
test('B247 replacing complete batch with incomplete VIX selection clears old VIX display, not unrelated individual readers',async()=>{
 const {state,clears,batch}=fixture();
 state.set('dow','ready');
 await batch.open(pair());assert.equal(batch.view().openedGroups,1);assert.equal(state.get('vix'),'ready');
 await batch.open([pair()[0]]);assert.equal(batch.view().openedGroups,0);assert.equal(state.has('vix'),false);assert.equal(state.get('dow'),'ready');assert.deepEqual(clears,['vix']);
 assert.equal(batch.view().files.find(f=>f.name==='VIX_History.csv').state,'pair-required');
});
test('B247 invalid replacement and failed reader clear the previous batch display, respecting cancellation',async()=>{
 const {state,clears,readers,batch}=fixture();
 await batch.open(pair());await batch.open([{name:'oversized',size:LOCAL_BATCH_LIMITS.maxFile+1,arrayBuffer:()=>{throw Error('must not read');}}]);
 assert.equal(batch.view().status,'error');assert.equal(state.has('vix'),false);
 readers.vix.open=async()=>{state.set('vix','error');};
 await batch.open(pair());assert.equal(batch.view().openedGroups,0);
 await batch.open([pair()[1]]);assert.equal(state.has('vix'),false);assert.deepEqual(clears,['vix','vix']);
 batch.clear();assert.equal(batch.view().status,'idle');assert.equal(state.size,0);
});
