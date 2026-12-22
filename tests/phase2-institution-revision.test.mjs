import test from 'node:test';import assert from 'node:assert/strict';
import {reviewRevisionPredictions} from '../src/analysis/phase2-institution-revision.mjs';
const h='a'.repeat(64),issuedAt='2024-01-02T22:00:00Z',inputAvailableThrough='2024-01-02T21:00:00Z',target='2024-02-01';
const f={seriesId:'a',version:1,revisionOf:null,ticker:'NDX',modelId:'A',modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate:'2024-01-02',baseClose:100,targetDate:target,issuedAt,recordedAt:issuedAt,inputAvailableThrough,points:[{date:target,value:110}]};
const x={id:'i1',groupId:'g',institution:'Fixture',ticker:'NDX',publishedAt:'2024-01-02T20:00:00Z',target,precision:'day',scenario:'base',unit:'index_points',value:103,baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'Fixture'};
function fixture(){return [{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts:[f],observations:[]},{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records:[x,{...x,id:'i2',publishedAt:'2024-01-05T22:00:00Z',value:107}]},{format:'INVESTLAB_REVISION_LOCAL_V1',plan:{ticker:'NDX',groupId:'g',institution:'Fixture',scenario:'base',horizonDays:7,models:[{id:'A',version:'v1',parametersHash:h}],windows:[{id:'w1',referenceId:'i1',issuedAt,inputAvailableThrough}]},predictions:[{windowId:'w1',modelId:'A',seriesId:'a',version:1,direction:'up',recordedAt:issuedAt}]}].map(x=>structuredClone(x));}
const opts={consent:true,asOf:'2024-02-02T00:00:00Z'},run=(p=fixture(),o=opts)=>reviewRevisionPredictions(...p,o);
test('explicit direction scored against next supplied statement and lead hours',()=>{const r=run();assert.equal(r.pairedCount,1);assert.equal(r.metrics[0].accuracy,1);assert.equal(r.metrics[0].meanCorrectChangeLeadHours,72);assert.equal(r.actualEvaluatedPairs,0);});
test('unchanged publication distinct from absent statement',()=>{let p=fixture();p[1].records[1].value=103;p[2].predictions[0].direction='unchanged';assert.equal(run(p).metrics[0].accuracy,1);assert.equal(run(p).metrics[0].changedAccuracy,null);p[1].records.pop();assert.equal(run(p).audit[0].status,'no-statement-observed');assert.equal(run(p).metrics[0].accuracy,null);});
test('do not cherry-pick later revisions or same-time ambiguity',()=>{let p=fixture();p[1].records[1].value=101;p[1].records.push({...x,id:'i3',publishedAt:'2024-01-06T22:00:00Z',value:120});assert.equal(run(p).metrics[0].accuracy,0);p[1].records.push({...p[1].records[1],id:'i4'});assert.equal(run(p).audit[0].status,'next-statement-unconfirmed');});
test('reference must be latest and available by cutoff',()=>{let p=fixture();p[1].records.push({...x,id:'new',publishedAt:'2024-01-02T21:30:00Z'});assert.equal(run(p).audit[0].status,'reference-not-unique-latest');p=fixture();p[1].records[0].publishedAt='2024-01-02T21:30:00Z';assert.equal(run(p).audit[0].status,'reference-unconfirmed');});
test('no implicit prediction, wrong model target and late recording excluded',()=>{let p=fixture();p[2].predictions=[];assert.equal(run(p).audit[0].status,'missing-prediction');p=fixture();p[0].forecasts[0].targetDate='2024-02-02';p[0].forecasts[0].points[0].date='2024-02-02';assert.equal(run(p).audit[0].status,'target-mismatch');p=fixture();p[1].records[1].publishedAt='2024-01-02T22:15:00Z';p[2].predictions[0].recordedAt='2024-01-02T23:00:00Z';assert.equal(run(p).audit[0].status,'recorded-after-statement');});
test('pending, duplicate prediction, simulation and late record checks',()=>{assert.equal(run(fixture(),{...opts,asOf:'2024-01-06T00:00:00Z'}).audit[0].status,'pending');for(const mutate of [p=>p[2].predictions.push(p[2].predictions[0]),p=>p[0].forecasts[0].mode='historical-simulation',p=>p[2].predictions[0].recordedAt='2024-01-03T00:00:00Z']){const p=fixture();mutate(p);assert.throws(()=>run(p));}});

