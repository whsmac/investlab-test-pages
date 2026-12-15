import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const d=JSON.parse(readFileSync(new URL('../docs/phase2/a01-bank-deposit-credit-descriptive-480-20261215.json',import.meta.url),'utf8'));
test('480 evidence keeps complete common months and aggregate ratio distinct from regulatory or predictive claims',()=>{
 assert.deepEqual(d.requirementIds,['14-2','23-221']);assert.match(d.source.sha256,/^[0-9a-f]{64}$/);assert.deepEqual(d.source.series,['H8/H8/B1058NCBA','H8/H8/B1001NCBA','H8/H8/B1020NCBA']);
 for(const x of [d.full,d.recent]){
  assert.equal(x.n,(Number(x.last.slice(0,4))-Number(x.first.slice(0,4)))*12+Number(x.last.slice(5,7))-Number(x.first.slice(5,7))+1);
  for(const k of ['creditFaster','loanFaster','depositNegative','depositNegativeCreditPositive'])assert.ok(Number.isInteger(x[k])&&x[k]>=0&&x[k]<=x.n);
  assert.ok(x.depositNegativeCreditPositive<=x.depositNegative);for(const k of ['creditCorr','loanCorr'])assert.ok(Number.isFinite(x[k])&&Math.abs(x[k])<=1);
 }
 assert.equal(d.recent.n,36);assert.equal(d.full.last,d.recent.last);assert.ok(d.latest.month<d.source.last.slice(0,7));assert.equal(d.latest.date.slice(0,7),d.latest.month);
 const implied=d.latest.lagRatio*(1+d.latest.loansYoY/100)/(1+d.latest.depositYoY/100);
 assert.ok(Math.abs(implied-d.latest.loanDepositRatio)<1e-9);
 assert.ok(d.ratioRange.min.pct<=d.latest.loanDepositRatio&&d.latest.loanDepositRatio<=d.ratioRange.max.pct);
 for(const k of ['firstAvailableVerified','marketReturnsUsed','modelEligible','rawPublished','sharedPublicationAllowed','requirementPromoted'])assert.equal(d[k],false);
 assert.equal(d.actualPredictiveResults,null);assert.equal(d.newExternalRequests,0);assert.equal(d.databaseWrites,0);
});
