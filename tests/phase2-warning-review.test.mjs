import test from 'node:test';import assert from 'node:assert/strict';
import {reviewWarningCohort,reviewDirectionalWarningCohort} from '../src/analysis/phase2-warning-review.mjs';
const h='a'.repeat(64),d=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
function fixture(){
 const models=['A','B'].map(id=>({id,version:'v1',parametersHash:h})),windows=[],observations=[],issues=[];
 for(const [j,i] of [0,6,12,18].entries()){
  const anchor=d(i),issuedAt=anchor+'T22:00:00Z',inputAvailableThrough=anchor+'T21:00:00Z';
  const sessions=Array.from({length:5},(_,k)=>d(i+k+1));
  windows.push({anchor,issuedAt,inputAvailableThrough,sessions});
  observations.push({date:anchor,close:100,availableAt:inputAvailableThrough,sourceRef:'fixture'});
  sessions.forEach((date,k)=>observations.push({date,close:j<2&&k===j+1?89:100,availableAt:date+'T21:00:00Z',sourceRef:'fixture'}));
  models.forEach(m=>issues.push({anchor,modelId:m.id,modelVersion:m.version,parametersHash:h,inputHash:h,issuedAt,recordedAt:issuedAt,inputAvailableThrough,referenceClose:100,probability:(m.id==='A'?[.7,.1,.7,.1]:[.7,.7,.1,.1])[j]}));
 }
 return {format:'INVESTLAB_WARNING_LOCAL_V1',plan:{ticker:'NDX',mode:'declared-issued',horizon:5,dropPct:10,decisionThreshold:.5,models,windows},observations,issues};
}
const opt={consent:true,asOf:'2024-02-01T00:00:00Z'};
test('same sample confusion counts, two false alarm denominators and lead',()=>{const r=reviewWarningCohort(fixture(),opt),a=r.metrics[0],b=r.metrics[1];assert.equal(r.pairedCount,4);assert.deepEqual([a.tp,a.fn,a.fp,a.tn],[1,1,1,1]);assert.equal(a.recall,.5);assert.equal(a.missRate,.5);assert.equal(a.falsePositiveRate,.5);assert.equal(a.falseDiscoveryRate,.5);assert.equal(a.meanLeadSessions,2);assert.equal(b.meanLeadSessions,2.5);assert.equal(b.precision,1);assert.equal(r.actualEvaluatedWindows,0);});
test('missing forecast not a miss and missing observation not a non-event',()=>{let p=fixture();p.issues.shift();p.observations=p.observations.filter(o=>o.date!==d(7));const r=reviewWarningCohort(p,opt);assert.equal(r.pairedCount,2);assert.deepEqual(r.audit.map(x=>x.status),['missing-issue','missing-observation','paired','paired']);assert.equal(r.metrics[0].recall,null);assert.equal(r.metrics[0].leadCount,0);});
test('missing planned window reserves its period; overlapping plan excluded',()=>{const p=fixture(),w=p.plan.windows[0];p.plan.windows.splice(1,0,{anchor:d(2),issuedAt:d(2)+'T22:00:00Z',inputAvailableThrough:d(2)+'T21:00:00Z',sessions:[3,4,5,6,7].map(d)});p.issues=p.issues.filter(i=>i.anchor!==w.anchor);const r=reviewWarningCohort(p,opt);assert.equal(r.audit[0].status,'missing-issue');assert.equal(r.audit[1].status,'overlap');});
test('reject duplicate or altered model configuration and late issuance',()=>{for(const mutate of [p=>p.issues.push(p.issues[0]),p=>p.issues[0].modelVersion='v2',p=>p.issues[0].recordedAt=d(2)+'T21:00:00Z',p=>p.issues[0].inputAvailableThrough=d(1)+'T21:00:00Z']){const p=fixture();mutate(p);assert.throws(()=>reviewWarningCohort(p,opt));}});
test('simulation separated; late recording allowed only as simulation; no trusted claim',()=>{const p=fixture();p.plan.mode='historical-simulation';p.issues[0].recordedAt=d(25)+'T21:00:00Z';const r=reviewWarningCohort(p,opt);assert.equal(r.mode,'historical-simulation');assert.equal(r.planPreregistrationVerified,false);assert.equal(r.actualAlertsEnabled,false);});
test('pending, baseline mismatch and no future observation',()=>{const p=fixture();p.issues[0].referenceClose=101;assert.equal(reviewWarningCohort(p,opt).audit[0].status,'reference-mismatch');const x=fixture();x.observations=x.observations.filter(o=>o.date<=d(20));assert.equal(reviewWarningCohort(x,{...opt,asOf:d(21)+'T00:00:00Z'}).audit.at(-1).status,'pending');assert.throws(()=>reviewWarningCohort(fixture(),{...opt,asOf:d(21)+'T00:00:00Z'}));});

