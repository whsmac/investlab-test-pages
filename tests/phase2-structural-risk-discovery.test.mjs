import test from 'node:test';
import assert from 'node:assert/strict';
import {qualifyStructuralRisk,discoverStructuralRisk} from '../src/analysis/phase2-structural-risk-discovery.mjs';
const rows=Array.from({length:300},(_,i)=>({date:new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10),close:100}));
const e=(i,kind='daily-ma',extra={})=>({id:[i,kind].join('-'),ticker:'NDX',date:rows[i].date,kind,direction:'down',...extra});
const hit=i=>({ticker:'NDX',kind:'move',direction:'down',baseDate:rows[i-1].date,date:rows[i].date,window:1,threshold:3,returnPct:-5});
const opts=(extra={})=>({ticker:'NDX',from:rows[0].date,to:rows.at(-1).date,...extra});
const signalOnly=x=>x.candidates.map(({follow,...v})=>v);
test('multiple MA conditions remain one family and never qualify alone',()=>{
 const r=qualifyStructuralRisk(rows,opts({events:[e(10),e(10,'ma-gap'),e(11,'ma-slope')]}));
 assert.equal(r.candidates.length,0);assert.equal(r.unqualified[0].familyCount,1);
 assert.equal(r.coverage.downwardGroups,1);assert.equal(r.operationalAlert,false);
});
test('qualification uses first date of two families and follow starts on that date',()=>{
 const d=rows.map((r,i)=>({...r,close:i===12?80:i===13?88:100}));
 const r=qualifyStructuralRisk(d,opts({events:[e(10),e(14,'first-decline')],moveHits:[hit(12)]}));
 const c=r.candidates[0];assert.equal(c.firstObservationDate,rows[10].date);
 assert.equal(c.qualificationDate,rows[12].date);assert.equal(c.qualificationClose,80);
 assert.deepEqual(c.families,['price-shock','trend-structure']);assert.equal(c.memberCount,2);
 assert.ok(Math.abs(c.follow[0].returnPct-10)<1e-9);
 assert.equal(c.independentFamiliesVerified,false);assert.equal(c.modelEligible,false);
 const cutoff=qualifyStructuralRisk(d,opts({to:rows[12].date,events:[e(10),e(14,'first-decline')],moveHits:[hit(12)]}));
 assert.deepEqual(signalOnly(r),signalOnly(cutoff));assert.equal(cutoff.candidates[0].follow[0].status,'not-observed');
});
test('monthly confirmation and gaps cannot be backdated',()=>{
 const m=e(10,'monthly-ma',{confirmationDate:rows[12].date});
 const r=qualifyStructuralRisk(rows,opts({to:rows[11].date,events:[m],moveHits:[hit(11)]}));
 assert.equal(r.candidates.length,0);assert.equal(r.coverage.pendingObservations,1);
 const later=qualifyStructuralRisk(rows,opts({events:[m],moveHits:[hit(11)]}));
 assert.equal(later.candidates[0].qualificationDate,rows[12].date);
 const gap=rows.map((x,i)=>i===11?{...x,close:null}:x);
 const separated=qualifyStructuralRisk(gap,opts({events:[e(10),e(12,'first-decline')]}));
 assert.equal(separated.candidates.length,0);assert.equal(separated.unqualified.length,2);
});
test('real existing producers feed a deterministic local research preset',()=>{
 const d=rows.map((r,i)=>({...r,close:i<250?100:80-(i-250)*0.1}));
 const full=discoverStructuralRisk(d,opts());
 assert.ok(full.candidates.length>0);
 const cut=opts({to:rows[255].date});const a=discoverStructuralRisk(d,cut),b=discoverStructuralRisk(d.slice(0,256),cut);
 assert.deepEqual(a,b);assert.deepEqual(signalOnly(full).filter(x=>x.qualificationDate<=cut.to),signalOnly(a));
 assert.equal(full.actualPerformanceVerified,false);assert.equal(full.databaseWrites,0);
 assert.throws(()=>discoverStructuralRisk(d,{...opts(),minFamilies:1}));
});

import {priorStructuralCases} from '../src/analysis/phase2-structural-risk-discovery.mjs';
const example=(i,n=i)=>({id:String(i),ticker:'NDX',families:['price-shock','trend-structure'],firstObservationDate:rows[i].date,qualificationDate:rows[n].date,qualificationClose:100,follow:[5,20,60].map(sessions=>({sessions,status:'observed',date:rows[n+sessions].date,returnPct:i-10,maxDrawdownPct:-i}))});
test('prior structural cases exclude same-day disclosure and future outcomes, even before qualification',()=>{
 const selected=example(30,33),same=example(25),later=example(26);
 const h=priorStructuralCases(selected,[same,later,selected,example(60)],rows);
 assert.equal(h.priorCount,2);
 assert.equal(h.horizons[0].incomplete,2);
 assert.equal(h.horizons[0].medianReturnPct,null);
 assert.equal(h.intervals,3);
});
test('prior structural cases isolate ticker and families and resolve overlapping endpoints per horizon',()=>{
 const first=example(2);first.families.reverse();
 const h=priorStructuralCases(example(100),[example(12),example(7),first,{...example(40),ticker:'SPX'},{...example(41),families:['peak-rebound','price-shock']}],rows);
 assert.equal(h.changePerInterval,null);
 assert.equal(h.priorCount,3);
 assert.deepEqual(h.horizons.map(r=>r.overlap),[1,2,2]);
 assert.equal(h.horizons[0].medianReturnPct,-3);
 assert.equal(h.horizons[0].medianDrawdownPct,-7);
 assert.equal(h.horizons[1].cases[0].first,first.firstObservationDate);
});
test('structural speed uses observed intervals, not elapsed dates or future close',()=>{
 const prices=rows.map((r,i)=>({...r,close:i===1?125:i===4?500:100}));
 assert.ok(Math.abs(priorStructuralCases(example(1,3),[],prices).changePerInterval+10)<1e-9);
 assert.throws(()=>priorStructuralCases(example(1,4),[],prices));
});

test('common structural paths reselect disjoint spans instead of intersecting separate samples',()=>{
 const items=[example(1),example(60),example(62)];
 const h=priorStructuralCases(example(150),items,rows);
 assert.deepEqual(h.horizons[0].cases.map(c=>c.first),[1,60].map(i=>rows[i].date));
 assert.deepEqual(h.common.cases.map(c=>c.first),[1,62].map(i=>rows[i].date));
 assert.equal(h.common.overlap,1);
});
test('common structural paths reject incomplete intermediate results and boundary dates',()=>{
 const missing=example(1);missing.follow.splice(1,1);
 const h=priorStructuralCases(example(150),[missing,example(90)],rows);
 assert.equal(h.common.incomplete,2);
 assert.equal(h.common.cases.length,0);
});
test('common structural paths distinguish zero, either sign change and persistence',()=>{
 const items=[example(1),example(65),example(130)];
 [[-1,2,-3],[1,-1,-2],[0,1,0]].forEach((values,i)=>values.forEach((v,j)=>items[i].follow[j].returnPct=v));
 const h=priorStructuralCases(example(210),items,rows);
 assert.deepEqual(h.common.transitions,[
  {from:5,to:20,turnedPositive:1,turnedNegative:1,sameSign:0,touchesZero:1},
  {from:20,to:60,turnedPositive:0,turnedNegative:1,sameSign:1,touchesZero:1}
 ]);
});
