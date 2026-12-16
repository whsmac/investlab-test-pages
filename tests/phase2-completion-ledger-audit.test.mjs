import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditCompletionLedger,auditApprovedSupersessions,buildRequirementCorrespondenceIndex,requirementCorrespondence,parseQuotedCsv} from '../scripts/audit-phase2-requirements.mjs';
const read=name=>readFileSync(new URL('../docs/phase2/'+name,import.meta.url),'utf8');
const trace=read('requirements-traceability.csv'),triage=read('completion-first-initial-triage-20261215.csv'),ledger=JSON.parse(read('completion-first-verified-local-20261215.json'));
const audit=(l=ledger,t=triage)=>auditCompletionLedger(trace,t,l);
test('derive all completion routes from existing partial IDs and successful local evidence',()=>{
 const a=audit();assert.deepEqual(a.issues,[]);assert.equal(a.canonical.total,587);assert.equal(a.canonical.partial,535);assert.equal(Object.values(a.adjustedTriage).reduce((x,y)=>x+y,0),535);assert.equal(a.adjustedTriage.A,ledger.verified.length);assert.equal(a.operationalAcceptanceVerified,0);assert.equal(a.actualCompletionVerified,false);assert.equal(a.recordedEvidenceMetadataOnly,true);
});
test('reject a wrong initial route and wrong aggregate despite unchanged A and total',()=>{
 const l=structuredClone(ledger);l.verified.find(e=>e.id==='08').previousRoute='B';l.counts.adjustedTriage.B--;l.counts.adjustedTriage.C++;const r=audit(l);assert.ok(r.issues.some(s=>s.includes('previous route mismatch 08')));assert.ok(r.issues.some(s=>s.includes('adjusted triage mismatch B')));assert.ok(r.issues.some(s=>s.includes('adjusted triage mismatch C')));
});
test('reject missing and duplicate triage IDs and duplicated verified IDs',()=>{
 const lines=triage.trimEnd().split('\n');const first=lines[1].match(/^"([^"]+)"/)[1];assert.ok(audit(ledger,[lines[0],...lines.slice(2)].join('\n')+'\n').issues.includes('missing triage '+first));assert.ok(audit(ledger,triage.trimEnd()+'\n'+lines[1]+'\n').issues.includes('invalid or duplicate triage '+first));const l=structuredClone(ledger);l.verified.push(l.verified[0]);assert.ok(audit(l).issues.some(s=>s.includes('duplicate verified ID')));
});
test('reject unverified local evidence, unknown partial-evidence scope, and operational promotion',()=>{
 const l=structuredClone(ledger);l.verified[0].ci.result='failure';l.verified[0].operationalAcceptance='accepted';l.verifiedSubcriteria[0].ids=['99-999'];l.counts.operationalAcceptanceVerified=1;const r=audit(l);assert.ok(r.issues.some(s=>s.includes('invalid local verification evidence')));assert.ok(r.issues.some(s=>s.includes('invalid partial evidence')));assert.ok(r.issues.some(s=>s.includes('operational acceptance outside local-only scope')));
});
test('partial evidence cannot inflate development count',()=>{
 const l=structuredClone(ledger);l.counts.developmentCompletionVerified++;assert.ok(audit(l).issues.includes('development completion count mismatch'));
});

const mapping=read('integrated-execution-mapping.csv'),index=buildRequirementCorrespondenceIndex(trace,mapping,triage,ledger),lookup=id=>index.get(id);
test('23-186 exact original, stage, implementation, CI and route can be retrieved for each ID',()=>{
 const r=lookup('23-137');assert.deepEqual(requirementCorrespondence(trace,mapping,triage,ledger,'23-137'),r);assert.equal(r.approvedRequirement,'기본 이벤트 목록 최근 1개월 설정');assert.equal(r.assignedStage,'D4');assert.equal(r.canonicalStatus,'부분 구현');assert.equal(r.initialRoute,'B');assert.equal(r.currentRoute,'A');assert.equal(r.developmentCompletion,'verified-local');assert.equal(r.operationalAcceptance,'pending');assert.ok(r.canonicalImplementationPaths.length);assert.ok(r.verifiedLocalEvidence.paths.some(e=>e.path==='tests/market-inflection.browser.test.mjs'));assert.equal(r.verifiedLocalEvidence.ci.runId,49688246646);assert.equal(r.actualAcceptanceInferred,false);
 const all=index.ids.map(lookup);assert.equal(all.length,587);assert.equal(new Set(all.map(x=>x.id)).size,587);assert.equal(all.filter(x=>x.developmentCompletion==='verified-local').length,ledger.verified.length);
});
test('23-186 unverified and partial evidence remain distinct from actual completed records',()=>{
 const replaced=lookup('23-107');assert.equal(replaced.developmentCompletion,'superseded');assert.equal(replaced.currentRoute,null);assert.equal(replaced.verifiedLocalEvidence,null);
 const pending=lookup(parseQuotedCsv(trace).slice(1).find(r=>r[7]==='미확인')[0]);assert.equal(pending.verifiedLocalEvidence,null);assert.notEqual(pending.developmentCompletion,'verified-local');
 const anyPartial=ledger.verifiedSubcriteria.flatMap(e=>e.ids).find(id=>!ledger.verified.some(e=>e.id===id)&&id!=='23-107');const partial=lookup(anyPartial);assert.equal(partial.developmentCompletion,'partial-evidence-only');assert.equal(partial.verifiedLocalEvidence,null);assert.ok(partial.partialEvidence.length);assert.throws(()=>lookup('99-999'),/unknown or ambiguous/);
});
test('23-185 replacement history 23-107 -> 23-136 is preserved and status contradictions fail closed',()=>{
 assert.deepEqual(auditApprovedSupersessions(trace,ledger).issues,[]);const rows=parseQuotedCsv(trace);const csv=rs=>rs.map(r=>r.map(v=>'"'+v.replaceAll('"','""')+'"').join(',')).join('\n')+'\n';
 for(const mutation of [rs=>{rs.find(r=>r[0]==='23-107')[7]='부분 구현';},rs=>{rs.find(r=>r[0]==='23-136')[11]='history removed';},rs=>{rs.find(r=>r[0]==='23-137')[7]='대체됨';}]){const bad=structuredClone(rows);mutation(bad);assert.ok(auditApprovedSupersessions(csv(bad),ledger).issues.length);}
 const l=structuredClone(ledger);l.verified.push({id:'23-107'});assert.ok(auditApprovedSupersessions(trace,l).issues.includes('superseded ID promoted 23-107'));
});
