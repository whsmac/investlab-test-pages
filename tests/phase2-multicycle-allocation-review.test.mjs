import test from 'node:test';import assert from 'node:assert/strict';
import {reviewMulticycleAllocation as review} from '../src/analysis/phase2-multicycle-allocation-review.mjs';
import {STRATEGY_IDS} from '../src/analysis/phase2-allocation-strategies.mjs';
import {day,roles,packet} from './fixture-multicycle-1177.mjs';
const run=(p=packet())=>review(p,{consent:true,asOf:'2024-02-01T00:00:00Z'});
test('six strategies and same daily cycle paths, prior dip execution and hold difference',()=>{const x=run();assert.equal(x.includedCount,2);assert.equal(x.distinctIncludedCycleKinds,2);assert.deepEqual(x.summary.map(s=>s.strategy),STRATEGY_IDS);const a=x.audit[0].strategies;assert.equal(a[0].finalValue,1000);assert.equal(a[3].path[1].action,'hold');assert.equal(a[3].path[2].action,'prior-dip');assert.ok(a[3].finalValue>1000);assert.equal(a[3].remainingCash,100);assert.equal(x.actualBacktestPerformed,false)});
test('transaction fees reduce wealth, cash return shared, no borrowing',()=>{const p=packet();p.plan.costBps=100;p.observations.filter(r=>r.role==='cash').forEach(r=>r.value=.1);const x=run(p);assert.ok(x.audit[0].strategies[1].cost>0);assert.ok(x.audit[0].strategies[0].finalValue>1000);for(const a of x.audit)for(const s of a.strategies)assert.ok(s.path.every(r=>r.cash>=-1e-8&&r.cost>=0))});
test('missing one asset or cash excludes all strategies, no filling',()=>{const p=packet();p.observations.find(r=>r.date===day(2)&&r.role==='cash').value=null;const x=run(p);assert.equal(x.includedCount,1);assert.equal(x.audit[0].status,'incomplete-path');assert.ok(x.summary.every(s=>s.n===1))});
test('late prior risk unknown, later input cannot change earlier decisions',()=>{const p=packet();p.risk[0].availableAt=day(1)+'T21:00:00Z';const x=run(p);assert.equal(x.audit[0].strategies[2].path[1].action,'unknown-skip');const before=x.audit[0].strategies.map(s=>s.path.slice(0,3));p.observations.find(r=>r.date===day(4)&&r.role==='growth').value=50;assert.deepEqual(run(p).audit[0].strategies.map(s=>s.path.slice(0,3)),before)});
test('reject overlap, price-only or currency substitution, duplicate and no consent',()=>{for(const m of [p=>p.plan.cycles[1].startDate=day(4),p=>p.series.growth.basis='price-close',p=>p.series.cash.currency='KRW',p=>p.observations.push({...p.observations[0]})]){const p=packet();m(p);assert.throws(()=>run(p))}assert.throws(()=>review(packet(),{asOf:'2024-02-01T00:00:00Z'}))});

test('prior observation not available before next execution excludes common cycle',()=>{const p=packet();p.observations.find(r=>r.date===day(1)&&r.role==='growth').availableAt=day(2)+'T20:00:00Z';const x=run(p);assert.equal(x.audit[0].status,'late-prior-observation');assert.equal(x.includedCount,1);assert.deepEqual(x.audit[0].late,[day(1)+'|growth'])});
test('reserve shortfalls after cash losses respect floor targeting and exclude incomplete cycles',()=>{
 const p=packet();p.plan.fixedCashPct=0;p.observations.find(x=>x.date===day(1)&&x.role==='cash').value=-75;p.observations.find(x=>x.date===day(11)).value=null;
 const x=run(p),fixed=x.audit[0].strategies[0];
 assert.equal(fixed.firstShortfall,day(1));assert.equal(fixed.shortfallSessions,4);
 assert.equal(x.summary[0].shortfallCycles,1);assert.equal(x.summary[0].worstShortfall,50);
 assert.equal(x.summary[1].worstShortfall,0);
 p.observations[0].value=null;assert.equal(run(p).summary[1].worstShortfall,null);
});
test('exclude pre-2000 inputs',()=>{
 const p=packet();p.sessions.unshift({date:'1999-12-31',closeAt:'1999-12-31T20:00:00Z'});
 assert.throws(()=>run(p));
});
test('exact twenty percent decline exhausts both stages at next session only',()=>{
 const p=packet();p.plan.dipThresholds=[10,20];
 const d=run(p).audit[0].strategies[3];
 assert.deepEqual(d.path.slice(1,4).map(x=>x.action),['hold','prior-dip','hold']);
});
