import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n,import.meta.url),'utf8'));
const r=load('credit-definition-gap-20261215.json'),p=load('private-credit-snapshot-reaudit-20261215.json'),w=load('acceptance-workpackages-20261215.json');
test('credit archive metadata cannot substitute for bond spreads or defaults',()=>{
 const get=k=>r.sources.find(x=>x.kind===k);
 assert.equal(get('bank-loan-delinquency').rows,p.sources.find(x=>x.id==='FED_DELINQUENCY_SA').primaryRows);
 assert.equal(get('bank-lending-survey').rows,p.sources.find(x=>x.id==='FED_SLOOS_202610').primaryRows);
 assert.equal(get('nominal-treasury-yields').rows,p.totals.yieldPrimaryRows);
 assert.equal(r.sources.reduce((n,x)=>n+x.rows,0),p.totals.primaryRows);
 assert.equal(r.distinctTreasuryDates,p.totals.pairedYieldDates);
 assert.equal(r.derivedSpreadCount,p.totals.derivedSpreadDates);
 for(const k of ['corporate-bond-OAS-IG','corporate-bond-OAS-HY','corporate-bond-OAS-CCC','observed-corporate-default-rate','issuer-debt-maturity-schedule'])assert.equal(get(k).series,0);
 assert.ok(r.sources.every(x=>!x.actualStudyEligible));
 assert.equal(r.actualCorporateDefaultObservations,0);assert.equal(r.actualEmpiricalResults,null);
 for(const k of ['derivedSpreadIsCorporateOAS','originalProviderVerified','firstAvailableVerified','rightsVerified','modelEligible','automaticCollectionEnabled'])assert.equal(r[k],false);
 const ids=w.packages.flatMap(x=>x.requirements.map(y=>y.id));assert.ok(r.requirements.every(id=>ids.includes(id)));
 assert.equal(r.newProviderRequests,0);assert.equal(r.databaseWrites,0);
});
