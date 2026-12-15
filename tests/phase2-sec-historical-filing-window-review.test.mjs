import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n,import.meta.url),'utf8'));
const r=load('sec-historical-filing-window-review-20261215.json'),p=load('sec-comparable-period-review-20261215.json');
test('actual recorded metadata coverage has complete quarter and issuer denominators',()=>{
 assert.equal(r.quarters.length,12);assert.equal(new Set(r.quarters).size,12);assert.equal(r.quarters[0],'2023-12-31');assert.equal(r.quarters.at(-1),p.targetPeriodEnd);
 assert.deepEqual(r.issuers.map(x=>x.ticker),p.issuers.map(x=>x.ticker));
 assert.equal(r.possibleSlots,r.issuerCount*r.metricCount*r.quarters.length);
 for(const x of r.issuers){assert.deepEqual(x.periods.map(y=>y.periodEnd),r.quarters);assert.equal(x.periods.reduce((n,y)=>n+y.captureSlots,0),x.captureSlots);assert.equal(x.periods.reduce((n,y)=>n+y.within90Slots,0),x.within90Slots);for(const y of x.periods){assert.ok(Number.isInteger(y.within90Slots)&&Number.isInteger(y.captureSlots)&&0<=y.within90Slots&&y.within90Slots<=y.captureSlots&&y.captureSlots<=8);assert.equal(y.cutoffLimited,y.periodEnd===r.quarters.at(-1));}}
 assert.equal(r.issuers.reduce((n,x)=>n+x.captureSlots,0),390);assert.equal(r.issuers.reduce((n,x)=>n+x.within90Slots,0),381);
 assert.equal(r.lateOnlySlots,r.captureSlots-r.within90Slots);assert.equal(r.unavailableAtCapture,r.possibleSlots-r.captureSlots);assert.equal(r.unavailableWithin90,r.possibleSlots-r.within90Slots);
 assert.equal(r.issuers.reduce((n,x)=>n+x.periods.at(-1).captureSlots,0),36);
});
test('filing date is a metadata sensitivity only, not proven first availability or selected value',()=>{
 for(const k of ['firstAvailableVerified','originalFilingsReconciled','valuesSelected','modelEligible'])assert.equal(r[k],false);
 assert.equal(r.actualEmpiricalResults,null);for(const k of ['newProviderRequests','databaseWrites','privateArchiveWrites'])assert.equal(r[k],0);
 assert.equal(r.issuers.find(x=>x.ticker==='SPCX').captureSlots-r.issuers.find(x=>x.ticker==='SPCX').within90Slots,7);
 assert.equal(r.captureCutoffExclusive,p.cutoffDateExclusive);
});
