import test from 'node:test';
import assert from 'node:assert/strict';
import {COLLECTION_ROUTES,parseCoreFredCsv,collectCoreFred} from '../src/analysis/phase2-source-collection.mjs';
import {coreIndicatorCoverage} from '../src/analysis/phase2-core-indicators.mjs';
const at='2026-12-13T00:00:00Z',raw='observation_date,M2SL\n1989-12-01,10\n1990-01-01,20\n1999-12-01,30\n2000-01-01,40\n2026-11-01,.\n';
const options={collectedAt:at,evidenceRef:'fixture'};
test('all 40 routes, 19 exact approved FRED codes, no invented code for derived data',()=>{
 assert.equal(COLLECTION_ROUTES.length,40);assert.equal(COLLECTION_ROUTES.filter(x=>x.providerCode).length,19);
 assert.equal(COLLECTION_ROUTES.find(x=>x.indicatorId==='I35').providerCode,null);
});
test('snapshot preserves missing values, source and range; never passes vintage gate',()=>{
 const p=parseCoreFredCsv(raw,'I01',options);
 assert.equal(p.excludedBefore1990,1);assert.equal(p.excludedBefore2000,3);assert.equal(p.observations[0].observationDate,'2000-01-01');assert.equal(p.missing,1);assert.equal(p.usableCount,1);
 assert.equal(p.observations[1].value,null);assert.equal(p.observations[0].publishedAt,null);
 assert.equal(coreIndicatorCoverage(p.observations,at).indicators[0].status,'unavailable');
});
test('reject wrong series, duplicate, malformed or future observations',()=>{
 for(const x of ['DATE,DGS10\n2026-11-01,3','DATE,M2SL\n2026-11-01,3\n2026-11-01,4','DATE,M2SL\n2026-02-30,3','DATE,M2SL\n2027-01-01,3','DATE,M2SL\n2026-11-01,NaN'])assert.throws(()=>parseCoreFredCsv(x,'I01',options));
});
test('rights and source definition block transport',async()=>{
 let calls=0;const r=await collectCoreFred({indicatorIds:['I01','I35'],rights:{I01:'local-research-confirmed'},download:async()=>{calls++;return raw;},now:()=>at,evidenceId:()=> 'fixture'});
 assert.equal(calls,0);assert.deepEqual(r.results.map(x=>x.status),['rights-review','source-review']);
});
test('retry recovers, failures manual, all missing distinct',async()=>{
 let calls=0;const r=await collectCoreFred({indicatorIds:['I01','I08','I10'],rights:{I01:'api-and-purpose-confirmed',I08:'api-and-purpose-confirmed',I10:'api-and-purpose-confirmed'},download:async route=>{if(route.indicatorId==='I01'){if(++calls===1)throw Error('network');return raw;}if(route.indicatorId==='I10')return 'DATE,VIXCLS\n2026-11-01,.';throw Error('network');},now:()=>at,evidenceId:()=> 'fixture'});
 assert.deepEqual(r.results.map(x=>[x.status,x.attempts]),[['descriptive-only',2],['manual-import-required',2],['no-values',1]]);
 assert.equal(r.automaticModelUse,false);assert.equal(r.automaticPublishing,false);
});
