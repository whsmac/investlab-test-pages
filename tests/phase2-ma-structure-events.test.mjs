import test from 'node:test';import assert from 'node:assert/strict';
import {discoverMAStructure,MA_STRUCTURE_KINDS,resolveMAStructureSelection} from '../src/analysis/phase2-ma-structure-events.mjs';
const rows=prices=>prices.map((close,i)=>({date:new Date(Date.UTC(2020,0,1+i)).toISOString().slice(0,10),close}));
const opts=d=>({ticker:'NDX',from:d[0].date,to:d.at(-1).date,periods:[5,10],pairs:[[5,10]],gapThresholds:{5:[3]},slopeSessions:2,slopeFlatPct:0,sequenceSessions:5,failureSessions:5});
test('pair, sequence, slope, order and gap candidates use observed SMA only',()=>{const d=rows([...Array(20).fill(100),110,120,125,130,135,130,90,85,80,75,70]);const r=discoverMAStructure(d,opts(d));for(const k of ['ma-pair','ma-sequence','ma-slope','ma-order','ma-gap'])assert.ok(r.events.some(e=>e.kind===k),k);assert.equal(r.modelEligible,false);assert.equal(new Set(r.events.map(e=>e.id)).size,r.events.length);assert.ok(r.events.every(e=>e.date<=d.at(-1).date));});
test('failure dated on opposite-side observation rather than original crossing',()=>{const d=rows([...Array(20).fill(100),110,90,91,92]);const r=discoverMAStructure(d,{...opts(d),kinds:['ma-failure']});const e=r.events.find(e=>e.period===5&&e.failedDirection==='up');assert.ok(e);assert.equal(e.firstCrossDate,d[20].date);assert.equal(e.date,d[21].date);assert.equal(e.elapsedSessions,1);});
test('cutoff prevents future signals and future follow outcomes; prefix invariant for signals',()=>{const d=rows([...Array(20).fill(100),110,90,120,130,80,70,60,90]);const o={...opts(d),to:d[22].date};const a=discoverMAStructure(d,o),b=discoverMAStructure(d.slice(0,23),o);assert.deepEqual(a,b);assert.ok(a.events.every(e=>e.follow.every(f=>f.date===null||f.date<=o.to)));const full=discoverMAStructure(d,opts(d));const strip=e=>{const {follow,...s}=e;return s;};assert.deepEqual(full.events.filter(e=>e.date<=o.to).map(strip),a.events.map(strip));});
test('explicit gaps reset MA warmup and pending crossings',()=>{const d=rows([...Array(20).fill(100),110,null,90,89]);const r=discoverMAStructure(d,opts(d));assert.ok(r.events.every(e=>e.date<d[21].date));});
test('type filter and scope preserve earlier warmup; invalid settings rejected',()=>{const d=rows([...Array(20).fill(100),110,90,95,105]);const o={...opts(d),kinds:['ma-gap']};const a=discoverMAStructure(d,o);const b=discoverMAStructure(d,{...o,from:d[21].date});assert.deepEqual(b.events,a.events.filter(e=>e.date>=d[21].date));assert.throws(()=>discoverMAStructure(d,{...o,pairs:[[10,5]]}));assert.throws(()=>discoverMAStructure(d,{...o,kinds:['unknown']}));assert.throws(()=>discoverMAStructure(d,{...o,periods:[5,5]}));assert.equal(MA_STRUCTURE_KINDS.length,6);});

