import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSecurityPaths,SECURITY_PATH_FORMAT} from '../src/analysis/phase2-security-paths.mjs';
import {connectValuations} from '../src/analysis/phase2-valuation-bridge.mjs';
import {compareAllocationStrategies,compareAllocationFeePaths} from '../src/analysis/phase2-allocation-strategies.mjs';
const basis={ticker:'NDX',baseDate:'2024-01-01',months:3};
const all=f=>Object.fromEntries(['optimistic','base','pessimistic'].map((s,i)=>[s,f(i)]));
const packet={format:SECURITY_PATH_FORMAT,...basis,fxKrwPerUsd:1000,cashKrw:200,cashUsd:0,
 instruments:[{id:'A',currency:'KRW',quantity:8,price:100,mode:'direct',leverage:null}],
 scenarios:all(()=>[{date:'2024-04-01',fxKrwPerUsd:1000,returnsPct:{A:75}}]),
 history:[{date:'2023-12-01',valueKrw:750,externalNetFlowKrw:null},{date:'2024-01-01',valueKrw:1000,externalNetFlowKrw:200}]};
const input={...basis,assets:{growth:600,defensive:100,leveraged:100},cash:200,reserveFloor:50,
 goalPct:10,lossLimitPct:30,buyAsset:'growth',plan:[0,0,0],scenarios:all(i=>[1,2,3].map(()=>({growth:20-i*20,defensive:0,leveraged:0})))};
const config={fixedCashPct:20,riskCashPct:{low:10,neutral:20,high:40},dipThresholds:[10,20],mixWeights:{growth:40,defensive:30,leveraged:10,cash:20},rebalanceEvery:1,riskStates:all(()=>['low','neutral','high'])};
const review=p=>reviewSecurityPaths(p,{...basis,consent:true});
const r=review(packet),a=compareAllocationStrategies(input,config);
test('separates net contributions from past change and uses only the common allocation paths',()=>{
 const b=connectValuations(r,a,true);
 assert.deepEqual([b.opening,b.net,b.past,b.closing,b.pastReturnPct],[750,200,50,1000,null]);
 assert.equal(b.rows.length,18);assert.equal(b.feePct,null);
 assert.deepEqual(b.rows.filter(x=>x.strategy==='hold').map(x=>x.future),[120,0,-120]);
 assert.equal(b.rows.every(x=>x.path.length===3&&x.final===x.path[2].value),true);
});
test('explicit zero and withdrawals stay distinct, transaction costs already deducted once',()=>{
 const net=compareAllocationFeePaths(input,config,{feePct:1,consent:true});
 for(const flow of [0,-150]){
  const h=review({...packet,history:[packet.history[0],{...packet.history[1],externalNetFlowKrw:flow}]});
  const b=connectValuations(h,net,true);
  assert.equal(b.net,flow);assert.equal(b.past,250-flow);
  assert.equal(b.rows[1].future,net.results[0].strategies[1].finalValue-1000);
 }
});
test('refuse stale, unconsented, mismatched and baseline-only inputs',()=>{
 for(const patch of [{ticker:'SPX'},{total:900},{months:6},{baseDate:'2024-01-02'},{targetDate:'2024-04-02'}])
  assert.throws(()=>connectValuations(r,{...a,...patch},true));
 assert.throws(()=>connectValuations(r,a,false));
 assert.throws(()=>connectValuations(r,null,true));
 assert.throws(()=>connectValuations(review({...packet,history:[{...packet.history[1],externalNetFlowKrw:null}]}),a,true));
});

import {valuationChartData} from '../src/analysis/phase2-valuation-bridge.mjs';
test('all paths share the same boundary, with flows removed only once',()=>{
 const b=connectValuations(r,a,true);
 const x=valuationChartData(b,'hold','change');
 assert.deepEqual(x.history.map(x=>x.value),[0,50]);
 assert.deepEqual(x.paths.map(x=>x.points.at(-1).value),[170,50,-70]);
 assert.ok(x.paths.every(p=>p.points[0]===x.history.at(-1)));
 assert.deepEqual(valuationChartData(b,'hold','value').paths.map(p=>p.points.at(-1).value),[1120,1000,880]);
 assert.throws(()=>valuationChartData(b,'missing','value'));
 assert.throws(()=>valuationChartData(b,'hold','return'));
});
test('non-month-end drift prevented, invalid intermediate prices and months withheld',()=>{
 const start='2024-01-31',a2=compareAllocationStrategies({...input,baseDate:start},config);
 const r2={...r,baseDate:start,targetDate:'2024-04-30',history:{...r.history,lastDate:start,rows:[r.history.rows[0],{...r.history.rows[1],date:start}]}};
 assert.deepEqual(connectValuations(r2,a2,true).rows[0].path.map(x=>x.date),['2024-02-29','2024-03-31','2024-04-30']);
 for(const patch of [{value:null},{value:-1},{month:2}]){
  const changed=structuredClone(a);Object.assign(changed.results[0].strategies[0].rows[0],patch);
  assert.throws(()=>connectValuations(r,changed,true));
 }
});

