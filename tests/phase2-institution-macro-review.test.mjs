import test from 'node:test';import assert from 'node:assert/strict';
import {reviewInstitutionMacro} from '../src/analysis/phase2-institution-macro-review.mjs';
const opts={consent:true,asOf:'2024-04-01T00:00:00Z'};
const stamp=d=>d+'T12:00:00Z';
const s={id:'CPI-YOY-NSA',provider:'synthetic',metric:'CPI year-on-year',frequency:'monthly',unit:'percent',basis:'year-on-year',seasonalAdjustment:'NSA'};
const f={id:'f1',institution:'Fixture',seriesId:s.id,period:'2024-01',scenario:'base',value:3,publishedAt:stamp('2024-02-01'),availableAt:stamp('2024-02-01'),sourceUrl:'https://example.org/f',sourceVersion:'1'};
const r={id:'r1',seriesId:s.id,period:f.period,edition:1,value:3.2,publishedAt:stamp('2024-02-13'),availableAt:stamp('2024-02-13'),sourceUrl:'https://example.org/r',sourceVersion:'1'};
const w={id:'w1',institution:f.institution,seriesId:s.id,period:f.period,scenario:f.scenario,cutoffAt:stamp('2024-02-12')};
const fixture=()=>({format:'INVESTLAB_INSTITUTION_MACRO_LOCAL_V1',classification:'synthetic',series:[{...s}],windows:[{...w}],forecasts:[{...f}],releases:[{...r},{...r,id:'r2',edition:2,value:2.9,publishedAt:stamp('2024-03-13'),availableAt:stamp('2024-03-13'),sourceVersion:'2'}]});
const run=(p=fixture(),o=opts)=>reviewInstitutionMacro(p,o);
test('same declared series period and first/latest editions; no empirical claim',()=>{
 const p=fixture();p.forecasts.push({...f,id:'late',value:3.2,publishedAt:stamp('2024-02-13'),availableAt:stamp('2024-02-13')});
 const a=run(p);assert.equal(a.pairedFirst,1);assert.equal(a.pairedBoth,1);assert.equal(a.audit[0].forecastId,'f1');
 assert.ok(Math.abs(a.summaries[0].firstMae-.2)<1e-9);assert.ok(Math.abs(a.summaries[0].matchedLatestMae-.1)<1e-9);
 assert.equal(a.actualEvaluatedPairs,0);assert.equal(a.modelEligible,false);assert.equal(a.sourceVerified,false);
 const earlier=run(p,{...opts,asOf:stamp('2024-02-20')});assert.equal(earlier.audit[0].latest.edition,1);
});
test('no current revision substitution, missing editions or unavailable first values',()=>{
 let p=fixture();p.releases.shift();assert.equal(run(p).audit[0].status,'first-edition-missing');
 p=fixture();p.releases[1].edition=3;assert.equal(run(p).audit[0].status,'ambiguous-or-incomplete-editions');
 p=fixture();p.releases[0].value=null;assert.equal(run(p).audit[0].status,'first-release-unavailable');
 p=fixture();p.releases[1].value=null;const a=run(p);assert.equal(a.pairedFirst,1);assert.equal(a.pairedBoth,0);assert.equal(a.summaries[0].matchedFirstMae,null);
});
test('late and unknown availability, exact target, ties and release cutoff',()=>{
 let p=fixture();p.forecasts[0].availableAt=stamp('2024-02-14');assert.equal(run(p).audit[0].status,'no-prior-forecast');
 p=fixture();p.forecasts[0].availableAt=null;assert.equal(run(p).audit[0].status,'forecast-availability-unknown');
 p=fixture();p.forecasts[0].period='2024-02';assert.equal(run(p).audit[0].status,'no-prior-forecast');
 p=fixture();p.forecasts.push({...f,id:'f2'});assert.equal(run(p).audit[0].status,'ambiguous-forecast');
 p=fixture();p.windows[0].cutoffAt=r.publishedAt;assert.equal(run(p).audit[0].status,'cutoff-not-before-first-release');
});
test('repeat periods disclosed and definitions never silently substituted',()=>{
 let p=fixture();p.windows.push({...w,id:'w2',cutoffAt:stamp('2024-02-11')});const a=run(p);assert.equal(a.summaries[0].uniquePeriods,1);assert.equal(a.summaries[0].repeatedPeriodWindows,1);
 p=fixture();p.series.push({...s,id:'CPI-MOM-SA',basis:'month-on-month',seasonalAdjustment:'SA'});p.forecasts[0].seriesId='CPI-MOM-SA';assert.equal(run(p).pairedFirst,0);
 p=fixture();p.windows.push({...w,id:'duplicate'});assert.throws(()=>run(p));
 assert.throws(()=>run(fixture(),{...opts,consent:false}));p=fixture();p.releases[0].availableAt=stamp('2024-01-01');assert.throws(()=>run(p));
});

