import test from 'node:test';import assert from 'node:assert/strict';
import {compareAllocationStrategies,compareAllocationFeeSensitivity,compareAllocationFeePaths,describeMixedAllocation,describeCashReserveFormation,describeAllocationGoalFit,STRATEGY_IDS} from '../src/analysis/phase2-allocation-strategies.mjs';
const p=(growth,defensive=0,leveraged=0)=>({growth,defensive,leveraged});
const input={ticker:'NDX',baseDate:'2024-01-01',months:3,assets:p(600,100,100),cash:200,reserveFloor:100,goalPct:5,lossLimitPct:30,buyAsset:'growth',plan:[0,0,0],scenarios:{optimistic:[p(20),p(30),p(40)],base:[p(-20),p(-50),p(0)],pessimistic:[p(-20),p(-50),p(-60)]}};
const config={fixedCashPct:20,riskCashPct:{low:10,neutral:20,high:50},riskStates:{optimistic:['unknown','unknown','unknown'],base:['low','unknown','high'],pessimistic:['high','high','high']},dipThresholds:[15,40],mixWeights:{growth:40,defensive:30,leveraged:10,cash:20},rebalanceEvery:1};
import {comparePlanAlternatives} from '../src/ui/phase2-quarter-alternatives.mjs';
const result=compareAllocationFeePaths(input,config,{feePct:0.1,consent:true});
const plan={start:input.baseDate,ticker:'NDX',months:3,alternatives:['mixed','hold'],goalPct:100,lossLimitPct:0};
test('plan goals are independent of simulator goals and filtering preserves the chosen alternatives',()=>{
 const rows=comparePlanAlternatives(plan,result,true);
 assert.deepEqual(rows.map(x=>x.strategy),['mixed','hold','mixed','hold','mixed','hold']);
 assert.ok(rows.every(x=>!x.goalMet));
 assert.ok(rows.some(x=>x.overLimit));
 const flat=rows[1];
 const exact=comparePlanAlternatives({...plan,goalPct:flat.returnPct,lossLimitPct:-flat.drawdown},result,true)[1];
 assert.equal(exact.goalMet,true);
 assert.equal(exact.overLimit,false);
});
test('reject mismatched baseline and revoked access',()=>{
 for(const diff of [{ticker:'SPX'},{start:'2024-04-01'},{months:1}])assert.throws(()=>comparePlanAlternatives({...plan,...diff},result,true));
 assert.throws(()=>comparePlanAlternatives(plan,null,true));
 assert.throws(()=>comparePlanAlternatives(plan,result,false));
});

import {planReserveChecks} from '../src/analysis/phase2-plan-reserve.mjs';
const funding={...plan,steps:['01-01','01-31','02-01','02-02','02-02','03-31'].map((day,i)=>({date:'2024-'+day,instrument:'DEMO',budgetKrw:[50,50,1,100,50,50][i]}))};
const sample={initialCash:200,rows:[{month:1,cash:350},{month:2,cash:80},{month:3,cash:10000}]};
test('reserve retained across simultaneous stages and same-day checkpoints excluded',()=>{
 const x=planReserveChecks(funding,result,sample);
 assert.deepEqual(x.steps.map(s=>s.available),[100,100,100,250,250,0]);
 assert.deepEqual(x.steps.map(s=>s.shortage),[0,0,1,0,1,301]);
 assert.equal(x.steps[5].reserveGap,20);assert.equal(x.firstShort,3);
 assert.equal(x.maxShortage,301);assert.equal(x.actualOrders,false);
});
test('future path cash does not change early availability and missing values are never zero',()=>{
 const changed=structuredClone(sample);changed.rows[2].cash=0;
 assert.deepEqual(planReserveChecks(funding,result,changed),planReserveChecks(funding,result,sample));
 changed.rows[1].cash=null;
 assert.throws(()=>planReserveChecks(funding,result,changed));
 assert.throws(()=>planReserveChecks({...funding,steps:[...funding.steps].reverse()},result,sample));
 assert.equal(planReserveChecks({...funding,steps:[]},result,sample).firstShort,null);
});

