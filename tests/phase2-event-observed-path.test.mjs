import test from 'node:test';
import assert from 'node:assert/strict';
import {eventObservedPath} from '../src/analysis/phase2-event-observed-path.mjs';
const e={key:'NDX|DD-2024-01-02',date:'2024-01-02',observed:100,sourceAsOf:'2024-01-03'};
const v=[1,2,5,6,7,15].map((n,i)=>({date:'2024-01-'+String(n).padStart(2,'0'),value:[80,100,105,95,110,101][i]}));
const refs=v.map(x=>({ticker:'NDX',date:x.date,close:x.value,sourceRef:'ndx',availableAt:x.date+'T21:00:00Z'}));
const run=(rows=v,obs=refs,end=v.at(-1).date)=>eventObservedPath(e,rows,obs,end);
test('same-day anchor, step vs elapsed days and post snapshot evidence',()=>{
 const r=run();
 assert.equal(r.anchor.changePct,25);
 assert.equal(r.follow[0].point.calendarDays,3);
 assert.equal(r.follow[0].point.afterSnapshot,true);
 assert.ok(Math.abs(r.follow[1].point.changePct-10)<1e-9);
 assert.equal(r.causal,false);
});
test('no nearest substitution and no extrapolation beyond selected cutoff',()=>{
 assert.equal(run(v.slice(2)).anchor,null);
 assert.equal(run(v,refs,e.date).follow[0].point,null);
 assert.equal(run(v.slice(1)).anchor.changePct,null);
});
test('cannot borrow another ticker or conflicting source',()=>{
 const r=run(v,[{...refs[1],ticker:'SPX'},{...refs[2],close:106}]);
 assert.equal(r.anchor.sourceRef,null);
 assert.equal(r.follow[0].point.availableAt,null);
});
test('seven-day boundary, explicit missing point and longer break',()=>{
 const next=date=>run([v[1],{date,value:109}]).follow[0].point;
 assert.equal(next('2024-01-09').calendarDays,7);
 assert.equal(next('2024-01-10'),null);
 assert.equal(run([v[1],{date:'2024-01-03',value:null},v[2]]).follow[0].point,null);
});
