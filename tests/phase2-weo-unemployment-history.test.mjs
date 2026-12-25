import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {historicalWeoUnemployment,WEO_BLS_2024_ROWS} from '../src/analysis/phase2-weo-unemployment-history.mjs';
test('IMF WEO historical annual outcome and three forecast vintages, not SEP Q4 cohort',()=>{
 const r=historicalWeoUnemployment('2026-12-25T00:00:00Z');
 assert.equal(r.releaseCount,4);assert.equal(r.targets[0].historical.value,40);
 assert.deepEqual(r.targets[0].forecasts.map(x=>x.errorTenths),[-2,0,1]);
 assert.equal(r.targets[1].historical,null);assert.ok(r.targets[1].forecasts.every(x=>x.errorTenths===null));
 assert.equal(r.blsMonths.length,12);assert.equal(r.blsMeanPercent,484/120);assert.equal(r.blsRoundedTenths,40);assert.equal(r.roundedMatch,true);
 for(const k of ['samePeriodAsSep','independentCohort','investlabComparison','firstAvailableVerified','modelEligible'])assert.equal(r[k],false);
});
test('WEO historical outcome hidden before following release display date and no partial BLS average',()=>{
 const r=historicalWeoUnemployment('2025-10-15T05:59:59Z');assert.equal(r.targets[0].historical,null);assert.equal(r.roundedMatch,null);assert.ok(r.targets[0].forecasts.every(x=>x.errorTenths===null));
 assert.equal(historicalWeoUnemployment('2025-10-15T06:00:00Z').targets[0].historical.value,40);
 const p=historicalWeoUnemployment('2025-01-11T05:59:59Z');assert.equal(p.blsMonths.length,11);assert.equal(p.blsMeanPercent,null);
 assert.equal(historicalWeoUnemployment('2025-01-11T06:00:00Z').blsMonths.length,12);
 assert.equal(historicalWeoUnemployment('2023-10-11T05:59:59Z').releaseCount,0);
 assert.throws(()=>historicalWeoUnemployment('x'));
});
test('existing BLS release rows are reused exactly, not a newly collected series',()=>{
 const d=JSON.parse(readFileSync(new URL('../docs/phase2/bls-archive-vintage-review-20261215.json',import.meta.url)));
 assert.equal(WEO_BLS_2024_ROWS.length,12);
 for(const r of WEO_BLS_2024_ROWS){const row=d.rows.find(x=>x.month===r.month);assert.equal(r.value,row.headlineTenthsPercent);assert.equal(r.url,row.archiveUrl);assert.equal(r.releaseDate,row.embargoDate);}
});

