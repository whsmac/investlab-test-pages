import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('../docs/phase2/a01-local-bank-credit-comparison-477-20261215.json',import.meta.url),'utf8'));
test('477 descriptive bank credit comparison evidence is scoped, internally consistent and not a model signal',()=>{
 assert.deepEqual(d.requirementIds,['23-221']);assert.equal(d.sources[0].rows,322);assert.equal(d.sources[1].rowsPerSeries,1405);assert.ok(d.sources.every(x=>/^[0-9a-f]{64}$/.test(x.sha256)&&x.first>='2000-01'));
 assert.deepEqual(d.results.map(x=>x.id),['B1001NCBA','B1020NCBA','B1023NCBA']);
 for(const r of d.results){for(const x of [r.full,r.recent]){assert.equal((Number(x.last.slice(0,4))-Number(x.first.slice(0,4)))*12+Number(x.last.slice(5,7))-Number(x.first.slice(5,7))+1,x.n);assert.equal(x.bothPositive+x.bothNegative+x.m2PositiveCreditNegative+x.m2NegativeCreditPositive+x.zeroEither,x.n);assert.ok(Number.isFinite(x.pearson)&&Math.abs(x.pearson)<=1);}assert.equal(r.full.n,310);assert.equal(r.recent.n,36);assert.equal(r.full.last,d.latest.month);assert.equal(r.recent.last,d.latest.month);assert.ok(Number.isFinite(r.latestYoYPct));}
 assert.equal(d.latest.creditDate.slice(0,7),d.latest.month);assert.equal(d.prior476Agreement,true);
 for(const k of ['firstAvailableVerified','marketReturnsUsed','causalInference','modelEligible','rawPublished','sharedPublicationAllowed','requirementPromoted'])assert.equal(d[k],false);assert.equal(d.actualPredictiveResults,null);assert.equal(d.newExternalRequests,0);assert.equal(d.databaseWrites,0);
});
