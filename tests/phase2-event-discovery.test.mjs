import test from 'node:test';import assert from 'node:assert/strict';
import {discoverMoves,eventCountMatrix,movingAverageEvents,monthlyFiveMA,eventPeriodStart,splitEventRows,resolveEventResearchRange,resolveEventThresholds} from '../src/analysis/phase2-event-discovery.mjs';
const rows=(prices,start='2020-01-01')=>prices.map((close,i)=>({date:new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10),close}));
const opts={ticker:'NDX',from:'2020-01-01',to:'2020-12-31'};
test('1-day return uses previous close, both thresholds preserved but one cluster',()=>{const r=discoverMoves(rows([100,94,95,101,100]),{...opts,windows:[1],thresholds:[3,5]});assert.equal(r.hits.length,4);assert.equal(r.events.length,2);assert.equal(r.events.find(x=>x.direction==='down').hits.length,2);assert.ok(Math.abs(r.events.find(x=>x.direction==='down').strongestReturnPct+6)<1e-8);});
test('overlapping same direction grouped, disjoint or opposite not merged; future not in counts',()=>{const data=rows([100,95,90,89,95,100,92]);const r=discoverMoves(data,{...opts,to:data[4].date,windows:[1,3],thresholds:[3]});assert.ok(r.hits.every(x=>x.date<=data[4].date));assert.ok(r.events.some(x=>x.direction==='up'));assert.ok(r.events.every(x=>x.hits.every(h=>h.direction===x.direction)));});
test('missing values and long gaps stop returns and follow-up',()=>{const d=rows([100,90,null,70,80]);const r=discoverMoves(d,{...opts,windows:[1],thresholds:[5]});assert.equal(r.hits.length,2);assert.equal(r.events.find(x=>x.direction==='down').follow[0].status,'not-observed');assert.equal(splitEventRows(d).length,2);assert.equal(splitEventRows([{date:'2020-01-01',close:10},{date:'2020-01-20',close:20}]).length,2);});
test('9 profiles x 4 scopes with counts; dates clamp leap years',()=>{const d=rows([100,90,100,110,100]);assert.equal(eventCountMatrix(d,{ticker:'SPX',through:d.at(-1).date}).length,36);assert.equal(eventPeriodStart('2024-02-29',12),'2023-02-28');});
test('daily MA warmup preserved regardless visible period; 1/3/5 confirmation is separate later observation',()=>{const d=rows([...Array(30).fill(100),90,89,88,110,111,112]);const r=movingAverageEvents(d,{...opts,periods:[20]});const e=r.events.find(x=>x.direction==='down');assert.equal(e.date,d[30].date);assert.deepEqual(e.confirm.map(x=>x.status),['confirmed','confirmed','failed']);assert.equal(e.confirm[1].date,d[32].date);const restricted=movingAverageEvents(d,{...opts,from:d[30].date,periods:[20]});assert.deepEqual(restricted.events,r.events);});
test('monthly MA excludes last month and uses actual month buckets, no daily substitute',()=>{const d=rows(Array.from({length:220},(_,i)=>i<180?100:90));const r=monthlyFiveMA(d,opts);assert.ok(r.series.some(x=>x.ma===100));assert.ok(r.pending.length===1);assert.ok(r.events.every(x=>x.confirmationDate>x.date));assert.ok(r.series.every(x=>x.date<r.pending[0].date));assert.equal(r.modelEligible,false);});

test('monthly follow uses completed future month buckets; unfinished month stays provisional',()=>{const d=rows(Array.from({length:480},(_,i)=>i<180?100:90));const r=monthlyFiveMA(d,{ticker:'NDX',from:d[0].date,to:d.at(-1).date});const e=r.events.find(x=>x.direction==='down');assert.ok(e);assert.deepEqual(e.follow.map(x=>x.months),[1,3,6,12]);assert.equal(e.follow[0].status,'observed');assert.ok(e.follow[0].confirmationDate>e.follow[0].date);assert.equal(e.follow.at(-1).status,'not-observed');assert.ok(Number.isFinite(r.pending.at(-1).ma));assert.equal(r.pending.at(-1).status,'month-end-unconfirmed');});

