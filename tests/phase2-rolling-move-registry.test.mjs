import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {rollingKstDay,emptyRollingMoveRegistry,readRollingMoveRegistry,refreshRollingMoveRegistry} from '../src/analysis/phase2-rolling-move-registry.mjs';
import {discoverMoves,eventPeriodStart,EVENT_WINDOWS,initialIndexWindowThreshold,splitEventRows} from '../src/analysis/phase2-event-discovery.mjs';
import {validateInflectionHistory} from '../src/ui/market-inflection-history.mjs';
const dates=(start,values)=>values.map((close,i)=>({date:new Date(Date.parse(start)+i*86400000).toISOString().slice(0,10),close}));
const source=(rows,ticker='NDX')=>({[ticker]:{rows,through:rows.at(-1).date}});
const run=(state,rows,day,ticker)=>refreshRollingMoveRegistry(state,source(rows,ticker),day);
const base=dates('2023-12-24',[100,90,89,92,94,96,100]);
test('today KST and calendar month clipping; latest observation never replaces current date',()=>{
 assert.equal(rollingKstDay(new Date('2026-12-24T14:59:59Z')),'2026-12-24');
 assert.equal(rollingKstDay(new Date('2026-12-24T15:00:00Z')),'2026-12-25');
 const r=run(emptyRollingMoveRegistry(),base,'2026-12-26');
 assert.equal(r.from,'2023-12-26');assert.equal(r.today,'2026-12-26');assert.equal(r.coverage[0].through,'2023-12-30');assert.equal(r.coverage[0].observations,5);
 const last=run(emptyRollingMoveRegistry(),base,'2027-01-01');assert.equal(last.coverage[0].observations,0);assert.equal(last.state.records.length,0);
 assert.equal(eventPeriodStart('2024-02-29',36),'2021-02-28');
});
test('initial registration, later continuous hit association, same-day idempotence and no future leak',()=>{
 const rows=dates('2026-12-01',[100,90,84,100,100]);
 const a=run(emptyRollingMoveRegistry(),rows,'2026-12-02');assert.equal(a.baseline,true);assert.equal(a.addedRecords,1);assert.equal(a.addedHits,1);assert.equal(a.state.records[0].hits[0].date,'2026-12-02');assert.equal(a.coverage[0].through,'2026-12-02');
 const original=structuredClone(a.state),b=run(a.state,rows,'2026-12-03');assert.equal(b.baseline,false);assert.ok(b.addedRecords>0||b.addedHits>0);assert.deepEqual(a.state,original);
 const c=run(b.state,rows,'2026-12-03');assert.equal(c.addedRecords,0);assert.equal(c.addedHits,0);assert.deepEqual(c.state,b.state);
 const d=run(c.state,rows,'2026-12-04');assert.ok(d.addedRecords>0);assert.ok(d.state.records.some(r=>r.direction==='up'));assert.ok(d.state.records.some(r=>r.direction==='down'));assert.equal(d.operationalAlert,false);
});
test('rollover preserves original id after earliest hits leave; historical records never auto-delete',()=>{
 const a=run(emptyRollingMoveRegistry(),base,'2026-12-24');assert.ok(a.state.records.length>0);const p=structuredClone(a.state);
 const b=run(a.state,base,'2026-12-26');assert.ok(b.records.length>=a.records.length);assert.ok(a.state.records.every(r=>b.state.records.some(x=>x.id===r.id)));assert.equal(b.addedHits,0);
 const c=run(b.state,base,'2027-01-01');assert.equal(c.current.length,0);assert.equal(c.records.length,b.records.length);assert.ok(c.records.every(r=>r.status==='outside'));assert.deepEqual(a.state,p);
});
test('revised hit values preserved; disappearance or missing source marked unconfirmed not deleted',()=>{
 const rows=dates('2026-12-01',[100,90]);const a=run(emptyRollingMoveRegistry(),rows,'2026-12-02');
 const r=run(a.state,dates('2026-12-01',[100,85]),'2026-12-02');assert.equal(r.changedHits,1);assert.equal(r.addedHits,0);assert.deepEqual(r.state,a.state);
 const missing=refreshRollingMoveRegistry(r.state,{},'2026-12-03');assert.equal(missing.records[0].status,'unconfirmed');assert.equal(missing.records.length,1);
 const flat=run(r.state,dates('2026-12-01',[100,100]),'2026-12-03');assert.equal(flat.records[0].status,'unconfirmed');assert.equal(flat.addedRecords,0);
});
test('public input gaps and separate index thresholds; stable exact export/restore validation',()=>{
 const rows=dates('2026-11-01',[100,98,null,80,78]);
 const a=refreshRollingMoveRegistry(emptyRollingMoveRegistry(),{...source(rows),...source(rows,'SPX')},'2026-11-05');
 assert.ok(a.current.every(e=>e.ticker==='SPX'));assert.ok(a.state.records.every(r=>r.hits.every(h=>!(h.baseDate<'2026-11-03'&&h.date>'2026-11-03'))));
 const restored=readRollingMoveRegistry(JSON.parse(JSON.stringify(a.state)),'2026-11-05');assert.deepEqual(restored,a.state);
 const dup=structuredClone(restored);dup.records.push(dup.records[0]);assert.throws(()=>readRollingMoveRegistry(dup,'2026-11-05'));
 const bad=structuredClone(restored);bad.records[0].hits[0].threshold=8;assert.throws(()=>readRollingMoveRegistry(bad,'2026-11-05'));
 assert.throws(()=>readRollingMoveRegistry(restored,'2026-11-04'));
});
test('existing published actual data independently reconcile condition dates and arithmetic, December replay', {skip:!process.env.INVESTLAB_ROLLING_PRICE_FILE},()=>{
 const data=validateInflectionHistory(JSON.parse(readFileSync(process.env.INVESTLAB_ROLLING_PRICE_FILE,'utf8')));
 const sources=Object.fromEntries(['NDX','SPX'].map(k=>[k,{rows:data.series[k].rows,through:data.series[k].last}]));
 let state=emptyRollingMoveRegistry(),totals=[];
 for(let i=1;i<=25;i++){const today='2026-12-'+String(i).padStart(2,'0'),r=refreshRollingMoveRegistry(state,sources,today);
  for(const k of ['NDX','SPX']){
   const s=sources[k],to=s.through<today?s.through:today,from=eventPeriodStart(today,36);
   const expected=discoverMoves(s.rows,{ticker:k,from,to,asOf:to,windows:[...EVENT_WINDOWS],thresholdProfile:'initial-index-window',direction:'both'});
   const coverage=r.coverage.find(c=>c.ticker===k),registered=r.state.records.filter(x=>x.ticker===k);
   assert.equal(coverage.groups,expected.events.length);assert.equal(coverage.hits,expected.hits.length);
   const lookup=new Map(splitEventRows(s.rows).flat().map(x=>[x.date,x.close]));
   const known=new Map(registered.flatMap(x=>x.hits.map(h=>[[x.direction,h.baseDate,h.date,h.window,h.threshold].join('|'),h])));
   for(const h of expected.hits){const reg=known.get([h.direction,h.baseDate,h.date,h.window,h.threshold].join('|'));assert.ok(reg);assert.ok(Math.abs(100*(lookup.get(h.date)/lookup.get(h.baseDate)-1)-reg.returnPct)<1e-8);assert.equal(h.threshold,initialIndexWindowThreshold(k,h.window));}
  }
  assert.ok(r.state.records.length>=state.records.length);state=r.state;totals.push([today,r.addedRecords,r.addedHits,r.current.length,r.records.filter(x=>x.status==='outside').length]);
 }
 assert.equal(totals[23][1],0);assert.equal(totals[24][1],0);assert.equal(totals[23][2],0);assert.equal(totals[24][2],0);assert.ok(totals.slice(1).some(t=>t[2]>0));console.log('actual registry replay',JSON.stringify(totals));
});
