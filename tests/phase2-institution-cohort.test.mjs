import test from 'node:test';import assert from 'node:assert/strict';
import {compareInstitutionCohort,reviewInstitutionContribution,reviewInstitutionContributionHorizons,segmentInstitutionContributionByRegime,segmentInstitutionContributionByAge} from '../src/analysis/phase2-institution-model-comparison.mjs';
const h='a'.repeat(64),day=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
function fixture(){
 const forecasts=[],observations=[],records=[];
 for(const [j,i] of [1,14].entries()){
  const baseDate=day(i),targetDate=day(i+10),issuedAt=baseDate+'T22:00:00Z';
  for(const modelId of ['A','B'])forecasts.push({seriesId:modelId+i,version:1,revisionOf:null,ticker:'NDX',modelId,modelVersion:'v1',parametersHash:h,inputHash:h,mode:'declared-issued',baseDate,baseClose:100,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough:baseDate+'T21:00:00Z',points:[{date:targetDate,value:modelId==='A'?[110,102][j]:[103,95][j]}]});
  observations.push({ticker:'NDX',date:baseDate,close:100,availableAt:baseDate+'T21:00:00Z',sourceRef:'fixture'},{ticker:'NDX',date:targetDate,close:[105,96][j],availableAt:targetDate+'T21:00:00Z',sourceRef:'fixture'});
  records.push({id:'i'+i,groupId:'g',institution:'Fixture',ticker:'NDX',publishedAt:baseDate+'T21:30:00Z',target:targetDate,precision:'day',scenario:'base',unit:'index_points',value:[103,100][j],baseDate:null,baseValue:null,sourceUrl:'https://example.org/report',sourceTitle:'Fixture'});
 }
 return [{format:'INVESTLAB_FORECAST_LOCAL_V1',forecasts,observations},{format:'INVESTLAB_INSTITUTION_LOCAL_V1',records}];
}
const opts={consent:true,asOf:'2024-02-01T00:00:00Z',ticker:'NDX',mode:'declared-issued',models:['A','B'],version:'first',scenario:'base',maxAgeDays:0,groupId:'g',institutionName:'Fixture',horizonDays:10,from:'2024-01-01',to:'2024-01-31'};
const run=(p=fixture(),o=opts)=>compareInstitutionCohort(...p,o);
test('same two windows for all models and institution, normalized errors and coverage',()=>{const r=run();assert.equal(r.n,2);assert.equal(r.metrics[0].modelMaePctPoints,5.5);assert.equal(r.metrics[1].modelMaePctPoints,1.5);assert.equal(r.metrics[0].institutionMaePctPoints,3);assert.equal(r.metrics[1].improvementPctPoints,1.5);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.aggregateRankingAllowed,false);});
test('missing model and institution statement remove window for everyone',()=>{let p=fixture();p[0].forecasts.pop();assert.deepEqual(run(p).audit.map(a=>a.status),['paired','missing-model']);p=fixture();p[1].records.pop();assert.deepEqual(run(p).audit.map(a=>a.status),['paired','unpaired']);});
test('different cutoffs and late recording excluded',()=>{const p=fixture();p[0].forecasts[1].issuedAt=day(1)+'T23:00:00Z';p[0].forecasts[1].recordedAt=p[0].forecasts[1].issuedAt;p[0].forecasts[2].recordedAt=day(15)+'T01:00:00Z';assert.deepEqual(run(p).audit.map(a=>a.status),['different-cutoff','late-recording']);});
test('mixed model configuration suppresses aggregate, other model unchanged',()=>{const p=fixture();p[0].forecasts[2].modelVersion='v2';const r=run(p);assert.equal(r.metrics[0].modelMaePctPoints,null);assert.equal(r.metrics[1].modelMaePctPoints,1.5);assert.deepEqual(r.mixedConfigurations,['A']);});
test('unmatched earlier candidate reserves window before outcome selection',()=>{const p=fixture();const f=p[0].forecasts[0],baseDate=day(3),targetDate=day(13);p[0].forecasts.push({...f,seriesId:'overlap',baseDate,targetDate,issuedAt:baseDate+'T22:00:00Z',recordedAt:baseDate+'T22:00:00Z',inputAvailableThrough:baseDate+'T21:00:00Z',points:[{date:targetDate,value:100}]});p[0].forecasts.splice(1,1);const r=run(p);assert.deepEqual(r.audit.map(a=>a.status),['missing-model','overlap','paired']);});
test('target period and horizon independent; simulation and all versions not pooled',()=>{assert.equal(run(fixture(),{...opts,from:'2024-01-20'}).n,1);assert.equal(run(fixture(),{...opts,horizonDays:20}).n,0);assert.throws(()=>run(fixture(),{...opts,mode:'historical-simulation'}));assert.throws(()=>run(fixture(),{...opts,version:'all'}));});