import {historicalInstitutionGdp} from '../src/analysis/phase2-institution-gdp-history.mjs';
test('selected SEP/WEO actual Q4-over-Q4 GDP pairs preserve both dates and two shared outcomes',()=>{
 const r=historicalInstitutionGdp('2026-12-25T00:00:00Z'),[a,b]=r.targets;
 assert.equal(r.period,'Q4-over-prior-Q4');assert.equal(r.evaluatedTargets,2);assert.equal(r.matchedSnapshots,7);
 assert.deepEqual([a.benchmark.value,b.benchmark.value],[24,20]);assert.equal(a.agreeAtDisplayPrecision,true);assert.equal(b.agreeAtDisplayPrecision,true);
 assert.deepEqual(a.outcomeVintages.map(x=>x.value),[25,24,24,24]);
 assert.deepEqual(a.matched.map(x=>[x.fed.value,x.imf.value,x.fed.errorTenths,x.imf.errorTenths]),[[14,14,-10,-10],[21,21,-3,-3],[20,25,-4,1]]);
 assert.deepEqual(b.matched.map(x=>[x.fed.errorTenths,x.imf.errorTenths]),[[0,-2],[0,-1],[-3,-5],[-4,-1]]);
 assert.equal(a.matched[2].publicationGapDays,34);
 assert.equal(a.matched[2].fed.date,'2024-09-18');assert.equal(a.matched[2].imf.date,'2024-10-22');
 assert.ok(r.targets.flatMap(t=>[...t.forecasts,...t.outcomeVintages]).every(v=>/^https:\/\//.test(v.url)&&v.date));
 for(const k of ['firstAvailableVerified','completeReleaseCalendar','independentCohort','investlabComparison','modelEligible'])assert.equal(r[k],false);
});
test('GDP early historical IMF vintage preserved; no use as Fed benchmark or visible before cutoff',()=>{
 let a=historicalInstitutionGdp('2025-04-23T05:59:59Z').targets[0];
 assert.equal(a.outcomeVintages.length,0);assert.equal(a.benchmark,null);
 a=historicalInstitutionGdp('2025-04-23T06:00:00Z').targets[0];
 assert.equal(a.imfHistorical.value,25);assert.equal(a.benchmark,null);assert.ok(a.forecasts.every(f=>f.errorTenths===null));
 a=historicalInstitutionGdp('2025-10-15T06:00:00Z').targets[0];assert.equal(a.imfHistorical.value,24);assert.deepEqual(a.outcomeVintages.map(x=>x.value),[25,24]);
 a=historicalInstitutionGdp('2025-12-11T05:59:59Z').targets[0];assert.equal(a.benchmark,null);
 a=historicalInstitutionGdp('2025-12-11T06:00:00Z').targets[0];assert.equal(a.benchmark.value,24);assert.equal(a.agreeAtDisplayPrecision,true);
 const b=historicalInstitutionGdp('2026-09-17T06:00:00Z').targets[1];assert.equal(b.benchmark.value,20);assert.equal(b.imfHistorical,null);
 assert.equal(historicalInstitutionGdp('2026-10-14T06:00:00Z').targets[1].agreeAtDisplayPrecision,true);
});
test('GDP same target not same publication: pair only after both editions visible',()=>{
 const a=historicalInstitutionGdp('2024-04-17T05:59:59Z').targets[0];assert.equal(a.matched.length,1);
 const b=historicalInstitutionGdp('2024-04-17T06:00:00Z').targets[0];assert.equal(b.matched.length,2);assert.equal(b.matched[1].cutoff,'2024-04-17T06:00:00.000Z');
 assert.equal(historicalInstitutionGdp('2023-10-11T05:59:59Z').matchedSnapshots,0);
 assert.throws(()=>historicalInstitutionGdp('invalid'));
});

import {reviewInvestmentVintageStudy} from '../src/analysis/phase2-weo-investment-vintage-study.mjs';
test('actual annual WEO investment and growth cases retain revisions and a robust descriptive counterexample',()=>{
 const r=reviewInvestmentVintageStudy('2026-12-25T00:00:00Z'),[a,b,c]=r.cases;
 assert.equal(r.completedCases,3);assert.equal(r.period,'calendar-year');
 assert.deepEqual(r.cases.map(x=>[x.base.gdp,x.base.capital,x.base.publicConsumption,x.revised.gdp,x.revised.capital,x.revised.publicConsumption,x.next.gdp]),[[21,-5,-2,19,9,-9,25],[25,20,27,29,32,29,28],[28,43,25,30,40,42,23]]);
 assert.deepEqual(r.cases.map(x=>[x.crossVintageChangeTenths,x.sameVintageChangeTenths]),[[4,6],[3,-1],[-5,-7]]);
 assert.equal(a.capitalSignChanged,true);assert.equal(b.growthDirectionChanged,true);assert.equal(c.counterEvidenceStatus,'positive-spending-growth-slowdown');
 assert.equal(a.counterEvidenceStatus,'revision-sensitive');assert.equal(b.counterEvidenceStatus,'revision-sensitive');
 for(const k of ['firstAvailableVerified','independentCohort','causalVerified','energyRateSeparated','modelEligible'])assert.equal(r[k],false);
 for(const x of r.cases)for(const row of [x.base,x.revised,x.next]){
  assert.match(row.date,/^\d{4}-\d{2}-\d{2}$/);assert.match(row.gdpUrl,/^https:\/\/www.imf.org\/.+tablea.pdf#page=[12]$/);
  assert.match(row.componentUrl,/^https:\/\/www.imf.org\/.+tablea.pdf#page=[34]$/);
 }
});
test('selected historical values are hidden before each conservative publication cutoff',()=>{
 assert.equal(reviewInvestmentVintageStudy('2023-10-11T05:59:59Z').cases.length,0);
 for(const [year,cutoff,previous] of [[2022,'2024-04-17',0],[2023,'2025-04-23',1],[2024,'2026-10-14',2]]){
  const before=reviewInvestmentVintageStudy(cutoff+'T05:59:59Z'),after=reviewInvestmentVintageStudy(cutoff+'T06:00:00Z');
  assert.equal(before.completedCases,previous);assert.equal(after.completedCases,previous+1);
  const pending=before.cases.find(x=>x.year===year);
  for(const k of ['revised','next','crossVintageChangeTenths','sameVintageChangeTenths','capitalSignChanged','growthDirectionChanged'])assert.equal(pending[k],null);
  assert.equal(pending.counterEvidenceStatus,'pending');
 }
 assert.throws(()=>reviewInvestmentVintageStudy('invalid'));
});

import {historicalSepInflationPolicy} from '../src/analysis/phase2-sep-inflation-policy-history.mjs';
test('SEP selected GDP/PCE/appropriate policy observations share release and target; no rate score',()=>{
 const r=historicalSepInflationPolicy('2026-12-25T00:00:00Z'),[a,b]=r.targets;
 assert.equal(r.completedTargets,2);assert.equal(r.snapshotCount,10);
 assert.deepEqual([a.actual.pce,a.actual.rate,a.gdpBenchmark.value,b.actual.pce,b.actual.rate,b.gdpBenchmark.value],[26,44,24,28,36,20]);
 assert.deepEqual(a.observations.map(o=>[o.pce,o.rate,o.pceErrorTenths,o.policyDifferenceTenths]),[[24,46,-2,2],[24,46,-2,2],[26,51,0,7],[23,44,-3,0]]);
 assert.deepEqual(b.observations.map(o=>[o.pce,o.rate,o.pceErrorTenths,o.policyDifferenceTenths]),[[21,36,-7,0],[22,39,-6,3],[23,41,-5,5],[21,34,-7,-2],[27,39,-1,3],[30,36,2,0]]);
 assert.equal(a.revision.pceAbsoluteErrorChangeTenths,1);assert.equal(a.revision.gdpAbsoluteErrorChangeTenths,-6);
 assert.equal(b.revision.pceAbsoluteErrorChangeTenths,-5);assert.equal(b.revision.gdpAbsoluteErrorChangeTenths,2);
 assert.equal(a.observations[3].pceCentralHit,false);assert.equal(a.observations[3].pceRangeHit,true);
 assert.equal(b.observations.at(-1).pceCentralHit,false);assert.equal(b.observations.at(-1).pceRangeHit,true);
 assert.ok(r.targets.every(t=>t.observations.every(f=>f.corePceErrorTenths===null&&!Object.hasOwn(f,'rateErrorTenths'))));
 for(const k of ['firstAvailableVerified','corePceOutcomeVerified','policyIsForecast','independentCohort','investlabComparison','modelEligible'])assert.equal(r[k],false);
});
test('SEP inflation policy outcome vintage cutoff prevents future outcome and core substitution',()=>{
 const early=historicalSepInflationPolicy('2025-12-11T05:59:59Z');
 assert.equal(early.completedTargets,0);assert.equal(early.targets[0].actual,null);assert.equal(early.targets[0].revision.pceAbsoluteErrorChangeTenths,null);
 assert.ok(early.targets.every(t=>t.observations.every(f=>f.pceErrorTenths===null&&f.policyDifferenceTenths===null&&f.pceCentralHit===null)));
 const after=historicalSepInflationPolicy('2025-12-11T06:00:00Z');
 assert.equal(after.completedTargets,1);assert.equal(after.targets[0].actual.date,'2025-12-10');
 const before25=historicalSepInflationPolicy('2026-09-17T05:59:59Z');assert.equal(before25.targets[1].actual,null);
 const after25=historicalSepInflationPolicy('2026-09-17T06:00:00Z');assert.equal(after25.completedTargets,2);assert.equal(after25.targets[0].outcomeVintages.length,2);
 assert.equal(historicalSepInflationPolicy('2023-12-14T05:59:59Z').snapshotCount,0);
 assert.equal(historicalSepInflationPolicy('2023-12-14T06:00:00Z').snapshotCount,2);
 assert.throws(()=>historicalSepInflationPolicy('invalid'));
});

import {reviewSepHistoricalErrorRanges} from '../src/analysis/phase2-sep-historical-error-ranges.mjs';
test('SEP printed historical RMSE: exact 32 cells and integer tenths, no actual SEP forecast score',()=>{
 const r=reviewSepHistoricalErrorRanges('2026-12-25T00:00:00Z');
 assert.equal(r.cellCount,32);
 assert.deepEqual(r.editions.map(e=>e.widths.map(m=>m.rows.map(x=>x.halfWidthTenths))),[
  [[14,18,21,23],[5,13,19,21],[10,17,18,17],[5,17,23,28]],
  [[9,18,21,23],[2,11,16,20],[3,15,15,17],[1,13,20,23]]
 ]);
 assert.deepEqual(r.comparisons.map(m=>m.rows.map(x=>x.differenceTenths)),[[-5,0,0,0],[-3,-2,-3,-1],[-7,-2,-3,0],[-4,-4,-3,-5]]);
 assert.deepEqual(r.comparisons.map(m=>m.id),['real_gdp','unemployment','consumer_prices_cpi','short_term_rates']);
 assert.ok(r.editions.every(e=>e.pdfUrl.endsWith('#page=16')&&e.pdfSha256.length===64));
 for(const key of ['seasonsComparableAsAccuracy','individualAccuracyVerified','firstAvailableVerified','actualOutcomeVerified','modelEligible','alertEligible'])assert.equal(r[key],false);
 assert.equal(r.conditionalCoveragePercent,70);
});
test('SEP table 2 uses only conservative edition cutoffs; absent later vintage never confused with zero',()=>{
 assert.equal(reviewSepHistoricalErrorRanges('2026-09-17T05:59:59Z').cellCount,0);
 const first=reviewSepHistoricalErrorRanges('2026-09-17T06:00:00Z');
 assert.equal(first.cellCount,16);assert.ok(first.comparisons.every(m=>m.rows.every(row=>row.differenceTenths===null&&row.cells.length===1)));
 assert.equal(reviewSepHistoricalErrorRanges('2026-12-10T05:59:59Z').cellCount,16);
 assert.equal(reviewSepHistoricalErrorRanges('2026-12-10T06:00:00Z').cellCount,32);
 assert.throws(()=>reviewSepHistoricalErrorRanges('2026-02-30T00:00:00Z'));
 assert.throws(()=>reviewSepHistoricalErrorRanges(''));
});
test('SEP figure 4.A–C actual plotted count integrity and prior outline match; no lookahead',()=>{
 const r=reviewSepHistoricalErrorRanges('2026-12-10T06:00:00Z');
 assert.equal(r.priorDistributionMatched,true);
 assert.deepEqual(r.riskAssessments.map(e=>e.rows.map(m=>[m.uncertainty,m.risks])),[
  [[[0,10,8],[0,13,5]],[[1,10,7],[1,17,0]],[[0,1,17],[0,1,17]]],
  [[[1,9,8],[0,13,5]],[[1,10,7],[1,16,1]],[[1,1,16],[1,0,17]]]
 ]);
 assert.ok(r.riskAssessments.every(e=>e.rows.every(m=>m.participants===18&&m.pdfUrl.endsWith('#page='+m.sourcePage))));
 const old=reviewSepHistoricalErrorRanges('2026-12-10T05:59:59Z');
 assert.equal(old.priorDistributionMatched,false);assert.equal(old.riskAssessments.length,1);
 assert.equal(old.riskAssessments[0].date,'2026-09-16');
});

import {reviewBlsUnemploymentVintage,compareBlsForecastVintage} from '../src/analysis/phase2-bls-unemployment-vintage.mjs';
import {historicalSepUnemployment,SEP_UNEMPLOYMENT_OUTCOME_ROWS} from '../src/analysis/phase2-sep-unemployment-history.mjs';
const now={asOf:'2026-12-25T00:00:00Z'};
const archive=JSON.parse(readFileSync(new URL('../docs/phase2/bls-archive-vintage-review-20261215.json',import.meta.url),'utf8')).rows;
test('2024 BLS same January edition cells match preserved archive, no manufactured December revision',()=>{
 const r=reviewBlsUnemploymentVintage(2024,'calendar-year',WEO_BLS_2024_ROWS,now);
 assert.equal(r.rows.length,12);assert.equal(r.status,'complete-retrospective');
 for(const row of r.rows){
  const a=archive.find(x=>x.month===row.month);
  assert.equal(row.headlineValue,a.headlineTenthsPercent);assert.equal(row.headlineDate,a.embargoDate);assert.equal(row.headlineUrl,a.archiveUrl);
  if(row.month.endsWith('-12')){assert.equal(row.basis,'same-edition-headline');assert.equal(row.value,a.headlineTenthsPercent);assert.equal(r.editionUrl,a.archiveUrl);}
  else{assert.equal(row.basis,'revised-table');assert.equal(row.value,a.annualRevisionTenthsPercent);assert.equal(r.editionUrl,a.annualRevisionSource);}
 }
 assert.deepEqual(r.rows.filter(x=>x.changeTenths!==0).map(x=>[x.month,x.changeTenths]),[['2024-03',1],['2024-07',-1]]);
 assert.equal(r.changedMonths,2);assert.deepEqual(r.headlineMean,r.editionMean);assert.equal(r.editionMean.tenths,40);assert.equal(r.editionMean.percent,484/120);
 for(const k of ['measuredFirstAvailability','officialAggregate','independentCohort','modelEligible'])assert.equal(r[k],false);
});
test('SEP Q4 and WEO year remain separate, both forecast-error vintages match same period',()=>{
 const q=reviewBlsUnemploymentVintage(2024,'Q4',SEP_UNEMPLOYMENT_OUTCOME_ROWS,now);
 const y=reviewBlsUnemploymentVintage(2024,'calendar-year',WEO_BLS_2024_ROWS,now);
 assert.equal(q.rows.length,3);assert.equal(q.editionMean.percent,124/30);assert.equal(q.editionMean.tenths,41);assert.equal(q.changedMonths,0);
 const sep=historicalSepUnemployment(now.asOf).targets[0].forecasts;
 const weo=historicalWeoUnemployment(now.asOf).targets[0].forecasts;
 const errors=(v,f)=>f.map(x=>compareBlsForecastVintage(v,x));
 assert.deepEqual(errors(q,sep.map(x=>x.median)),[0,-1,-1,3].map(e=>({headlineErrorTenths:e,editionErrorTenths:e,absoluteErrorChangeTenths:0})));
 assert.deepEqual(errors(y,weo.map(x=>x.value)),[-2,0,1].map(e=>({headlineErrorTenths:e,editionErrorTenths:e,absoluteErrorChangeTenths:0})));
});
test('2025 Q4 missing October and November revision keep entire period unevaluable',()=>{
 const r=reviewBlsUnemploymentVintage(2025,'Q4',SEP_UNEMPLOYMENT_OUTCOME_ROWS,now);
 assert.deepEqual(r.rows.map(x=>[x.month,x.headlineValue,x.value]),[['2025-10',null,null],['2025-11',46,45],['2025-12',44,44]]);
 assert.equal(r.editionUrl,archive.find(x=>x.month==='2025-11').annualRevisionSource);
 assert.equal(r.changedMonths,1);assert.equal(r.status,'incomplete-period');assert.equal(r.headlineMean,null);assert.equal(r.editionMean,null);
 assert.deepEqual(compareBlsForecastVintage(r,44),{headlineErrorTenths:null,editionErrorTenths:null,absoluteErrorChangeTenths:null});
});
test('edition cutoffs, omitted and duplicate rows and bad forecast units fail closed',()=>{
 const review=(asOf,rows=WEO_BLS_2024_ROWS)=>reviewBlsUnemploymentVintage(2024,'calendar-year',rows,{asOf});
 const early=review('2025-01-11T05:59:59Z');assert.equal(early.editionDate,null);assert.deepEqual(early.rows,[]);
 const exact=review('2025-01-11T06:00:00Z');assert.equal(exact.editionMean.tenths,40);
 const sparse=review(now.asOf,WEO_BLS_2024_ROWS.filter(x=>x.month!=='2024-03'));assert.equal(sparse.status,'incomplete-period');assert.equal(sparse.headlineMean,null);
 assert.throws(()=>review(now.asOf,[...WEO_BLS_2024_ROWS,WEO_BLS_2024_ROWS[0]]));
 assert.throws(()=>compareBlsForecastVintage(exact,4.1));
 const delayed=reviewBlsUnemploymentVintage(2025,'Q4',SEP_UNEMPLOYMENT_OUTCOME_ROWS,{asOf:'2026-01-10T05:59:59Z'});assert.equal(delayed.editionDate,null);assert.deepEqual(delayed.rows,[]);
});
