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
