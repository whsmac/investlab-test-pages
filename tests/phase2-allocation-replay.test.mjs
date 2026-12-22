import test from 'node:test';
import assert from 'node:assert/strict';
import {replayAllocation,allocationTradeoff} from '../src/analysis/phase2-allocation-replay.mjs';
const input={baseDate:'2024-01-31',months:3,assets:{growth:1000,defensive:0,leveraged:0},cash:0,reserveFloor:0,goalPct:5,lossLimitPct:30,buyAsset:'growth'};
const settings={fixedCashPct:50,riskCashPct:{low:0,neutral:25,high:50},dipThresholds:[10,20],mixWeights:{growth:50,defensive:30,leveraged:10,cash:10},rebalanceEvery:2};
function fixture(){
 const rows=Array.from({length:100},(_,i)=>({date:new Date(Date.UTC(2024,0,31+i)).toISOString().slice(0,10),close:i===10?50:i===29?70:i>=90?120:100}));
 return {series:{NDX:{rows},SPX:{rows:rows.map(r=>({...r,close:100}))},TQQQ:{rows:rows.map(r=>({...r,close:110}))}}};
}
const run=(data=fixture(),fee=0)=>replayAllocation(data,input,settings,fee);
test('daily trough between checkpoints and opportunity cost',()=>{
 const r=run(),[hold,fixed]=r.strategies;
 assert.equal(r.strategies.length,6);
 assert.deepEqual(r.checkpoints,['2024-02-29','2024-03-31','2024-04-30']);
 assert.equal(hold.dailyDrawdownPct,-50);
 assert.equal(hold.worst,'2024-02-10');
 assert.equal(hold.breached,true);
 assert.equal(hold.finalValue,1200);
 assert.equal(fixed.dailyDrawdownPct,-25);
 assert.equal(fixed.drawdownRelief,25);
 assert.ok(fixed.forgoneGain>0&&fixed.forgoneGain<=200);
});
test('previous checkpoint only and no post-target influence',()=>{
 const a=fixture(),r=run(a);
 assert.deepEqual(r.states,['low','high','low']);
 assert.equal(r.strategies[2].rows[1].signal,'high');
 a.series.NDX.rows[92].close=500;
 assert.deepEqual(run(a),r);
 a.series.NDX.rows[59].close=500;
 assert.deepEqual(run(a).strategies[2].rows[0],r.strategies[2].rows[0]);
});
test('shared series gaps and incomplete horizon do not create a result',()=>{
 for(const i of [0,20,90]){
  const a=fixture();a.series.SPX.rows.splice(i,1);assert.throws(()=>run(a));
 }
 const b=fixture();for(const x of Object.values(b.series))x.rows.splice(79);
 assert.throws(()=>run(b));
});
test('hypothetical fees and cash floor survive all checkpoints',()=>{
 const r=replayAllocation(fixture(),{...input,cash:300,reserveFloor:100},settings,0.25);
 for(const s of r.strategies){
  assert.ok(s.rows.every(x=>x.cash>=99.99999));
  assert.ok(s.dailyDrawdownPct<=s.maxDrawdownPct+1e-8);
 }
 assert.equal(r.strategies[0].totalFee,0);
 assert.ok(r.strategies[1].totalFee>0);
 assert.throws(()=>run(fixture(),-1));
});
test('both sides of break-even separate reduced loss from forfeited gains',()=>{
 for(const a of [0,80,100,120])for(const b of [0,90,100,130]){
  const x=allocationTradeoff(100,a,b);
  assert.equal(x.lossReduction+Math.max(0,x.gainChange)-x.forgoneGain,b-a);
 }
 assert.deepEqual(allocationTradeoff(100,120,70),{lossReduction:-30,gainChange:-20,forgoneGain:20});
 assert.deepEqual(allocationTradeoff(100,75,130),{lossReduction:25,gainChange:30,forgoneGain:0});
});
test('unpublished terminal date withheld and path agrees with all checkpoint marks',()=>{
 assert.throws(()=>run({...fixture(),asOf:'2024-04-29'}));
 const r=run(fixture(),0.3);
 for(const s of r.strategies){
  assert.equal(s.daily.length,r.observations);
  assert.deepEqual(s.daily.filter(d=>r.checkpoints.includes(d.date)).map(d=>d.value),s.rows.map(y=>y.value));
 }
});
