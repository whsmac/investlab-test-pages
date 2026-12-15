import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
const root=new URL('../',import.meta.url),load=n=>JSON.parse(readFileSync(new URL('docs/phase2/'+n+'-20261215.json',root),'utf8'));
test('renewed one-time official source attempt records actual failures without promotion',()=>{const r=load('official-acquisition-renewal-result'),old=load('official-acquisition-result'),real=load('real-yield-upload-audit'),p=load('private-credit-snapshot-reaudit');
 assert.equal(r.authorization.oneTime,true);assert.equal(r.authorization.executed,true);assert.equal(r.authorization.renewalAutomaticallyAuthorized,false);assert.equal(r.authorization.recurring,false);assert.equal(r.authorization.freeOnly,true);assert.equal(r.authorization.officialOnly,true);
 assert.deepEqual(r.items.map(x=>x.id),['T1','T2','T3']);assert.deepEqual(r.items.flatMap(x=>x.indicatorIds).sort(),['I07','I08','I09','I18']);
 assert.equal(r.items[0].priorRows,real.uniqueDates);assert.equal(r.items[0].priorLast,real.files.at(-1).last);assert.equal(r.items[1].priorRows,p.totals.pairedYieldDates);assert.equal(r.items[2].priorRows,old.results.find(x=>x.id==='T3').numeric);
 for(const x of r.items){const u=new URL(x.requestUrl);assert.equal(u.protocol,'https:');assert.ok(['home.treasury.gov','api.bls.gov'].includes(u.hostname));assert.equal(x.originalAcquired,false);assert.equal(x.responseBytes,0);assert.equal(x.sha256,null);assert.equal(x.httpStatus,null);assert.equal(x.newValidatedRows,0);assert.equal(x.attemptStatus,'dns-resolution-failed');}
 assert.deepEqual(r.totals,{directRequestsAttempted:3,originalFilesAcquired:0,originalBytes:0,newValidatedRows:0});
 assert.equal(r.previousEvidenceRetained,true);assert.ok(r.manualFallback.existingValidators.every(p=>existsSync(new URL(p,root))));assert.equal(r.manualFallback.publicationAllowed,false);assert.equal(r.actualEmpiricalResults,null);for(const k of ['sourceIdentityVerified','firstAvailableVerified','calendarVerified','rightsFullyVerified','modelEligible'])assert.equal(r[k],false);
 assert.ok(Object.values(r.operational).every(x=>x===false||x===0));
});
