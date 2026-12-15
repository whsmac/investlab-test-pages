import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const load=name=>JSON.parse(readFileSync(new URL('../docs/phase2/'+name,import.meta.url),'utf8'));
const p=load('sec-comparable-period-review-20261215.json');
const r=load('sec-missing-metric-scope-review-20261215.json');
test('all and only 12 original missing issuer-metric slots remain unavailable',()=>{
  const gaps=p.issuers.flatMap(x=>Object.entries(x.metrics).filter(([,v])=>v==='unavailable').map(([k])=>x.ticker+':'+k)).sort();
  const reviewed=r.rows.map(x=>x.ticker+':'+x.metric).sort();
  assert.deepEqual(reviewed,gaps);assert.equal(new Set(reviewed).size,12);
  assert.equal(r.availableCandidateSlots,36);assert.equal(r.missingSlots,12);
  assert.equal(r.availableCandidateSlots+r.missingSlots,r.issuerCount*r.metricCount);
  assert.equal(r.targetPeriodEnd,p.targetPeriodEnd);assert.equal(r.cutoffDateExclusive,p.cutoffDateExclusive);
  assert.ok(r.rows.every(x=>x.status==='unavailable'&&x.substitutionAuthorized===false&&x.reason.length>0&&x.alternatives.length>0));
});
test('alternative tag metadata is not an adopted value or equivalent definition',()=>{
  for(const x of r.rows)for(const a of x.alternatives){
    assert.deepEqual(Object.keys(a).sort(),['basis','scopeVerified','tag','targetRows']);
    assert.equal(a.scopeVerified,false);assert.ok(Number.isInteger(a.targetRows)&&a.targetRows>0);
    assert.ok(['direct-quarter','ytd-candidate','instant'].includes(a.basis));
  }
  assert.equal(r.rows.filter(x=>x.metric==='interest').length,6);
  assert.ok(r.rows.filter(x=>x.metric.startsWith('debt')).every(x=>x.alternatives.every(a=>a.basis==='instant')));
  assert.ok(r.requiredBeforeResearchUse.includes('first-public-availability-and-revision-control'));
  assert.ok(r.requiredBeforeResearchUse.includes('lease-and-debt-overlap-check'));
  const b=r.restrictions;assert.equal(b.missingValuesRemainNull,true);
  for(const k of ['aiSpecificCapexVerified','totalDebtVerified','originalFilingsReconciled','firstAvailableVerified','descriptiveMetricAdoptionAuthorized','modelEligible','actualAlertsEnabled'])assert.equal(b[k],false);
  assert.equal(b.actualEmpiricalResults,null);
  for(const k of ['newProviderRequests','databaseWrites','privateArchiveWrites'])assert.equal(b[k],0);
  assert.deepEqual(r.requirementRegister,{total:587,partial:535,unconfirmed:51,superseded:1,accepted:0,change:'none; evidence only'});
});
