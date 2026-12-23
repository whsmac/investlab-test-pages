import test from 'node:test';import assert from 'node:assert/strict';
import {reviewSecurityPaths,reviewValuationHistory,SECURITY_PATH_FORMAT} from '../src/analysis/phase2-security-paths.mjs';
const path=[{date:'2024-02-01',fxKrwPerUsd:1100,returnsPct:{A:10,B:0,L:10}},{date:'2024-02-02',fxKrwPerUsd:1200,returnsPct:{A:-10,B:5,L:-10}}];
const packet={format:SECURITY_PATH_FORMAT,ticker:'NDX',baseDate:'2024-01-31',months:3,fxKrwPerUsd:1000,cashKrw:100000,cashUsd:100,instruments:[{id:'A',currency:'USD',quantity:10,price:100,mode:'direct',leverage:null},{id:'B',currency:'KRW',quantity:2,price:100000,mode:'direct',leverage:null},{id:'L',currency:'USD',quantity:5,price:20,mode:'daily-reset-ideal',leverage:2}],scenarios:{optimistic:path,base:path,pessimistic:path},history:[{date:'2023-12-31',valueKrw:1200000,externalNetFlowKrw:null},{date:'2024-01-31',valueKrw:1500000,externalNetFlowKrw:250000}]};
const opt={consent:true,ticker:'NDX',baseDate:'2024-01-31',months:3};
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' != '+b);
test('separate local security and FX effects, daily reset compounds, fixed quantities and cash',()=>{
 const r=reviewSecurityPaths(packet,opt),s=r.scenarios[1],f=s.final;
 approx(r.initialKrw,1500000);approx(s.rows[0].valueKrw,1752000);approx(f.valueKrw,1733200);
 approx(f.instruments[2].price,19.2);approx(f.instruments[0].price,99);
 approx(f.priceEffectKrw,-4000);approx(f.fxEffectKrw,237200);approx(f.priceEffectKrw+f.fxEffectKrw,f.valueKrw-r.initialKrw);
 approx(f.cashKrw,220000);approx(s.maxDrawdownPct,100*(1733200/1752000-1));assert.equal(s.targetDateMatched,false);assert.equal(s.observations,2);
 assert.equal(r.actualHoldings,false);assert.equal(r.calendarVerified,false);assert.equal(r.dailyResetVerified,false);assert.equal(r.actualOrders,false);
});
test('history bridge excludes signed flows without inventing time-weighted returns',()=>{
 const r=reviewSecurityPaths(packet,opt);assert.equal(r.historyLink,'declared-date-value-match');assert.equal(r.history.netFlowKrw,250000);assert.equal(r.history.investmentChangeKrw,50000);assert.equal(r.history.returnPct,null);
 const h=reviewValuationHistory([...packet.history,{date:'2024-02-01',valueKrw:1440000,externalNetFlowKrw:-100000}],{baseDate:'2024-02-01'});assert.equal(h.netFlowKrw,150000);assert.equal(h.investmentChangeKrw,90000);assert.equal(h.rows[2].investmentChangeKrw,40000);
 assert.equal(reviewSecurityPaths({...packet,history:[]},opt).historyLink,'not-supplied');assert.equal(reviewSecurityPaths({...packet,history:packet.history.slice(0,1)},opt).historyLink,'mismatch');
 assert.throws(()=>reviewValuationHistory([{...packet.history[0],externalNetFlowKrw:0}],opt));
 assert.throws(()=>reviewValuationHistory([...packet.history,{date:'2024-02-01',valueKrw:1,externalNetFlowKrw:0}],opt));
});
test('input guards, matching scenario dates, gap guard, and no recovery after ideal wipeout',()=>{
 assert.throws(()=>reviewSecurityPaths(packet,{...opt,consent:false}));assert.throws(()=>reviewSecurityPaths(packet,{...opt,ticker:'SPX'}));assert.throws(()=>reviewSecurityPaths({...packet,account:'private'},opt));
 assert.throws(()=>reviewSecurityPaths({...packet,scenarios:{...packet.scenarios,base:path.slice(0,1)}},opt));
 const gap=[path[0],{...path[1],date:'2024-03-01'}];assert.throws(()=>reviewSecurityPaths({...packet,scenarios:{optimistic:gap,base:gap,pessimistic:gap}},opt),/공백/);
 const zero=[{...path[0],returnsPct:{A:10,B:0,L:-50}},{...path[1],returnsPct:{A:-10,B:5,L:50}}];const r=reviewSecurityPaths({...packet,scenarios:{optimistic:zero,base:zero,pessimistic:zero}},opt);assert.equal(r.scenarios[0].final.instruments[2].price,0);
 assert.throws(()=>reviewSecurityPaths({...packet,instruments:[...packet.instruments,packet.instruments[0]]},opt));
});

