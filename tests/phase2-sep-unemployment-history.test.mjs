import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {historicalSepUnemployment,SEP_UNEMPLOYMENT_OUTCOME_ROWS,SEP_UNEMPLOYMENT_HISTORY} from '../src/analysis/phase2-sep-unemployment-history.mjs';
test('historical actual BLS selected cells reuse previous archive reference (not collection)',()=>{
 const archive=JSON.parse(readFileSync(new URL('../docs/phase2/bls-archive-vintage-review-20261215.json',import.meta.url)));
 for(const item of SEP_UNEMPLOYMENT_OUTCOME_ROWS){
  const old=archive.rows.find(r=>r.month===item.month);
  assert.equal(item.value,old.headlineTenthsPercent);
  assert.equal(item.url,old.archiveUrl??old.annualRevisionSource);
  if(item.value!==null)assert.equal(item.releaseDate,old.embargoDate);
 }
 for(const release of SEP_UNEMPLOYMENT_HISTORY)for(const a of Object.values(release.targets)){
  assert.ok(a[3]<=a[1]&&a[1]<=a[0]&&a[0]<=a[2]&&a[2]<=a[4]);
 }
});
test('official historical unemployment comparison: one Q4, four vintages, rounding boundary and contrary evidence retained',()=>{
 const r=historicalSepUnemployment('2026-12-25T00:00:00Z'),[y,z]=r.targets;
 assert.equal(r.releaseCount,4);assert.equal(r.evaluatedTargets,1);
 assert.equal(y.actualTenths,41);assert.equal(y.meanPercent,124/30);
 assert.deepEqual(y.forecasts.map(f=>f.errorTenths),[0,-1,-1,3]);
 assert.deepEqual(y.forecasts.map(f=>f.centralHit),[true,true,true,false]);
 assert.deepEqual(y.forecasts.map(f=>f.rangeHit),[true,true,true,false]);
 assert.deepEqual(y.forecasts.map(f=>f.precisionSensitive),[false,true,true,false]);
 assert.equal(z.status,'missing-month');assert.equal(z.meanPercent,null);assert.ok(z.forecasts.every(f=>f.errorTenths===null&&f.centralHit===null));
 assert.equal(r.independentCohort,false);assert.equal(r.investlabComparison,false);assert.equal(r.modelEligible,false);assert.equal(r.firstAvailableVerified,false);
});
test('historical date boundary, no future BLS evidence or missing status, no partial means',()=>{
 assert.equal(historicalSepUnemployment('2023-12-14T05:59:59Z').releaseCount,0);
 assert.equal(historicalSepUnemployment('2023-12-14T06:00:00Z').releaseCount,1);
 const before=historicalSepUnemployment('2025-01-11T05:59:59Z').targets[0];
 assert.equal(before.actualTenths,null);assert.equal(before.months[2].url,null);assert.ok(before.forecasts.every(x=>x.errorTenths===null));
 assert.equal(historicalSepUnemployment('2025-01-11T06:00:00Z').targets[0].actualTenths,41);
 assert.equal(historicalSepUnemployment('2026-01-10T05:59:59Z').targets[1].status,'pending');
 assert.equal(historicalSepUnemployment('2026-01-10T06:00:00Z').targets[1].status,'missing-month');
 assert.throws(()=>historicalSepUnemployment('invalid'));
});
