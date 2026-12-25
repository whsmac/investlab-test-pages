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