test('explicit as-of caps move follow-up, with post-cutoff suffix unable to change result',()=>{
 const d=rows([100,90,95,110,120,130]);const to=d[1].date,asOf=d[2].date;
 const o={...opts,to,asOf,windows:[1],thresholds:[3]};
 const r=discoverMoves(d,o);assert.deepEqual(r,discoverMoves(d.slice(0,3),o));
 const e=r.events[0];assert.equal(e.follow[0].date,asOf);assert.equal(e.follow[1].status,'not-observed');
 assert.equal(discoverMoves(d,{...o,asOf:undefined}).events[0].follow[1].status,'observed');
 assert.throws(()=>discoverMoves(d,{...o,asOf:d[0].date}),/기준일/);
});
test('explicit as-of caps daily MA confirmation and follow-up',()=>{
 const d=rows([...Array(30).fill(100),90,89,88,110,111,112]);const o={...opts,to:d[30].date,asOf:d[31].date,periods:[20]};
 const r=movingAverageEvents(d,o);assert.deepEqual(r,movingAverageEvents(d.slice(0,32),o));
 const e=r.events.find(x=>x.direction==='down');assert.deepEqual(e.confirm.map(x=>x.status),['confirmed','not-observed','not-observed']);
 assert.equal(e.follow[0].status,'observed');assert.equal(e.follow[1].status,'not-observed');
});
test('monthly as-of withholds next-month confirmation and later outcomes until available',()=>{
 const d=rows(Array.from({length:480},(_,i)=>i<180?100:90));
 const all=monthlyFiveMA(d,{...opts,to:d.at(-1).date});const e=all.events.find(x=>x.direction==='down');assert.ok(e);
 const o={...opts,to:e.date,asOf:e.date};const pending=monthlyFiveMA(d,o);
 assert.ok(!pending.events.some(x=>x.id===e.id));assert.equal(pending.pending.at(-1).date,e.date);
 const confirmed=monthlyFiveMA(d,{...o,asOf:e.confirmationDate});
 const found=confirmed.events.find(x=>x.id===e.id);assert.ok(found);
 assert.ok(found.follow.every(x=>x.status==='not-observed'));
 assert.deepEqual(confirmed,monthlyFiveMA(d.filter(r=>r.date<=e.confirmationDate),{...o,asOf:e.confirmationDate}));
});

test('2000 inclusive boundary excludes every older warmup and event; preserves input bytes and later warmup',()=>{const old=rows(Array(35).fill(100),'1999-11-27'),future=rows([50,51,52,53,54,55,56],'2000-01-01');const mixed=[...old,...future],snapshot=JSON.stringify(mixed),o={ticker:'NDX',from:'2000-01-01',to:future.at(-1).date};assert.equal(old.at(-1).date,'1999-12-31');assert.deepEqual(splitEventRows(mixed),[future]);assert.deepEqual(discoverMoves(mixed,{...o,windows:[1],thresholds:[3]}),discoverMoves(future,{...o,windows:[1],thresholds:[3]}));assert.equal(discoverMoves(mixed,{...o,windows:[1]}).coverage.completeWindowCounts[1],6);const ma=movingAverageEvents(mixed,{...o,periods:[5]});assert.equal(ma.series[0].ma[5],null);assert.equal(ma.series[4].ma[5],52);assert.deepEqual(ma,movingAverageEvents(future,{...o,periods:[5]}));assert.deepEqual(monthlyFiveMA(mixed,o),monthlyFiveMA(future,o));assert.equal(eventPeriodStart('2000-01-15',120),'2000-01-01');assert.ok(eventCountMatrix(mixed,{ticker:'NDX',through:future.at(-1).date}).every(x=>x.from==='2000-01-01'));for(const fn of [discoverMoves,movingAverageEvents,monthlyFiveMA])assert.throws(()=>fn(mixed,{...o,from:'1999-12-31'}));assert.equal(JSON.stringify(mixed),snapshot);});

test('608 explicit event date range intersects supplied coverage and keeps separate follow-up cutoff',()=>{const d=rows([100,90,105,104,103,102]);const range=resolveEventResearchRange(d[1].date,d[2].date,d[0].date,d.at(-1).date);assert.deepEqual(range,{from:d[1].date,to:d[2].date,asOf:d.at(-1).date,clipped:false});const {clipped,...r}=range;const a=discoverMoves(d,{ticker:'NDX',...r,windows:[1],thresholds:[3]});assert.deepEqual(a.hits.map(x=>x.date),[d[1].date,d[2].date]);assert.ok(a.events.every(e=>e.date<=r.to));assert.equal(a.events.find(e=>e.date===d[2].date).follow.find(x=>x.sessions===3).date,d.at(-1).date);assert.deepEqual(resolveEventResearchRange('2019-01-01','2021-01-01',d[0].date,d.at(-1).date),{from:d[0].date,to:d.at(-1).date,asOf:d.at(-1).date,clipped:true});assert.equal(resolveEventResearchRange('2021-01-01','2021-02-01',d[0].date,d.at(-1).date),null);for(const [a,b] of [['1999-12-31','2020-01-01'],['2020-02-30','2020-03-01'],['2020-02-01','2020-01-01'],['','2020-01-01']])assert.throws(()=>resolveEventResearchRange(a,b,d[0].date,d.at(-1).date));});

test('609 independent index threshold selection preserves common defaults and rejects invalid conditions',()=>{assert.deepEqual(resolveEventThresholds('NDX','both'),[3,5]);assert.deepEqual(resolveEventThresholds('SPX','both'),[3,5]);const selection={NDX:'3',SPX:'1.5'},d=rows([100,102,100,104,100]);const run=ticker=>discoverMoves(d,{...opts,ticker,windows:[1],thresholds:resolveEventThresholds(ticker,'individual',selection)});assert.equal(run('NDX').hits.length,2);assert.equal(run('SPX').hits.length,4);assert.deepEqual(resolveEventThresholds('SPX','individual',{NDX:'3',SPX:'both'}),[3,5]);for(const value of ['','0','16','NaN','2.1','individual'])assert.throws(()=>resolveEventThresholds('NDX','individual',{NDX:value}));assert.throws(()=>resolveEventThresholds('QQQ','both'));});
