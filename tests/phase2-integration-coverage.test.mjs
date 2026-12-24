import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {integrationCoverage,WORKFLOWS} from '../scripts/audit-phase2-integration-coverage.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),base='docs/phase2/';
const trace=read(base+'requirements-traceability.csv'),mapping=read(base+'integrated-execution-mapping.csv'),plan=JSON.parse(read(base+'acceptance-workpackages-20261215.json')),workflows=Object.fromEntries(WORKFLOWS.map(p=>[p,read(p)])),responsibility=JSON.parse(read(base+'current-briefing-responsibility-20261220.json'));
test('all approved requirements classified once, no inferred acceptance or OP start',()=>{
 const r=integrationCoverage(trace,mapping,plan,workflows,{responsibility});
 assert.deepEqual(r.issues,[]);assert.equal(r.total,587);assert.equal(new Set(r.items.map(x=>x.id)).size,587);
 assert.equal(Object.values(r.counts).reduce((a,b)=>a+b,0),587);
 assert.equal(r.counts['unconfirmed-data'],41);assert.equal(r.counts['unconfirmed-gate'],10);
 assert.equal(r.items.find(x=>x.id==='17-7').status,'부분 구현');assert.equal(r.items.find(x=>x.id==='17-7').package.lane,'DATA');
 assert.equal(r.counts.superseded,1);assert.equal(r.actualCompletionVerified,false);assert.equal(r.opStartApproved,false);
 assert.equal(r.items.filter(x=>x.status==='부분 구현').length,535);
 assert.ok(r.noTestReference.every(id=>r.noDirectCiReference.includes(id)));
 assert.ok(r.items.every(x=>x.directCiTestPaths.every(p=>x.testPaths.includes(p))));
});
test('missing workflow and modified approved text fail; trigger path alone is not a test command',()=>{
 const missing={...workflows};delete missing[WORKFLOWS[0]];
 assert.ok(integrationCoverage(trace,mapping,plan,missing,{responsibility}).issues.includes('isolated workflow source missing'));
 const changed=trace.replace('왼쪽 메뉴에서 1단계 명칭 삭제','승인 없이 변경');
 assert.ok(integrationCoverage(changed,mapping,plan,workflows,{responsibility}).issues.includes('approved baseline mismatch'));
 const fake=Object.fromEntries(WORKFLOWS.map(p=>[p,'branches: feature/phase2-integrated-implementation-20261213\npaths:\n - tests/phase2-menu-integration.test.mjs']));
 assert.equal(integrationCoverage(trace,mapping,plan,fake,{responsibility}).directCommandTestCount,0);
});

import {explicitModuleReferences} from '../scripts/audit-phase2-integration-coverage.mjs';
test('residual 88: module refs preserve ranges and do not guess unresolved mappings',()=>{
 assert.deepEqual(explicitModuleReferences('공통,08~14(신)'),['08','09','10','11','12','13','14']);
 assert.deepEqual(explicitModuleReferences('14(구15),08,10~13,공통'),['08','10','11','12','13','14']);
 assert.deepEqual(explicitModuleReferences('원문 대조 후 지정'),[]);
 const r=integrationCoverage(trace,mapping,plan,workflows,{responsibility}),t=r.triage;
 assert.equal(t.remainingCount,586);assert.equal(new Set(t.work.map(x=>x.id)).size,586);
 assert.equal(Object.keys(t.modules).length,7);assert.equal(t.unresolved.length,170);assert.equal(t.legacyBriefing.length,66);assert.deepEqual(t.unresolvedBriefing,[]);
 assert.equal(t.signalCounts.unconfirmed,51);assert.equal(t.signalCounts['missing-test-reference']??0,r.noTestReference.length);
 assert.equal(t.modules['14'].name,'기관 전망·투자동향');assert.ok(t.legacyBriefing.length>0);assert.ok(t.modules['14'].ids.includes('27-1'));assert.ok(!Object.hasOwn(t.modules,'15'));
 assert.equal(t.countsAreNonExclusive,true);assert.equal(t.actualCompletionVerified,false);assert.equal(t.opStartApproved,false);
 assert.equal(t.work.find(x=>x.id==='22-21').signals.includes('external-acceptance-gate'),true);
 assert.equal(t.work.find(x=>x.id==='23-27').signals.includes('data-acceptance-gate'),true);
 assert.equal(new Set([...Object.values(t.modules).flatMap(x=>x.ids),...t.unresolved,...t.commonOnly,...t.unassigned,...t.legacyBriefing]).size,587);
});

