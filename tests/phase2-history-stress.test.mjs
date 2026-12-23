import test from 'node:test';
import assert from 'node:assert/strict';
import {historyStress,compareStressWindows,publishedFx,marketWindow,attachSessionCoverage} from '../src/analysis/phase2-history-stress.mjs';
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
const dailyFx=rows.map(({date},i)=>({ticker:'USDKRW',date,close:i===20?500:i===91?1100:1000}));
test('whole daily KRW path excludes cash from FX and never doubles the terminal change',()=>{
 const fxRows=publishedFx({format:'PILOT_PUBLIC_HISTORY_V1',rows:[...dailyFx,{ticker:'USD',date:rows[0].date,close:3}]});
 const {total,assets}=run({fxRows});
 assert.equal(total.values[20],440);
 assert.ok(Math.abs(total.mdd+56)<1e-8);
 assert.equal(assets[0].values[20],240);
 assert.ok(Math.abs(total.end-1080)<1e-8);
 assert.equal(total.end,total.values.at(-1));
 assert.throws(()=>run({fxRows,fxPct:2}));
});
test('date lookup never looks ahead or continues after seven days',()=>{
 const r=run({fxRows:dailyFx.filter((_,i)=>i===0||i>=8)});
 assert.equal(r.rates[7].date,rows[0].date);
 assert.throws(()=>run({fxRows:dailyFx.slice(1)}));
 assert.throws(()=>run({fxRows:dailyFx.filter((_,i)=>i===0||i>=9)}));
});
test('price and currency contributions reconcile for each independently rebased window',()=>{
 const fxRows=dailyFx.map((x,i)=>({...x,close:1000+i}));
 const h=structuredClone(data);h.series.TQQQ.rows[91].close=80;
 const [a,b]=compareStressWindows(h,{...settings,fxPct:0,fxRows},[{baseDate:'2024-01-02'}]);
 assert.equal(a.total.price,-160);
 assert.ok(Math.abs(a.total.fx-640*0.091)<1e-8);
 assert.ok(Math.abs(b.total.end-(200+800*1092/1001))<1e-8);
});
test('retained checkpoint detects a shared missing session or observed closure',()=>{
 for(const [baseDate,benchmark,d,closed] of [['2025-01-01','NDX','2025-01-09',true],['2026-10-01','SPX','2026-11-27',false]]){
  const all=rows.map((r,i)=>({...r,date:new Date(Date.parse(baseDate)+i*86400000).toISOString().slice(0,10)}));
  const h=rows=>({series:{[benchmark]:{rows},TQQQ:{rows}}});
  const omit=all.filter(r=>r.date!==d);
  assert.equal(run({baseDate,benchmark},h(closed?omit:all)).checkpoints.length,1);
  assert.throws(()=>run({baseDate,benchmark},h(closed?all:omit)),/거래일/);
 }
});
test('descriptive periods include flat boundaries and a crash even after recovery',()=>{
 for(const [end,type] of [[103,'횡보'],[97,'횡보'],[105,'상승'],[90,'급락 포함'],[95,'하락'],[104,'완만한 상승']])assert.equal(marketWindow([100,end]).type,type);
 assert.equal(marketWindow([100,90,120]).type,'급락 포함');
 assert.equal(marketWindow([100,...Array(20).fill(95),89]).type,'하락');
});
test('observed ETF resets retain volatility loss with a flat stock and shared sector',()=>{
 const etf=rows.map((r,i)=>({...r,close:i===0?100:i===1?120:96}));
 const equity=rows.map((r,i)=>({...r,close:i===1?110:100}));
 const h={series:{NDX:{rows:equity},TSLA:{rows:equity},QLD:{rows:etf}}};
 const r=run({amounts:{QLD:400,TSLA:400},groups:{QLD:'A',TSLA:'A'}},h);
 assert.equal(r.assets[0].price,-16);
 assert.equal(r.assets[1].price,0);
 assert.equal(r.total.end,984);
 assert.equal(r.leveragedPct,40);
 assert.equal(r.groups[0].pct,80);
});
test('bounded schedule honors exceptional closure, early close and the requested calendar end',async()=>{
 const closure={dates:['2025-01-08','2025-01-10'],target:'2025-01-12'};
 const early={dates:['2026-11-25','2026-11-27'],target:'2026-11-27'};
 const [a,b,c]=await attachSessionCoverage([closure,early,{...early,target:'2026-12-05'}]);
 assert.equal(a.schedule.count,2);
 assert.equal(b.schedule.early,1);
 assert.equal(c.schedule.status,'outside');
 await assert.rejects(attachSessionCoverage([{...closure,target:'2025-01-13'}]),/예정 거래일/);
 await assert.rejects(attachSessionCoverage([{...early,dates:['2026-11-25','2026-11-26','2026-11-27']}]),/예정 거래일/);
});
test('common peak and trough separate gains, losses and industry offsets from terminal FX',()=>{
 const r=run({amounts:{TQQQ:500,TSLA:300},groups:{TQQQ:'A',TSLA:' A '},fxPct:-30});
 const d=r.decline;
 assert.deepEqual([d.losses,d.gains,d.change,d.gap],[200,150,-50,0]);
 assert.deepEqual(d.groups,[{name:'A',change:-50,gap:0}]);
 assert.equal(d.items[1].points,15);assert.equal(d.items[0].fx,0);
 assert.equal(d.comparisonDate,'2024-01-22');
 assert.equal(run({amounts:{TSLA:100}}).decline.gap,-50);
});
test('FX interaction is valued at trough holdings, cash held in won',()=>{
 const fxRows=publishedFx({format:'PILOT_PUBLIC_HISTORY_V1',rows:rows.map(({date},i)=>({ticker:'USDKRW',date,close:i===20?500:1000}))});
 const d=run({fxRows}).decline;
 assert.deepEqual([d.opening,d.bottom,d.items[0].price,d.items[0].fx,d.items[0].points],[1000,440,-320,-240,-56]);
 const flat=rows.map(x=>({...x,close:100}));
 assert.equal(run({}, {series:{NDX:{rows},TQQQ:{rows:flat}}}).decline,null);
});
function ratePath(fn){
 return publishedFx({format:'PILOT_PUBLIC_HISTORY_V1',rows:rows.map(({date},i)=>({ticker:'USDKRW',date,close:fn(i)}))});
}
test('independent FX peaks differ from comparisons made over exactly the same dates',()=>{
 const x=run({fxRows:ratePath(i=>i===50?400:1000)}).fxComparison;
 assert.equal(x.same,false);assert.equal(x.daily.trough,rows[50].date);assert.equal(x.fixed.trough,rows[20].date);
 assert.ok(Math.abs(x.delta+16)<1e-8);
 assert.equal(x.dailyWindow.fixedPct,0);assert.equal(x.fixedWindow.delta,0);
 assert.ok(Math.abs(x.dailyWindow.delta+48)<1e-8);
});
test('terminal FX only is not a daily observation, flat and one-sided drawdowns',()=>{
 assert.equal(run({fxPct:15}).fxComparison,null);
 const h={series:{NDX:{rows},TQQQ:{rows:rows.map(x=>({...x,close:1}))}}};
 const flat=run({fxRows:ratePath(()=>1000)},h).fxComparison;
 assert.equal(flat.dailyWindow,null);assert.equal(flat.fixedWindow,null);
 const fx=run({fxRows:ratePath(i=>i>=50?900:1000)},h).fxComparison;
 assert.equal(fx.fixedWindow,null);assert.equal(fx.daily.recovered,null);
 assert.equal(fx.dailyWindow.fixedPct,0);assert.equal(fx.same,false);
});

test('2018 archived NASDAQ closure rejects a synthetic common price on the closure date',()=>{
 const prices=rows.map((r,i)=>({...r,date:new Date(Date.UTC(2018,11,i+1)).toISOString().slice(0,10)}));
 assert.throws(()=>run({baseDate:'2018-12-01'},{series:{NDX:{rows:prices},TQQQ:{rows:prices}}}),/2018-12-05 기존 거래일 근거/);
});