test('889 lead time follows each explicit direction recording, not earlier issue declaration',()=>{
 const p=fixture();p[2].predictions[0].recordedAt='2024-01-02T23:00:00Z';
 p[0].forecasts.push({...p[0].forecasts[0],seriesId:'b',modelId:'B'});
 p[2].plan.models.push({id:'B',version:'v1',parametersHash:h});
 p[2].predictions.push({windowId:'w1',modelId:'B',seriesId:'b',version:1,direction:'up',recordedAt:'2024-01-02T22:30:00Z'});
 const r=run(p);assert.equal(r.pairedCount,1);assert.equal(r.audit[0].issueLeadHours,72);
 assert.deepEqual(r.audit[0].models.map(m=>m.recordedLeadHours),[71,71.5]);
 assert.deepEqual(r.metrics.map(m=>m.meanCorrectChangeLeadHours),[71,71.5]);
 assert.deepEqual(r.metrics.map(m=>m.meanCorrectChangeIssueLeadHours),[72,72]);
 p[2].predictions[1].direction='down';const wrong=run(p);assert.equal(wrong.metrics[1].meanCorrectChangeLeadHours,null);
 assert.equal(r.independentlyVerified,false);assert.equal(r.actualEvaluatedPairs,0);
});

test('one second late for one model removes the entire window only from the synchronized sample',()=>{
 const p=fixture();
 p[0].forecasts.push({...f,seriesId:'b',modelId:'B'});
 p[2].plan.models.push({id:'B',version:'v1',parametersHash:h});
 p[2].predictions.push({...p[2].predictions[0],modelId:'B',seriesId:'b',recordedAt:'2024-01-02T22:00:01Z',direction:'down'});
 const r=run(p);
 assert.equal(r.atIssue.delayed,1);assert.deepEqual(r.atIssue.metrics.map(m=>m.n),[0,0]);
 assert.deepEqual(r.metrics.map(m=>m.n),[1,1]);
 assert.equal(r.audit[0].commonLeadHours,72-1/3600);
 assert.equal(r.metrics[0].onlyModel,1);assert.equal(r.metrics[1].bothWrong,1);
 assert.equal(r.atIssue.metrics[0].accuracyDeltaPP,null);
 p[2].predictions[1].recordedAt=issuedAt;
 assert.deepEqual(run(p).atIssue.metrics.map(m=>m.accuracyDeltaPP),[100,0]);
});
test('maintenance baseline requires a real supplied unchanged statement',()=>{
 const p=fixture();p[1].records[1].value=x.value;
 const m=run(p).atIssue.metrics[0];
 assert.equal(m.onlyMaintain,1);assert.equal(m.accuracyDeltaPP,-100);
 p[2].predictions[0].direction='unchanged';assert.equal(run(p).metrics[0].bothCorrect,1);
 p[1].records.pop();
 const r=run(p);assert.equal(r.atIssue.n,0);assert.equal(r.metrics[0].maintainCorrect,0);
 assert.equal(r.observedNoStatementCount,1);assert.equal(r.atIssue.delayed,0);
});

