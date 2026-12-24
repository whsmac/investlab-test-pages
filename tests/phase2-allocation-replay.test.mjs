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
test('3469 changing the displayed strategy can reuse the exact common observation axis',()=>{
 for(const fee of [0,0.3]){
  const r=run(fixture(),fee),axis=r.strategies[0].daily.map(x=>x.date);
  assert.equal(new Set(axis).size,axis.length);
  for(const s of r.strategies){
   assert.deepEqual(s.daily.map(x=>x.date),axis);
   assert.equal(s.daily.at(-1).returnPct,s.finalReturnPct);
  }
 }
});

import {replayAllocationPeriods} from '../src/analysis/phase2-allocation-replay.mjs';
test('daily loss can fail a successful endpoint despite all checkpoint marks meeting the limit',()=>{
 const [hold,fixed]=run().strategies;
 assert.equal(hold.goalMet,true);
 assert.equal(hold.meetsBoth,false);
 assert.equal(hold.missedAtCheckpoints,true);
 assert.deepEqual(hold.breach,{date:'2024-02-10',drawdownPct:-50,recovered:'2024-02-11'});
 assert.ok(Math.abs(hold.extraDepth-20)<1e-8);
 assert.equal(fixed.breach,null);
 const exact=replayAllocation(fixture(),{...input,lossLimitPct:50},settings,0);
 assert.equal(exact.strategies[0].meetsBoth,true);
});
test('recovery requires the prior peak, including the opening before costs',()=>{
 const f=fixture();
 f.series.NDX.rows[2].close=150;
 const s=run(f).strategies[0];
 assert.equal(s.breach.date,'2024-02-03');
 assert.equal(s.breach.recovered,null);
 const fixed=replayAllocation(fixture(),{...input,lossLimitPct:0},settings,2).strategies[1];
 assert.equal(fixed.breach.date,input.baseDate);
 assert.equal(fixed.missedAtCheckpoints,false);
});
test('same initial assets, distinct calendars, shorter results independent of later observations',()=>{
 const f=fixture();
 const periods=()=>replayAllocationPeriods(f,input,settings,0);
 const [q,...rest]=periods();
 assert.equal(q.rows.length,6);
 assert.equal(q.rows[0].firstBreach,'2024-02-10');
 assert.ok(rest.every(x=>!x.rows.length&&x.end===null&&x.reason));
 for(const x of Object.values(f.series))for(let i=100;i<=1100;i++)x.rows.push({date:new Date(Date.UTC(2024,0,31+i)).toISOString().slice(0,10),close:180});
 const all=periods();
 assert.deepEqual(all[0],q);
 assert.deepEqual(all.map(x=>x.months),[3,6,12,24,36]);
 assert.equal(all[4].target,'2027-01-31');
 assert.equal(all[4].checkpoints[0],'2025-01-31');
 assert.ok(all.every(x=>x.rows.length===6));
 f.asOf='2024-07-31';
 assert.deepEqual(periods().map(x=>x.rows.length),[6,6,0,0,0]);
});