function contributionFixture(){
 const [f,i]=fixture(),hash='b'.repeat(64),common='c'.repeat(64);
 for(const r of f.forecasts){if(r.modelId==='B')r.inputHash=hash;r.inputAvailableThrough=r.baseDate+'T21:45:00Z';}
 const shared={version:'v1',parametersHash:h,recipeHash:h,trainingDataHash:h,trainingAvailableThrough:'2023-12-31T00:00:00Z'};
 const plan={format:'INVESTLAB_INSTITUTION_ABLATION_LOCAL_V1',baseline:{...shared,id:'A',features:['price']},augmented:{...shared,id:'B',features:['price','institution-outlook']},feature:'institution-outlook',evidence:i.records.map((r,j)=>({baseDate:f.forecasts[j*2].baseDate,targetDate:r.target,recordId:r.id,availableAt:r.publishedAt,baselineInputHash:h,augmentedInputHash:hash,commonInputHash:common}))};
 return [f,i,plan];
}
test('institution incremental contribution uses common cohort and declared single additional feature',()=>{
 const p=contributionFixture(),r=reviewInstitutionContribution(...p,opts);
 assert.equal(r.n,2);assert.equal(r.baselineMaePctPoints,5.5);assert.equal(r.augmentedMaePctPoints,1.5);assert.equal(r.improvementPctPoints,4);assert.equal(r.actualEvaluatedPairs,0);assert.equal(r.modelPromotionAllowed,false);assert.equal(r.commonInputEquivalenceVerified,false);
 p[2].augmented.features.push('extra');assert.throws(()=>reviewInstitutionContribution(...p,opts));
});
test('late evidence, missing evidence and configuration drift cannot enter contribution sample',()=>{
 let p=contributionFixture();p[2].evidence[0].availableAt=day(1)+'T21:50:00Z';p[2].evidence.pop();let r=reviewInstitutionContribution(...p,opts);assert.deepEqual(r.audit.map(x=>x.status),['evidence-after-cutoff','evidence-missing']);assert.equal(r.improvementPctPoints,null);
 p=contributionFixture();p[0].forecasts[0].modelVersion='v2';p[2].evidence[1].recordId='other';r=reviewInstitutionContribution(...p,opts);assert.deepEqual(r.audit.map(x=>x.status),['configuration-mismatch','statement-link-mismatch']);
 p=contributionFixture();p[2].baseline.trainingAvailableThrough=p[2].augmented.trainingAvailableThrough='2024-01-20T00:00:00Z';assert.equal(reviewInstitutionContribution(...p,opts).n,0);
 p=contributionFixture();p[2].evidence[0].augmentedInputHash=h;assert.equal(reviewInstitutionContribution(...p,opts).audit[0].status,'input-link-mismatch');
});

