import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewMoveReversals,reviewReversalOverlap,compareIndexReversals,compareRecentMoveHistory} from '../src/analysis/phase2-move-reversals.mjs';
import {discoverMoves} from '../src/analysis/phase2-event-discovery.mjs';
function run(prices,dir='down',cut=prices.length-1){
 const rows=prices.map((close,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close}));
 const ticker='NDX',asOf=rows[cut].date;
 const m=discoverMoves(rows,{ticker,from:rows[0].date,to:rows.at(-1).date,windows:[1,3],thresholds:[3,5]});
 return reviewMoveReversals(rows,m,{ticker,asOf}).sides.find(s=>s.direction===dir);
}
test('freeze pre-bounce low, equality is not a break, no later recovery overrides',()=>{
 const a=[100,90,88,92,88,87,101],s=run(a);
 assert.equal(s.cases[0].outcome,'temporary');assert.equal(s.cases[0].end,'2024-01-06');
 assert.equal(s.cases[0].turn.extremeClose,88);
 assert.equal(run(a,'down',4).cases[0].outcome,'short');
 assert.deepEqual(run(a,'down',3).cases[0].turn,s.cases[0].turn);
 assert.equal(run([100,90,100,85]).counts.restored,1);
});
test('mirror rally, gradual recovery, gap and incomplete follow-up',()=>{
 assert.equal(run([100,110,113,108,114],'up').counts.temporary,1);
 assert.equal(run([100,110,100],'up').counts.restored,1);
 assert.equal(run([100,96,98,100]).counts.gradual,1);
 assert.equal(run([100,90,96,null,85]).counts.short,1);
 assert.equal(run([100,90,...Array(20).fill(90)]).counts.noTurn,1);
 assert.equal(run([100,90,...Array(20).fill(95)]).counts.pending,1);
});
test('deduplicate hit day, reserve 20 observations inclusive, then allow a new anchor',()=>{
 const s=run([100,90,...Array(19).fill(90),80,75]);
 assert.ok(s.hits>s.dates);assert.equal(s.cases.length,2);assert.equal(s.overlap,2);assert.equal(s.cases[1].date,"2024-01-23");
 assert.equal(s.cases[1].window,1);assert.equal(s.dates,s.overlap+s.cases.length);
});

test('fixed anchors do not leak a later turn or a later low into earlier checkpoints',()=>{
 const prices=[100,90,...Array(5).fill(90),95,...Array(4).fill(95),89,101];
 const s=run(prices);
 assert.deepEqual(s.cases[0].checkpoints.map(x=>x.outcome),['noTurn','pending','temporary']);
 assert.deepEqual(s.cases[0].checkpoints[0],run(prices,'down',6).cases[0].checkpoints[0]);
 assert.deepEqual(s.cases[0].checkpoints[1],run(prices,'down',11).cases[0].checkpoints[1]);
 for(const p of s.periods)assert.equal(Object.values(p.counts).reduce((a,b)=>a+b),s.cases.length);
});
test('gap is visible only after its boundary, no price beyond it repairs an incomplete window',()=>{
 const prices=[100,90,95,null,100];
 assert.equal(run(prices,'down',2).periods[0].counts.short,1);
 for(const p of run(prices).periods)assert.equal(p.counts.gap,1);
 assert.equal(run(prices).counts.short,1);
});
test('confirmation on the exact fifth observation is retained even when later prices are missing',()=>{
 for(const p of run([100,110,110,110,110,110,100,null],'up').periods)assert.equal(p.counts.restored,1);
});

test('same-day recoveries count zero, no-turn cases never contribute a lag',()=>{
 const x=run([100,90,100]).timing;
 assert.equal(x.groups[0].median,0);assert.equal(x.groups[1].median,null);
 assert.equal(x.follow[0].counts.restored,1);
 assert.equal(run([100,96,98,100]).timing.n,0);
});
test('a later breach does not change an earlier neither result, and the first resolution stays fixed',()=>{
 const x=run([100,90,95,94,93,92,89,101]).timing;
 assert.equal(x.groups[1].median,4);
 assert.equal(x.follow[0].counts.neither,1);
 assert.equal(x.follow[1].counts.temporary,1);
 const y=run([100,110,105,106,107,111],'up').timing;
 assert.equal(y.groups[1].median,3);
 assert.equal(y.follow[0].counts.temporary,1);
});
test('late turn at horizon differs from missing input and trailing data shortage',()=>{
 for(const [prices,key] of [[[100,90,...Array(19).fill(90),95],'limit'],[[100,90,95,null,88],'gap'],[[100,90,95],'short']]){
  const x=run(prices).timing;
  for(const f of x.follow){
   assert.equal(f.counts[key],1);
   assert.equal(Object.values(f.counts).reduce((a,b)=>a+b),x.n);
  }
 }
});

function overlap(prices,full=true){
 const rows=prices.map((close,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close}));
 const opts={ticker:'NDX',from:rows[0].date,to:rows.at(-1).date,asOf:rows.at(-1).date};
 const move=discoverMoves(rows,{...opts,windows:[1],thresholds:[3]});
 return reviewReversalOverlap(reviewMoveReversals(rows,move,opts),full);
}
test('a resolved drop and opposite rally keep their reservations, including a chained third hit',()=>{
 const x=overlap([100,90,100,...Array(19).fill(100),90,...Array(20).fill(90)]);
 assert.equal(x.total,3);assert.equal(x.sharedGroups,1);assert.equal(x.mixedGroups,1);
 assert.equal(x.excludedOverlap,3);assert.equal(x.retained,0);
 assert.equal(x.sides[0].before.restored,1);assert.equal(x.independenceVerified,false);
});
test('shared base endpoint counts only with lookback, while a gap never joins two samples',()=>{
 const a=[100,90,...Array(20).fill(90),80,...Array(20).fill(80)];
 assert.equal(overlap(a).excludedOverlap,2);
 assert.equal(overlap(a,false).retained,2);
 const y=overlap([100,90,null,100,90,...Array(20).fill(90)]);
 assert.equal(y.excludedShort,1);assert.equal(y.retained,1);assert.equal(y.sharedGroups,0);
});

