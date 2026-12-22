import test from 'node:test';
import assert from 'node:assert/strict';
import {pairedStats,replayBlocks} from '../scripts/phase2-advanced-paired-replay.mjs';
const rows=Array.from({length:1000},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:[100,104,105,99,97][i%5]}));
const run=(input=rows,end=rows.at(-1).date)=>replayBlocks({rows:input,priceBasis:'index_close'},{start:rows[800].date,end});
test('fixed blocks never share outcome dates and partial final block does not enter',()=>{
 const r=run();
 assert.equal(r.pairs.length,5);
 assert.equal(r.pairs[0].date,rows[819].date);
 assert.equal(r.pairs[0].end,rows[839].date);
 assert.ok(r.pairs.every((x,i)=>!i||x.start>r.pairs[i-1].end));
 assert.deepEqual(run(rows,rows[998].date).pairs,r.pairs.slice(0,4));
});
test('editing the held-out terminal changes actual only for that query',()=>{
 const a=run().pairs[0],b=run(rows.map((x,i)=>i===839?{...x,close:200}:x)).pairs[0];
 assert.notEqual(a.actual,b.actual);
 assert.deepEqual({...a,actual:b.actual},b);
});
test('missing waves withhold paired metrics despite available price matches',()=>{
 const r=run(rows.map(x=>({...x,close:100})));
 assert.equal(r.excluded.length,5);
 assert.ok(r.excluded.every(x=>x.price==='RESEARCH_ONLY'&&x.extra==='NO_CONFIRMED_WAVE'));
 assert.equal(r.summary.n,0);assert.equal(r.summary.deltaMAE,null);
});
test('error change uses common dates and absolute distance including ties',()=>{
 const x=pairedStats([{actual:-1,price:1,extra:-1},{actual:0,price:-3,extra:3},{actual:1,price:1,extra:6}]);
 assert.deepEqual([x.n,x.better,x.worse,x.tied,x.deltaMAE],[3,1,1,1,1]);
});
