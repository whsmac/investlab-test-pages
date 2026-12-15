import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync,existsSync} from 'node:fs';
import {auditExistingRemaining} from '../scripts/audit-phase2-remaining-evidence-actions.mjs';
const root=new URL('../',import.meta.url),load=p=>JSON.parse(readFileSync(new URL(p,root),'utf8'));
test('five local integration routes retained with actual acceptance gates',()=>{
 const r=load('docs/phase2/local-integration-handoff-20261215.json'),q=auditExistingRemaining();
 assert.deepEqual(r.requirements.map(x=>x.id).sort(),[...q.localReviewIds].sort());assert.equal(r.requirements.length,5);
 for(const x of r.requirements){assert.ok(x.files.length>=5&&x.files.every(p=>existsSync(new URL(p,root))));assert.ok(x.gaps.length>=3);assert.equal(x.localImplementationPresent,true);assert.equal(x.actualAcceptanceVerified,false);assert.equal(x.executionAuthorized,false)}
 assert.deepEqual(r.canonical,{total:587,partial:535,unconfirmed:51,superseded:1,operationalDeferred:57});
 assert.equal(r.actualEmpiricalResults,null);assert.equal(r.actualAcceptanceVerified,false);assert.equal(r.modelEligible,false);assert.equal(r.requests,0);assert.equal(r.databaseWrites,0);
 assert.deepEqual(r.ci.map(x=>x.stage),[235,236,237,238,239,240,241]);assert.ok(r.ci.every(x=>x.successfulJobs===4&&x.totalJobs===4&&/^[0-9a-f]{40}$/.test(x.sha)));assert.equal(r.ci.at(-1).sha,r.verifiedDevelopmentHead);assert.equal(r.failedSupersededCandidate.linked,false);
});
test('one-time acquisition is not silently renewed',()=>{
 const r=load('docs/phase2/local-integration-handoff-20261215.json'),p=load('docs/phase2/bounded-official-acquisition-proposal-20261215.json'),a=load('docs/phase2/official-acquisition-result-20261215.json');
 assert.equal(p.limits.oneTime,true);assert.equal(a.originalFilesAcquired,0);assert.equal(r.priorAcquisition.originalFilesAcquired,a.originalFilesAcquired);assert.equal(r.priorAcquisition.renewalAuthorized,false);assert.equal(r.nextDecision.authorized,false);assert.equal(r.nextDecision.requiresSeparateConsent,true);
});
