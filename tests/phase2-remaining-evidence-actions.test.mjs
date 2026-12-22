import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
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

const changedReport='src/analysis/shared-report-demo.mjs';
const historicalReportBlob='76a7f9b7df7044b49f542da61d0cb4c04a09d291';
const candidateReportBlob='8b285ef66802afc43e3db63171373b794f6c9e1c';
const load=n=>JSON.parse(readFileSync(new URL('../docs/phase2/'+n+'-20261215.json',import.meta.url)));
const current=()=>JSON.parse(readFileSync(new URL('../docs/phase2/local-integration-checkpoint-1117-20261222.json',import.meta.url)));
const changedSince459=["src/ui/phase2-local-workflow-review-panel.mjs", "tests/phase2-local-workflow-review.browser.test.mjs", "src/analysis/phase2-event-process.mjs", "src/analysis/phase2-event-notebook.mjs", "tests/phase2-external-outlook-history.test.mjs"];
test('1117 isolates five revised files while preserving 459 and its predecessor',()=>{
 const q=auditExistingRemaining(),r=q.localIntegrationCheckpoint,c=load('local-integration-checkpoint-300'),prior=load('local-integration-checkpoint-300-before-459');
 assert.equal(prior.sourceCommit,'1bdf0b92a18e4eafbb32e7e4531f71272b4f0834');assert.equal(prior.files[changedReport],historicalReportBlob);
 assert.equal(c.sourceCommit,'5509b4974c0635eb0e257e42897248eef89086d6');assert.equal(c.files[changedReport],candidateReportBlob);
 assert.deepEqual(Object.entries(c.files).filter(([p,b])=>prior.files[p]!==b),[[changedReport,candidateReportBlob]]);
 assert.deepEqual(c.requirements,prior.requirements);
 const bytes=readFileSync(new URL('../'+changedReport,import.meta.url));assert.equal(createHash('sha1').update('blob '+bytes.length+String.fromCharCode(0)).update(bytes).digest('hex'),candidateReportBlob);
 const now=current();
 assert.equal(now.sourceCommit,'324152a39dbac65b1b744885a7959e3a9b9e9286');
 assert.equal(r.asOf,'2026-12-22');
 assert.deepEqual(now.requirements,c.requirements);
 assert.deepEqual(Object.keys(now.files).filter(path=>now.files[path]!==c.files[path]).sort(),[...changedSince459].sort());
 const original=attachLocalIntegrationCheckpoint(q,load('local-integration-handoff'),c,path=>readFileSync(new URL('../'+path,import.meta.url))).localIntegrationCheckpoint;
 assert.deepEqual(original.driftedFiles,changedSince459);
 assert.equal(original.matchingFiles,18);
 assert.deepEqual(original.requirements.filter(x=>x.nextStep==='recheck-changed-local-files').map(x=>x.id).sort(),['23-176','23-178','23-240','23-67']);
 assert.equal(r.uniqueFiles,23);assert.equal(r.matchingFiles,23);assert.deepEqual(r.driftedFiles,[]);
 assert.equal(r.requirements.length,5);assert.ok(r.requirements.every(x=>x.remainingGaps.length>0&&!x.actualComplete&&!x.executionAuthorized&&x.recordedFiles===x.matchingFiles&&x.nextStep==='resolve-remaining-source-or-acceptance-gates'));
 assert.equal(q.unconfirmed,51);assert.equal(r.actualAcceptanceVerified,false);assert.equal(r.executionAuthorized,false);assert.equal(r.modelEligible,false);
 const h=load('local-integration-handoff'),legacy=attachLocalIntegrationCheckpoint(q,h,prior,p=>readFileSync(new URL('../'+p,import.meta.url))).localIntegrationCheckpoint;
 assert.deepEqual([...legacy.driftedFiles].sort(),[changedReport,...changedSince459].sort());assert.equal(legacy.matchingFiles,17);assert.equal(legacy.requirements.find(x=>x.id==='23-236').nextStep,'recheck-changed-local-files');
});
test('changed or missing local bytes are routed for recheck rather than falsely certified',()=>{
 const h=load('local-integration-handoff'),c=current(),q=auditExistingRemaining();
 const path=h.requirements[0].files[0],r=attachLocalIntegrationCheckpoint(q,h,c,p=>p===path?Buffer.from('changed'):readFileSync(new URL('../'+p,import.meta.url))).localIntegrationCheckpoint;
 assert.deepEqual(r.driftedFiles,[path]);assert.equal(r.matchingFiles,22);assert.equal(r.requirements.find(x=>x.id==='23-67').nextStep,'recheck-changed-local-files');assert.equal(r.actualAcceptanceVerified,false);
 for(const fn of [x=>x.reviewDate='2026-12-15',x=>x.sourceCommit=load('local-integration-checkpoint-300').sourceCommit,x=>x.executionAuthorized=true,x=>x.requirements[0].remainingGaps=[],x=>delete x.files[path]]){const bad=structuredClone(c);fn(bad);assert.throws(()=>attachLocalIntegrationCheckpoint(q,h,bad,()=>Buffer.from('')));}
});
