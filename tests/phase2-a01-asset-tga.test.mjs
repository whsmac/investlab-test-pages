import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('../docs/phase2/a01-asset-tga-descriptive-481-20261215.json',import.meta.url),'utf8'));
test('481 aggregate evidence scope, denominator, annual arithmetic difference and absence of model promotion',()=>{
 assert.deepEqual(d.requirementIds,['14-2','23-221']);assert.equal(d.source.rows,1252);assert.match(d.source.sha256,/^[0-9a-f]{64}$/);
 assert.deepEqual(d.source.series,['H41/H41/RESPPMA_N.WW','H41/H41/RESPPLLDT_N.WW']);
 for(const x of [d.full,d.recent]){
  assert.equal(x.n,(Number(x.last.slice(0,4))-Number(x.first.slice(0,4)))*12+Number(x.last.slice(5,7))-Number(x.first.slice(5,7))+1);
  for(const k of ['bothAssetDownTgaUp','assetDown','tgaUp','differenceDown','differenceUpAssetDown','differenceDownAssetUp'])assert.ok(Number.isInteger(x[k])&&x[k]>=0&&x[k]<=x.n);
  assert.ok(x.bothAssetDownTgaUp<=Math.min(x.assetDown,x.tgaUp,x.differenceDown));
  assert.ok(x.differenceUpAssetDown<=Math.min(x.assetDown,x.n-x.differenceDown));
  assert.ok(x.differenceDownAssetUp<=Math.min(x.n-x.assetDown,x.differenceDown));
  assert.ok(Number.isFinite(x.pearsonAssetTgaChange)&&Math.abs(x.pearsonAssetTgaChange)<=1);
 }
 assert.equal(d.recent.n,36);assert.equal(d.full.last,d.recent.last);assert.equal(d.latest.month,d.full.last);assert.ok(d.latest.month<d.source.last.slice(0,7));
 assert.equal(d.latest.assetMinusTgaChangeMillions,d.latest.assetChangeMillions-d.latest.tgaChangeMillions);
 assert.ok(d.latest.assetMillions>0&&d.latest.tgaMillions>=0);
 for(const k of ['firstAvailableVerified','marketReturnsUsed','modelEligible','rawPublished','sharedPublicationAllowed','requirementPromoted'])assert.equal(d[k],false);
 assert.equal(d.actualPredictiveResults,null);assert.equal(d.newExternalRequests,0);assert.equal(d.databaseWrites,0);
});