import {quarterConstraints} from '../src/ui/phase2-quarter-alternatives.mjs';
test('same path must pass plan thresholds and cash constraints together',()=>{
 const flexible={...funding,goalPct:-100,lossLimitPct:100};
 const before=JSON.stringify(result);
 const summary=quarterConstraints(flexible,result,true);
 assert.deepEqual(summary.groups.map(g=>g.strategy),plan.alternatives);
 const h=summary.groups.find(g=>g.strategy==='hold');
 assert.equal(h.met,0);
 assert.ok(h.paths.every(x=>x.goalMet&&!x.overLimit&&x.first.stage===3&&x.peak.gap===201));
 assert.equal(quarterConstraints({...flexible,steps:[]},result,true).groups[1].met,3);
 assert.equal(quarterConstraints({...funding,steps:[]},result,true).groups[1].met,0);
 assert.equal(JSON.stringify(result),before);
 assert.throws(()=>quarterConstraints(flexible,result,false));
});
test('later evaluation can break the reserve after an affordable stage; same-day funds never finance a stage',()=>{
 const copy=structuredClone(result),h=copy.results[0].strategies.find(x=>x.strategy==='hold');
 h.initialCash=200;h.rows[0].cash=120;h.rows[1].cash=500;h.rows[2].cash=500;
 const one={...plan,steps:[{date:'2024-02-01',budgetKrw:100}]};
 const read=()=>quarterConstraints(one,copy,true).groups[1].paths[0];
 assert.deepEqual(read().first,{date:'2024-02-01',stage:null,gap:80});
 h.initialCash=50;h.rows[0].cash=500;
 assert.equal(read().first.date,'2024-01-01');
 assert.equal(read().peak.gap,150);
 h.rows[2].cash=null;assert.throws(read);
});
import {quarterCostComparison as paired} from '../src/ui/phase2-quarter-alternatives.mjs';
test('quarter fees distinguish omitted, zero, nonzero and reject unrelated starting assets',()=>{
 const gross=compareAllocationStrategies(input,config),q={...plan,steps:[]};
 assert.equal(paired(q,gross,null,true).effects,null);
 const zero=compareAllocationFeePaths(input,config,{feePct:0,consent:true});
 assert.ok(paired(q,zero,gross,true).effects.every(x=>!x.changes.length&&Math.abs(x.returnDelta)<1e-8));
 assert.throws(()=>paired(q,result,{...gross,total:1001},true));
 assert.throws(()=>paired(q,result,gross,false));
});
test('separate goal and reserve transitions even when joint result is unchanged',()=>{
 const gross=compareAllocationStrategies(input,config);
 const q={...plan,steps:[{date:plan.start,budgetKrw:100}],goalPct:gross.results[0].strategies.find(s=>s.strategy==='mixed').finalReturnPct};
 const a=paired(q,result,gross,true).effects;
 assert.equal(a.length,6);
 assert.ok(a[0].changes.includes('목표 미충족 전환'));
 assert.ok(a[0].changes.includes('현금 여력 미충족 전환'));
 assert.ok(a[0].shortAfter>0);assert.equal(a[0].shortBefore,0);
 assert.ok(a.filter(x=>x.strategy==='hold').every(x=>!x.changes.length));
});
import {quarterOutcome} from '../src/ui/phase2-quarter-alternatives.mjs';
const reviewed={plan:{...plan,id:'sample',version:2,steps:[],recordedAt:'2023-12-31T23:00:00Z'},period:{next:'2024-04-01'},
 review:{planId:'sample',planVersion:2,reviewedAt:'2024-04-01T00:00:00Z',returnPct:null,maxDrawdownPct:0}};