function directional(direction='up'){const p=fixture(),{dropPct,...plan}=p.plan;return {...p,format:'INVESTLAB_DIRECTIONAL_WARNING_LOCAL_V1',plan:{...plan,direction,movePct:dropPct}};}
test('upward outcomes use upward threshold independently, not inverse downward probability',()=>{
 const p=directional();p.observations=p.observations.map(o=>({...o,close:o.close===89?111:o.close}));const r=reviewDirectionalWarningCohort(p,opt);
 assert.equal(r.direction,'up');assert.equal(r.movePct,10);assert.equal(r.eventCount,2);assert.deepEqual(r.metrics.map(m=>[m.tp,m.fp,m.tn,m.fn]),[[1,1,1,1],[2,0,2,0]]);assert.equal(r.metrics[1].meanLeadSessions,2.5);assert.equal(r.actualAlertsEnabled,false);
 const down=reviewDirectionalWarningCohort({...p,plan:{...p.plan,direction:'down'}},opt);assert.equal(down.eventCount,0);assert.equal(down.metrics[0].recall,null);
});
test('directional downward equivalent to legacy, strict format and no consent bypass',()=>{
 const p=directional('down'),r=reviewDirectionalWarningCohort(p,opt),legacy=reviewWarningCohort(fixture(),opt);assert.deepEqual(r.metrics,legacy.metrics);assert.deepEqual(r.audit,legacy.audit);assert.equal(r.independentlyVerified,false);
 assert.throws(()=>reviewDirectionalWarningCohort({...p,plan:{...p.plan,direction:'both'}},opt));assert.throws(()=>reviewDirectionalWarningCohort({...p,plan:{...p.plan,dropPct:10}},opt));assert.throws(()=>reviewDirectionalWarningCohort(p,{...opt,consent:false}));assert.throws(()=>reviewWarningCohort(p,opt));
});