test('equivalent cutoff instants cannot inflate denominators; declared lineage and revision coverage are explicit',()=>{
 let p=fixture();p.windows.push({...w,id:'offset-duplicate',cutoffAt:'2024-02-12T21:00:00+09:00'});assert.throws(()=>run(p));
 p=fixture();const a=run(p);assert.equal(a.audit[0].forecastSourceUrl,f.sourceUrl);assert.equal(a.audit[0].forecastSourceVersion,'1');assert.equal(a.audit[0].first.sourceUrl,r.sourceUrl);assert.equal(a.audit[0].latest.sourceVersion,'2');assert.equal(a.audit[0].latestStatus,'revised');assert.equal(a.summaries[0].revised,1);
 const earlier=run(p,{...opts,asOf:stamp('2024-02-20')});assert.equal(earlier.audit[0].latestStatus,'first-only');assert.equal(earlier.summaries[0].firstOnly,1);assert.equal(earlier.summaries[0].revised,0);
 p.releases[1].availableAt=null;const unavailable=run(p);assert.equal(unavailable.audit[0].latestStatus,'latest-unavailable');assert.equal(unavailable.summaries[0].latestUnavailable,1);assert.equal(unavailable.summaries[0].pairedBoth,0);
 assert.equal(a.sourceVerified,false);assert.equal(a.releaseCoverageVerified,false);assert.equal(a.actualEvaluatedPairs,0);
});