test('retrospective differences retain missing values and positive depth means a deeper declared loss',()=>{
 const read=v=>quarterOutcome(v,compareAllocationStrategies(input,config),null,true);
 const a=read(reviewed);assert.equal(a.beforeStart,true);
 assert.ok(a.rows.every(x=>x.returnGap===null&&x.depthGap<=0&&x.changes===null));
 const b=read({...reviewed,plan:{...reviewed.plan,recordedAt:'2024-01-01T00:00:00Z'},review:{...reviewed.review,returnPct:0,maxDrawdownPct:-80}});
 assert.equal(b.beforeStart,false);assert.equal(b.rows[1].depthGap,80);
 assert.equal(b.rows[1].returnGap,-b.rows[1].returnPct);
});
test('withdrawal, mismatched version and early review cannot produce outcomes',()=>{
 const gross=compareAllocationStrategies(input,config);
 assert.throws(()=>quarterOutcome(reviewed,result,gross,false));
 for(const patch of [{planVersion:1},{reviewedAt:'2024-03-31T23:59:59Z'}])
  assert.throws(()=>quarterOutcome({...reviewed,review:{...reviewed.review,...patch}},result,gross,true));
});
test('same-day replenishment closes the first episode but does not erase it',()=>{
 const copy=structuredClone(result),h=copy.results[0].strategies.find(x=>x.strategy==='hold');
 h.initialCash=150;h.rows[0].cash=200;h.rows[1].cash=80;h.rows[2].cash=80;
 const q={...plan,goalPct:-100,lossLimitPct:100,steps:[{date:'2024-02-01',budgetKrw:100}]};
 const path=quarterConstraints(q,copy,true).groups[1].paths[0];
 const [a,b]=path.episodes;
 assert.equal(a.start.stage,1);assert.equal(a.start.gap,50);
 assert.equal(a.restored.date,a.start.date);assert.equal(a.restored.stage,null);
 assert.equal(b.start.date,'2024-03-01');assert.equal(b.restored,null);
 assert.deepEqual([b.peak.date,b.peak.reserveGap,b.peak.plannedGap,b.peak.gap],['2024-03-01',20,100,120]);
 assert.equal(path.met,false);
});
test('no planned purchases isolates a reserve breach and preserves historical failure',()=>{
 const copy=structuredClone(result),h=copy.results[0].strategies.find(x=>x.strategy==='hold');
 h.initialCash=80;h.rows[0].cash=100;h.rows[1].cash=200;h.rows[2].cash=200;
 const path=quarterConstraints({...plan,goalPct:-100,lossLimitPct:100,steps:[]},copy,true).groups[1].paths[0];
 assert.equal(path.episodes.length,1);
 const [a]=path.episodes;
 assert.equal(a.peak.plannedGap,0);assert.equal(a.peak.reserveGap,20);
 assert.equal(a.restored.date,'2024-02-01');assert.equal(path.met,false);
});
test('retrospective cost changes stay with their strategy and scenario under reordering',()=>{
 const gross=compareAllocationStrategies(input,config);
 const target=gross.results[0].strategies.find(x=>x.strategy==='mixed').finalReturnPct;
 for(const alternatives of [['mixed','hold'],['hold','mixed']]){
  const v={...reviewed,plan:{...reviewed.plan,alternatives,goalPct:target,steps:[{date:plan.start,budgetKrw:100}]}};
  const effects=paired(v.plan,result,gross,true).effects;
  const rows=quarterOutcome(v,result,gross,true).rows;
  for(const row of rows){
   const matched=effects.find(e=>e.strategy===row.strategy&&e.scenario===row.scenario);
   assert.deepEqual(row.changes,matched.changes,row.strategy+' '+row.scenario);
   if(row.strategy==='hold')assert.deepEqual(row.changes,[]);
  }
 }
});

const monthly={...reviewed.plan,months:1,goalPct:0,lossLimitPct:12,steps:[{date:'2024-01-31',instrument:'A',budgetKrw:110}]};
test('monthly plan reads only the first checkpoint for performance, expenses and cash',()=>{
 const gross=compareAllocationStrategies(input,config);
 const a=paired(monthly,result,gross,true);
 const hold=a.rows.find(x=>x.strategy==='hold'&&x.scenario==='base');
 assert.ok(Math.abs(hold.returnPct+12)<1e-8);assert.equal(hold.overLimit,false);
 assert.equal(hold.difference,0);
 const path=a.groups.find(x=>x.strategy==='hold').paths[1];
 assert.equal(path.reserve.steps[0].reference,'2024-01-01');
 assert.equal(path.first.gap,10);
 const changed=structuredClone(result);
 for(const p of changed.results)for(const s of p.strategies){
  s.finalReturnPct=999;s.maxDrawdownPct=-98;s.remainingCash=0;
  for(const x of s.rows.slice(1)){x.cash=0;x.value=1;}
 }
 assert.deepEqual(paired(monthly,changed,gross,true),a);
});
test('monthly drawdown retains initial fees even after a gain',()=>{
 const row=quarterConstraints(monthly,result,true).rows[0];
 assert.ok(row.returnPct>0);
 assert.ok(row.drawdown<0);
 assert.ok(Math.abs(row.drawdown+result.results[0].strategies.find(s=>s.strategy==='mixed').initialFee/result.total*100)<1e-8);
});
test('monthly review uses the immediate next month and preserves a missing reported return',()=>{
 const v={...reviewed,plan:monthly,period:{next:'2024-02-01'},review:{...reviewed.review,reviewedAt:'2024-02-01T00:00:00Z'}};
 const gross=compareAllocationStrategies(input,config);
 assert.ok(quarterOutcome(v,result,gross,true).rows.every(x=>x.returnGap===null));
 assert.throws(()=>quarterOutcome({...v,period:{next:'2024-03-01'}},result,gross,true));
 assert.throws(()=>quarterOutcome(v,result,gross,false));
});
test('monthly scope rejects other dates, indices, longer checkpoints and out-of-period purchases',()=>{
 for(const patch of [{baseDate:'2024-02-01'},{ticker:'SPX'},{months:6}])
  assert.throws(()=>quarterConstraints(monthly,{...result,...patch},true));
 assert.throws(()=>quarterConstraints({...monthly,steps:[{...monthly.steps[0],date:'2024-02-01'}]},result,true));
 const bad=structuredClone(result);bad.results[0].strategies[0].rows[0].month=2;
 assert.throws(()=>quarterConstraints(monthly,bad,true));
});

