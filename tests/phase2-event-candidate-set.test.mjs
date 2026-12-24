import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {eventCandidateSet,historicalEventCandidates} from '../src/analysis/phase2-event-candidate-set.mjs';
import {discoverMoves,movingAverageEvents,monthlyFiveMA,MA_CONFIRMATION_WINDOWS,eventPeriodStart} from '../src/analysis/phase2-event-discovery.mjs';
import {discoverMAStructure,MA_STRUCTURE_KINDS} from '../src/analysis/phase2-ma-structure-events.mjs';
import {discoverPeakRebound} from '../src/analysis/phase2-peak-rebound.mjs';
import {groupCompoundEvents} from '../src/analysis/phase2-compound-events.mjs';

const params=(ticker,extra={})=>({ticker,kind:'all',dir:'both',windows:[1,3,5,10,20],thresholds:[3,5],thresholdProfile:null,periods:[20,60,120,240],pairs:[[20,60],[60,120]],chosen:['move','daily-ma','monthly-ma','peak-rebound'],sequenceSessions:5,failureSessions:5,compoundWindow:5,...extra});
const rows=[];for(let i=0;rows.length<1500;i++){const d=new Date(Date.UTC(2017,0,1+i));if(d.getUTCDay()===0||d.getUTCDay()===6)continue;rows.push({date:d.toISOString().slice(0,10),close:100+Math.sin(i/7)*8+i/50+(i%53===0?-12:0)});}
const last=rows.at(-1).date;
test('focused shared producer preserves the original default, compound and structure/peak outputs',()=>{
 const base={ticker:'NDX',from:'2018-01-01',to:last,asOf:last},p=params('NDX'),options={...p,...base};
 const moves=discoverMoves(rows,{...base,windows:p.windows,thresholds:p.thresholds,thresholdProfile:p.thresholdProfile,direction:p.dir});
 const ma=movingAverageEvents(rows,{...base,periods:p.periods,confirmationWindows:MA_CONFIRMATION_WINDOWS}),monthly=monthlyFiveMA(rows,base);
 const expected=[...ma.events.filter(e=>e.date>=base.from),...monthly.events,...moves.events];
 assert.deepEqual(eventCandidateSet(rows,options).items,expected);
 const dailyCompound=movingAverageEvents(rows,{...base,periods:p.periods,confirmationWindows:[1,3,5]});
 const peak=discoverPeakRebound(rows,{ticker:base.ticker,from:base.from,to:base.to});
 const compound=groupCompoundEvents(rows,{ticker:base.ticker,from:base.from,to:base.to,windowSessions:p.compoundWindow,events:[...peak.events,...dailyCompound.events.filter(e=>e.date>=base.from),...monthly.events],moveHits:moves.hits});
 assert.deepEqual(eventCandidateSet(rows,{...options,kind:'compound'}).items,compound.clusters.filter(e=>e.distinctKindCount>=2));
 const structure=discoverMAStructure(rows,{ticker:base.ticker,from:base.from,to:base.to,periods:p.periods,pairs:p.pairs,sequenceSessions:5,failureSessions:5,kinds:MA_STRUCTURE_KINDS});
 assert.deepEqual(eventCandidateSet(rows,{...options,kind:'structure'}).items,structure.events);
 assert.deepEqual(eventCandidateSet(rows,{...options,kind:'peak-rebound'}).items,peak.events);
});
test('historical lookup has an independent 2000 floor, strict earlier-than-3-year boundary and explicit missing coverage',()=>{
 const p=params('NDX',{kind:'move',windows:[1],thresholds:[3]});
 const data=[{date:'1999-12-30',close:100},{date:'1999-12-31',close:50},...rows];
 const r=historicalEventCandidates(data,{...p,through:last});
 assert.equal(r.from,'2000-01-01');assert.equal(r.boundary,eventPeriodStart(last,36));
 assert.equal(r.coverage.firstObservation,rows[0].date);assert.equal(r.coverage.fromBeforeFirst,true);
 assert.ok(r.items.length);assert.ok(r.items.every(e=>e.date>=r.from&&e.date<r.boundary));
 const all=discoverMoves(data,{ticker:'NDX',from:'2000-01-01',to:last,asOf:last,windows:p.windows,thresholds:p.thresholds,thresholdProfile:p.thresholdProfile,direction:p.dir});
 assert.deepEqual(r.items,all.events.filter(e=>e.date<r.boundary&&e.date>=r.from));
 assert.equal(r.crossingCount,r.items.filter(e=>e.lastDate>=r.boundary).length);
 assert.equal(r.permanentStorage,false);assert.equal(r.modelEligible,false);assert.equal(r.causalityVerified,false);
 const short=historicalEventCandidates(data.filter(r=>r.date>=r.boundary),{...p,through:last});assert.equal(short.coverage.observations,0);assert.deepEqual(short.items,[]);
});
test('exact boundary is never historical, even with a large move',()=>{
 const data=[{date:'2020-01-01',close:100},{date:'2020-01-02',close:80},{date:'2020-01-03',close:100},{date:'2023-01-02',close:100}];
 const p=params('SPX',{kind:'move',windows:[1],thresholds:[3]});
 const r=historicalEventCandidates(data,{...p,through:'2023-01-02'});
 assert.equal(r.boundary,'2020-01-02');assert.equal(r.coverage.observations,1);assert.deepEqual(r.items,[]);
 const floor=historicalEventCandidates([{date:'2000-01-01',close:100}],{...p,through:'2000-01-01'});assert.equal(floor.to,null);assert.equal(floor.coverage,null);assert.equal(floor.items.length,0);
});
test('existing phase-1 published index data: historical and focused lane use same price rules, without revalidating inputs', {skip:!process.env.INVESTLAB_EXISTING_HISTORY},async()=>{
 const packet=JSON.parse(await readFile(process.env.INVESTLAB_EXISTING_HISTORY,'utf8')),report=[];
 for(const ticker of ['NDX','SPX']){
  const s=packet.series[ticker],p=params(ticker,{kind:'all'}),base={ticker,from:'2000-01-01',to:s.last,asOf:s.last};
  const history=historicalEventCandidates(s.rows,{...p,through:s.last});
  const focus=eventCandidateSet(s.rows,{...p,from:history.boundary,to:s.last,asOf:s.last});
  const focusBefore=JSON.stringify(focus.items);
  const moves=discoverMoves(s.rows,{...base,windows:p.windows,thresholds:p.thresholds,thresholdProfile:null,direction:'both'});
  const ma=movingAverageEvents(s.rows,{...base,periods:p.periods,confirmationWindows:MA_CONFIRMATION_WINDOWS});
  const monthly=monthlyFiveMA(s.rows,base);
  const expected=[...ma.events.filter(e=>e.date>=base.from),...monthly.events,...moves.events].filter(e=>e.date<history.boundary&&e.date>=base.from);
  assert.deepEqual(history.items,expected);
  assert.equal(JSON.stringify(focus.items),focusBefore);
  assert.ok(focus.items.every(e=>e.date>=history.boundary));assert.ok(history.items.every(e=>e.date<history.boundary));
  const focusIds=new Set(focus.items.map(e=>e.id));assert.ok(history.items.every(e=>!focusIds.has(e.id)));
  assert.equal(history.coverage.fromBeforeFirst,true);assert.ok(history.items.length>0);
  report.push({ticker,requestedFrom:history.from,actualFrom:history.coverage.firstObservation,actualHistoricalThrough:history.coverage.lastObservation,boundary:history.boundary,historicalObservations:history.coverage.observations,historicalCandidates:history.items.length,focusedCandidates:focus.items.length,crossing:history.crossingCount});
 }
 console.log('Existing phase-1 lane results:',JSON.stringify(report));
});
