import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('../docs/phase2/a01-local-liquidity-comparison-476-20261215.json',import.meta.url),'utf8'));
test('476 descriptive evidence scope, paired denominators and no actual model promotion',()=>{
 assert.deepEqual(d.requirementIds,['14-2','23-11']);assert.equal(d.sources.length,2);assert.ok(d.sources.every(s=>/^[0-9a-f]{64}$/.test(s.sha256)&&s.first>='2000-01'));
 for(const x of [d.full,d.recent]){const n=(Number(x.last.slice(0,4))-Number(x.first.slice(0,4)))*12+Number(x.last.slice(5,7))-Number(x.first.slice(5,7))+1;assert.equal(x.n,n);assert.equal(x.bothPositive+x.bothNegative+x.m2PositiveAssetsNegative+x.m2NegativeAssetsPositive+x.zeroEither,x.n);assert.ok(Number.isFinite(x.pearson)&&Math.abs(x.pearson)<=1);}
 assert.equal(d.recent.n,36);assert.equal(d.full.last,d.recent.last);assert.equal(d.latest.month,d.recent.last);assert.equal(d.latest.assetsDate.slice(0,7),d.latest.month);assert.equal(d.latest.assetsLagDate.slice(5,7),d.latest.month.slice(5,7));assert.ok(d.latest.m2YoYPct>0&&d.latest.assetsYoYPct>0);
 for(const k of ['firstAvailableVerified','causalInference','modelEligible','rawPublished','sharedPublicationAllowed','requirementPromoted'])assert.equal(d[k],false);assert.equal(d.actualPredictiveResults,null);assert.equal(d.newExternalRequests,0);assert.equal(d.databaseWrites,0);
});
