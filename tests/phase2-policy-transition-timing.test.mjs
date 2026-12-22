import test from 'node:test';import assert from 'node:assert/strict';
import {reviewPolicyTransitionTiming} from '../src/analysis/phase2-policy-transition-timing.mjs';
const stamp=d=>'2024-06-'+String(d).padStart(2,'0')+'T12:00:00Z';
const day=d=>stamp(d).slice(0,10);
const decision=(id,d,priorRangeBp,newRangeBp)=>({id,publishedAt:stamp(d),availableAt:stamp(d),priorRangeBp,newRangeBp,sourceUrl:'https://example.org/'+id,sourceVersion:'v1'});
const forecast=(id,d,from,to)=>({id,sourceId:'institution-a',windowId:'w1',publishedAt:stamp(d),availableAt:stamp(d),expectedFrom:day(from),expectedTo:day(to),sourceUrl:'https://example.org/'+id,sourceVersion:'v1'});
function packet(){return {format:'INVESTLAB_POLICY_TRANSITION_TIMING_LOCAL_V1',classification:'synthetic',design:{sources:['institution-a'],windows:[{id:'w1',kind:'first-hold-after-hike',anchorAt:stamp(5),endAt:stamp(25)}]},forecasts:[forecast('f1',2,10,12),forecast('f2',4,14,16),forecast('future',6,15,17)],decisions:[decision('h',1,[475,500],[500,525]),decision('hold',12,[500,525],[500,525]),decision('cut',20,[500,525],[475,500])]};}
const run=(p=packet(),asOf=stamp(30))=>reviewPolicyTransitionTiming(p,{consent:true,asOf});
test('first declared hold after hike, revision and signed interval miss',()=>{const x=run(),a=x.audit[0],f=a.forecasts[0];assert.equal(a.firstDeclaredDecisionId,'hold');assert.equal(f.latestForecastId,'f2');assert.equal(f.revisionFromDays,4);assert.equal(f.visibleRevisionCount,2);assert.equal(f.comparison,'actual-earlier');assert.equal(f.distanceOutsideIntervalDays,-2);assert.equal(x.holdAfterHikeIsNotConfirmedCycleEnd,true);assert.equal(x.actualForecastSkillVerified,false);});
test('first cut distinguished from hold, interval match and later miss',()=>{const p=packet();p.design.windows[0].kind='first-cut';assert.equal(run(p).audit[0].forecasts[0].distanceOutsideIntervalDays,4);p.forecasts[1].expectedTo=day(20);assert.equal(run(p).audit[0].forecasts[0].comparison,'within-declared-interval');});
test('late forecasts excluded and ambiguous latest not arbitrarily resolved',()=>{const p=packet();p.forecasts[1].availableAt=stamp(6);assert.equal(run(p).audit[0].forecasts[0].latestForecastId,'f1');p.forecasts.push({...p.forecasts[0],id:'duplicate'});assert.equal(run(p).audit[0].forecasts[0].status,'ambiguous-latest');});
test('missing outcomes, unavailable prior, chain gaps and incomplete windows never scored',()=>{const p=packet();assert.equal(run(p,stamp(24)).audit[0].status,'pending');p.decisions[2].availableAt=null;assert.equal(run(p).audit[0].status,'decision-unavailable');p.decisions[2].availableAt=stamp(20);p.decisions[0].availableAt=stamp(6);assert.equal(run(p).audit[0].status,'prior-decision-unavailable');p.decisions[0].availableAt=stamp(1);p.decisions[2].priorRangeBp=[525,550];assert.equal(run(p).audit[0].status,'inconsistent-declared-decision-chain');p.decisions=p.decisions.slice(0,1);assert.equal(run(p).audit[0].status,'no-declared-decision');});
test('no qualifying change not a negative sample, invalid forecast interval and consent rejected',()=>{const p=packet();p.design.windows[0].kind='first-cut';p.decisions.pop();assert.equal(run(p).audit[0].status,'no-declared-qualifying-transition');assert.equal(run(p).audit[0].forecasts[0].comparison,'not-evaluated');assert.throws(()=>reviewPolicyTransitionTiming(packet(),{asOf:stamp(30)}));const q=packet();q.forecasts[0].expectedFrom=day(3);assert.throws(()=>run(q));});
test('prior range unavailable at anchor cannot influence hold or cut scoring',()=>{
 for(const kind of ['first-hold','first-cut']){
  const p=packet();p.design.windows[0].kind=kind;
  for(const time of [null,stamp(6),stamp(30)]){
   p.decisions[0].availableAt=time;
   const row=run(p).audit[0];
   assert.equal(row.status,'prior-decision-unavailable');
   assert.equal(row.forecasts[0].comparison,'not-evaluated');
   const q=structuredClone(p);q.decisions[0].newRangeBp=[400,425];
   assert.deepEqual(run(q).audit[0],row);
  }
  p.decisions[0].availableAt=stamp(5);
  assert.equal(run(p).audit[0].status,'declared-transition-observed');
 }
});

test('revision shifts freeze at anchor before outcomes, publication delay and later outcomes cannot change them',()=>{
 const p=packet(),m=run(p,stamp(5)).audit[0].movement;
 assert.equal(run(p,stamp(4)).audit[0].movement,undefined);
 assert.equal(m.pairs[0].direction,'later');assert.equal(m.pairs[0].midpointDaysPerDay,2);
 assert.deepEqual(run(p).audit[0].movement,m);
 p.decisions=[];assert.deepEqual(run(p).audit[0].movement,m);
 p.forecasts[1].availableAt=stamp(6);assert.equal(run(p).audit[0].movement.excluded,1);
});
test('exact simultaneous releases across zones, opposite shifts and unchanged ranges remain distinct',()=>{
 const p=packet();
 for(const [id,from,to] of [['b',8,10],['c',10,12]]){
  p.design.sources.push(id);
  p.forecasts.push({...forecast(id+'1',1,10,12),sourceId:id},{...forecast(id+'2',4,from,to),sourceId:id,publishedAt:'2024-06-04T08:00:00-04:00'});
 }
 const m=run(p).audit[0].movement;
 assert.deepEqual(m.pairs.map(x=>x.direction),['later','earlier','unchanged']);
 assert.deepEqual(m.simultaneous,[{at:'2024-06-04T12:00:00.000Z',sources:['b','institution-a'],direction:'mixed'}]);
 p.forecasts[4].publishedAt='2024-06-04T11:59:59Z';
 assert.deepEqual(run(p).audit[0].movement.simultaneous,[]);
});
test('an interval expanding in both directions is mixed and an ambiguous initial forecast is excluded',()=>{
 const p=packet();p.forecasts[1]=forecast('f2',4,9,13);
 const m=run(p).audit[0].movement;
 assert.equal(m.pairs[0].direction,'mixed');assert.equal(m.pairs[0].midpointDaysPerDay,0);
 p.forecasts.push(forecast('tie',2,11,13));
 assert.deepEqual(run(p).audit[0].movement,{pairs:[],excluded:1,simultaneous:[]});
});