test('late record excludes all models only from issue-time comparison, lead uses capture records',()=>{
 const p=fixture();p.issues[0].recordedAt=d(0)+'T23:00:00Z';
 const r=reviewWarningCohort(p,opt);
 assert.equal(r.metrics[0].meanHoursToAvailability,46);
 assert.equal(r.metrics[1].meanHoursToAvailability,59);
 assert.equal(r.timing.atIssue,3);assert.equal(r.timing.delayed,1);
 assert.deepEqual(r.timing.metrics.map(m=>m.n),[3,3]);
 assert.equal(r.timing.metrics[0].meanHoursToAvailability,null);
 assert.equal(r.timing.metrics[0].recall,0);assert.equal(r.timing.metrics[0].falseDiscoveryRate,1);
 assert.equal(r.timing.metrics[0].falsePositiveRate,.5);
 assert.equal(r.timing.metrics[1].meanHoursToAvailability,71);
 p.issues[0].recordedAt=d(0)+'T22:00:01Z';
 assert.equal(reviewWarningCohort(p,opt).timing.delayed,1);
});
test('missing windows, simulations and no warnings have separate denominators',()=>{
 const p=fixture();p.plan.mode='historical-simulation';
 p.issues.shift();p.observations=p.observations.filter(o=>o.date!==d(7));
 for(const i of p.issues)i.probability=0;
 const r=reviewWarningCohort(p,opt);
 assert.deepEqual(r.excluded,{'missing-issue':1,'missing-observation':1});
 assert.equal(r.timing.simulation,2);assert.equal(r.timing.atIssue,0);
 assert.equal(r.metrics[0].precision,null);assert.equal(r.metrics[0].recall,null);
 assert.equal(r.metrics[0].falsePositiveRate,0);assert.equal(r.metrics[0].falseDiscoveryRate,null);
 const sim=fixture();sim.plan.mode='historical-simulation';
 const m=reviewWarningCohort(sim,opt).metrics[0];
 assert.equal(m.meanLeadSessions,2);assert.equal(m.meanHoursToAvailability,null);
});
test('paired alerts partition events and quiet windows with shared lead',()=>{
 const [c]=reviewWarningCohort(fixture(),opt).comparisons;
 assert.deepEqual(c.events,{both:1,leftOnly:0,rightOnly:1,neither:0});
 assert.deepEqual(c.quiet,{both:0,leftOnly:1,rightOnly:0,neither:1});
 assert.deepEqual([c.sessions,c.days,c.gaps,c.earlierByHours],[2,2,0,0]);
});
test('calendar gap and out-of-order receipt have separate effects',()=>{
 const p=fixture();
 p.plan.windows[0].sessions=[1,3,4,5,6].map(d);
 p.observations[3].close=89;
 p.observations[1].availableAt=d(4)+'T03:00:00Z';
 p.issues[1].recordedAt=d(0)+'T23:00:00Z';
 const r=reviewWarningCohort(p,opt),c=r.comparisons[0];
 assert.deepEqual([c.sessions,c.days,c.gaps,c.late,c.earlierByHours],[2,3,1,1,1]);
 assert.equal(r.audit[0].extraHours,6);
 p.plan.models.reverse();
 assert.equal(reviewWarningCohort(p,opt).comparisons[0].earlierByHours,-1);
});
test('simulation excludes recording lag and absent forecasts do not count as misses',()=>{
 const p=fixture();p.plan.mode='historical-simulation';
 assert.equal(reviewWarningCohort(p,opt).comparisons[0].earlierByHours,null);
 p.issues.shift();
 const [c]=reviewWarningCohort(p,opt).comparisons;
 assert.deepEqual([c.days,c.sessions,c.events.neither,c.events.both],[null,null,0,0]);
});

