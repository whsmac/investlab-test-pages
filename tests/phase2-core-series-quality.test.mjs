import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewCoreSeriesQuality as review} from '../src/analysis/phase2-core-series-quality.mjs';
const cutoff='2026-04-20T00:00:00Z';
const days=['2026-01-31','2026-02-28','2026-03-31'];
const contract={seriesId:'I01',sourceId:'fixture',unit:'fixture-units',expectedDates:days,scope:'shared-research',datasetClass:'synthetic',maxAbsoluteChange:10};
const row=(i,value,extra={})=>({seriesId:'I01',sourceId:'fixture',unit:'fixture-units',observationDate:days[i],versionId:'v1',value,publishedAt:'2026-04-01T00:00:00Z',availableAt:'2026-04-01T00:00:00Z',evidenceRef:'fixture-only',firstAvailableVerified:true,...extra});
test('explicit denominator separates missing row, missing value, invalid value and zero',()=>{
 const a=review([row(0,0),row(1,null)],contract,cutoff);
 assert.deepEqual(a.counts,{numeric:1,'missing-value':1,'missing-row':1});
 assert.equal(a.coverageRatio,1/3);assert.equal(a.actualDataVerified,false);
 const b=review([row(0,'0'),row(1,Infinity),row(2,-1)],contract,cutoff);
 assert.deepEqual(b.counts,{'invalid-value':2,numeric:1});
 assert.ok(!JSON.stringify(b).includes('fixture-only'));assert.equal(b.modelEligible,false);
});
test('duplicates and conflicting versions distinguished; no fallback to previous release',()=>{
 const a=review([row(0,10),row(0,10),row(1,20),row(1,21),row(2,30),row(2,null,{versionId:'v2',publishedAt:'2026-04-02T00:00:00Z',availableAt:'2026-04-02T00:00:00Z'})],contract,cutoff);
 assert.deepEqual(a.periods.map(p=>p.status),['numeric','conflicting-version','missing-value']);
 assert.deepEqual(a.periods[0].flags,['duplicate']);assert.equal(a.reviewRequired,true);
});
test('same units and source only, mismatched unit blocks date, future revision excluded',()=>{
 const a=review([row(0,1),row(0,3,{unit:'other'}),row(1,2,{sourceId:'other'}),row(2,3,{availableAt:'2026-05-01T00:00:00Z'})],contract,cutoff);
 assert.deepEqual(a.periods.map(p=>p.status),['unit-mismatch','missing-row','unverified-or-not-yet-available']);
 assert.equal(a.rejected['wrong-series-or-source'],1);assert.equal(a.vintageExcluded['future-availability'],1);
});
test('anomaly is only a review flag on adjacent expected dates, never imputation or deletion',()=>{
 const a=review([row(0,10),row(1,50),row(2,51)],contract,cutoff);
 assert.deepEqual(a.periods[1].flags,['abrupt-change-review']);assert.equal(a.numericCount,3);
 assert.equal(a.flaggedPeriods,1);assert.equal(a.automaticRepair,false);
 const b=review([row(0,10),row(2,99)],contract,cutoff);
 assert.equal(b.flaggedPeriods,0);
});
test('scope, rights, strict calendar and threshold guardrails',()=>{
 for(const patch of [{scope:'private'},{datasetClass:'observed'},{expectedDates:[days[1],days[0]]},{expectedDates:[days[0],days[0]]},{expectedDates:['2026-02-30']},{expectedDates:['2026-05-01']},{maxAbsoluteChange:0}])assert.throws(()=>review([], {...contract,...patch},cutoff));
 const a=review([], {...contract,datasetClass:'observed',localReviewRights:true,calendarEvidenceRef:'declared-calendar'},cutoff);
 assert.equal(a.calendarIndependentlyVerified,false);assert.equal(a.publicationAuthorized,false);
});
