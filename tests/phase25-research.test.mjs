import test from 'node:test';
import assert from 'node:assert/strict';
import {research} from '../src/phase25/09.mjs';
test('09 limits calendar windows, keeps completed outcomes and base 100',()=>{
 const rows=Array.from({length:1250},(_,i)=>({date:new Date(86400000*i).toISOString().slice(0,10),close:100+i/100}));
 assert.throws(()=>research(rows,4));
 for(const n of [1,2,3]){
  const cases=research(rows,n);
  assert.ok(cases.length);
  for(const m of cases){
   assert.equal(m.historyPathPct.at(-1),0);
   assert.ok(m.outcomeEnd<rows.at(-m.historyPathPct.length).date);
  }
 }
});
