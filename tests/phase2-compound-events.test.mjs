import test from 'node:test';import assert from 'node:assert/strict';
import {groupCompoundEvents,linkCompoundIndices} from '../src/analysis/phase2-compound-events.mjs';
const rows=Array.from({length:25},(_,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close:100+i}));
const e=(i,kind='daily-ma',direction='down',ticker='NDX',extra={})=>({id:[ticker,i,kind,direction].join('-'),ticker,date:rows[i].date,kind,direction,...extra});
const h=(i,threshold=3)=>({ticker:'NDX',kind:'move',direction:'down',baseDate:rows[i-1].date,date:rows[i].date,window:1,threshold,returnPct:-5});
const options=(extra={})=>({ticker:'NDX',from:rows[0].date,to:rows.at(-1).date,...extra});
test('same direction and day group across kinds; thresholds preserved but distinct kinds not inflated',()=>{const a=e(5),r=groupCompoundEvents(rows,options({events:[a,a,e(6,'ma-slope'),e(5,'ma-gap','up')],moveHits:[h(5),h(5,5),h(5)]}));assert.equal(r.clusters.length,2);const c=r.clusters.find(x=>x.direction==='down');assert.equal(c.memberCount,4);assert.equal(c.distinctKindCount,3);assert.equal(c.signalDays,2);assert.equal(c.date,rows[5].date);assert.equal(c.lastDate,rows[6].date);assert.equal(c.modelEligible,false);assert.equal(c.permanentId,false);});
test('fixed anchor prevents chaining beyond window and does not merge opposite direction',()=>{const r=groupCompoundEvents(rows,options({windowSessions:5,events:[e(1),e(6),e(11),e(6,'ma-gap','up')]}));assert.equal(r.clusters.length,3);assert.equal(r.clusters.find(x=>x.date===rows[1].date).spanSessions,6);});
test('month-end candidate counts only when next observation confirms; cutoff outcomes never later',()=>{const m=e(5,'monthly-ma','down','NDX',{confirmationDate:rows[6].date});const r=groupCompoundEvents(rows,options({to:rows[5].date,events:[m,e(4)]}));assert.equal(r.coverage.pending,1);assert.equal(r.clusters.length,1);assert.ok(r.clusters[0].follow.every(f=>f.date===null||f.date<=rows[5].date));const b=groupCompoundEvents(rows,options({events:[m]})).clusters[0];assert.equal(b.date,rows[6].date);assert.equal(b.members[0].observationDate,rows[5].date);});
test('gaps split episodes and future input cannot change earlier signal groups',()=>{const d=rows.map((r,i)=>i===5?{...r,close:null}:r);const a=groupCompoundEvents(d,options({events:[e(4),e(6)]}));assert.equal(a.clusters.length,2);const o=options({to:rows[4].date,events:[e(4)]});assert.deepEqual(groupCompoundEvents(d,o),groupCompoundEvents(d.slice(0,5),o));});
test('cross-index relation requires matching direction and actual shared observation date',()=>{const a=groupCompoundEvents(rows,options({events:[e(4),e(5),e(12,'daily-ma','up')]}));const b=groupCompoundEvents(rows,options({ticker:'SPX',events:[e(5,'daily-ma','down','SPX'),e(12,'daily-ma','down','SPX'),e(13,'daily-ma','up','SPX')]}));const links=linkCompoundIndices(a,b);assert.equal(links.length,1);assert.deepEqual(links[0].sharedSignalDates,[rows[5].date]);assert.equal(links[0].causalityVerified,false);});
test('invalid/retrospective move objects and conflicting IDs rejected',()=>{assert.throws(()=>groupCompoundEvents(rows,options({events:[e(5,'move')]})));assert.throws(()=>groupCompoundEvents(rows,options({events:[e(5),{...e(5),gapPct:3}]})));assert.throws(()=>groupCompoundEvents(rows,options({moveHits:[{...h(5),window:3}]})));});