import {compareMacroCommonWindows} from '../src/analysis/phase2-institution-macro-review.mjs';
test('common macro sample uses exact cutoff instant and same release, with unpaired plans preserved',()=>{
 const p=fixture();p.windows.push({...w,id:'own',institution:'Own supplied',cutoffAt:'2024-02-12T21:00:00+09:00'},{...w,id:'external-only',cutoffAt:stamp('2024-02-11')},{...w,id:'own-only',institution:'Own supplied',period:'2024-02'});
 p.forecasts.push({...f,id:'ownf',institution:'Own supplied',value:3.3});
 const r=compareMacroCommonWindows(run(p),['Fixture','Own supplied']),g=r.summaries[0];
 assert.equal(g.planned,3);assert.equal(g.pairedFirst,1);assert.equal(g.pairedBoth,1);assert.equal(g.rows.filter(x=>x.status==='missing-planned-window').length,2);
 assert.ok(Math.abs(g.metrics[0].firstMae-.2)<1e-9);assert.ok(Math.abs(g.metrics[1].firstMae-.1)<1e-9);assert.ok(Math.abs(g.metrics[1].matchedLatestMae-.4)<1e-9);
 assert.equal(g.uniquePeriods,1);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.modelEligible,false);
 p.releases[1].value=null;const a=compareMacroCommonWindows(run(p),['Fixture','Own supplied']).summaries[0];assert.equal(a.pairedFirst,1);assert.equal(a.pairedBoth,0);assert.equal(a.metrics[0].matchedLatestMae,null);
});
test('missing and late forecasts cannot be counted as a common observation, and distinct series stay separate',()=>{
 const p=fixture();p.windows.push({...w,id:'b',institution:'B'});p.forecasts.push({...f,id:'late-b',institution:'B',availableAt:stamp('2024-02-13')});
 const x=compareMacroCommonWindows(run(p),['Fixture','B']).summaries[0];assert.equal(x.pairedFirst,0);assert.equal(x.rows[0].status,'unpaired-first');assert.deepEqual(x.rows[0].sideStatuses,['paired-first','no-prior-forecast']);assert.ok(x.metrics.every(m=>m.firstMae===null));
 const s2={...s,id:'GDP-Q',metric:'GDP',frequency:'quarterly',basis:'quarter-on-quarter'};p.series.push(s2);p.windows.push({...w,id:'gdp',institution:'B',seriesId:s2.id,period:'2024-Q1'});
 const z=compareMacroCommonWindows(run(p),['Fixture','B']);assert.equal(z.summaries.length,2);assert.equal(z.summaries.find(g=>g.seriesId==='GDP-Q').pairedFirst,0);
 assert.throws(()=>compareMacroCommonWindows(run(p),['Fixture','Fixture']));assert.throws(()=>compareMacroCommonWindows(run(p),['Fixture','unknown']));
});
test('one vote per target period, preserve first-only windows and distinguish zero from missing',()=>{
 const audit=[];
 for(const institution of ['Fixture','Other']){
  for(const [period,cutoffAt,error] of [['2024-01','2024-02-01',-2],['2024-01','2024-02-02',2],['2024-02','2024-03-01',8]]){
   const first={releaseId:period,edition:1,value:5,signedError:institution==='Fixture'?error:0};
   audit.push({seriesId:'CPI',scenario:'base',institution,period,cutoffAt:cutoffAt+'T00:00:00Z',
    status:'paired-first',first,latest:period==='2024-02'?null:{...first,edition:2,signedError:1}});
  }
 }
 const data={audit,summaries:[{seriesId:'CPI',unit:'pct'}],sourceVerified:false};
 const run=()=>compareMacroCommonWindows(data,['Fixture','Other']).summaries[0];
 const g=run(),m=g.metrics[0];
 assert.deepEqual([g.uniquePeriods,g.matchedPeriods,m.firstMae,m.periodFirstMae,m.periodMatchedFirstMae,m.periodMatchedLatestMae],[2,1,4,5,2,1]);
 assert.equal(g.metrics[1].periodFirstMae,0);
 for(const x of audit)x.latest=null;
 assert.equal(run().metrics[1].periodMatchedFirstMae,null);
 assert.equal(run().matchedPeriods,0);
});
function reissue(){
 const p=fixture();
 p.forecasts.unshift({...f,id:'old',publishedAt:stamp('2024-01-20'),availableAt:stamp('2024-01-20'),value:3.3});
 return p;
}
test('fixed forecast pair, gain changes sign with the statistical vintage',()=>{
 const p=reissue(),g=run(p).summaries[0];
 assert.equal(g.matchedReissued,1);
 assert.ok(Math.abs(g.matchedFirstGain+.1)<1e-9);
 assert.ok(Math.abs(g.matchedRevisedGain-.3)<1e-9);
 for(const missing of [null,stamp('2024-05-01')]){
  p.releases[1].availableAt=missing;
  const a=run(p).summaries[0];assert.equal(a.matchedFirstGain,null);assert.equal(a.firstGain,g.firstGain);
 }
 p.releases.pop();assert.equal(run(p).summaries[0].matchedReissued,0);
});
test('late or ambiguous initial issue cannot be replaced by a convenient baseline',()=>{
 const p=reissue();p.forecasts[0].availableAt=stamp('2024-02-14');
 assert.equal(run(p).audit[0].changeStatus,'initial-unavailable');
 p.forecasts.push({...p.forecasts[0],id:'tie'});
 assert.equal(run(p).audit[0].changeStatus,'ambiguous-initial');
 assert.equal(run(p).summaries[0].firstGain,null);
 assert.equal(run(p).pairedFirst,1);
});
test('unchanged reissue counts as zero, separate GDP quarter and annual rate periods',()=>{
 for(const [id,frequency,period] of [['GDP','quarterly','2023-Q4'],['RATE','annual','2023']]){
  const p=reissue();Object.assign(p.series[0],{id,frequency,metric:id});
  for(const x of [...p.forecasts,...p.releases,...p.windows])Object.assign(x,{seriesId:id,period});
  p.forecasts[0].value=f.value;
  assert.equal(run(p).summaries[0].matchedRevisedGain,0);
  p.forecasts[0].period='2024-01';assert.throws(()=>run(p));
 }
});

