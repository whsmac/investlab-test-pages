import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {parseQuotedCsv,requirementTextFingerprint,APPROVED_BASELINE_SHA256} from '../scripts/audit-phase2-requirements.mjs';
const read=p=>readFileSync(p,'utf8'),json=p=>JSON.parse(read(p)),m=json('docs/phase2/current-briefing-responsibility-20261220.json'),trace=read(m.canonicalTrace),rows=parseQuotedCsv(trace).slice(1),by=new Map(rows.map(r=>[r[0],r])),roles=new Set(m.roles.map(r=>r.key));
test('839 immutable 587 IDs/text and original execution assignments preserved; development and operational counts separate',()=>{
 assert.equal(rows.length,587);assert.equal(by.size,587);assert.equal(requirementTextFingerprint(trace),APPROVED_BASELINE_SHA256);
 const baseline=parseQuotedCsv(read('docs/phase2/integrated-execution-mapping.csv')).slice(1);assert.equal(baseline.length,587);assert.deepEqual(new Set(baseline.map(x=>x[0])),new Set(by.keys()));
 const ledger=json('docs/phase2/completion-first-verified-local-20261215.json'),queue=parseQuotedCsv(read('docs/phase2/completion-first-acceleration-queue-20261218.csv')).slice(1);assert.equal(queue.length,587);assert.deepEqual(new Set(queue.map(r=>r[1])),new Set(by.keys()));assert.deepEqual(new Set(queue.filter(r=>r[4].startsWith('P0')).map(r=>r[1])),new Set(ledger.verified.map(e=>e.id)));assert.equal(ledger.counts.developmentCompletionVerified,ledger.verified.length);assert.equal(ledger.counts.operationalAcceptanceVerified,0);assert.ok(Object.values(ledger.authorization).every(x=>x===false));
});
test('839 named briefing transfers and original module-field groups covered without renumbering or mapping old news to institutions',()=>{
 const ids=['17-12','21-7','23-33','25-47','25-48','25-49','25-70','25-77','25-78'];assert.deepEqual(Object.keys(m.explicitTransfer).sort(),ids.sort());assert.deepEqual(m.explicitTransfer['25-47'],['08','13']);assert.deepEqual(m.explicitTransfer['25-49'],['13']);assert.ok(m.explicitTransfer['25-48'].includes('weekly'));
 const legacyPattern=/^(?:08,11,15|10,11,12,15|08,10,11,15|08,11,12,14,15|11,13,14,15|08,10,11,12,15|08~15|13,08~12,14|08~15 및 전체 로그인 공통 화면)$/;
 const modernPattern=/^(?:14\(구15\),08,10~13,공통|공통,08~14\(신\)|공통,08,10,12,13,14\(신\)|공통,08,13,14\(신\)|11,10,12,14|10,11,12,14|08,13,14,공통|08,10,11,12,13,14)$/;
 for(const [group,pattern,n] of [[m.legacyModuleFields,legacyPattern,70],[m.currentInstitutionModuleFields,modernPattern,41]]){assert.equal(group.length,n);assert.deepEqual(group.map(r=>[r.id,r.originalModule]),rows.filter(r=>pattern.test(r[4])).map(r=>[r[0],r[4]]));}
 for(const r of m.legacyModuleFields){assert.ok(r.responsibility.length&&r.responsibility.every(k=>roles.has(k)));if(r.originalModule==='13,08~12,14'){assert.ok(r.responsibility.includes('13'));assert.ok(!r.responsibility.includes('14'));}}
 for(const x of m.currentInstitutionModuleFields)assert.match(x.interpretation,/신14=기관 전망/);
 const bodyRefs=rows.filter(r=>/뉴스\s*브리핑|화면\s*14|화면\s*15|14번.{0,15}(뉴스|브리핑)|15번.{0,15}기관|08~15|8~15/.test(r[2])).map(r=>r[0]);for(const id of bodyRefs)assert.ok(m.otherExplicitTextReferences[id]||m.explicitTransfer[id]||m.legacyModuleFields.some(r=>r.id===id)||m.currentInstitutionModuleFields.some(r=>r.id===id),id);
 for(const r of m.roles){assert.ok(r.requirementIds.every(id=>by.has(id)));assert.ok(r.knownRemaining.length>0);}
 const assigned=new Set(m.roles.flatMap(r=>r.requirementIds));for(let n=46;n<=85;n++)assert.ok(assigned.has('25-'+n),'25-'+n);
});
test('839 current responsibility paths and common alerts or legacy transfer anchors exist; not functional acceptance',()=>{
 const p=new Map(m.sourceSnapshot.map(x=>[x.path,x.blob]));assert.equal(p.size,m.sourceSnapshot.length);for(const [path,blob] of p){assert.ok(existsSync(path),path);assert.match(blob,/^[0-9a-f]{40}$/);}
 for(const r of m.roles)for(const path of [...r.pages,...r.code,...r.tests])assert.ok(p.has(path),path);
 const common=m.roles.find(r=>r.key==='common');assert.equal(common.pages.length,15);assert.equal(new Set(common.pages).size,15);for(const path of common.pages){const html=read(path);assert.match(html,/id="commonAlertOpen"/);assert.match(html,/common-alert-review-panel\.mjs/);assert.doesNotMatch(html,/href="news-briefing\.html"/);}
 assert.match(read('news-briefing.html'),/knowledge-center\.html#knowledgeBriefing/);assert.doesNotMatch(read('news-briefing.html'),/<script\b/);assert.match(read('market-research-overview.html'),/id="dailyHeadlines"/);assert.match(read('knowledge-center.html'),/id="knowledgeBriefing"/);assert.match(read('knowledge-center.html'),/id="sharedReportWorkspace"/);assert.match(read('institution-outlook.html'),/14\. 기관 전망·투자동향/);
 assert.ok(m.existingVerification.every(v=>Number.isSafeInteger(v.runId)&&v.requirementIds.every(id=>by.has(id))));
});