test('contribution horizons keep exact calendar days, evidence and overlapping targets separate',()=>{
 const [f,i,p]=contributionFixture();
 const shortBase=day(6),targetDate=day(11),original=f.forecasts[0],issuedAt=shortBase+'T22:00:00Z';
 for(const modelId of ['A','B'])f.forecasts.push({...original,seriesId:'short-'+modelId,modelId,baseDate:shortBase,targetDate,issuedAt,recordedAt:issuedAt,inputAvailableThrough:shortBase+'T21:45:00Z',inputHash:modelId==='A'?h:'b'.repeat(64),points:[{date:targetDate,value:modelId==='A'?108:104}]});
 f.observations.push({ticker:'NDX',date:shortBase,close:100,availableAt:shortBase+'T21:00:00Z',sourceRef:'fixture'});
 p.evidence.push({...p.evidence[0],baseDate:shortBase,targetDate});
 const {horizonDays,...common}=opts;
 const out=reviewInstitutionContributionHorizons(f,i,p,{...common,horizonsDays:[10,5,30],maxAgeDays:7});
 assert.deepEqual(out.results.map(x=>[x.horizonDays,x.n,x.coverageStatus]),[[5,1,'limited-sample'],[10,2,'limited-sample'],[30,0,'no-candidates']]);
 assert.equal(out.results[0].improvementPctPoints,2);assert.equal(out.results[1].improvementPctPoints,4);
 assert.equal(out.overlappingPairs[0].sharedTargets,1);assert.equal(out.overlappingPairs[0].overlappingLeftWindows,1);
 const matched=out.commonTargetComparisons[0];assert.deepEqual([matched.leftDays,matched.rightDays,matched.candidates,matched.n],[5,10,2,1]);assert.equal(matched.left.improvementPctPoints,2);assert.equal(matched.right.improvementPctPoints,3);assert.equal(matched.rows[0].left.baseDate,shortBase);assert.equal(matched.rows[1].left.status,'missing-horizon');assert.equal(matched.rows[1].right.baselineAbsoluteError,null);
 assert.equal(out.pooledScore,null);assert.equal(out.recommendedHorizon,null);assert.equal(out.modelPromotionAllowed,false);
 assert.throws(()=>reviewInstitutionContributionHorizons(f,i,p,{...common,horizonsDays:[10]}));
 assert.throws(()=>reviewInstitutionContributionHorizons(f,i,p,{...common,horizonsDays:[5,5,10]}));
});
test('contribution lookup excludes different ticker and historical simulation with identical model/window',()=>{
 const [f,i,p]=contributionFixture();
 const original=f.forecasts[0];
 f.forecasts.push({...original,seriesId:'different-ticker',ticker:'SPX',modelVersion:'v2'},{...original,seriesId:'simulation',mode:'historical-simulation',modelVersion:'v3'});
 assert.equal(reviewInstitutionContribution(f,i,p,opts).n,2);
});

test('institution regime contribution uses only prior history and leaves missing/late/gap unclassified',()=>{
 const [f,i,p]=contributionFixture();
 const base=f.forecasts[0].baseDate;
 // 60 preceding supplied observations; calendar not verified.
 const start=new Date(Date.parse(base)-60*86400000);
 for(let j=0;j<60;j++){
  const date=new Date(start.getTime()+j*86400000).toISOString().slice(0,10);
  f.observations.push({ticker:'NDX',date,close:90+j/6,availableAt:date+'T21:00:00Z',sourceRef:'fixture'});
 }
 const calc=()=>segmentInstitutionContributionByRegime(f,p,reviewInstitutionContribution(f,i,p,opts),opts);
 const x=calc(),first=x.assignments.find(a=>a.baseDate===base);
 assert.equal(first.bucket,'UP_LOWER');assert.equal(first.historyThrough,base);assert.equal(first.improvementPctPoints,3);
 assert.equal(x.segments.reduce((n,a)=>n+a.n,0),2);assert.equal(x.modelPromotionAllowed,false);
 const later=f.observations.find(o=>o.date===f.forecasts[0].targetDate);later.close=70;
 const changed=calc().assignments.find(a=>a.baseDate===base);assert.equal(changed.bucket,first.bucket);assert.equal(changed.trendReturnPct,first.trendReturnPct);
 const oldest=f.observations.find(o=>o.date===start.toISOString().slice(0,10));oldest.availableAt=base+'T23:00:00Z';
 assert.equal(calc().assignments.find(a=>a.baseDate===base).reason,'late-history');
 oldest.availableAt=oldest.date+'T21:00:00Z';
 f.observations=f.observations.filter(o=>o.date!==oldest.date);
 assert.equal(calc().assignments.find(a=>a.baseDate===base).reason,'insufficient-history');
});
test('institution regime gap is not treated as continuous history; unknown count retained',()=>{
 const [f,i,p]=contributionFixture(),base=f.forecasts[0].baseDate;
 for(let j=0;j<60;j++){
  const date=new Date(Date.parse(base)-(j+9)*86400000).toISOString().slice(0,10);
  f.observations.push({ticker:'NDX',date,close:90,availableAt:date+'T21:00:00Z',sourceRef:'fixture'});
 }
 const x=segmentInstitutionContributionByRegime(f,p,reviewInstitutionContribution(f,i,p,opts),opts);
 assert.equal(x.assignments[0].reason,'history-gap');assert.equal(x.segments.find(s=>s.bucket==='UNKNOWN').n,x.unknownCount);assert.equal(x.regimeGeneralizationVerified,false);
});