import {discoverMoves,movingAverageEvents,monthlyFiveMA} from '../src/analysis/phase2-event-discovery.mjs';
import {discoverMAStructure,resolveMAStructureSelection} from '../src/analysis/phase2-ma-structure-events.mjs';
test('681: duplicate pending/excluded candidates count once, conflicting IDs cannot evade scope validation',()=>{
 const pending=e(10,'monthly-ma','down','NDX',{confirmationDate:rows[11].date}),old=e(1),within=e(5);
 const config=options({from:rows[3].date,to:rows[10].date,events:[pending,pending,old,old,within,within]});
 const r=groupCompoundEvents(rows,config);assert.deepEqual(r.coverage,{signalDays:1,uniqueMembers:1,pending:1,excluded:1,uniqueInputCandidates:3,duplicateInputs:3});
 assert.equal(r.coverage.uniqueMembers+r.coverage.pending+r.coverage.excluded,r.coverage.uniqueInputCandidates);
 assert.equal(r.clusters[0].memberCount,1);
 for(const changed of [[pending,{...pending,gapPct:5}],[old,{...old,gapPct:3}],[within,{...within,date:rows[6].date}]]){
  assert.throws(()=>groupCompoundEvents(rows,{...config,events:changed}),/동일 후보 ID 내용 충돌/);
 }
});
test('681: actual synthetic engine candidates preserve normalized membership, distinct types, deterministic keys and separate index links',()=>{
 const d=[...Array(260).fill(100),150,151,20,...Array(79).fill(20)].map((close,i)=>({date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close})),from=d[0].date,to=d.at(-1).date,selection=resolveMAStructureSelection('all');
 const outputs=[];
 for(const ticker of ['NDX','SPX']){
  const base={ticker,from,to},move=discoverMoves(d,{...base,windows:[1,3],thresholds:[3,5]}),daily=movingAverageEvents(d,{...base,periods:selection.periods}),monthly=monthlyFiveMA(d,base),structure=discoverMAStructure(d,{...base,...selection});
  const events=[...daily.events,...monthly.events,...structure.events],moveHits=move.hits,opts={...base,events,moveHits,windowSessions:5};
  const original=groupCompoundEvents(d,opts),dup=groupCompoundEvents(d,{...opts,events:[...events,...events].reverse(),moveHits:[...moveHits,...moveHits].reverse()});
  assert.deepEqual(dup.clusters,original.clusters);assert.equal(dup.coverage.duplicateInputs,events.length+moveHits.length);assert.equal(original.coverage.duplicateInputs,0);
  assert.equal(original.coverage.uniqueInputCandidates,events.length+moveHits.length);assert.equal(original.coverage.uniqueInputCandidates,original.coverage.uniqueMembers+original.coverage.pending+original.coverage.excluded);
  const members=original.clusters.flatMap(c=>c.members);assert.equal(members.length,original.coverage.uniqueMembers);assert.equal(new Set(members.map(m=>m.id)).size,members.length);
  for(const c of original.clusters){assert.equal(c.memberCount,c.members.length);assert.equal(c.distinctKindCount,new Set(c.members.map(m=>m.kind)).size);assert.ok(c.spanSessions<=6);assert.equal(c.permanentId,false);assert.equal(c.causalityVerified,false);assert.equal(c.modelEligible,false);}
  assert.ok(original.clusters.some(c=>c.distinctKindCount>=2&&c.kinds.includes('move')&&c.kinds.includes('daily-ma')));
  outputs.push(original);
 }
 const links=linkCompoundIndices(...outputs);assert.ok(links.length>0);assert.ok(links.every(l=>l.ndxId.startsWith('CMP-fixed-anchor-v1-NDX-')&&l.spxId.startsWith('CMP-fixed-anchor-v1-SPX-')&&!l.causalityVerified));
 assert.equal(outputs[0].clusters.length,outputs[1].clusters.length);
});

import {reviewCompoundIntersection} from '../src/analysis/phase2-compound-events.mjs';
test('all selected controls must be available before follow-up begins, prior is strictly earlier',()=>{
 const m=e(4,'monthly-ma','down','NDX',{confirmationDate:rows[6].date});
 const group=groupCompoundEvents(rows,options({events:[m,e(3),e(7)],moveHits:[h(5)]}));
 const settings={required:['daily-ma','monthly-ma','move'],to:rows[10].date,prior:'daily-ma'};
 const review=changes=>reviewCompoundIntersection(rows,group,{...settings,...changes});
 const [c]=review().cases;
 assert.equal(c.confirmed,rows[6].date);
 assert.equal(c.follow[0].date,rows[7].date);
 assert.equal(c.follow[2].status,'not-observed');
 assert.equal(review({to:rows[5].date}).incomplete,1);
 assert.equal(review({prior:'move'}).wrongOrder,1);
 assert.equal(review({direction:'up'}).cases.length,0);
 assert.throws(()=>review({required:['move','move']}));
});
test('same day can satisfy unordered intersection only, peak stages count as one family',()=>{
 const group=groupCompoundEvents(rows,options({events:[e(2,'first-decline'),e(3,'prior-low-broken')],moveHits:[h(2),h(2,5)]}));
 const run=prior=>reviewCompoundIntersection(rows,group,{required:['move','peak-rebound'],to:rows.at(-1).date,prior});
 assert.equal(run(null).cases.length,1);
 assert.equal(run('move').wrongOrder,1);
 assert.equal(run('peak-rebound').cases.length,0);
});