test('default is unchanged, eight periods offer 28 unique ordered pairs, custom selection validates',()=>{
 const base=resolveMAStructureSelection();assert.deepEqual(base,{periods:[20,50,120,200],pairs:[[20,50],[50,200]]});
 const all=resolveMAStructureSelection('all');assert.deepEqual(all.periods,[5,10,20,50,60,120,200,240]);assert.equal(all.pairs.length,28);assert.equal(new Set(all.pairs.map(p=>p.join('/'))).size,28);assert.ok(all.pairs.every(([a,b])=>a<b));
 assert.deepEqual(resolveMAStructureSelection('custom',[240,5]),{periods:[5,240],pairs:[[5,240]]});
 for(const selected of [[5],[5,5],[5,15],null])assert.throws(()=>resolveMAStructureSelection('custom',selected));assert.throws(()=>resolveMAStructureSelection('unknown'));
});
test('pair coverage counts only ready adjacent observations in range, unavailable pairs and gaps distinct',()=>{
 const d=rows([...Array(12).fill(100),120,80,null,...Array(12).fill(100),120,80]);const selection=resolveMAStructureSelection('custom',[5,10,240]);
 const r=discoverMAStructure(d,{...opts(d),...selection,kinds:['ma-pair']});
 assert.deepEqual(r.pairCoverage.map(x=>[x.short,x.long,x.eligible]),[[5,10,8],[5,240,0],[10,240,0]]);
 assert.equal(r.coverage['ma-pair'],8);for(const v of r.pairCoverage)for(const dir of ['up','down'])assert.equal(v[dir],r.events.filter(e=>e.period===v.short&&e.longPeriod===v.long&&e.direction===dir).length);
 const clipped=discoverMAStructure(d,{...opts(d),...selection,kinds:['ma-pair'],from:d[25].date});assert.equal(clipped.pairCoverage[0].eligible,4);
});
test('sequence uses inclusive observed points, same-day and separated crossings, partial warmup distinguished',()=>{
 const d=rows([...Array(20).fill(100),90,91,92,93,94,95,96,97,98,99,100,101]);
 const config={...opts(d),periods:[5,10,240],pairs:[],kinds:['ma-sequence']};
 const a=discoverMAStructure(d,{...config,sequenceSessions:1}),b=discoverMAStructure(d,{...config,sequenceSessions:2}),c=discoverMAStructure(d,{...config,sequenceSessions:3});
 assert.deepEqual(a.events,b.events.map(e=>({...e,sequenceSessions:1})));assert.equal(a.events.length,1);assert.equal(a.events[0].spanObservations,1);
 const e=c.events.find(e=>e.direction==='up');assert.equal(e.firstCrossDate,d[24].date);assert.equal(e.date,d[26].date);assert.equal(e.spanObservations,3);
 assert.deepEqual(c.sequenceCoverage,{atLeastTwoReady:22,allSelectedReady:0,insufficient:9,up:1,down:1});assert.equal(c.coverage['ma-sequence'],0);
 assert.throws(()=>discoverMAStructure(d,{...config,sequenceSessions:0}));assert.throws(()=>discoverMAStructure(d,{...config,sequenceSessions:61}));
});
test('failure cohorts separate resolved opposite-side, completed no opposite, right-censored and superseded',()=>{
 const run=(tail,n=3)=>{const d=rows([...Array(20).fill(100),...tail]);return discoverMAStructure(d,{...opts(d),periods:[5],pairs:[],kinds:['ma-failure'],failureSessions:n});};
 const a=run([110,90,91,92]);assert.deepEqual(a.failureCoverage.map(x=>[x.attempts,x.failed,x.completedWithoutOpposite,x.incomplete,x.superseded]),[[1,1,0,0,0],[1,0,0,1,0]]);
 const b=run([110,111,112,113,114,115]);assert.equal(b.failureCoverage[0].completedWithoutOpposite,1);
 const c=run([110,null,90,89]);assert.equal(c.failureCoverage[0].incomplete,1);assert.equal(c.events.length,0);
 const d=run([110,102.5,110,90,91]);assert.equal(d.failureCoverage[0].attempts,2);assert.equal(d.failureCoverage[0].superseded,1);assert.equal(d.failureCoverage[0].failed,1);assert.equal(d.events[0].firstCrossDate,'2020-01-23');
 for(const x of [a,b,c,d])for(const v of x.failureCoverage)assert.equal(v.attempts,v.failed+v.completedWithoutOpposite+v.incomplete+v.superseded);
});
test('failure window counts observations after anchor, exact boundary and no future cutoff',()=>{
 const d=rows([...Array(20).fill(100),110,111,90,89]);const config={...opts(d),periods:[5],pairs:[],kinds:['ma-failure']};
 const a=discoverMAStructure(d,{...config,failureSessions:1}),b=discoverMAStructure(d,{...config,failureSessions:2});assert.equal(a.failureCoverage[0].completedWithoutOpposite,1);assert.equal(a.events.length,0);assert.equal(b.failureCoverage[0].failed,1);assert.equal(b.events[0].elapsedSessions,2);
 const cut=discoverMAStructure(d,{...config,failureSessions:2,to:d[21].date});assert.equal(cut.failureCoverage[0].incomplete,1);assert.equal(cut.events.length,0);
 const clipped=discoverMAStructure(d,{...config,failureSessions:2,from:d[21].date});assert.equal(clipped.events.length,1);assert.equal(clipped.failureCoverage[0].attempts,0);assert.equal(clipped.events[0].firstCrossDate,d[20].date);
});