test('contribution age uses exact input cutoff and separates supplied availability delay',()=>{
 const [f,i,p]=contributionFixture();
 const cutoff=f.forecasts[2].inputAvailableThrough;
 i.records[1].publishedAt=new Date(Date.parse(cutoff)-168*3600000).toISOString();
 p.evidence[1].availableAt=new Date(Date.parse(cutoff)-24*3600000).toISOString();
 const r=reviewInstitutionContribution(f,i,p,{...opts,maxAgeDays:7}),x=segmentInstitutionContributionByAge(r);
 assert.equal(x.pairedCount,2);assert.equal(x.assignments[0].ageHours,.25);
 assert.equal(x.assignments[1].ageHours,168);assert.equal(x.assignments[1].availableAgeHours,24);assert.equal(x.assignments[1].availabilityDelayHours,144);
 assert.deepEqual(x.segments.map(b=>[b.id,b.n]),[['0-24h',1],['24-168h',1],['168-720h',0],['720h+',0]]);
 assert.equal(x.segments[0].improvementPctPoints,3);assert.equal(x.segments[1].improvementPctPoints,5);
 assert.equal(x.recommendedMaxAgeDays,null);assert.equal(x.modelPromotionAllowed,false);
 const stale=segmentInstitutionContributionByAge(reviewInstitutionContribution(f,i,p,{...opts,maxAgeDays:0}));
 assert.equal(stale.staleExcluded,1);assert.equal(stale.pairedCount,1);assert.equal(stale.selectedMaxAgeDays,0);
});
test('exact age boundaries distinguish legacy UTC calendar day filter from elapsed hours',()=>{
 const [f,i,p]=contributionFixture();
 const cutoff=f.forecasts[0].inputAvailableThrough;
 i.records[0].publishedAt=new Date(Date.parse(cutoff)-24*3600000).toISOString();p.evidence[0].availableAt=i.records[0].publishedAt;
 const c2=f.forecasts[2].inputAvailableThrough;
 i.records[1].publishedAt=new Date(Date.parse(c2)-720*3600000).toISOString();p.evidence[1].availableAt=i.records[1].publishedAt;
 const calc=()=>segmentInstitutionContributionByAge(reviewInstitutionContribution(f,i,p,{...opts,maxAgeDays:30}));
 assert.deepEqual(calc().segments.map(b=>b.n),[1,0,1,0]);
 i.records[0].publishedAt=new Date(Date.parse(cutoff)-24*3600000-1000).toISOString();p.evidence[0].availableAt=i.records[0].publishedAt;
 i.records[1].publishedAt=new Date(Date.parse(c2)-720*3600000-1000).toISOString();p.evidence[1].availableAt=i.records[1].publishedAt;
 assert.deepEqual(calc().segments.map(b=>b.n),[0,1,0,1]);
 assert.equal(calc().validityPeriodVerified,false);
 const missing=segmentInstitutionContributionByAge(reviewInstitutionContribution(f,i,{...p,evidence:[]},{...opts,maxAgeDays:30}));assert.equal(missing.pairedCount,0);assert.ok(missing.segments.every(b=>b.improvementPctPoints===null));
});