import {compareValuationPaths} from '../src/analysis/phase2-valuation-bridge.mjs';
test('1128 two strategies share historical cash flows, fees and dates without charging twice',()=>{
 for(const feePct of [0,2]){
  const net=compareAllocationFeePaths(input,config,{feePct,consent:true});
  const b=connectValuations(r,net,true);
  for(const scenario of ['optimistic','base','pessimistic']){
   const pair=(mode,x='mixed',y='hold')=>compareValuationPaths(b,x,y,scenario,mode);
   const value=pair('value'),change=pair('change'),reverse=pair('value','hold','mixed');
   assert.equal(value.history.at(-1).value,1000);
   assert.equal(change.history.at(-1).value,50);
   assert.ok(change.paths.every(row=>row.points[0]===change.history.at(-1)));
   assert.equal(change.deltas[0].delta,0);
   for(const [i,x] of value.deltas.entries()){
    assert.ok(Math.abs(x.delta-change.deltas[i].delta)<1e-8);
    assert.ok(Math.abs(x.delta+reverse.deltas[i].delta)<1e-8);
   }
   const expected=b.rows.find(row=>row.strategy==='mixed'&&row.scenario===scenario);
   assert.ok(Math.abs(expected.vsHold-change.deltas.at(-1).delta)<1e-8);
  }
 }
});
test('1128 block duplicate strategies, missing scenarios, inconsistent dates or amounts',()=>{
 const b=connectValuations(r,a,true);
 const pair=()=>compareValuationPaths(b,'mixed','hold','base','value');
 assert.throws(()=>compareValuationPaths(b,'hold','hold','base','value'));
 const x=b.rows.find(row=>row.strategy==='mixed'&&row.scenario==='base');
 const point=x.path[0],date=point.date;
 point.date='2024-02-02';assert.throws(pair);
 point.date=date;point.value=NaN;assert.throws(pair);
 x.scenario='optimistic';assert.throws(pair);
});