test('675: all 28 ordered pairs actually cross in both directions for both indices; independent SMA reference',()=>{
 const d=rows([...Array(260).fill(100),150,20,null,...Array(10).fill(100)]),selection=resolveMAStructureSelection('all');
 for(const ticker of ['NDX','SPX']){
  const config={ticker,from:d[0].date,to:d.at(-1).date,...selection,kinds:['ma-pair']};
  const r=discoverMAStructure(d,config);assert.equal(r.pairCoverage.length,28);assert.equal(r.events.length,56);
  for(const c of r.pairCoverage){
   assert.equal(c.eligible,262-c.long+Math.max(0,10-c.long));assert.equal(c.up,1);assert.equal(c.down,1);
   const events=r.events.filter(e=>e.period===c.short&&e.longPeriod===c.long);assert.deepEqual(events.map(e=>[e.date,e.direction]),[[d[261].date,'down'],[d[260].date,'up']]);
   for(const e of events){const i=d.findIndex(x=>x.date===e.date),avg=p=>d.slice(i-p+1,i+1).reduce((sum,x)=>sum+x.close,0)/p;assert.ok(Math.abs(e.ma-avg(c.short))<1e-9);assert.ok(Math.abs(e.longMA-avg(c.long))<1e-9);assert.equal(e.modelEligible,false);}
  }
  const clipped=discoverMAStructure(d,{...config,to:d[260].date});assert.equal(clipped.events.length,28);assert.ok(clipped.events.every(e=>e.direction==='up'&&e.date===d[260].date));
  const gap=discoverMAStructure(d,{...config,from:d[263].date});assert.equal(gap.events.length,0);assert.ok(gap.pairCoverage.every(c=>c.eligible===Math.max(0,10-c.long)));
 }
});