test('896 exact included forecast identity, paired outcomes and zero denominator',()=>{
 const [f,i,p]=contributionFixture(),r=reviewInstitutionContribution(f,i,p,opts);
 assert.deepEqual(r.outcomeCounts,{improved:2,tied:0,worsened:0,bothHit:1,baselineOnly:0,augmentedOnly:1,neitherHit:0});
 assert.deepEqual([r.audit[0].baselineSeriesId,r.audit[0].baselineForecastVersion,r.audit[0].augmentedSeriesId,r.audit[0].augmentedForecastVersion],['A1',1,'B1',1]);
 f.forecasts[1].points[0].value=100;f.forecasts[3].points[0].value=110;
 const s=reviewInstitutionContribution(f,i,p,opts);assert.deepEqual([s.outcomeCounts.improved,s.outcomeCounts.tied,s.outcomeCounts.worsened],[0,1,1]);
 assert.equal(Object.values(s.outcomeCounts).reduce((a,b)=>a+b,0),2*s.n);
 const empty=reviewInstitutionContribution(f,i,{...p,evidence:[]},opts);assert.ok(Object.values(empty.outcomeCounts).every(x=>x===0));assert.equal(empty.improvementPctPoints,null);
});
test('896 nonfinite normalized institutional error cannot enter cohort or contribution',()=>{
 const [f,i,p]=contributionFixture();i.records[0].value=Number.MAX_VALUE;
 const r=reviewInstitutionContribution(f,i,p,opts);assert.equal(r.n,1);assert.equal(r.audit[0].status,'unpaired');assert.ok(r.audit[0].cohortDetails.every(x=>x.status==='nonfinite-error'));assert.ok(Number.isFinite(r.improvementPctPoints));
});

test('later same-day publication retained for original cohort but not counted as input',()=>{
 const r=run();assert.equal(r.n,2);
 assert.deepEqual(r.timing.counts,{included:0,lateStatement:2,delayedRecord:0,both:0});
 assert.ok(r.timing.comparisons.every(x=>x.reason==='empty'&&x.stats===null));
});
test('exact common cutoff, same-instant recording, matched direction and MAE partitions',()=>{
 const p=fixture();
 for(const x of p[1].records)x.publishedAt=x.publishedAt.replace('21:30','21:00');
 const t=run(p).timing;assert.equal(t.counts.included,2);
 const [a,b]=t.comparisons.map(x=>x.stats);
 assert.deepEqual([a.model,a.institution,a.flat,a.improvement],[5.5,3,4.5,-2.5]);
 assert.deepEqual(a.smaller,{model:0,institution:2,equal:0});
 assert.deepEqual(b.smaller,{model:1,institution:0,equal:1});
 assert.deepEqual(b.accuracy,{modelOnly:1,institutionOnly:0,both:1,neither:0});
 assert.equal(b.directionDifference,50);assert.equal(t.availabilityVerified,false);
});
test('one late model removes everyone, both reasons counted once, no substitution',()=>{
 const p=fixture();
 p[1].records.push({...p[1].records[0],id:'earlier',publishedAt:day(1)+'T20:00:00Z'});
 p[1].records[1].publishedAt=day(14)+'T21:00:00Z';
 for(const i of [1,2])p[0].forecasts[i].recordedAt=p[0].forecasts[i].issuedAt.replace('22:00:00','22:00:01');
 const r=run(p);assert.equal(r.n,2);
 assert.deepEqual(r.timing.counts,{included:0,lateStatement:0,delayedRecord:1,both:1});
 assert.deepEqual(r.timing.windows.map(x=>x.delayed),[['B'],['A']]);
 assert.equal(r.paired[0].recordId,'i1');
});
test('an input-time subset cannot lift a mixed configuration hold',()=>{
 const p=fixture();p[0].forecasts[0].modelVersion='v2';
 p[1].records[1].publishedAt=day(14)+'T21:00:00Z';
 const t=run(p).timing;assert.equal(t.counts.included,1);
 assert.equal(t.comparisons[0].reason,'mixed');assert.equal(t.comparisons[1].stats.n,1);
});

