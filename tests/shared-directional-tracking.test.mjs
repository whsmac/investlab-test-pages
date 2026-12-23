import test from 'node:test';import assert from 'node:assert/strict';
import {createDirectionalTracking,reviewDirectionalTracking,readTrackingObservationPacket} from '../src/analysis/shared-directional-tracking.mjs';
const h='a'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
const anchor=day(0),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z',sessions=Array.from({length:20},(_,i)=>day(i+1)),models=['A','B'].map(id=>({id,version:'v1',parametersHash:h}));
const fixture=()=>({format:'INVESTLAB_DIRECTIONAL_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:20,direction:'down',movePct:10,decisionThreshold:.5,models,windows:[{anchor,issuedAt,inputAvailableThrough,sessions}]},observations:[{date:anchor,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'}],issues:models.map((m,i)=>({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:h,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:i?.2:.7}))});
const opt={anchor,recordedAt:anchor+'T23:00:00Z',context:{rationale:'합성 근거',counterEvidence:'합성 반론',invalidation:'별도 확인'},consent:true};
const obs=()=>sessions.map((date,i)=>({date,close:i===2?89:105,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}));
const asOf='2024-02-01T00:00:00Z';
test('preserve original issue and calculate 5/10/20 observation checkpoints',()=>{const p=fixture(),s=createDirectionalTracking(p,opt);p.issues[0].probability=0;const r=reviewDirectionalTracking(s,obs(),{asOf,consent:true});assert.deepEqual(r.checkpoints.map(x=>x.count),[5,10,20]);assert.ok(Math.abs(r.checkpoints[0].terminalReturnPct-5)<1e-9);assert.ok(Math.abs(r.checkpoints[0].minimumReturnPct+11)<1e-9);assert.equal(r.cohort.metrics[0].tp,1);assert.equal(r.cohort.audit[0].firstHitSession,3);assert.equal(r.actualTrackedAlerts,0);assert.equal(r.modelEligible,false);});
test('incomplete and not-ended checkpoints remain distinct without filling missing returns',()=>{const s=createDirectionalTracking(fixture(),opt),o=obs().slice(0,7).filter(x=>x.date!==day(2));const r=reviewDirectionalTracking(s,o,{asOf:day(8)+'T00:00:00Z',consent:true});assert.deepEqual(r.checkpoints.map(x=>x.status),['missing-observation','pending','pending']);assert.equal(r.checkpoints[0].terminalReturnPct,null);assert.equal(r.cohort.audit[0].status,'pending');});
test('late snapshot, duplicate and out-of-plan data, missing consent rejected',()=>{const p=fixture(),s=createDirectionalTracking(p,opt);assert.throws(()=>createDirectionalTracking(p,{...opt,recordedAt:day(1)+'T00:00:00Z'}));assert.throws(()=>reviewDirectionalTracking(s,[...obs(),obs()[0]],{asOf,consent:true}));assert.throws(()=>reviewDirectionalTracking(s,[{...obs()[0],date:day(21)}],{asOf,consent:true}));assert.throws(()=>reviewDirectionalTracking(s,obs(),{asOf,consent:false}));});

test('observation import bound to original index, date and horizon',()=>{const s=createDirectionalTracking(fixture(),opt),p={format:'INVESTLAB_TRACKING_OBSERVATIONS_LOCAL_V1',ticker:'NDX',anchor,horizon:20,observations:obs()};assert.equal(readTrackingObservationPacket(s,p,{asOf,consent:true}).checkpoints.length,3);for(const bad of [{ticker:'SPX'},{anchor:day(1)},{horizon:10},{privateData:'x'}])assert.throws(()=>readTrackingObservationPacket(s,{...p,...bad},{asOf,consent:true}));});