test('677: independent all-eight and custom sequence candidates use only currently breached periods and no gap bridge',()=>{
 const periods=[5,10,20,50,60,120,200,240],d=rows([...Array(260).fill(100),150,151,20,null,...Array(15).fill(100),150,20]);
 for(const ticker of ['NDX','SPX'])for(const chosen of [periods,[5,240]]){
  const config={ticker,from:d[0].date,to:d[262].date,periods:chosen,pairs:[],kinds:['ma-sequence']};
  for(const n of [1,5,60]){
   const r=discoverMAStructure(d,{...config,sequenceSessions:n});assert.equal(r.events.length,2);
   for(const [e,i,dir] of [[r.events[0],262,'down'],[r.events[1],260,'up']]){
    assert.equal(e.date,d[i].date);assert.equal(e.firstCrossDate,e.date);assert.equal(e.direction,dir);assert.equal(e.spanObservations,1);assert.deepEqual(e.periods,chosen);assert.deepEqual(e.crosses,chosen.map(period=>({period,date:e.date})));assert.equal(e.modelEligible,false);
   }
   assert.equal(r.sequenceCoverage.up,1);assert.equal(r.sequenceCoverage.down,1);
   assert.equal(r.sequenceCoverage.allSelectedReady,263-Math.max(...chosen)); 
  }
  const gap=discoverMAStructure(d,{...config,from:d[264].date,to:d.at(-1).date,sequenceSessions:60});
  assert.ok(gap.events.every(e=>e.firstCrossDate>=d[264].date&&e.periods.every(p=>p<=17)));if(chosen.length===2)assert.equal(gap.events.length,0);
 }
});
test('677: eight independent failure cohorts with observed two-point boundary and cutoff; no actual probability',()=>{
 const periods=[5,10,20,50,60,120,200,240],d=rows([...Array(260).fill(100),150,151,20]);
 for(const ticker of ['NDX','SPX']){
  const config={ticker,from:d[0].date,to:d.at(-1).date,periods,pairs:[],kinds:['ma-failure']};
  const short=discoverMAStructure(d,{...config,failureSessions:1}),exact=discoverMAStructure(d,{...config,failureSessions:2}),long=discoverMAStructure(d,{...config,failureSessions:60});
  for(const r of [short,exact,long])for(const c of r.failureCoverage){assert.equal(c.attempts,c.failed+c.completedWithoutOpposite+c.incomplete+c.superseded);assert.equal(c.attempts,1);}
  assert.equal(short.events.length,0);assert.equal(exact.events.length,8);assert.equal(long.events.length,8);
  for(const p of periods){
   const up=r=>r.failureCoverage.find(c=>c.period===p&&c.direction==='up'),down=r=>r.failureCoverage.find(c=>c.period===p&&c.direction==='down');
   assert.equal(up(short).completedWithoutOpposite,1);assert.equal(up(exact).failed,1);assert.equal(up(long).failed,1);assert.equal(down(exact).incomplete,1);
   const event=exact.events.find(e=>e.period===p);assert.equal(event.date,d[262].date);assert.equal(event.firstCrossDate,d[260].date);assert.equal(event.elapsedSessions,2);assert.equal(event.direction,'down');assert.equal(event.failedDirection,'up');assert.equal(event.modelEligible,false);
  }
  const clipped=discoverMAStructure(d,{...config,to:d[261].date,failureSessions:2});assert.equal(clipped.events.length,0);assert.ok(clipped.failureCoverage.filter(c=>c.direction==='up').every(c=>c.incomplete===1));
  const gap=rows([...Array(260).fill(100),150,null,20]);const separated=discoverMAStructure(gap,{...config,to:gap.at(-1).date,failureSessions:60});assert.equal(separated.events.length,0);assert.ok(separated.failureCoverage.filter(c=>c.direction==='up').every(c=>c.incomplete===1));
 }
});

import {movingAverageEvents,monthlyFiveMA,eventPeriodStart,resolveEventResearchRange} from '../src/analysis/phase2-event-discovery.mjs';
test('679: 3/5/10-year and 2000+ ranges expand all six structure types without changing prior anchors',()=>{
 const prices=[...Array(260).fill(100),150,151,20,...Array(79).fill(20)];
 const blocks=['1998-01-01','2001-01-01','2016-01-01','2020-01-01','2024-01-01'].map(start=>prices.map((close,i)=>({date:new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10),close})));
 const d=blocks.flat(),to=d.at(-1).date,periods=[5,10,20,50,60,120,200,240],selection=resolveMAStructureSelection('all');
 for(const ticker of ['NDX','SPX']){
  const configs=[36,60,120,600].map(m=>({ticker,from:eventPeriodStart(to,m),to,...selection}));
  const results=configs.map(c=>discoverMAStructure(d,c));
  for(const kind of MA_STRUCTURE_KINDS){
   const ids=results.map(r=>r.events.filter(e=>e.kind===kind).map(e=>e.id));assert.ok(ids[0].length>0,kind);
   for(let i=0;i<ids.length;i++){assert.equal(ids[i].length,ids[0].length*(i+1),kind);assert.ok(ids[0].every(id=>ids[i].includes(id)),kind);}
  }
  const daily=configs.map(c=>movingAverageEvents(d,{...c,periods,asOf:to}));assert.ok(daily[0].events.length>0);for(let i=0;i<daily.length;i++)assert.equal(daily[i].events.length,daily[0].events.length*(i+1));
  const monthly=configs.map(c=>monthlyFiveMA(d,{...c,asOf:to}));assert.ok(monthly[0].events.length>0);for(let i=1;i<monthly.length;i++){assert.ok(monthly[i].events.length>monthly[i-1].events.length);assert.ok(monthly[0].events.every(e=>monthly[i].events.some(k=>k.id===e.id)));}
  assert.ok(results.at(-1).events.every(e=>e.date>='2000-01-01'));assert.ok(daily.at(-1).events.every(e=>e.date>='2000-01-01'));assert.ok(monthly.at(-1).events.every(e=>e.date>='2000-01-01'));
  const actual=blocks[3],range=resolveEventResearchRange(actual[260].date,actual[262].date,d[0].date,to);
  const r=discoverMAStructure(d,{ticker,...selection,...range}),full=results.at(-1).events.filter(e=>e.date>=range.from&&e.date<=range.to);
  assert.deepEqual(r.events.map(e=>e.id),full.map(e=>e.id));assert.ok(r.events.every(e=>e.follow.every(f=>f.date===null||f.date<=range.to)));
  assert.equal(movingAverageEvents(d,{ticker,...range,periods}).events.length,16);
 }
 assert.equal(eventPeriodStart(to,600),'2000-01-01');
});