function sensitivitySample(){
 const p=fixture();
 p.windows.push({...w,id:'wb',institution:'Other'});
 p.forecasts.push({...f,id:'fb',institution:'Other',value:3.3});
 return p;
}
function sensitivity(p,names=['Fixture','Other']){
 return compareMacroCommonWindows(run(p),names).summaries[0].sensitivity;
}
test('common revised editions isolate release-induced reversal on fixed forecasts',()=>{
 const p=sensitivitySample(),x=sensitivity(p),y=sensitivity(p,['Other','Fixture']);
 assert.equal(x.reversed,1);assert.equal(y.reversed,1);
 assert.ok(Math.abs(x.firstGap-.1)<1e-12&&Math.abs(x.revisedGap+.3)<1e-12);
 assert.equal(x.firstGap,-y.firstGap);assert.equal(x.revisedGap,-y.revisedGap);
});
test('first-only or unavailable revision cannot supply revision sensitivity',()=>{
 const p=sensitivitySample();p.releases.pop();
 assert.equal(sensitivity(p).firstGap,null);
 const q=sensitivitySample();q.releases[1].value=null;
 assert.equal(sensitivity(q).periods.length,0);
});
test('repeated common cutoffs count once and numerical ties do not reverse',()=>{
 const p=sensitivitySample();
 p.windows.push(...p.windows.map(x=>({...x,id:x.id+'later',cutoffAt:stamp('2024-02-11')})));
 p.releases[1].value=3.15;
 const x=sensitivity(p);
 assert.equal(x.periods.length,1);assert.equal(x.periods[0].windows,2);
 assert.equal(x.reversed,0);assert.equal(x.tied,1);assert.equal(x.revisedGap,0);
});

test('same document and version cannot certify a different actual, including URL aliases',()=>{
 const p=fixture(),initial=run(p).audit[0].first;
 Object.assign(p.releases[1],{sourceUrl:'https://EXAMPLE.org:443/r',sourceVersion:'1'});
 const v=run(p),x=v.audit[0];
 assert.deepEqual(x.first,initial);
 assert.equal(x.releaseVersionIssue,'conflict');assert.equal(x.latest,null);
 assert.equal(v.pairedBoth,0);assert.equal(v.summaries[0].matchedLatestMae,null);
 p.releases[1].value=p.releases[0].value;
 assert.equal(run(p).audit[0].releaseVersionIssue,'repeat');
 p.releases[1].sourceUrl='https://example.org/second';
 assert.equal(run(p).audit[0].latestStatus,'revised');
});
test('delayed version conflict cannot affect earlier reviews, a later clean edition cannot hide it',()=>{
 const p=fixture();
 Object.assign(p.releases[1],{sourceVersion:'1',availableAt:stamp('2024-03-15')});
 const at=d=>run(p,{...opts,asOf:stamp(d)}).audit[0];
 assert.equal(at('2024-03-12').latestStatus,'first-only');
 assert.equal(at('2024-03-14').releaseVersionIssue,undefined);
 assert.equal(at('2024-03-15').releaseVersionIssue,'conflict');
 p.releases.push({...r,edition:3,id:'r3',sourceVersion:'3',publishedAt:stamp('2024-03-17'),availableAt:stamp('2024-03-17')});
 assert.equal(at('2024-03-18').latest,null);
 assert.equal(at('2024-03-18').releaseVersionIssue,'conflict');
});
test('the same bulletin can supply different observation periods',()=>{
 const p=fixture();
 for(const [rows,base] of [[p.windows,w],[p.forecasts,f],[p.releases,r]])rows.push({...base,id:base.id+'p',period:'2023-12'});
 assert.equal(run(p).pairedBoth,2);
});

function threeEditions(){
 const p=reissue();
 p.releases.push({...r,id:'r3',edition:3,sourceVersion:'3',publishedAt:stamp('2024-03-20'),availableAt:stamp('2024-03-20')});
 return p;
}
test('intermediate revision reverses the result twice while endpoints match',()=>{
 const p=threeEditions(),a=run(p).audit[0],trail=a.editionTrail;
 assert.equal(trail.reversals,2);
 assert.deepEqual(trail.steps.map(x=>x.reversal),[false,true,true]);
 assert.equal(trail.steps[0].gain,a.change.firstGain);
 assert.equal(trail.steps[2].gain,a.change.revisedGain);
 p.releases.reverse();assert.deepEqual(run(p).audit[0].editionTrail,trail);
 const earlier=run(p,{...opts,asOf:stamp('2024-03-19')}).audit[0].editionTrail;
 assert.equal(earlier.reversals,1);assert.equal(earlier.steps.length,2);
});
test('no bridging ties or missing editions and no disclosure on conflicting identity',()=>{
 const p=threeEditions(),read=()=>run(p).audit[0].editionTrail;
 p.releases[2].value=2.9;p.releases[1].value=3.15;
 assert.equal(read().ties,1);assert.equal(read().reversals,0);
 p.releases[1].value=null;assert.deepEqual(read(),{status:'missing-intermediate'});
 p.releases[1].sourceVersion='1';assert.deepEqual(read(),{status:'latest-unavailable'});
 p.releases[1].availableAt=null;assert.deepEqual(read(),{status:'latest-unavailable'});
});
