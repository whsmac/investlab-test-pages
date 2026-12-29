import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replay} from '../scripts/phase25-replay.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

test('replay uses disjoint mature windows, same samples and excludes future observations',()=>{
 const rows=Array.from({length:1020},(_,i)=>({date:new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10),close:2000+i*.1}));
 const items=new Map(['sp500','us10y'].map(id=>[id,{...trackerDefinitions.find(d=>d.id===id),
  status:'정상',estimated:false,rows:rows.map(r=>({date:r.date,value:r.close,source:'fixture'}))}]));
 const a=replay(rows,items);
 assert.equal(a.windows.length,25);
 assert.ok(a.windows.every((w,i)=>!i||a.windows[i-1].through===w.asOf));
 assert.ok(a.scores.every(s=>s.n===25&&s.hits===25&&Number.isFinite(s.mapePct)));
 assert.ok(a.flatMapePct>0);
 rows.at(-1).close=1;
 items.get('sp500').rows.at(-1).value=NaN;
 const b=replay(rows,items);
 assert.deepEqual(a.windows.at(-1).predictions,b.windows.at(-1).predictions);
 assert.ok(b.scores.every(s=>s.hits===24));
});
test('insufficient history yields no artificial accuracy or baseline',()=>{
 const r=replay([],new Map());
 assert.equal(r.flatMapePct,null);
 assert.ok(r.scores.every(s=>!s.n&&s.mapePct===null));
});
