import test from 'node:test';import assert from 'node:assert/strict';
import {compareInstitutionCohort,reviewInstitutionContribution,reviewInstitutionContributionHorizons,segmentInstitutionContributionByRegime} from '../src/analysis/phase2-institution-model-comparison.mjs';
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
