import test from 'node:test';
import assert from 'node:assert/strict';
import {comparePatternInputs} from '../src/analysis/phase2-pattern-replay.mjs';
const rows=[1,2,3,4].map(n=>({date:'2024-01-0'+n,close:100+n,volume:10}));
const data={asOf:rows[3].date,calendar:'same',source:'same',series:{NDX:{priceBasis:'index_close',status:'ok',rows}}};
const diff=prior=>comparePatternInputs(prior,data,'NDX',rows[2].date);
test('input comparison stops at the previous checkpoint, even if later prices differ',()=>{
 const x=structuredClone(data);x.series.NDX.rows[3].close=80;
 assert.deepEqual(diff(x),{through:rows[2].date,previous:3,current:3,differences:[],firstAvailableVerified:false});
});
test('missing, inserted, and revised observations do not cancel each other',()=>{
 const x=structuredClone(data);
 x.series.NDX.rows[0].date='2023-12-29';
 Object.assign(x.series.NDX.rows[1],{high:120,close:99,volume:0});
 assert.deepEqual(diff(x).differences.map(v=>v.changed),[['removed'],['added'],['high','close','volume']]);
});
test('a different source, newer vintage or missing checkpoint blocks comparison',()=>{
 for(const patch of [{calendar:'other'},{source:'other'},{asOf:'2024-01-05'},{series:{}}])assert.throws(()=>diff({...data,...patch}));
 const x=structuredClone(data);x.series.NDX.rows.splice(2,1);
 assert.throws(()=>diff(x),/기록일/);
});

import {patternReplayCapacity} from '../src/analysis/phase2-pattern-replay.mjs';
test('full tracking archive never suggests a date that cannot be appended',()=>{
 const dates=rows.map(r=>r.date);
 const plan=used=>patternReplayCapacity(rows,dates[0],dates[3],used);
 assert.deepEqual(plan(30),{start:0,end:3,requested:3,remaining:0,lastAllowed:null});
 assert.equal(plan(29).lastAllowed,dates[1]);
 assert.equal(plan(27).lastAllowed,dates[3]);
 assert.equal(plan(0).lastAllowed,dates[3]);
 for(const bad of [-1,31,2.5])assert.throws(()=>plan(bad));
 assert.throws(()=>patternReplayCapacity(rows,dates[0],dates[0],1));
});