import {createMoveReview} from '../src/analysis/phase2-move-review-groups.mjs';
test('one declared event may span price, daily and confirmed monthly signals without automatic inference',()=>{
 const compound=groupCompoundEvents(rows,options({events:[e(5,'daily-ma','down','NDX',{period:5}),e(6,'monthly-ma','down','NDX',{confirmationDate:rows[7].date}),e(9,'daily-ma','up')],moveHits:[h(5)]}));
 const input={ticker:'NDX',direction:'down',compound,windows:[1],thresholds:[3],move:{hits:[h(5)],coverage:{completeWindowCounts:{1:24}}}};
 const r=createMoveReview([input]);
 assert.equal(r.items.length,3);
 assert.equal(r.items.find(x=>x.kind==='monthly-ma').date,rows[7].date);
 assert.equal(r.report().total.declaredEvents,null);
 r.assign(r.items.map(x=>x.id),'동일 발표 원문 A');
 const b=createMoveReview([input]);b.restore(r.snapshot());
 assert.equal(b.report().total.declaredEvents,1);
 assert.deepEqual(b.report().rows.map(x=>x.declaredEvents),[1,1,1]);
 assert.equal(b.report().causalityVerified,false);
});

test('23-45 same-day 20-session gaps retain separate 3% and 5% conditions across file restore',()=>{
 const data=rows.map((r,i)=>({...r,close:i<24?100:110}));
 const {events}=discoverMAStructure(data,options({periods:[20],pairs:[],kinds:['ma-gap']}));
 const input={ticker:'NDX',direction:'both',compound:groupCompoundEvents(data,options({events}))};
 const r=createMoveReview([input]);
 assert.deepEqual(r.report().rows.map(x=>[x.threshold,x.hits]),[[3,1],[5,1]]);
 assert.equal(r.compareConditions(0,1).partition,null);
 r.assign(r.items.map(x=>x.id),'같은 날 두 기준 도달');
 const saved=JSON.parse(JSON.stringify(r.snapshot()));
 assert.ok(saved.events[0].members.every(m=>!Object.hasOwn(m,'threshold')));
 const copy=createMoveReview([input]);
 assert.equal(copy.restore(saved),1);
 assert.deepEqual(copy.compareConditions(0,1).partition,{both:[1],leftOnly:[],rightOnly:[]});
 assert.equal(copy.report().independentEvents,null);
});
test('23-45 distinguish moving average combinations and reject conflicting conditions for one signal',()=>{
 const a=e(7,'ma-sequence','up','NDX',{periods:[5,20]});
 const b=e(9,'ma-sequence','up','NDX',{periods:[5,20,50]});
 const compound=groupCompoundEvents(rows,options({events:[a,b]}));
 const r=createMoveReview([{ticker:'NDX',direction:'both',compound}]);
 assert.deepEqual(r.report().rows.map(x=>x.periods),[a.periods,b.periods]);
 assert.throws(()=>groupCompoundEvents(rows,options({events:[a,{...a,periods:b.periods}]})),/충돌/);
});
test('23-45 changed periods under an opaque signal id cannot inherit a classification',()=>{
 const review=periods=>createMoveReview([{ticker:'NDX',direction:'up',compound:groupCompoundEvents(rows,
  options({events:[e(9,'ma-order','up','NDX',{periods})]}))}]);
 const a=review([5,20]),b=review([5,50]);
 a.assign([a.items[0].id],'배열 전환');
 assert.throws(()=>b.restore(a.snapshot()),/관측/);
 assert.equal(b.report().total.pending,1);
});