import {valuationWindow} from '../src/analysis/phase2-valuation-bridge.mjs';
test('selected starting value excludes the flow into it and leaves same-market strategy differences unchanged',()=>{
 const h=review({...packet,history:[packet.history[0],{date:'2023-12-15',valueKrw:700,externalNetFlowKrw:-100},{...packet.history[1],externalNetFlowKrw:300}]});
 const b=connectValuations(h,compareAllocationFeePaths(input,config,{feePct:1,consent:true}),true);
 const all=valuationWindow(b,b.start),later=valuationWindow(b,'2023-12-15');
 assert.deepEqual([all.increases,all.decreases,all.net,all.past],[300,-100,200,50]);
 assert.deepEqual([later.opening,later.net,later.past,later.observations[0].flow],[700,300,0,null]);
 assert.equal(b.observations[1].flow,-100);
 const pair=x=>compareValuationPaths(x,'mixed','hold','base','change');
 assert.deepEqual(pair(all).deltas,pair(later).deltas);
 assert.equal(pair(later).paths[0].points[3].value,b.rows.find(x=>x.scenario==='base'&&x.strategy==='mixed').future);
 assert.throws(()=>valuationWindow(b,b.end));assert.throws(()=>valuationWindow(b,'2023-12-14'));
});
test('zero interval flow is present while missing flow blocks recalculation',()=>{
 const b=connectValuations(review({...packet,history:[packet.history[0],{...packet.history[1],externalNetFlowKrw:0}]}),a,true);
 assert.equal(valuationWindow(b,b.start).past,250);
 b.observations[1].flow=null;assert.throws(()=>valuationWindow(b,b.start));
});
import {valuationBreakdown as parts} from '../src/analysis/phase2-valuation-bridge.mjs';
test('valuation changes reconcile flows, net performance and separately reported costs at every horizon',()=>{
 const net=compareAllocationFeePaths(input,config,{feePct:1,consent:true});
 const b=connectValuations(r,net,true);
 const rows=parts(b,'mixed','optimistic');
 const path=net.results[0].strategies.find(s=>s.strategy==='mixed').rows;
 for(const [i,x] of rows.entries()){
  assert.equal(x.cost,path[i].cumulativeFee);assert.ok(x.cost>0);
  assert.equal(x.future,path[i].value-1000);
  assert.equal(x.investment,50+x.future);assert.equal(x.change,x.investment+200);
 }
 assert.equal(parts(connectValuations(r,a,true),'hold','base')[0].cost,null);
});
test('declared bridge offset never enters investment, withdrawals and gains retain sign',()=>{
 const b=connectValuations(r,a,true);
 const h={...b,closing:999.995,net:-50,past:299.995};
 const x=parts(h,'hold','pessimistic').at(-1);
 assert.ok(Math.abs(x.offset-.005)<1e-9);
 assert.ok(Math.abs(x.investment-179.995)<1e-9);
 assert.equal(x.change,130);
 assert.throws(()=>parts({...h,net:0},'hold','base'));
});
test('absolute spread and crossing are separate, signed changes telescope',()=>{
 const b=connectValuations(r,a,true);
 for(const row of b.rows.filter(x=>x.scenario==='base'&&['hold','mixed'].includes(x.strategy)))
  row.path.forEach((p,i)=>p.value=1000+(row.strategy==='mixed'?[10,-4,4][i]:0));
 const v=compareValuationPaths(b,'mixed','hold','base','value');
 assert.deepEqual(v.intervals.map(x=>x.step),[10,-14,8]);
 assert.deepEqual(v.intervals.map(x=>x.width),['wider','narrower','stable']);
 assert.deepEqual(v.intervals.map(x=>x.switched),[false,true,true]);
 assert.ok(v.intervals.every(x=>x.costDelta===null));
 assert.equal(v.intervals.reduce((n,x)=>n+x.step,0),v.deltas.at(-1).delta);
});
test('swapping the strategies reverses signed fee and value changes without changing the width',()=>{
 const b=connectValuations(r,compareAllocationFeePaths(input,config,{feePct:1,consent:true}),true);
 const x=compareValuationPaths(b,'periodic','hold','optimistic','value');
 const y=compareValuationPaths(b,'hold','periodic','optimistic','change');
 x.intervals.forEach((p,i)=>{
  assert.equal(p.width,y.intervals[i].width);
  assert.ok(p.costDelta>0&&p.costDelta+y.intervals[i].costDelta===0);
  assert.equal(p.step+y.intervals[i].step,0);
 });
});

test('initial allocation plus incremental differences reconciles to every cumulative cost gap',()=>{
 const net=compareAllocationFeePaths(input,config,{feePct:1,consent:true});
 const bridge=connectValuations(r,net,true);
 const compare=(x,y)=>compareValuationPaths(bridge,x,y,'optimistic','value').intervals;
 const forward=compare('periodic','hold'),reverse=compare('hold','periodic');
 let gap=forward[0].initialCostDelta;
 assert.ok(gap>0);assert.equal(gap,-reverse[0].initialCostDelta);
 for(const [i,x] of forward.entries()){
  if(i)assert.equal(x.initialCostDelta,null);
  gap+=x.periodCostDelta;
  assert.ok(Math.abs(gap-x.costDelta)<1e-8);
  assert.equal(x.periodCostDelta+reverse[i].periodCostDelta,0);
 }
});
test('no fee assumption and explicit zero remain distinct at every checkpoint',()=>{
 for(const [allocation,expected] of [[a,null],[compareAllocationFeePaths(input,config,{feePct:0,consent:true}),0]]){
  const x=compareValuationPaths(connectValuations(r,allocation,true),'mixed','hold','base','change');
  assert.equal(x.intervals[0].initialCostDelta,expected);
  assert.ok(x.intervals.every(t=>t.periodCostDelta===expected));
 }
});
test('invalid or decreasing cumulative costs cannot appear as a fee advantage',()=>{
 for(const change of [s=>s.initialFee=null,s=>s.rows[1].cumulativeFee=-1,s=>s.rows[0].fee+=1,s=>s.totalFee+=1]){
  const net=compareAllocationFeePaths(input,config,{feePct:1,consent:true});
  change(net.results[0].strategies[0]);
  assert.throws(()=>connectValuations(r,net,true),/비용/);
 }
});

