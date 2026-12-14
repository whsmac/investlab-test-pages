import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
import {integrationCoverage,WORKFLOWS} from '../scripts/audit-phase2-integration-coverage.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8'),base='docs/phase2/';
const trace=read(base+'requirements-traceability.csv'),mapping=read(base+'integrated-execution-mapping.csv'),plan=JSON.parse(read(base+'acceptance-workpackages-20261215.json')),workflows=Object.fromEntries(WORKFLOWS.map(p=>[p,read(p)]));
test('all approved requirements classified once, no inferred acceptance or OP start',()=>{
 const r=integrationCoverage(trace,mapping,plan,workflows);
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
 assert.ok(integrationCoverage(trace,mapping,plan,missing).issues.includes('isolated workflow source missing'));
 const changed=trace.replace('왼쪽 메뉴에서 1단계 명칭 삭제','승인 없이 변경');
 assert.ok(integrationCoverage(changed,mapping,plan,workflows).issues.includes('approved baseline mismatch'));
 const fake=Object.fromEntries(WORKFLOWS.map(p=>[p,'branches: feature/phase2-integrated-implementation-20261213\npaths:\n - tests/phase2-menu-integration.test.mjs']));
 assert.equal(integrationCoverage(trace,mapping,plan,fake).directCommandTestCount,0);
});

import {explicitModuleReferences} from '../scripts/audit-phase2-integration-coverage.mjs';
test('residual 88: module refs preserve ranges and do not guess unresolved mappings',()=>{
 assert.deepEqual(explicitModuleReferences('공통,08~14(신)'),['08','09','10','11','12','13','14']);
 assert.deepEqual(explicitModuleReferences('14(구15),08,10~13,공통'),['08','10','11','12','13','14']);
 assert.deepEqual(explicitModuleReferences('원문 대조 후 지정'),[]);
 const r=integrationCoverage(trace,mapping,plan,workflows),t=r.triage;
 assert.equal(t.remainingCount,586);assert.equal(new Set(t.work.map(x=>x.id)).size,586);
 assert.equal(Object.keys(t.modules).length,7);assert.equal(t.unresolved.length,173);
 assert.equal(t.signalCounts.unconfirmed,51);assert.equal(t.signalCounts['missing-test-reference']??0,r.noTestReference.length);
 assert.equal(t.modules['14'].name,'기관 전망·투자동향');assert.ok(t.legacyBriefing.length>0);assert.ok(t.modules['14'].ids.includes('27-1'));assert.ok(!Object.hasOwn(t.modules,'15'));
 assert.equal(t.countsAreNonExclusive,true);assert.equal(t.actualCompletionVerified,false);assert.equal(t.opStartApproved,false);
 assert.equal(t.work.find(x=>x.id==='22-21').signals.includes('external-acceptance-gate'),true);
 assert.equal(t.work.find(x=>x.id==='23-27').signals.includes('data-acceptance-gate'),true);
 assert.equal(new Set([...Object.values(t.modules).flatMap(x=>x.ids),...t.unresolved,...t.commonOnly,...t.unassigned,...t.legacyBriefing]).size,587);
});

test('residual 92: every partial requirement has at least one directly invoked CI test reference, not acceptance',()=>{
 const r=integrationCoverage(trace,mapping,plan,workflows);
 assert.deepEqual(r.noTestReference,[]);assert.deepEqual(r.noDirectCiReference,[]);
 assert.equal(r.items.filter(x=>x.status==='부분 구현').length,535);assert.equal(r.actualCompletionVerified,false);assert.equal(r.opStartApproved,false);
});