test('residual 92: every partial requirement has at least one directly invoked CI test reference, not acceptance',()=>{
 const r=integrationCoverage(trace,mapping,plan,workflows,{responsibility});
 assert.deepEqual(r.noTestReference,[]);assert.deepEqual(r.noDirectCiReference,[]);
 assert.equal(r.items.filter(x=>x.status==='부분 구현').length,535);assert.equal(r.actualCompletionVerified,false);assert.equal(r.opStartApproved,false);
});

test('26-9 current responsibility map governs legacy transfers and modern institution labels',()=>{
 const t=integrationCoverage(trace,mapping,plan,workflows,{responsibility}).triage;
 const item=id=>t.work.find(x=>x.id===id);
 for(const id of ['23-222','23-237','23-239','23-240']){
  assert.ok(item(id).moduleRefs.includes('14'),id);
  assert.ok(!t.legacyBriefing.includes(id),id);
 }
 assert.deepEqual(item('25-49').moduleRefs,['13']);
 assert.deepEqual(item('17-12').moduleRefs,['08','09','10','11','12','13','14']);
 assert.deepEqual(item('23-33').serviceRefs,['weekly']);
 assert.deepEqual(item('25-70').serviceRefs,['common','weekly']);
 assert.ok(item('23-204').moduleRefs.includes('13'));
});

test('26-9 all 111 approved field mappings and explicit transfers retain their roles',()=>{
 const t=integrationCoverage(trace,mapping,plan,workflows,{responsibility}).triage;
 const roles=id=>[...Object.keys(t.modules).filter(k=>t.modules[k].ids.includes(id)),...Object.keys(t.services).filter(k=>t.services[k].includes(id))].sort();
 const contains=(id,expected)=>assert.ok(expected.every(k=>roles(id).includes(k)),id+' '+roles(id));
 assert.equal(responsibility.legacyModuleFields.length,70);
 assert.equal(responsibility.currentInstitutionModuleFields.length,41);
 for(const x of responsibility.legacyModuleFields)contains(x.id,x.responsibility);
 for(const x of responsibility.currentInstitutionModuleFields)contains(x.id,[...explicitModuleReferences(x.originalModule),...(/공통/.test(x.originalModule)?['common']:[])]);
 for(const [id,expected] of Object.entries(responsibility.explicitTransfer))contains(id,expected);
 for(const [id,expected] of Object.entries(responsibility.otherExplicitTextReferences))contains(id,expected);
});
test('26-9 missing or conflicting responsibility blocks routing of ambiguous 14/15 references',()=>{
 const missing=structuredClone(responsibility);
 missing.currentInstitutionModuleFields=missing.currentInstitutionModuleFields.filter(x=>x.id!=='23-222');
 const r=integrationCoverage(trace,mapping,plan,workflows,{responsibility:missing});
 assert.ok(r.issues.includes('briefing responsibility reference omitted 23-222'));
 assert.ok(r.triage.unresolvedBriefing.includes('23-222'));
 assert.ok(!r.triage.modules['14'].ids.includes('23-222'));
 const conflict=structuredClone(responsibility);conflict.explicitTransfer['25-49']=['14'];
 assert.ok(integrationCoverage(trace,mapping,plan,workflows,{responsibility:conflict}).issues.includes('briefing responsibility conflicting transfer 25-49'));
 assert.ok(integrationCoverage(trace,mapping,plan,workflows).issues.includes('briefing responsibility missing or invalid'));
});