test('valuation direction distinguishes withdrawals, deposits and complete offsets without inferring performance rates',()=>{
 const b=connectValuations(r,a,true);
 const observations=[750,700,800,800,1000].map((value,i)=>({
  value,date:['2023-12-01','2023-12-05','2023-12-10','2023-12-15','2024-01-01'][i],
  flow:[null,-100,120,-10,200][i]
 }));
 const window=valuationWindow({...b,observations},observations[0].date);
 assert.deepEqual(window.offsets.map(x=>x.kind),['opposite','opposite','cancelled','flow-only']);
 assert.deepEqual(window.offsets.map(x=>x.investment),[50,-20,10,0]);
 assert.equal(window.past,40);assert.equal(window.pastReturnPct,null);
 const cropped=valuationWindow(window,observations[2].date);
 assert.deepEqual(cropped.offsets,window.offsets.slice(2));
 assert.equal(cropped.past,10);
});
test('same-direction flows and unchanged zero flows do not create a false reversal',()=>{
 const b=connectValuations(r,a,true);
 const observations=[{date:'2023-12-01',value:750,flow:null},{date:'2023-12-02',value:750,flow:0},
  {date:'2024-01-01',value:1000,flow:50}];
 assert.deepEqual(valuationWindow({...b,observations},observations[0].date).offsets,[]);
});
import {valuationSigns} from '../src/analysis/phase2-valuation-bridge.mjs';
test('a deposit can conceal a loss at every projected checkpoint',()=>{
 const b=connectValuations(r,a,true);
 const x=valuationSigns(b,'hold','pessimistic');
 assert.deepEqual(x.different.map(p=>p.date),['2024-02-01','2024-03-01','2024-04-01']);
 assert.deepEqual(x.turns,[{date:'2024-02-01',negative:true}]);
 assert.equal(x.different[0].investment,-70);
 assert.equal(x.different[0].change,130);
});
test('recovery to exact zero and a renewed loss count separately despite deposits',()=>{
 const h=review({...packet,history:[packet.history[0],{...packet.history[1],externalNetFlowKrw:310}]});
 const paths=compareAllocationStrategies({...input,scenarios:all(()=>[10,0,20].map(growth=>({growth,defensive:0,leveraged:0})))},config);
 const x=valuationSigns(connectValuations(h,paths,true),'hold','base');
 assert.deepEqual(x.different.map(p=>p.date),['2024-01-01','2024-02-01','2024-03-01']);
 assert.deepEqual(x.turns.map(p=>p.negative),[false,true,false]);
});
test('withdrawals can reverse valuation direction without an investment loss',()=>{
 const h=review({...packet,history:[{...packet.history[0],valueKrw:1050},{...packet.history[1],externalNetFlowKrw:-100}]});
 const x=valuationSigns(connectValuations(h,a,true),'hold','base');
 assert.equal(x.different.length,4);
 assert.deepEqual(x.turns,[]);
});
function recoveryFixture(values){
 const h=review({...packet,history:[packet.history[0],{...packet.history[1],externalNetFlowKrw:310}]});
 return connectValuations(h,compareAllocationStrategies({...input,scenarios:all(()=>values.map(growth=>({growth,defensive:0,leveraged:0})))},config),true);
}
test('first recovery and subsequent losses are paired by strategy, independent of display mode',()=>{
 const b=recoveryFixture([10,0,20]);
 const x=compareValuationPaths(b,'hold','mixed','base','value').recovery;
 assert.deepEqual(x[0],{strategy:'hold',first:'2024-02-01',relapsed:true,atEnd:true,laterCount:2});
 assert.deepEqual(compareValuationPaths(b,'mixed','hold','base','change').recovery,[x[1],x[0]]);
});
test('final-only recovery, no recovery, and relapse ending below zero are distinct',()=>{
 const check=values=>compareValuationPaths(recoveryFixture(values),'hold','mixed','base','value').recovery[0];
 assert.deepEqual(check([0,0,10]),{strategy:'hold',first:'2024-04-01',relapsed:false,atEnd:true,laterCount:0});
 assert.equal(check([0,0,0]).first,null);
 assert.equal(check([20,20,0]).atEnd,false);
 assert.equal(check([20,20,0]).relapsed,true);
});
test('no prior loss means no recovery claim even if the future goes negative',()=>{
 for(const flow of [200,250]){
  const h=review({...packet,history:[packet.history[0],{...packet.history[1],externalNetFlowKrw:flow}]});
  assert.equal(compareValuationPaths(connectValuations(h,a,true),'hold','mixed','pessimistic','change').recovery,null);
 }
});
import {valuationRange,historyPreset} from '../src/analysis/phase2-valuation-bridge.mjs';
test('one and two calendar years use real points and clamp leap day',()=>{
 const b={end:'2024-02-29',observations:['2021-12-01','2022-03-02','2023-02-28','2024-02-29'].map(date=>({date}))};
 assert.deepEqual(historyPreset(b,1),{boundary:'2023-02-28',start:'2023-02-28',available:true});
 assert.deepEqual(historyPreset(b,2),{boundary:'2022-02-28',start:'2022-03-02',available:true});
 b.observations.splice(2,1);
 assert.equal(historyPreset(b,1).available,false);
 assert.equal(historyPreset(b,1).start,'2022-03-02');
 assert.throws(()=>historyPreset(b,3));
});
test('36 month prefix clips both strategies, costs, recovery and terminal state without updating original',()=>{
 const b=connectValuations(r,a,true);
 // Expand the synthetic evaluation dates, keeping the same three values.
 b.target='2027-01-01';
 for(const row of b.rows)row.path.forEach((p,i)=>{p.month=(i+1)*12;p.date=(2025+i)+'-01-01';});
 const before=JSON.stringify(b);
 for(const month of [12,24,36]){
  const cut=valuationRange(b,b.start,month);
  const x=compareValuationPaths(cut,'hold','mixed','base','value');
  assert.equal(x.intervals.length,month/12);
  assert.equal(x.deltas.at(-1).date,cut.target);
  assert.equal(valuationSigns(cut,'hold','base').rows.length,month/12);
 }
 assert.equal(JSON.stringify(b),before);
 assert.throws(()=>valuationRange(b,b.start,6));
 b.rows.at(-1).path[1].date='2026-01-02';
 assert.throws(()=>valuationRange(b,b.start,12));
});
test('later recovery cannot leak into the selected horizon',()=>{
 const b=recoveryFixture([0,10,0]);
 const pair=m=>compareValuationPaths(valuationRange(b,b.start,m),'hold','mixed','base','change').recovery[0];
 assert.equal(pair(1).first,null);
 assert.equal(pair(2).laterCount,0);
 assert.equal(pair(2).relapsed,false);
 assert.equal(pair(3).relapsed,true);
});
test('each displayed return and hold gap uses the visible checkpoint including costs',()=>{
 const net=compareAllocationFeePaths(input,config,{feePct:1,consent:true});
 const b=connectValuations(r,net,true);
 for(const m of [1,2,3]){
  const view=valuationRange(b,b.start,m);
  for(const x of view.rows){
   const value=b.rows.find(t=>t.strategy===x.strategy&&t.scenario===x.scenario).path[m-1].value;
   const held=b.rows.find(t=>t.strategy==='hold'&&t.scenario===x.scenario).path[m-1].value;
   assert.equal(x.vsHold,value-held);
   assert.ok(Math.abs(x.returnPct-(value/1000-1)*100)<1e-8);
  }
 }
});