import {replayAllocationBlocks as blocks} from '../src/analysis/phase2-allocation-replay.mjs';
function repeated(){
 const rows=Array.from({length:290},(_,i)=>({date:new Date(Date.UTC(2024,0,31+i)).toISOString().slice(0,10),close:i===10?50:100}));
 return {series:Object.fromEntries(['NDX','SPX','TQQQ'].map(k=>[k,{rows:structuredClone(rows)}]))};
}
test('nonoverlapping independent blocks keep daily breaches and exclude unfinished tails',()=>{
 const h=repeated(),r=blocks(h,input,settings,0);
 assert.equal(r.included,3);assert.equal(r.summary[0].breaches,1);
 assert.equal(r.summary[0].worstStart,input.baseDate);assert.equal(r.summary[0].worstDrawdown,-50);
 assert.equal(r.blocks[1].base,'2024-05-01');assert.match(r.stopped,/미완료/);
 h.series.NDX.rows[104].close=200;assert.deepEqual(blocks(h,input,settings,0).blocks[0],r.blocks[0]);
});
test('missing asset excludes whole block, market gap stops sequence, singleton has no mean',()=>{
 const h=repeated();h.series.SPX.rows.splice(105,1);
 const r=blocks(h,input,settings,0);assert.equal(r.included,2);assert.equal(r.blocks[1].rows.length,0);
 assert.deepEqual(r.summary.map(s=>s.count),Array(6).fill(2));
 h.series.NDX.rows.splice(91,10);const g=blocks(h,input,settings,0);
 assert.equal(g.included,1);assert.deepEqual(g.summary,[]);assert.match(g.stopped,/공백/);
});
test('zero cost paths are identical, flat market can turn a tie into underperformance',()=>{
 const p=repeated(),q={...input,goalPct:0};
 const free=blocks(p,q,settings,0),paid=blocks(p,q,settings,1);
 assert.ok(free.summary.every(x=>x.meanFee===0&&x.meanImpact===0&&x.relativeChanged===0));
 assert.equal(paid.summary[0].meanImpact,0);
 const fixed=paid.blocks[1].rows[1];
 assert.equal(fixed.freeDelta,0);assert.ok(fixed.delta<0&&fixed.totalFee>0);
 assert.equal(fixed.relativeChanged,true);assert.equal(fixed.lostBoth,true);
 assert.equal(paid.summary[1].lostBoth,3);
 assert.equal(paid.summary[1].relativeChanged,3);
});
test('final value effect includes later exposure, without charging twice',()=>{
 const p=repeated();p.series.NDX.rows[90].close=180;
 const x=blocks(p,input,settings,1).blocks[0].rows[1];
 assert.ok(Math.abs(x.feeImpact-(x.freeDelta-x.delta))<1e-7);
 assert.ok(Math.abs(x.feeImpact-x.totalFee)>1e-5);
});
test('final purchase converts a tie into a cost loss, no return attributed beyond cutoff',()=>{
 const h=repeated(),q={...input,cash:200,reserveFloor:50};
 h.series.NDX.rows[10].close=100;
 h.series.NDX.rows[60].close=85;
 const r=blocks(h,q,settings,.25),s=r.blocks[0].rows[3],t=s.terminal;
 assert.equal(t.beforeDelta,0);assert.equal(t.fee,.1875);
 assert.equal(t.after,t.before-t.fee);assert.equal(s.delta,-.1875);
 assert.equal(t.changed,true);assert.equal(r.summary[3].terminalChanges,1);
 assert.equal(r.summary[0].terminalChanges,0);
 assert.equal(blocks(h,q,settings,0).summary[3].terminalChanges,0);
});
test('earlier fees remain charged in the pre-terminal valuation',()=>{
 const s=blocks(repeated(),input,settings,1).blocks[1].rows[1];
 assert.ok(s.terminal.beforeDelta<0);
 assert.equal(s.terminal.changed,false);assert.equal(s.relativeChanged,true);
});
test('daily hold decline distinguishes recovery from uninterrupted gain even between checkpoints',()=>{
 const h=repeated();
 for(const [i,x] of h.series.NDX.rows.entries())x.close=100+i;
 const a=blocks(h,input,settings,1);
 assert.equal(a.rising[0].reserves,3);
 assert.ok(a.rising[0].meanForgone>0);
 assert.ok(a.rising[0].meanDelta<a.rising[0].meanFreeDelta);
 h.series.NDX.rows[10].close=100;
 const b=blocks(h,input,settings,1);
 assert.equal(b.blocks[0].benchmark.firstDecline,'2024-02-10');
 assert.equal(b.rising[0].count,2);
 assert.equal(b.rising[1].count,1);
 assert.equal(b.rising[1].meanDelta,null);
});
test('no reserve build when cash is reduced, no flat or incomplete windows in rising groups',()=>{
 const h=repeated();
 assert.deepEqual(blocks(h,input,settings,0).rising.map(x=>x.count),[0,0]);
 for(const [i,x] of h.series.NDX.rows.entries())x.close=100+i;
 const r=blocks(h,{...input,cash:2000},settings,0);
 assert.equal(r.rising[0].count,3);assert.equal(r.rising[0].reserves,0);
 assert.equal(r.rising[0].meanForgone,null);
});
test('price contribution uses prior holdings and final-day turnover only affects fees',()=>{
 const h=fixture();
 for(const [i,r] of h.series.NDX.rows.entries())r.close=i<90?100:120;
 const s=run(h).strategies[1],a=s.attribution;
 assert.ok(Math.abs(a.contributions.growth+100)<1e-8);
 assert.equal(a.contributions.defensive,0);assert.equal(a.contributions.leveraged,0);
 assert.ok(Math.abs(a.periods.at(-1).delta+100)<1e-8);
 assert.equal(a.periods[0].delta,0);
});
test('all allocation deltas reconcile with asset moves and initial plus later fees',()=>{
 const h=fixture();
 for(const [i,r] of h.series.SPX.rows.entries())r.close=120-i/3;
 for(const [i,r] of h.series.TQQQ.rows.entries())r.close=100+i;
 for(const fee of [0,.1,5]){
  const r=replayAllocation(h,{...input,cash:300,reserveFloor:30},settings,fee);
  for(const s of r.strategies){
   const a=s.attribution;
   assert.ok(Math.abs(a.delta-s.differenceVsHold)<1e-8);
   assert.ok(Math.abs(a.periods.reduce((n,p)=>n+p.delta,-a.initialFee)-s.differenceVsHold)<1e-8);
   assert.ok(Math.abs(a.periods.reduce((n,p)=>n+p.fee,a.initialFee)-s.totalFee)<1e-8);
  }
  assert.equal(r.strategies[0].attribution.delta,0);
 }
});
test('daily state and staged prior checkpoint agree at exact thresholds, never trade at detection',()=>{
 for(const [close,state,levels] of [[90,'neutral',[10]],[80,'high',[10,20]],[90.0000001,'low',[]]]){
  const h=fixture();h.series.NDX.rows[29].close=close;
  const r=replayAllocation(h,{...input,cash:200},settings,0);
  assert.equal(r.states[1],state);
  assert.deepEqual(r.strategies[3].rows[1].triggeredNow,levels);
  assert.equal(r.dipReview[0].firstDaily,'2024-02-10');
  assert.equal(r.dipReview[0].observed,levels.length?'2024-02-29':null);
  assert.equal(r.dipReview[0].execution,levels.length?'2024-03-31':null);
 }
});
test('final-day only threshold cannot cause a prior trade',()=>{
 const h=repeated();h.series.NDX.rows[10].close=100;h.series.NDX.rows[90].close=80;
 const r=run(h);assert.ok(r.dipReview.every(x=>x.firstDaily===r.end&&x.execution===null));
});

import {replayReferenceIndexRows} from '../src/analysis/phase2-allocation-replay.mjs';
test('replay event references project original index closes only on unchanged common replay dates',()=>{
 const f=fixture(),r=run(f),dates=r.strategies[0].daily.map(p=>p.date),a=replayReferenceIndexRows(f,r,'NDX'),b=replayReferenceIndexRows(f,r,'SPX');
 assert.deepEqual(a.map(p=>p.date),dates);assert.deepEqual(b.map(p=>p.date),dates);
 assert.equal(a.find(p=>p.date==='2024-02-10').close,50);
 assert.equal(b.find(p=>p.date==='2024-02-10').close,100);
 assert.equal(a.at(-1).date,r.end);assert.equal(a.at(-1).close,120);
 assert.deepEqual(replayReferenceIndexRows(f,r,'TQQQ'),[]);
 assert.deepEqual(replayReferenceIndexRows(f,r,'cash'),[]);
 const actual=JSON.stringify(r);replayReferenceIndexRows(f,r,'NDX');assert.equal(JSON.stringify(r),actual);
});
