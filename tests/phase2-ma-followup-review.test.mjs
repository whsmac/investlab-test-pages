import test from 'node:test';
import assert from 'node:assert/strict';
import {movingAverageEvents} from '../src/analysis/phase2-event-discovery.mjs';
import {reviewMAFollowup} from '../src/analysis/phase2-ma-followup-review.mjs';
const make=values=>values.map((close,i)=>({date:new Date(Date.UTC(2025,0,i+1)).toISOString().slice(0,10),close}));
const base=Array(10).fill(100);
function study(prices,settings={}){
 const rows=make(prices),opts={ticker:'NDX',from:rows[0].date,to:rows.at(-1).date,periods:[5],horizon:1,...settings};
 const {events}=movingAverageEvents(rows,opts);
 return reviewMAFollowup(rows,events,opts)[0];
}
test('start returns at confirmation close, exclude subsequent information and withhold partial confirmation',()=>{
 const data=[...base,110,120,130,117];
 const a=study(data,{confirmation:3,direction:'up'});
 assert.equal(a.observed,1);assert.equal(a.down,1);assert.equal(a.neither,1);
 assert.ok(Math.abs(a.returnPct+10)<1e-9);assert.ok(Math.abs(a.drawdownPct+10)<1e-9);
 const b=study(data,{confirmation:3,to:'2025-01-12'});
 assert.equal(b.unconfirmed,1);assert.equal(b.observed,0);assert.equal(b.differencePP,null);
 const c=study(data,{confirmation:3,to:'2025-01-13'});
 assert.equal(c.missing,1);assert.equal(c.observed,0);
});
test('same horizon returns do not overlap, shared close is allowed and gaps are censored',()=>{
 const g=study([...base,110,90,110,90,110,90,110],{horizon:3});
 assert.deepEqual([g.observed,g.overlap,g.missing,g.flat],[2,2,3,0]);
 assert.equal(study([...base,110,90,89],{direction:'up',confirmation:3}).failed,1);
 assert.equal(study([...base,110,110]).flat,1);
 assert.equal(study([...base,110,null,120]).missing,1);
});
test('direction comparison is paired and separates wins from losses',()=>{
 const up=study([130,100,100,100,100,110,120]);
 assert.equal(up.maOnly,1);assert.equal(up.differencePP,100);
 const down=study([130,100,100,100,100,110,95]);
 assert.equal(down.priceOnly,1);assert.equal(down.differencePP,-100);
 assert.throws(()=>study([...base,110,120],{confirmation:2}));
});