import {HISTORY_FORMAT,reviewHistoryOnly} from '../src/analysis/phase2-security-paths.mjs';
import {valuationAt} from '../src/analysis/phase2-valuation-bridge.mjs';
const only={format:HISTORY_FORMAT,history:packet.history},options={...basis,consent:true};
test('22-39 valuations alone use exactly the same six strategies, dates and cash changes',()=>{
 const linked=connectValuations(reviewHistoryOnly(only,options),a,true);
 assert.deepEqual(linked,connectValuations(r,a,true));
 const v=valuationRange(linked,linked.start,2);
 assert.equal(valuationAt(v,v.start).interval,null);
 assert.equal(valuationAt(v,v.end).interval,50);
 const x=valuationAt(v,v.target,'optimistic');
 assert.equal(x.strategies.length,6);
 for(const y of x.strategies){
  assert.equal(y.investment,50+y.future);
  assert.equal(y.vsHold,y.value-x.strategies.find(z=>z.strategy==='hold').value);
 }
 assert.throws(()=>valuationAt(v,linked.target,'base'));
 assert.throws(()=>valuationAt(v,v.target,'unknown'));
});
test('22-39 partial history, identifiers, mismatches and missing cash flows cannot link',()=>{
 assert.throws(()=>reviewHistoryOnly(only,{...options,consent:false}));
 assert.throws(()=>reviewHistoryOnly({...only,account:'x'},options));
 for(const change of [{date:'2023-12-31'},{externalNetFlowKrw:null},{valueKrw:999},{valueKrw:0}]){
  const sample=structuredClone(only);Object.assign(sample.history[1],change);
  assert.throws(()=>connectValuations(reviewHistoryOnly(sample,options),a,true));
 }
});