import {scenarioCoverage} from '../src/ui/phase2-quarter-alternatives.mjs';
test('three separate successes do not imply a common feasible alternative',()=>{
 const make=(strategy,mask)=>({strategy,paths:['optimistic','base','pessimistic'].map((scenario,i)=>({scenario,goalMet:mask[i],overLimit:false,first:null}))});
 const a=make('hold',[true,true,false]),b=make('mixed',[false,true,true]);
 b.paths.reverse();
 const result=scenarioCoverage([a,b]);
 assert.equal(result.covered,3);assert.deepEqual(result.common,[]);
 assert.deepEqual(result.rows[2].met,['mixed']);
 a.paths[2].goalMet=true;
 assert.deepEqual(scenarioCoverage([a,b]).common,['hold']);
 b.paths[1]=b.paths[0];
 assert.throws(()=>scenarioCoverage([a,b]));
});
test('cash-only constraint keeps peak shortage separate from performance misses',()=>{
 const q={...funding,goalPct:-100,lossLimitPct:100};
 const c=quarterConstraints(q,result,true).coverage;
 assert.ok(c.rows.every(x=>x.cashOnly.some(y=>y.strategy==='hold'&&y.peak===201)));
 assert.ok(!c.common.includes('hold'));
 const tight=quarterConstraints(funding,result,true).coverage;
 assert.ok(tight.rows.every(x=>x.performance.includes('hold')&&!x.cashOnly.some(y=>y.strategy==='hold')));
});

import {outcomeRelation} from '../src/ui/phase2-quarter-alternatives.mjs';
test('return and depth must refer to the same path, with symmetric ties and missing values',()=>{
 assert.equal(outcomeRelation(2,1),'higherDeeper');
 assert.equal(outcomeRelation(-2,-1),'lowerShallower');
 assert.equal(outcomeRelation(0,-2),'reported');
 assert.equal(outcomeRelation(0,2),'scenario');
 assert.equal(outcomeRelation(2,0),'reported');
 assert.equal(outcomeRelation(-2,0),'scenario');
 assert.equal(outcomeRelation(-1e-12,0),'tie');
 assert.equal(outcomeRelation(null,0),'missing');
 assert.equal(outcomeRelation(0,null),'missing');
});
test('retrospective comparisons retain cash failure on the matching strategy and scenario',()=>{
 const gross=compareAllocationStrategies(input,config);
 const v={...reviewed,plan:{...reviewed.plan,steps:funding.steps,goalPct:-100,lossLimitPct:100}};
 const data=quarterOutcome(v,result,gross,true);
 assert.ok(data.rows.every(r=>r.relation==='missing'));
 const hold=data.rows.filter(r=>r.strategy==='hold');
 assert.equal(hold.length,3);
 assert.ok(hold.every(r=>r.peakShortage===201&&!r.constraintsMet));
 const sample=hold[0];
 const report={...v.review,returnPct:sample.returnPct,maxDrawdownPct:sample.drawdown};
 const row=quarterOutcome({...v,review:report},result,gross,true).rows.find(r=>r.scenario===sample.scenario&&r.strategy==='hold');
 assert.equal(row.relation,'tie');
 assert.equal(row.constraintsMet,false);
});