test('same forecasts can reverse relative absolute errors on a stricter sample without changing the parent score',()=>{
 const p=fixture();
 p[1].records[0].publishedAt=day(1)+'T21:00:00Z';
 p[1].records[0].value=99;
 const r=run(p);
 const x=r.timing.sensitivity[0].change;
 assert.equal(r.n,2);assert.equal(r.timing.counts.included,1);
 assert.deepEqual(x.error,{full:-0.5,filtered:1,difference:1.5,reversed:true});
 assert.equal(r.metrics[0].improvementPctPoints,-0.5);
 assert.equal(x.direction.filtered,100);
 assert.equal(r.timing.aggregateRankingAllowed,false);
});
test('cohort exclusions are per window, empty and mixed samples suppress sensitivity',()=>{
 const p=fixture();p[0].forecasts.pop();p[1].records.shift();
 const r=run(p);
 assert.deepEqual(r.timing.excluded,{unpaired:1,'missing-model':1});
 assert.equal(r.timing.sensitivity[0].change,null);
 const mixed=fixture();mixed[0].forecasts[0].modelVersion='v2';
 mixed[1].records[1].publishedAt=day(14)+'T21:00:00Z';
 const t=run(mixed).timing;
 assert.equal(t.sensitivity[0].change,null);assert.ok(t.sensitivity[1].change);
});
test('cutoff changes count targets once, not once per model, and do not restore excluded targets',()=>{
 const p=fixture(),first=p[1].records[0];
 p[1].records.push({...first,id:'prior',publishedAt:p[0].forecasts[0].inputAvailableThrough,value:90});
 const t=run(p).timing,x=t.cutoff;
 assert.equal(x.events.length,2);assert.equal(x.compared,1);assert.equal(x.improved,1);
 assert.deepEqual(x.reasons,{missing:1});
 assert.deepEqual(x.events[0].reversals,['A']);
 assert.equal(x.events[0].gain,13);assert.equal(t.counts.included,0);
 assert.equal(run(p,{...opts,models:['B','A']}).timing.cutoff.compared,1);
});
test('conflicting previous releases and delayed records cannot be silently substituted',()=>{
 const p=fixture(),first=p[1].records[0];
 for(const id of ['one','two'])p[1].records.push({...first,id,publishedAt:p[0].forecasts[0].inputAvailableThrough});
 p[0].forecasts[0].recordedAt=first.publishedAt.slice(0,11)+'22:01:00Z';
 const x=run(p).timing.cutoff;
 assert.deepEqual(x.reasons,{ambiguous:1,missing:1});
 assert.equal(x.compared,0);assert.deepEqual(x.events[0].delayed,['A']);
 assert.equal(x.events[0].gain,undefined);
});
import {institutionBenchmarkPairs} from '../src/analysis/phase2-institution-model-comparison.mjs';
function strictFixture(){
 const p=fixture();
 for(const r of p[1].records)r.publishedAt=r.publishedAt.replace('21:30','21:00');
 return p;
}
test('institution and own use the same flat or annual benchmark with ties excluded',()=>{
 const c=run(strictFixture()),flat=institutionBenchmarkPairs(c);
 assert.deepEqual(institutionBenchmarkPairs(c,0),flat);
 const [a,b]=flat.map(x=>x.summary);
 assert.deepEqual(a.counts,{both:0,modelOnly:0,institutionOnly:1,neither:1});
 assert.deepEqual(b.counts,{both:1,modelOnly:1,institutionOnly:0,neither:0});
 const growth=institutionBenchmarkPairs(c,10)[0].summary;
 const g=100*(Math.pow(1.1,10/365)-1);
 assert.ok(Math.abs(growth.rows[0].baseline-(5-g))<1e-9);
 assert.ok(Math.abs(growth.rows[1].baseline-(4+g))<1e-9);
 assert.deepEqual(growth.rows.map(r=>r.targetDate),a.rows.map(r=>r.targetDate));
 assert.throws(()=>institutionBenchmarkPairs(c,101));
});
test('benchmark does not restore late statements or aggregate mixed versions',()=>{
 assert.ok(institutionBenchmarkPairs(run()).every(x=>x.summary===null));
 const p=strictFixture();p[0].forecasts[0].modelVersion='v2';
 p[1].records[0].publishedAt=day(1)+'T21:00:01Z';
 const [a,b]=institutionBenchmarkPairs(run(p),5);
 assert.equal(a.reason,'mixed');assert.equal(a.summary,null);
 assert.equal(b.summary.n,1);assert.equal(b.summary.rows[0].baseDate,day(14));
});
test('absolute error worsening can occur despite a direction hit, ties are separate',()=>{
 const c=run(strictFixture());
 const a=institutionBenchmarkPairs(c)[0].summary;
 assert.deepEqual([a.modelLosses.tied,a.modelLosses.directionMiss,a.institutionLosses.tied,a.bothWorse],[1,1,1,0]);
 assert.deepEqual(a.modelLosses.worst,{baseDate:day(14),targetDate:day(24),excess:2,matched:false,observed:-4,error:6});
 const g=institutionBenchmarkPairs(c,10)[0].summary;
 assert.equal(g.modelLosses.magnitudeMiss,1);
 for(const x of [g.modelLosses,g.institutionLosses])
  assert.equal(x.improved+x.tied+x.directionMiss+x.magnitudeMiss,g.n);
});
test('two forecasts must both strictly lose on the same target, worst ties use earliest date',()=>{
 const p=strictFixture();
 p[1].records[0].value=112;
 p[0].forecasts[0].points[0].value=112;
 const a=institutionBenchmarkPairs(run(p))[0].summary;
 assert.equal(a.bothWorse,1);
 assert.equal(a.modelLosses.worst.targetDate,day(11));
 assert.equal(a.modelLosses.worst.matched,true);
 assert.equal(a.modelLosses.worst.excess,2);
 assert.equal(a.institutionLosses.worst.targetDate,day(11));
});