test('all nine actual and forecast direction pairs occupy exactly one outcome',()=>{
 for(const [value,actual] of [[101,'down'],[103,'unchanged'],[107,'up']]){
  for(const direction of ['up','down','unchanged']){
   const p=fixture();p[1].records[1].value=value;p[2].predictions[0].direction=direction;
   const x=run(p).metrics[0].outcomes;
   const key=actual==='unchanged'?(direction==='unchanged'?'correctHold':'falseChange'):
    direction===actual?'correctChange':direction==='unchanged'?'missed':'opposite';
   assert.equal(x.counts[key],1);assert.equal(Object.values(x.counts).reduce((a,b)=>a+b),1);
   assert.equal(x.matrix.find(r=>r.actual===actual)[direction],1);
   assert.equal(x.precision,direction==='unchanged'?null:Number(key==='correctChange'));
   assert.equal(x.recall,actual==='unchanged'?null:Number(key==='correctChange'));
  }
 }
});
test('common lead includes exact 72 hours and drops every model when one is a second late',()=>{
 const p=fixture(),other={...f,seriesId:'b',modelId:'B'};
 p[0].forecasts.push(other);
 p[2].plan.models.push({...p[2].plan.models[0],id:'B'});
 p[2].predictions.push({...p[2].predictions[0],seriesId:'b',modelId:'B',direction:'down'});
 assert.deepEqual(run(p).leads.map(x=>x.n),[1,1,0]);
 p[2].predictions[1].recordedAt='2024-01-02T22:00:01Z';
 const v=run(p);assert.deepEqual(v.leads.map(x=>x.n),[1,0,0]);
 assert.deepEqual(v.leads[1].metrics.map(x=>x.n),[0,0]);
 assert.equal(v.leads[0].metrics[1].outcomes.counts.opposite,1);
 assert.equal(v.atIssue.n,0);
});
test('missing announcement contributes neither maintenance nor false change',()=>{
 const p=fixture();p[1].records.pop();
 const r=run(p);assert.equal(r.observedNoStatementCount,1);
 assert.ok(r.leads.every(x=>x.n===0&&x.metrics[0].outcomes.precision===null));
 assert.equal(r.metrics[0].outcomes.counts.falseChange,0);
});
test('wording diagnostics preserve the first publication and do not replace the main sample',()=>{
 const p=fixture(),records=p[1].records;
 records[0].scenarioCondition='old';records[1].scenarioCondition='new';
 records.push({...records[1],id:'later',scenarioCondition:'old',publishedAt:'2024-01-06T00:00:00Z'});
 const v=run(p);
 assert.equal(v.audit[0].nextId,'i2');assert.equal(v.audit[0].actual,'up');
 assert.equal(v.pairedCount,1);assert.equal(v.wording.different,1);
 assert.equal(v.wording.metrics[0].n,0);
 records[0].scenarioCondition='new';assert.equal(run(p).wording.metrics[0].correct,1);
 records[0].scenarioCondition=null;delete records[1].scenarioCondition;
 assert.equal(run(p).wording.missing,1);assert.equal(run(p).pairedCount,1);
});
test('lead bands are disjoint including exact boundaries and never use later issue time as recording time',()=>{
 for(const hours of [0.5,23.999,24,71.999,72,167.999,168,169]){
  const p=fixture();
  p[1].records[1].publishedAt=new Date(Date.parse(issuedAt)+hours*3600000).toISOString();
  const v=run(p);
  assert.equal(v.leadBands.reduce((s,x)=>s+x.n,0),v.pairedCount);
  assert.equal(v.leadBands.find(x=>x.n)?.lower,hours>168?undefined:hours>=168?168:hours>=72?72:hours>=24?24:0);
 }
 const p=fixture();p[2].predictions[0].recordedAt='2024-01-02T23:00:00Z';
 assert.equal(run(p).leadBands.find(x=>x.n).lower,24);
});
function duo(direction='down'){
 const p=fixture();
 p[0].forecasts.push({...f,seriesId:'b',modelId:'B'});
 p[2].plan.models.push({...p[2].plan.models[0],id:'B'});
 p[2].predictions.push({...p[2].predictions[0],seriesId:'b',modelId:'B',direction});
 return p;
}
test('model order reverses the accuracy gap and leaves disagreement type unchanged',()=>{
 const p=duo(),x=run(p).pairs[0];
 assert.equal(x.counts.leftOnly,1);assert.equal(x.differencePP,100);
 assert.equal(x.conflicts.opposite,1);assert.equal(x.unchanged,0);
 p[2].plan.models.reverse();
 const y=run(p).pairs[0];
 assert.equal(y.counts.rightOnly,1);assert.equal(y.differencePP,-100);
 assert.deepEqual(y.conflicts,x.conflicts);
 p[2].predictions[0].recordedAt='2024-01-02T22:00:01Z';
 assert.equal(run(p).atIssue.pairs[0].differencePP,null);
});
test('false changes require an observed unchanged statement, not a missing follow-up',()=>{
 const p=duo('unchanged');p[1].records[1].value=x.value;
 const a=run(p).pairs[0];
 assert.equal(a.unchanged,1);assert.equal(a.falseAlarms.leftOnly,1);
 assert.equal(a.conflicts.changeVsHold,1);assert.equal(a.counts.rightOnly,1);
 p[2].predictions[1].direction='down';
 const b=run(p).pairs[0];assert.equal(b.falseAlarms.both,1);assert.equal(b.counts.neither,1);
 p[1].records.pop();
 const c=run(p).pairs[0];assert.equal(c.n,0);assert.equal(c.unchanged,0);assert.equal(c.falseAlarms.both,0);
});
test('last recording fixes a single common band, including for pairs without the delayed model',()=>{
 const p=duo();
 p[0].forecasts.push({...f,seriesId:'c',modelId:'C'});
 p[2].plan.models.push({...p[2].plan.models[0],id:'C'});
 p[2].predictions.push({...p[2].predictions[0],seriesId:'c',modelId:'C',recordedAt:'2024-01-02T22:00:01Z'});
 const v=run(p),band=v.leadBands.find(x=>x.lower===24);
 assert.deepEqual(band.windowIds,['w1']);assert.equal(band.pairs.length,3);
 assert.deepEqual(band.pairs,v.pairs);
 assert.equal(band.pairs[0].leftFalsePct,null);
 assert.equal(v.leadBands.flatMap(x=>x.windowIds).length,1);
});
test('unchanged announcement supplies the common denominator and order swaps rates',()=>{
 const p=duo('unchanged');p[1].records[1].value=x.value;
 const compare=()=>run(p).leadBands.find(x=>x.n).pairs[0];
 const a=compare();assert.deepEqual([a.leftFalsePct,a.rightFalsePct],[100,0]);
 p[2].plan.models.reverse();
 const b=compare();assert.deepEqual([b.leftFalsePct,b.rightFalsePct],[0,100]);
 p[1].records.pop();assert.ok(run(p).leadBands.every(b=>b.pairs[0].leftFalsePct===null));
});
