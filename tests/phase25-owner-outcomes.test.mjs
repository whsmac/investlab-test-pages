import test from 'node:test';
import assert from 'node:assert/strict';
import {commonOutcomes,scorePath} from '../src/phase25/owner-outcomes.mjs';

const indices=dates=>new Map([['NDX',27924.630859375],['SPX',7418.97021484375]].map(([id,close])=>
 [id,[{date:'2026-12-28',close},...dates.map(date=>({date,close:100}))]]));
const days=['2026-12-29','2026-12-30','2026-12-31','2027-01-04'];
test('review days do not shift session 3 and 4, no observations means no score',()=>{
 const empty=commonOutcomes(indices([]));
 assert.equal(scorePath(empty.rows,'NDX',Array(10).fill(100)).mean,null);
 const {rows,excluded}=commonOutcomes(indices(days));
 assert.equal(excluded,2);
 assert.deepEqual(rows.map(r=>r.session),[3,4]);
 const path=Array(10).fill(50);path[2]=100;path[3]=105;
 const result=scorePath(rows,'SPX',path);
 assert.equal(result.better,2);
 assert.ok(Math.abs(result.mean-2.5)<1e-9);
 assert.equal(result.points[0].estimate,100);
});
test('shared missing session, one-sided gaps and corrected anchors fail closed',()=>{
 const both=commonOutcomes(indices([days[0],...days.slice(2)]));
 assert.equal(both.interrupted,days[1]);
 assert.equal(both.rows.length,0);
 const data=indices(days);
 data.get('SPX').splice(3,1);
 assert.equal(commonOutcomes(data).rows.length,0);
 data.get('NDX')[0].close++;
 assert.ok(commonOutcomes(data).hold);
 data.get('SPX').pop();
 assert.ok(commonOutcomes(data).hold);
});