test('same-day recording delay can reverse a contribution estimate without changing the original cohort',()=>{
 const p=contributionFixture();
 p[0].forecasts[1].recordedAt=day(1)+'T22:00:01Z';
 p[0].forecasts[3].points[0].value=103;
 const r=reviewInstitutionContribution(...p,opts);
 assert.equal(r.n,2);
 assert.deepEqual(r.audit[0].delayedModels,['B']);
 assert.deepEqual(r.audit[0].delayedRoles,['augmented']);
 assert.deepEqual(r.recordingTiming,{included:1,delayed:1,improvementPctPoints:-1,reversed:true});
 assert.equal(r.improvementPctPoints,1);
 assert.equal(r.modelPromotionAllowed,false);
});
test('each horizon handles both models delayed, empty samples and time-zone equivalents',()=>{
 const p=contributionFixture();
 for(const f of p[0].forecasts)f.recordedAt=f.baseDate+'T22:00:01Z';
 const {horizonDays,...common}=opts;
 const [short,long]=reviewInstitutionContributionHorizons(...p,{...common,horizonsDays:[horizonDays,30]}).results;
 assert.deepEqual(short.audit[0].delayedModels,['A','B']);
 assert.deepEqual(short.recordingTiming,{included:0,delayed:2,improvementPctPoints:null,reversed:null});
 assert.equal(long.recordingTiming.delayed,0);
 for(const f of p[0].forecasts)f.recordedAt=f.baseDate+'T17:00:00-05:00';
 p[2].evidence.pop();
 const r=reviewInstitutionContribution(...p,opts);
 assert.deepEqual(r.recordingTiming,{included:1,delayed:0,improvementPctPoints:3,reversed:false});
});