test('later reversals never remove a prior hit or extend the first reservation',()=>{
 const prices=[100,90,95,89,...Array(18).fill(89),80,...Array(20).fill(80)];
 const x=overlap(prices,false);
 assert.equal(x.firstComplete,2);assert.equal(x.first[0].outcome,'temporary');
 assert.equal(x.skipped[0].blockedBy,x.first[0].date);
 assert.equal(x.first.length+x.skipped.length,x.total);
 assert.equal(x.first[0].date,overlap(prices.slice(0,2),false).first[0].date);
 assert.ok(x.first[1].start>x.first[0].end);
});
test('simultaneous opposite hits use the shorter lookback regardless of side ordering',()=>{
 const rows=[100,87,87,92,...Array(20).fill(92)].map((close,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close}));
 const opts={ticker:'NDX',from:rows[3].date,to:rows.at(-1).date,asOf:rows.at(-1).date,windows:[1,3]};
 const r=reviewMoveReversals(rows,discoverMoves(rows,opts),opts);
 for(const lookback of [true,false]){
  const x=reviewReversalOverlap(r,lookback);
  assert.equal(x.first[0].direction,'up');assert.equal(x.first[0].window,1);
  assert.equal(x.skipped[0].direction,'down');
  assert.deepEqual(reviewReversalOverlap({...r,sides:[...r.sides].reverse()},lookback).first,x.first);
 }
});

function indexFixture(offsets,step=1,direction='down'){
 const date=n=>new Date(Date.UTC(2024,0,n+1)).toISOString().slice(0,10);
 const cases=offsets.map(i=>({baseDate:date(i),window:1,date:date(i+step),reservedEnd:date(i+21*step),completeWindow:true,checkpoints:[{outcome:'temporary'}]}));
 return {rows:offsets.flatMap(i=>Array.from({length:22},(_,j)=>({date:date(i+j*step),close:100}))),review:{sides:[{direction,cases}]}};
}
test('a single interval can overlap two opposing intervals without becoming two cases',()=>{
 const a=indexFixture([11]),b=indexFixture([0,22],1,'up');
 const x=compareIndexReversals(a,b);
 assert.deepEqual(x.ndx,{complete:1,short:0,linked:1,multiple:1});
 assert.equal(x.spx.linked,2);assert.deepEqual(x.pairs.map(p=>p.count),[11,11]);
 assert.deepEqual(x.pairs.map(p=>p.lag),[-11,11]);assert.ok(x.pairs.every(p=>!p.same));
 assert.deepEqual(compareIndexReversals(b,a).pairs.map(p=>p.lag),[11,-11]);
});
test('calendar overlap without common closes does not create a pair, and endpoints count once',()=>{
 const a=indexFixture([0],2),b=indexFixture([1],2);
 const x=compareIndexReversals(a,b);
 assert.equal(x.calendarOnly,1);assert.equal(x.pairs.length,0);
 assert.equal(compareIndexReversals(a,indexFixture([42])).pairs[0].count,1);
 assert.equal(compareIndexReversals(a,indexFixture([42]),false).pairs.length,0);
 b.rows.pop();assert.throws(()=>compareIndexReversals(a,b));
});

function historySample(hits,length=360){
 let close=100;
 return Array.from({length},(_,i)=>{
  if(hits.includes(i))close*=.95;
  return {date:new Date(Date.UTC(2020,0,i+1)).toISOString().slice(0,10),close};
 });
}
test('recent hit ignores subsequent prices and compares only fully reserved earlier cases',()=>{
 const rows=historySample([10,250,300,340]),opts={ticker:'NDX',asOf:rows[300].date};
 const r=compareRecentMoveHistory(rows,opts);
 assert.deepEqual(r,compareRecentMoveHistory(rows.slice(0,301),opts));
 assert.equal(r.recent.date,opts.asOf);assert.equal(r.recent.window,1);
 assert.deepEqual(r.cases.map(c=>c.date),[rows[10].date,rows[250].date]);
 assert.deepEqual(r.cases[0].unknown,[20,60,240]);
 assert.ok(Math.abs(r.cases[0].changeGapPctPoints)<1e-9);
 assert.equal(r.samePosition,1);assert.equal(r.incompletePosition,1);
 assert.equal(r.modelEligible,false);
});
test('a shared baseline close excludes even a fully observed earlier path',()=>{
 for(const [gap,count] of [[21,0],[22,1]]){
  const rows=historySample([250,250+gap]);
  const r=compareRecentMoveHistory(rows,{ticker:'NDX',asOf:rows[250+gap].date});
  assert.equal(r.cases.length,count);assert.equal(r.excludedOverlap,1-count);
 }
});
test('missing prices reset averages and an empty recent period has no substitute',()=>{
 const rows=historySample([250,300]);
 rows[280].close=null;
 const r=compareRecentMoveHistory(rows,{ticker:'NDX',asOf:rows[300].date});
 assert.deepEqual(r.cases[0].unknown,[60,240]);
 assert.equal(compareRecentMoveHistory(rows,{ticker:'NDX',asOf:'2025-01-01'}).recent,null);
});