test('833 six approved checkpoints plus distinct exact legacy horizon; missing last rows do not poison earlier standard observation',()=>{for(const [ticker,horizon] of [['NDX',63],['SPX',252]]){const p=fixture(),sdates=Array.from({length:horizon},(_,i)=>day(i+1));p.plan={...p.plan,ticker,horizon,windows:[{...p.plan.windows[0],sessions:sdates}]};const s=createDirectionalTracking(p,opt);const observations=sdates.slice(0,horizon-1).map(date=>({date,close:110,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}));const r=readTrackingObservationPacket(s,{format:'INVESTLAB_TRACKING_OBSERVATIONS_LOCAL_V1',ticker,anchor,horizon,observations},{asOf:day(horizon+1)+'T00:00:00Z',consent:true});assert.deepEqual(r.checkpoints.map(x=>x.count),horizon===63?[5,10,20,60,63]:[5,10,20,60,120,240,252]);assert.equal(r.checkpoints.at(-2).end,sdates[r.checkpoints.at(-2).count-1]);assert.equal(r.checkpoints.at(-2).status,'observed-candidate');assert.equal(r.checkpoints.at(-1).status,'missing-observation');assert.equal(r.checkpoints.at(-1).terminalReturnPct,null);assert.equal(r.actualTrackedAlerts,0);assert.equal(r.calendarVerified,false);assert.equal(r.modelEligible,false);}});
test('25-67 pending sessions are not missing, earlier gaps survive until backfilled',()=>{
 const s=createDirectionalTracking(fixture(),opt),o=obs().slice(0,7);
 const run=rows=>reviewDirectionalTracking(s,rows,{asOf:day(8)+'T00:00:00Z',consent:true});
 const x=run(o);
 assert.deepEqual(x.checkpoints.map(c=>[c.missingCount,c.openCount]),[[0,0],[0,3],[0,13]]);
 assert.equal(x.checkpoints[1].movement,null);assert.deepEqual(x.decisions,[]);
 const y=run(o.slice(1));assert.ok(y.checkpoints.every(c=>c.firstMissing===day(1)&&!c.movement));
 assert.deepEqual(run(o.reverse()),x);
});
test('25-67 interval return uses the previous close, first tied extremes and late data availability',()=>{
 const s=createDirectionalTracking(fixture(),opt),o=obs();
 o[0].availableAt=day(7)+'T00:00:00Z';o[9].close=90;
 const [a,b,c]=reviewDirectionalTracking(s,o,{asOf,consent:true}).checkpoints;
 assert.equal(a.movement.knownAt,day(7)+'T00:00:00.000Z');
 assert.equal(a.movement.minimumDate,day(3));assert.equal(a.movement.maximumDate,day(1));
 assert.equal(b.movement.intervalStart,day(5));
 assert.ok(Math.abs(b.movement.intervalReturnPct-100*(90/105-1))<1e-10);
 assert.deepEqual([a,b,c].map(x=>x.movement.state),['inside-only','at-end','inside-only']);
 assert.equal(c.movement.firstHit,day(3));
});
test('25-68 one fixed horizon, both directions, boundary and lead distinct from confirmation',()=>{
 for(const direction of ['up','down']){
  const p=fixture();p.plan.direction=direction;p.issues[0].probability=.5;
  const s=createDirectionalTracking(p,opt),o=obs();o.forEach(x=>x.close=100);
  const run=()=>reviewDirectionalTracking(s,o,{asOf,consent:true});
  const quiet=run();assert.deepEqual(quiet.decisions.map(x=>x.result),['false-alarm','correct-negative']);
  assert.ok(quiet.decisions.every(x=>x.leadHours===null&&x.hoursToConfirmation===null));
  o[0].availableAt=day(9)+'T22:00:00Z';o[2].close=direction==='up'?110:90;
  const r=run();assert.deepEqual(r.decisions.map(x=>x.result),['hit','miss']);
  assert.equal(r.decisions[0].leadHours,71);assert.equal(r.decisions[0].hoursToConfirmation,216);
  assert.equal(r.decisions[1].leadHours,null);assert.equal(r.actualTrackedAlerts,0);
  assert.equal(r.cohort.pairedCount,1);
  o.pop();assert.deepEqual(run().decisions,[]);
 }
});

import {extendTrackingObservations,TRACKING_OBSERVATION_FORMAT} from '../src/analysis/shared-directional-tracking.mjs';
const batch=observations=>({format:TRACKING_OBSERVATION_FORMAT,ticker:'NDX',anchor,horizon:20,observations});
test('25-67 fill a past gap once and preserve both input batches',()=>{
 const s=createDirectionalTracking(fixture(),opt),rows=obs(),first=batch(rows.slice(1,10)),second=batch([rows[9],rows[0]]);
 const result=extendTrackingObservations(s,first,second,{asOf,consent:true});
 assert.deepEqual(result.completed,[5,10]);
 assert.deepEqual([result.added,result.repeated,result.backfilled],[1,1,1]);
 assert.deepEqual(result.packet.observations,rows.slice(0,10));
 assert.equal(first.observations.length,9);
 assert.equal(second.observations.length,2);
 const done=extendTrackingObservations(s,result.packet,batch(rows),{asOf,consent:true});
 assert.deepEqual(done.completed,[20]);
 assert.deepEqual(done.review,reviewDirectionalTracking(s,rows,{asOf,consent:true}));
});
test('25-67 source, close and availability conflicts reject the whole update',()=>{
 const s=createDirectionalTracking(fixture(),opt),rows=obs(),first=batch(rows.slice(0,5));
 for(const patch of [{close:120},{sourceRef:'other'},{availableAt:day(1)+'T22:00:00Z'}]){
  assert.throws(()=>extendTrackingObservations(s,first,batch([rows[5],{...rows[0],...patch}]),{asOf,consent:true}),/충돌/);
  assert.equal(first.observations.length,5);
 }
 for(const p of [{...first,ticker:'SPX'},batch([rows[0],rows[0]])])
  assert.throws(()=>extendTrackingObservations(s,first,p,{asOf,consent:true}));
 assert.throws(()=>extendTrackingObservations(s,first,first,{asOf,consent:false}));
});