import {compareWarningDirections} from '../src/analysis/phase2-warning-review.mjs';
test('25-68 independent opposite warnings share exact samples and allow both moves',()=>{
 const u=directional(),dwn=directional('down');
 for(const p of [u,dwn])p.observations.find(x=>x.date===d(1)).close=111;
 dwn.plan.models.reverse();
 const r=compareWarningDirections(dwn,u,opt);
 assert.deepEqual([r.all.n,r.all.up.events,r.all.down.events,r.all.both,r.all.upFirst,r.all.neither],[4,1,2,1,1,2]);
 assert.equal(r.all.up.metrics[0].meanLeadSessions,1);
 assert.equal(r.all.down.metrics[0].meanLeadSessions,2);
 assert.equal(r.all.down.metrics[0].fn,1);
 assert.equal(r.atIssue.n,4);assert.equal(r.actualAlertsEnabled,false);
 assert.throws(()=>compareWarningDirections(u,u,opt));
 assert.throws(()=>compareWarningDirections(u,dwn,{...opt,consent:false}));
});
test('25-68 exclude either missing direction, conflicting data, input and recorded time for every model',()=>{
 for(const change of [p=>p.issues.shift(),p=>p.observations[1].sourceRef='another',
  p=>p.observations[2].close=50,p=>p.observations[3].availableAt=d(3)+'T22:00:00Z',
  p=>p.issues[0].inputHash='b'.repeat(64),p=>p.issues[1].recordedAt=d(0)+'T23:00:00Z']){
  const p=directional();change(p);
  const r=compareWarningDirections(p,directional('down'),opt);
  assert.equal(r.all.n,3);assert.equal(r.excluded[0].anchor,d(0));assert.equal(r.all.down.metrics[1].n,3);
 }
});
test('25-68 late records stay outside immediate subset, simulation has no issue-time lead',()=>{
 const a=directional(),b=directional('down');
 for(const p of [a,b])p.issues[0].recordedAt=d(0)+'T23:00:00Z';
 const r=compareWarningDirections(a,b,opt);
 assert.deepEqual([r.all.n,r.atIssue.n,r.all.up.metrics[0].recall],[4,3,null]);
 for(const p of [a,b])p.plan.mode='historical-simulation';
 const s=compareWarningDirections(a,b,opt);
 assert.equal(s.atIssue.n,0);assert.equal(s.all.down.metrics[0].meanHoursToAvailability,null);
 b.plan.ticker='SPX';assert.throws(()=>compareWarningDirections(a,b,opt));
});
test('opposite thresholds use model IDs and count a two-way reversal just once',()=>{
 const u=directional(),v=directional('down');
 v.plan.models.reverse();
 for(const p of [u,v]){
  p.observations.find(x=>x.date===d(5)).close=110;
  p.issues[0].recordedAt=d(0)+'T23:00:00Z';
 }
 u.issues[0].probability=.5;
 v.issues[0].probability=.49;
 const r=compareWarningDirections(v,u,opt);
 for(const scope of [r.all,r.atIssue])for(const m of scope.joint){
  const periods=m.cells.flatMap(c=>c.periods);
  assert.equal(periods.length,scope.n);
  assert.equal(new Set(periods.map(x=>x.anchor)).size,scope.n);
  if(scope===r.atIssue)assert.ok(periods.every(x=>x.timing==='at-issue'&&x.gap===null));
 }
 const [a,b]=r.all.joint;
 assert.equal(a.modelId,'A');
 const cell=a.cells.find(c=>c.outcome==='both');
 assert.equal(cell.signal,'up');
 assert.equal(b.cells.find(c=>c.outcome==='both').signal,'both');
 assert.deepEqual(cell.periods[0],{anchor:d(0),end:d(5),up:d(5),down:d(2),gap:3,upProbability:.5,downProbability:.49,timing:'delayed'});
});
import {directionalAnchorReview} from '../src/analysis/phase2-warning-review.mjs';
test('25-53/54 date lookup keeps both outcomes and hides delayed or excluded probability rows',()=>{
 const a=directional(),b=directional('down');
 for(const p of [a,b]){
  p.issues[0].recordedAt=d(0)+'T23:00:00Z';
  p.observations.find(o=>o.date===d(1)).close=111;
 }
 const r=compareWarningDirections(b,a,opt);
 const x=directionalAnchorReview(r,'all',d(0));
 assert.equal(x.models.length,2);
 assert.ok(x.models.every(m=>m.outcome==='both'&&m.gap===1));
 assert.deepEqual(directionalAnchorReview(r,'atIssue',d(0)),{state:'outside'});
 assert.deepEqual(directionalAnchorReview(r,'all',d(1)),{state:'absent'});
 b.issues.shift();
 const conflict=directionalAnchorReview(compareWarningDirections(a,b,opt),'all',d(0));
 assert.equal(conflict.state,'excluded');
 assert.equal(conflict.excluded.down,'missing-issue');
 assert.ok(!('models' in conflict));
});