test('FX decline affects USD securities and USD cash, not KRW securities',()=>{
 const rows=[{date:'2024-02-01',fxKrwPerUsd:900,returnsPct:{A:0,B:0,L:0}}];
 const r=reviewSecurityPaths({...packet,scenarios:{optimistic:rows,base:rows,pessimistic:rows}},opt),f=r.scenarios[0].final;
 approx(f.valueKrw,1380000);approx(f.priceEffectKrw,0);approx(f.fxEffectKrw,-120000);approx(f.instruments[1].fxEffectKrw,0);
 const duplicate=[rows[0],rows[0]];assert.throws(()=>reviewSecurityPaths({...packet,scenarios:{optimistic:duplicate,base:duplicate,pessimistic:duplicate}},opt));
});

test('fixed input quantities and original cash currencies stay separate from converted valuations',()=>{
 const r=reviewSecurityPaths(packet,opt);
 for(const s of r.scenarios)for(const a of s.rows){
  assert.deepEqual(a.instruments.map(x=>x.quantity),[10,2,5]);
  assert.equal(a.krwCash,100000);assert.equal(a.usdCash,100);
  approx(a.cashKrw,a.krwCash+a.usdCash*a.fxKrwPerUsd);
  approx(a.priceEffectKrw+a.fxEffectKrw,a.valueKrw-r.initialKrw);
 }
 assert.equal(r.actualHoldings,false);assert.equal(r.actualOrders,false);
});

