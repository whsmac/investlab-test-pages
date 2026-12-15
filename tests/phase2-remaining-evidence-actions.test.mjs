import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditExistingRemaining,attachLocalIntegrationCheckpoint} from '../scripts/audit-phase2-remaining-evidence-actions.mjs';
test('all 51 outstanding IDs routed once, with no authorization or completion promotion',()=>{
 const r=auditExistingRemaining();assert.deepEqual(r.counts,{'source-and-empirical':27,'collection-approval-blocked':5,'local-integration-review':5,'approval-blocked':11,'device-followup':3});
 assert.deepEqual(r.lanes,{DATA:41,GATE:10});assert.equal(new Set(r.items.map(x=>x.id)).size,51);
 assert.equal(r.explicitApprovalOrDeviceIds.length,19);assert.equal(r.localReviewIds.length,5);
 assert.ok(r.localReviewIds.includes('23-236'));assert.equal(r.items.find(x=>x.id==='23-236').lane,'GATE');
 assert.ok(r.items.every(x=>!x.actualComplete&&!x.executionAuthorized&&x.actions.length>0));
 assert.equal(r.actualEmpiricalResults,null);assert.equal(r.operationalDeferred,57);assert.equal(r.modelEligible,false);
 assert.equal(r.newProviderRequests,0);assert.equal(r.databaseWrites,0);
});
test('specific evidence gaps remain linked to original requirements',()=>{
 const r=auditExistingRemaining(),get=id=>r.items.find(x=>x.id===id).evidence;
 assert.ok(get('23-153').some(x=>x.kind==='index'&&x.missing.includes('ITB/XHB')));
 assert.ok(get('23-153').some(x=>x.kind==='sector'));
 assert.ok(get('23-209').some(x=>x.kind==='ai'&&x.missingRoles.includes('core-cpi-sa-quarterly')));
 assert.ok(get('23-164').some(x=>x.kind==='policy-consensus'&&x.matchedThreeSourceWindows===0));
 assert.ok(get('23-213').some(x=>x.kind==='credit'&&x.missing.includes('observed-corporate-default-rate')));
});

test('current local checkpoint confirms 23 Git blobs without promoting the five requirements',()=>{
 const q=auditExistingRemaining(),r=q.localIntegrationCheckpoint;
 assert.equal(r.uniqueFiles,23);assert.equal(r.matchingFiles,23);assert.deepEqual(r.driftedFiles,[]);
 assert.equal(r.requirements.length,5);assert.ok(r.requirements.every(x=>x.recordedFiles===x.matchingFiles&&x.nextStep==='resolve-remaining-source-or-acceptance-gates'&&x.remainingGaps.length>0&&!x.actualComplete&&!x.executionAuthorized));
 assert.equal(q.unconfirmed,51);assert.equal(r.actualAcceptanceVerified,false);
});
test('changed or missing local bytes are routed for recheck rather than falsely certified',()=>{
 const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n+'-20261215.json',import.meta.url)));
 const h=load('local-integration-handoff'),c=load('local-integration-current-checkpoint'),q=auditExistingRemaining();
 const path=h.requirements[0].files[0],r=attachLocalIntegrationCheckpoint(q,h,c,p=>p===path?Buffer.from('changed'):readFileSync(new URL('../'+p,import.meta.url))).localIntegrationCheckpoint;
 assert.deepEqual(r.driftedFiles,[path]);assert.equal(r.matchingFiles,22);assert.equal(r.requirements.find(x=>x.id==='23-67').nextStep,'recheck-changed-local-files');assert.equal(r.actualAcceptanceVerified,false);
 for(const fn of [x=>x.executionAuthorized=true,x=>x.requirements[0].remainingGaps=[],x=>delete x.files[path]]){const bad=structuredClone(c);fn(bad);assert.throws(()=>attachLocalIntegrationCheckpoint(q,h,bad,()=>Buffer.from('')));}
});
