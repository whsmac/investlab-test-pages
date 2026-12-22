import test from 'node:test';
import assert from 'node:assert/strict';
import {historyStress,compareStressWindows} from '../src/analysis/phase2-history-stress.mjs';
const rows=Array.from({length:100},(_,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close:i===20?60:100}));
const data={series:{NDX:{rows},TQQQ:{rows},SPX:{rows:rows.map(r=>({...r,close:10}))},TSLA:{rows:rows.map(r=>({...r,close:r.close===60?150:100}))}}};
const run=(opts={},h=data)=>historyStress(h,{baseDate:'2024-01-01',months:3,amounts:{TQQQ:800},cash:200,benchmark:'NDX',...opts});
test('observed product drawdown, recovery, cash excluded from end FX',()=>{
 const {total,assets,dates}=run({fxPct:-10});
 assert.equal(dates.at(-1),'2024-04-01');
 assert.equal(total.values[20],680);
 assert.ok(Math.abs(total.mdd+32)<1e-8);
 assert.equal(assets[0].mdd,-40);
 assert.deepEqual([total.peak,total.trough,total.recovered],['2024-01-20','2024-01-21','2024-01-22']);
 assert.equal(total.end,920);
 assert.equal(total.fx,-80);
 assert.equal(assets[0].correlation,1);
 assert.ok(assets[0].volatility>total.volatility);
});
test('mixed exposure and portfolio aggregation',()=>{
 const r=run({amounts:{TQQQ:500,TSLA:300,QLD:0},groups:{TQQQ:'A',TSLA:' A '}});
 assert.equal(r.assets[1].correlation<0,true);
 assert.equal(r.total.values[20],950);
 assert.equal(r.leveragedPct,50);
 assert.deepEqual(r.groups,[{name:'A',pct:80}]);
 assert.equal(run({benchmark:'SPX'}).total.correlation,null);
});
test('future recovery excluded and FX applies after price change',()=>{
 const h=structuredClone(data);
 h.series.TQQQ.rows[91].close=50;
 const a=run({fxPct:10},h).total;
 assert.equal(a.recovered,undefined);
 assert.equal(a.end,640);
 assert.equal(a.price,-400);
});
test('gaps, duplicates, bad amounts and unavailable windows fail closed',()=>{
 for(const patch of [{cash:-1},{fxPct:-100},{amounts:{TSLA:NaN}},{amounts:{}},{amounts:{XYZ:1}},{benchmark:'USD'}])assert.throws(()=>run(patch));
 for(const bad of [rows.slice(1),[...rows,rows[20]],rows.filter((_,i)=>i!==5)])assert.throws(()=>run({},{series:{...data.series,TQQQ:{rows:bad}}}));
 assert.throws(()=>run({},{...data,asOf:'2024-03-31'}));
});
const settings={baseDate:'2024-01-01',months:3,benchmark:'NDX',amounts:{TQQQ:800},cash:200,fxPct:-10};
test('identical capital and horizon, separate FX, no leaked position overrides',()=>{
 const [a,b,c]=compareStressWindows(data,settings,[{baseDate:'2024-01-02',fxPct:5,cash:999,months:36,amounts:{TSLA:1}},{baseDate:'2024-01-03'}]);
 assert.deepEqual([a.total.end,b.total.end,c.total.end],[920,1040,1000]);
 assert.equal(b.dates.at(-1),'2024-04-02');
 assert.equal(b.benchmarkPct,0);
 assert.equal(b.pricePct,0);
 assert.ok(Math.abs(b.returnPct-4)<1e-8);
});
test('duplicate start or incomplete alternative cannot produce a partial comparison',()=>{
 for(const d of ['2024-01-01','2024-02-01'])assert.throws(()=>compareStressWindows(data,settings,[{baseDate:d}]));
});