test('888 baseline-only history not confused with zero-flow observed interval; date/value link separate',()=>{
 const one=reviewSecurityPaths({...packet,history:[{date:opt.baseDate,valueKrw:1500000,externalNetFlowKrw:null}]},opt);
 assert.equal(one.historyLink,'declared-date-value-match');assert.equal(one.history.intervalCount,0);assert.equal(one.history.netFlowKrw,null);assert.equal(one.history.investmentChangeKrw,null);assert.equal(one.history.valuationChangeKrw,null);assert.deepEqual(one.historyLinkDetail,{dateMatched:true,valueMatched:true,valueDifferenceKrw:0,intervalCount:0,declaredOnly:true});
 const two=reviewValuationHistory([{date:'2024-01-01',valueKrw:100,externalNetFlowKrw:null},{date:'2024-01-02',valueKrw:100,externalNetFlowKrw:0}],opt);assert.equal(two.intervalCount,1);assert.equal(two.netFlowKrw,0);assert.equal(two.investmentChangeKrw,0);assert.equal(two.valuationChangeKrw,0);assert.equal(two.returnPct,null);
 const mismatch=reviewSecurityPaths({...packet,history:[{date:'2024-01-30',valueKrw:1500000,externalNetFlowKrw:null}]},opt);assert.equal(mismatch.historyLink,'mismatch');assert.equal(mismatch.historyLinkDetail.dateMatched,false);assert.equal(mismatch.historyLinkDetail.valueMatched,true);
 assert.throws(()=>reviewValuationHistory([{date:'1999-12-31',valueKrw:100,externalNetFlowKrw:null}],opt));
 const full=reviewSecurityPaths(packet,opt).history;approx(full.netFlowKrw+full.investmentChangeKrw,full.valuationChangeKrw);
});
test('synchronized drawdown components use peak rates and include USD cash exactly once',()=>{
 const s=reviewSecurityPaths(packet,opt).scenarios[0],x=s.drawdown.impact;
 approx(x.items[0].price,-121000);approx(x.items[0].fx,99000);
 approx(x.items.at(-1).change,10000);
 for(const a of [x,s.finalImpact]){
  approx(a.gains-a.losses,a.change);
  approx(a.items.reduce((n,r)=>n+r.points,0),100*a.change/a.opening);
  for(const r of a.items)approx(r.price+r.fx,r.change);
 }
 assert.ok(x.change<0&&s.finalImpact.change>0);
 approx(s.drawdown.requiredPct,100*(1752000/1733200-1));
 assert.equal(s.drawdown.recoveredAt,null);
});
function oneSeries(values){
 const series=values.map((A,i)=>({date:'2024-02-0'+(i+1),fxKrwPerUsd:1000,returnsPct:{A}}));
 const data={...packet,cashKrw:0,cashUsd:0,instruments:[packet.instruments[0]],scenarios:{optimistic:series,base:series,pessimistic:series}};
 return reviewSecurityPaths(data,opt).scenarios[0];
}
test('base peak, first recovery, repeated peak, no drop and total loss',()=>{
 const d=oneSeries([-50,100,10]).drawdown;
 assert.equal(d.impact.from,opt.baseDate);assert.equal(d.recoveredAt,'2024-02-02');
 approx(d.requiredPct,100);assert.equal(oneSeries([0,10]).drawdown,null);
 assert.equal(oneSeries([0,-100]).drawdown.impact.from,'2024-02-01');
 assert.equal(oneSeries([-100,100]).drawdown.requiredPct,null);
});
test('first recovery excludes later gains and tracks the first relapse against the original high',()=>{
 const x=oneSeries([-50,110,10,-20,50]).drawdown;
 assert.equal(x.rebound.to,'2024-02-02');assert.equal(x.firstBelowAgain,'2024-02-04');
 approx(x.rebound.change,550000);approx(x.gapToPeak,-50000);
 approx(x.rebound.items[0].points,110);
});
test('partial, absent and zero-wealth followups do not fabricate recovery',()=>{
 const d=oneSeries([-50,20]).drawdown;
 assert.equal(d.recoveredAt,null);approx(d.gapToPeak,400000);
 approx(d.rebound.change,100000);assert.equal(d.firstBelowAgain,null);
 assert.equal(oneSeries([-50]).drawdown.rebound,null);
 assert.equal(oneSeries([-100,40]).drawdown.rebound,null);
});
test('rebound applies trough FX to price and counts dollar cash once',()=>{
 const series=[{date:'2024-02-01',fxKrwPerUsd:800,returnsPct:{A:-50}},
  {date:'2024-02-02',fxKrwPerUsd:1100,returnsPct:{A:100}}];
 const data={...packet,instruments:[packet.instruments[0]],scenarios:{optimistic:series,base:series,pessimistic:series}};
 const d=reviewSecurityPaths(data,opt).scenarios[0].drawdown;
 const [a,cash]=d.rebound.items;
 approx(a.price,400000);approx(a.fx,300000);approx(cash.fx,30000);
 approx(d.rebound.change,730000);approx(d.impact.change+d.rebound.change,-d.gapToPeak);
});
test('portfolio recovery may hide an unrecovered instrument, measured on the same dates',()=>{
 const rows=[[-50,-50],[50,150],[500,0]].map(([A,B],i)=>({date:'2024-02-0'+(i+1),fxKrwPerUsd:1000,returnsPct:{A,B}}));
 const instruments=['A','B'].map(id=>({id,price:100,currency:'KRW',quantity:1,mode:'direct',leverage:null}));
 const d=reviewSecurityPaths({...packet,instruments,cashKrw:0,cashUsd:0,scenarios:{optimistic:rows,base:rows,pessimistic:rows}},opt).scenarios[0].drawdown;
 const v=d.versusPeak;
 assert.equal(v.to,'2024-02-02');assert.deepEqual(v.behind,['A']);assert.deepEqual(v.ahead,['B']);
 approx(v.offset,25);approx(v.change,0);
 assert.equal(oneSeries([-20]).drawdown.versusPeak,null);
});
test('cash FX offsets a security loss without becoming a counted security',()=>{
 const rows=[[-60,800],[0,2000]].map(([A,fxKrwPerUsd],i)=>({date:'2024-02-0'+(i+1),fxKrwPerUsd,returnsPct:{A}}));
 const s=reviewSecurityPaths({...packet,instruments:[packet.instruments[0]],cashUsd:200,scenarios:{optimistic:rows,base:rows,pessimistic:rows}},opt).scenarios[0];
 const v=s.drawdown.versusPeak;
 assert.deepEqual(v.behind,['A']);assert.deepEqual(v.ahead,[]);
 approx(v.items[0].price,-600000);approx(v.items[0].fx,400000);
 approx(v.items[1].fx,200000);approx(v.offset,200000);approx(v.change,0);
});
test('unrecovered partial bounce uses last observation and peak opening basis',()=>{
 const d=oneSeries([-50,20]).drawdown;
 assert.equal(d.versusPeak.to,d.rebound.to);approx(d.versusPeak.change,-400000);
 approx(d.versusPeak.items[0].points,-40);approx(d.rebound.items[0].points,20);
});
import './phase2-valuation-bridge.test.mjs';