for(const direction of ['up','down']){
 test('25-53/54 '+direction+' keeps concurrent price, forecast and reference gaps separate',()=>{
  const p=directional(direction);
  p.observations=p.observations.filter(o=>o.date!==d(1)&&o.date!==d(4));
  p.issues.shift();p.issues[0].referenceClose=99;
  const r=reviewDirectionalWarningCohort(p,opt),a=r.audit[0];
  assert.equal(a.status,'missing-observation');assert.equal(a.actual,null);
  assert.equal(r.pairedCount,3);
  assert.deepEqual(a.coverage.missing,[d(1),d(4)]);
  assert.deepEqual(a.coverage.missingModels,['A']);
  assert.deepEqual(a.coverage.mismatchedModels,['B']);
  assert.equal(a.coverage.received,3);
 });
 test('25-53/54 '+direction+' distinguishes UTC today, elapsed dates and a late baseline',()=>{
  const p=directional(direction);
  p.plan.windows=p.plan.windows.slice(0,1);p.issues=p.issues.slice(0,2);
  p.observations=p.observations.slice(0,2);
  p.observations[0].availableAt=d(0)+'T21:00:01Z';
  const opts={...opt,asOf:d(3)+'T02:00:00+02:00'};
  const a=reviewDirectionalWarningCohort(p,opts).audit[0];
  assert.equal(a.status,'baseline-unavailable');
  assert.equal(a.coverage.baseline,'late');
  assert.deepEqual(a.coverage.missing,[d(2)]);
  assert.deepEqual(a.coverage.waiting,[d(3),d(4),d(5)]);
  p.observations.shift();
  assert.equal(reviewDirectionalWarningCohort(p,opts).audit[0].coverage.baseline,'missing');
 });
}

test('25-53/54 one excluded pair lists conflicts without copying values or changing inclusion',()=>{
 const up=directional(),down=directional('down');
 down.issues[1].recordedAt=d(0)+'T23:00:00Z';
 down.issues[1].inputHash='c'.repeat(64);
 down.observations[2].sourceRef='private';
 down.observations[2].close=96;
 down.observations[3].availableAt=d(3)+'T22:00:00Z';
 const a=compareWarningDirections(up,down,opt),b=compareWarningDirections(down,up,opt);
 assert.equal(a.all.n,3);assert.deepEqual(a.excluded,b.excluded);
 assert.deepEqual(a.excluded[0].conflicts,[
  {modelId:'B',fields:['recordedAt','inputHash']},
  {date:d(2),fields:['close','sourceRef']},{date:d(3),fields:['availableAt']}
 ]);
 assert.doesNotMatch(JSON.stringify(a.excluded),/private|cccccc|probability/);
});
test('25-53/54 different session dates cannot be compared by ordinal alone',()=>{
 const up=directional(),down=directional('down');
 down.plan.windows[0].sessions[4]=d(6);
 const r=compareWarningDirections(up,down,opt);
 assert.deepEqual(r.excluded[0].conflicts,[{session:5,up:d(5),down:d(6)}]);
});

for(const direction of ['up','down']){
 test('23-84 '+direction+' crossing already available today stays exposed without scoring a pending plan',()=>{
  const p=directional(direction);
  p.plan.windows=p.plan.windows.slice(0,1);
  p.issues=p.issues.slice(0,2);
  p.observations=p.observations.slice(0,3);
  p.observations[2].close=direction==='up'?110:90;
  const now={consent:true,asOf:d(3)+'T06:00:00+09:00'};
  const run=()=>reviewDirectionalWarningCohort(p,now).audit[0];
  const a=run();
  assert.equal(a.status,'pending');
  assert.equal(a.firstHitDate,null);
  assert.equal(a.actual,null);
  assert.deepEqual(a.outcomeExposureDates,[d(1),d(2)]);
  p.observations[2].close=100;
  assert.equal(run().outcomeExposureDates,undefined);
  p.observations[2].availableAt=d(2)+'T21:00:01Z';
  assert.throws(run,/종가 자료/);
 });
}
test('23-84 an overlap may expose its unscored tail without reserving a new period',()=>{
 const p=fixture();
 p.plan.windows.splice(1,0,{anchor:d(3),issuedAt:d(3)+'T22:00:00Z',inputAvailableThrough:d(3)+'T21:00:00Z',sessions:[4,5,6,7,8].map(d)});
 const r=reviewWarningCohort(p,opt);
 assert.equal(r.audit[1].status,'overlap');
 assert.equal(r.audit[1].actual,null);
 assert.deepEqual(r.audit[1].outcomeExposureDates,[4,5,6,7,8].map(d));
 assert.equal(r.pairedCount,4);
});