test('25-59 terminal range is frozen separately from the first crossing and model results',()=>{
 const options={...opt,context:{...opt.context,expectedMove:{lowPct:-2,highPct:5,uncertainty:'가상 구간'}}};
 const s=createDirectionalTracking(fixture(),options);
 options.context.expectedMove.highPct=1;
 const review=rows=>reviewDirectionalTracking(s,rows,{asOf,consent:true});
 const r=review(obs());
 assert.equal(r.rangeReview.result,'inside');
 assert.equal(r.rangeReview.highPct,5);
 assert.equal(r.cohort.audit[0].actual,true);
 assert.deepEqual(r.decisions,reviewDirectionalTracking(createDirectionalTracking(fixture(),opt),obs(),{asOf,consent:true}).decisions);
 assert.equal(review(obs().slice(0,19)).rangeReview.result,'unknown');
 for(const [close,expected] of [[98,'inside'],[97,'below'],[106,'above']]){
  const rows=obs();rows.at(-1).close=close;
  assert.equal(review(rows).rangeReview.result,expected);
 }
});
test('25-59 reject incomplete, inverted, unbounded and unexplained ranges',()=>{
 for(const patch of [{lowPct:-100},{lowPct:6},{highPct:null},{highPct:1e308},{uncertainty:'  '},{probability:.5}]){
  const expectedMove={lowPct:-1,highPct:5,uncertainty:'가상',...patch};
  assert.throws(()=>createDirectionalTracking(fixture(),{...opt,context:{...opt.context,expectedMove}}));
 }
});
test('symmetric runs on the exact threshold, exit and re-entry never create extra decisions',()=>{
 for(const direction of ['up','down']){
  const p=fixture();p.plan.direction=direction;
  const s=createDirectionalTracking(p,opt),rows=obs();
  rows.forEach((o,i)=>o.close=100+(direction==='up'?1:-1)*([10,15,15,0,11,0][i]??0));
  rows[0].availableAt=day(6)+'T22:00:00Z';
  const r=reviewDirectionalTracking(s,rows.reverse(),{asOf,consent:true});
  const x=r.spans;
  assert.deepEqual([x.hitCount,x.longest,x.stop,x.count,x.runs.length],[4,3,'end',20,2]);
  assert.deepEqual(x.runs.map(v=>[v.start,v.last,v.exit,v.peakDate]),[[day(1),day(3),day(4),day(2)],[day(5),day(5),day(6),day(5)]]);
  assert.equal(x.runs[0].exitKnownAt,day(6)+'T22:00:00.000Z');
  assert.equal(r.decisions.length,2);
 }
});
test('a missing or open day cannot prove exit, subsequent rows wait for a backfill',()=>{
 const s=createDirectionalTracking(fixture(),opt),rows=obs();
 rows[4].close=88;
 const gap=reviewDirectionalTracking(s,rows.filter(o=>o.date!==day(4)),{asOf,consent:true});
 assert.deepEqual([gap.spans.stop,gap.spans.count,gap.spans.runs.length,gap.spans.runs[0].exit],['gap',3,1,null]);
 assert.deepEqual(gap.decisions,[]);
 const partial=reviewDirectionalTracking(s,rows.slice(0,4),{asOf:day(4)+'T23:00:00Z',consent:true});
 assert.equal(partial.spans.stop,'pending');assert.equal(partial.spans.runs[0].exit,null);
 rows.at(-1).close=89;
 const complete=reviewDirectionalTracking(s,rows,{asOf,consent:true});
 assert.equal(complete.spans.runs.length,3);
 assert.equal(complete.spans.runs.at(-1).exit,null);
 assert.equal(complete.spans.runs[0].exit,day(4));
});
test('the same pre-window declaration remains separate from incomplete and final outcomes',()=>{
 const snapshot=createDirectionalTracking(fixture(),opt);
 const before=reviewDirectionalTracking(snapshot,[],{asOf,consent:true});
 const after=reviewDirectionalTracking(snapshot,obs(),{asOf,consent:true});
 assert.deepEqual(before.original,after.original);
 assert.equal(after.original.actualAlertsEnabled,false);
 assert.equal(after.original.reviewedAt,opt.recordedAt);
 assert.equal(after.original.actualProbability,null);
 after.original.context.rationale='changed';
 assert.equal(snapshot.context.rationale,'합성 근거');
});