import {reviewMAOutcomes} from '../src/analysis/phase2-ma-structure-events.mjs';
test('slope and order at a cross use only contemporaneous prices, future gaps censor outcomes',()=>{
 const d=rows([...Array(20).fill(100),110,120,90,null,50,60]);
 const r=discoverMAStructure(d,opts(d)),first=r.priceCrossings.find(c=>c.period===5);
 assert.equal(first.order,'bullish');assert.equal(first.slopeDirection,'up');
 assert.ok(Math.abs(first.slopePct-2)<1e-10);
 const at=n=>reviewMAOutcomes(r,n).find(g=>g.kind==='price-cross'&&g.period===5&&g.direction==='up');
 assert.equal(at(1).positive,1);assert.equal(at(1).observed,1);
 assert.equal(at(3).censored,1);assert.equal(at(3).medianReturnPct,null);
 assert.equal(at(3).medianDrawdownPct,null);
 assert.throws(()=>at(2));
 const early=discoverMAStructure(d,{...opts(d),to:d[20].date});
 assert.equal(early.priceCrossings[0].slopePct,first.slopePct);
 assert.ok(reviewMAOutcomes(early,1).every(g=>g.observed===0));
});
test('gap crossings include exact boundary once and distinguish a drawdown from endpoint loss',()=>{
 const d=rows([...Array(20).fill(97),112,120,114,115]);
 const r=discoverMAStructure(d,{...opts(d),gapThresholds:{5:[3,12]},kinds:['ma-gap']});
 const selected=reviewMAOutcomes(r,3);
 assert.equal(selected.length,2);
 for(const g of selected){
  assert.equal(g.total,1);assert.equal(g.positive,1);assert.equal(g.negative,0);
  assert.equal(g.drawdown5,1);assert.ok(Math.abs(g.medianDrawdownPct+5)<1e-9);
 }
});
test('order transitions preserve mixed states and missing follow-up is never a flat result',()=>{
 const d=rows([...Array(12).fill(100),110,100,100,100,100,100,90]);
 const r=discoverMAStructure(d,{...opts(d),kinds:['ma-order']});
 const groups=reviewMAOutcomes(r,1);
 assert.ok(groups.some(g=>g.before==='mixed'&&g.order==='bullish'));
 assert.ok(groups.some(g=>g.order==='bearish'));
 for(const g of groups)assert.equal(g.observed+g.censored,g.total);
 assert.equal(groups.reduce((n,g)=>n+g.total,0),r.events.length);
});
test('no threshold hit, no warmup and unconfigured gap period remain distinct',()=>{
 const d=rows(Array(8).fill(100));
 const r=discoverMAStructure(d,{...opts(d),periods:[5,10,20],kinds:['ma-gap'],gapThresholds:{5:[3],10:[5]}});
 assert.deepEqual(r.gapCoverage.map(g=>[g.period,g.eligible,g.up,g.down]),[[5,3,0,0],[10,0,0,0]]);
 assert.equal(r.coverage['ma-gap'],3);
});
