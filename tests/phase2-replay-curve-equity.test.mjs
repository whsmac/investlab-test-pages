import test from 'node:test';
import assert from 'node:assert/strict';
import {replayCurveEquity} from '../scripts/phase2-replay-curve-equity.mjs';
const date=i=>new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10);
function fixture(days){
 const rows=days.map(i=>[date(i),String(5-i/100),null,String(4-i/50)]);
 const s={format:'INVESTLAB_PRIVATE_SOURCE_SNAPSHOT_V1',scope:'private-descriptive-only',sourceProvider:'U.S. Department of the Treasury',seriesId:'TREASURY_NOMINAL',frequency:'daily',unit:'percent',rowFields:['observationDate','10 Yr','5 Yr','2 Yr'],rows};
 const index=sign=>({status:'ok',rows:days.map(i=>({date:date(i),close:500+sign*i}))});
 return [{series:{NDX:index(1),SPX:index(-1)}},[['fixture',s]],{consent:true,from:date(0),to:date(99)}];
}
const sequence=n=>Array.from({length:n},(_,i)=>i);
test('matched endpoints, header-based terms and fixed nonsharing reservations',()=>{
 const input=fixture(sequence(44)),r=replayCurveEquity(...input);
 assert.deepEqual(r.windows.map(w=>[w.start,w.end]),[[date(0),date(20)],[date(21),date(41)]]);
 assert.equal(r.coverage.unused,2);assert.equal(r.groups[0].opposite,2);
 assert.equal(r.groups[2].meanNDXPct,null);assert.equal(r.creditCondition,null);
 assert.equal(r.historicalPointInTimeEligible,false);
 input[2].to=date(20);assert.deepEqual(replayCurveEquity(...input).windows,r.windows.slice(0,1));
});
test('neither null maturities nor unmatched closes are carried across a break',()=>{
 const input=fixture([...sequence(20),...sequence(21).map(i=>i+40)]);
 input[0].series.SPX.rows[0].close=null;
 input[1][0][1].rows[24][1]=null;
 const r=replayCurveEquity(...input);
 assert.equal(r.windows.length,0);
 assert.deepEqual(r.coverage,{treasury:41,missingLeg:1,missingIndex:1,common:39,breaks:1,unused:39});
});
test('no silent vintage selection or analysis without consent',()=>{
 const input=fixture(sequence(30));
 assert.throws(()=>replayCurveEquity(input[0],input[1]));
 input[1].push(input[1][0]);assert.throws(()=>replayCurveEquity(...input),/duplicate/);
});

test('fixed follow-up sample never admits short paths or shares endpoints',()=>{
 const p=fixture(sequence(82));p[2].followup=true;
 const r=replayCurveEquity(...p).followup;
 assert.deepEqual(r.events.map(e=>[e.start,e.anchor,e.changes[2].end]),[[date(0),date(20),date(40)],[date(41),date(61),date(81)]]);
 assert.deepEqual(r.events[0].changes.map(x=>x.end),[date(25),date(30),date(40)]);
 assert.ok(Math.abs(r.events[0].changes[0].ndx-500/520)<1e-10);
 assert.equal(r.sensitivity[0].starts,41);
 assert.deepEqual(r.sensitivity[0].nonemptyCountRange,[1,2]);
 assert.equal(r.sensitivity[0].horizons[1].ndx.signReversal,false);
 assert.equal(r.sensitivity[1].horizons[1].ndx.signReversal,null);
 p[2].to=date(40);assert.equal(replayCurveEquity(...p).followup.sensitivity[0].horizons[0].ndx.signReversal,null);
 p[2].to=date(39);const short=replayCurveEquity(...p).followup;
 assert.equal(short.events.length,0);assert.equal(short.groups[0].horizons[0].ndx,null);
});
test('sensitivity flags sign changes without pooling or changing the reference',()=>{
 const p=fixture(sequence(64));p[2].followup=true;
 const before=replayCurveEquity(...p).followup;
 p[0].series.NDX.rows[41].close=400;
 const after=replayCurveEquity(...p).followup;
 assert.deepEqual(after.events,before.events);assert.equal(after.pooled,false);
 assert.equal(after.sensitivity[0].horizons[2].ndx.signReversal,true);
 assert.equal(after.sensitivity[0].horizons[2].spx.signReversal,false);
});
