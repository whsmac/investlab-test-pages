import test from 'node:test';import assert from 'node:assert/strict';
import {parseQuotedCsv,auditRequirements,requirementTextFingerprint,APPROVED_BASELINE_SHA256,auditRequirementSourceIndex} from '../scripts/audit-phase2-requirements.mjs';
const csv=rows=>rows.map(a=>a.map(x=>'"'+x.replace(/"/g,'""')+'"').join(',')).join('\r\n')+'\r\n';
const header=['수정번호',...Array(13).fill('h')],mh=['수정번호',...Array(5).fill('h')];
const row=['01','date','요구','원문','모듈','','src/a.mjs','부분 구현','기준','검증 대기','근거','','남음','미완료'],map=['01','D7','D10','원문','미검증',''];
const run=(r=[row],m=[map],opts)=>auditRequirements(csv([header,...r]),csv([mh,...m]),opts);
test('quoted commas, escaped quotes and multiline are preserved',()=>assert.deepEqual(parseQuotedCsv('"a,b","x""y"\r\n"line\n2","z"\r\n'),[['a,b','x"y'],['line\n2','z']]));
test('structural audit is not actual completion',()=>{const r=run();assert.deepEqual(r.issues,[]);assert.equal(r.status['부분 구현'],1);assert.equal(r.actualCompletionVerified,false);});
test('duplicate, missing and extra assignments are flagged',()=>{assert.ok(run([row,row],[]).issues.some(x=>x.includes('duplicate')));assert.ok(run([row],[]).issues.includes('missing assignment 01'));assert.ok(run([row],[map,['02',...map.slice(1)]]).issues.includes('extra assignment 02'));});
test('missing implementation and unsupported completion are flagged',()=>{const r=[...row];r[13]='완료';const x=run([r],[map],{exists:()=>false});assert.ok(x.issues.includes('unsupported completion 01'));assert.ok(x.issues.some(y=>y.includes('missing implementation')));});
test('malformed CSV fails closed',()=>{for(const s of ['"a",','a,b','"a'])assert.throws(()=>parseQuotedCsv(s));});

test('D10 fingerprint ignores row order and mutable evidence but detects text, ID and row deletion',()=>{
 const second=['02',...row.slice(1)];const baseline=csv([header,row,second]);const digest=requirementTextFingerprint(baseline);const updated=[...row];updated[7]='미확인';updated[9]='다른 검증 결과';
 assert.equal(requirementTextFingerprint(csv([header,second,updated])),digest);
 for(const changed of [[...row.slice(0,2),'변경된 요구',...row.slice(3)],['03',...row.slice(1)]])assert.notEqual(requirementTextFingerprint(csv([header,changed,second])),digest);
 assert.notEqual(requirementTextFingerprint(csv([header,row])),digest);
 assert.match(APPROVED_BASELINE_SHA256,/^[0-9a-f]{64}$/);
});

// D10 residual 21: run inventory invariants in the existing isolated requirements CI.
import './phase2-real-data-inventory.test.mjs';

// D10 residual 32: readiness and complete residual assignment audit.
import './phase2-acceptance-readiness.test.mjs';

import {readFileSync} from 'node:fs';
test('pinned source index covers cited paths without asserting acceptance or unchecked references',()=>{
 const read=name=>readFileSync(new URL('../docs/phase2/'+name,import.meta.url),'utf8');
 const trace=read('requirements-traceability.csv'),index=JSON.parse(read('requirement-source-reference-index-20261215.json'));
 const r=auditRequirementSourceIndex(trace,index);assert.deepEqual(r.issues,[]);assert.equal(r.actualCompletionVerified,false);assert.equal(r.sourceContentVerified,false);assert.equal(r.expected,index.references.length);
 for(const mutate of [x=>x.references.pop(),x=>x.references.push(x.references[0]),x=>x.references[0].requirementIds.push('not-in-trace'),x=>{x.references[0].ref='fake';x.references[0].status='reference-located';}]){const bad=structuredClone(index);mutate(bad);assert.ok(auditRequirementSourceIndex(trace,bad).issues.length);}
});

import {requirementEvidenceLinks} from '../scripts/audit-phase2-requirements.mjs';
test('23-192 source, exact verified extract, calculations and each monthly requirement stay connected',()=>{
 const read=p=>readFileSync(new URL('../docs/phase2/'+p,import.meta.url),'utf8');
 const trace=read('requirements-traceability.csv'),index=JSON.parse(read('requirement-source-reference-index-20261215.json'));
 const {archive}=JSON.parse(read('recovered-index-evidence-20261215.json'));
 const replay=read('research/monthly-replay-20261224.json');
 const links=(id,source=index,a=archive,output=replay)=>requirementEvidenceLinks(trace,source,id,{archive:a,replay:output});
 const columns=['down','transient','outcomes','paired','contextChecks','checkedPaths'];
 for(const [i,k] of columns.entries()){
  const {monthly:m,actualAcceptanceInferred}=links('23-'+(i+187));
  assert.equal(actualAcceptanceInferred,false);
  assert.equal(m.rows.length,4);
  assert.equal(m.input.historySha256,archive.historySha256);
  assert.equal(m.input.persistentBackupVerified,false);
  assert.ok(m.trace.endsWith('#L'+(361+i)));
  for(const url of [m.source,m.inventory,m.report,m.output,m.script,m.trace])assert.match(url,/\/blob\/[0-9a-f]{40}\//);
  assert.ok(m.rows.every(x=>Object.hasOwn(x,k)&&Object.hasOwn(x,'paired')===(i===3)));
 }
 assert.equal(links('23-193').monthly,null);
 assert.throws(()=>links('23-192',index,{...archive,id:999}));
 assert.throws(()=>links('23-192',index,archive,replay.replace('"down": 4','"down": 0')));
 const altered=structuredClone(index);
 altered.references.find(x=>x.path.endsWith('source-23-187-192-response.md')).blobSha='a'.repeat(40);
 assert.throws(()=>links('23-192',altered));
 assert.throws(()=>links('23-999'));
});

import {matchesCompletionSourceReference} from '../scripts/audit-phase2-requirements.mjs';
test('frozen 23-36 source locator is accepted without altering source path or relaxing unrelated reference checks',()=>{
 const path='docs/phase2/requirements/source-23-1-36-response.txt';
 assert.equal(matchesCompletionSourceReference(path+' (468~503줄 번호표 및 본문 상세조건)',path),true);
 assert.equal(matchesCompletionSourceReference('원문 대조 근거(구현 검증 아님): '+path,path),true);
 assert.equal(matchesCompletionSourceReference(path,path),true);
 for(const invalid of [path+'.fake',path+' (미확인)',path+' (468~503줄 번호표 및 본문 상세조건) extra','전체 승인 근거(구현 검증 아님): '+path,path.replace('1-36','1-35')+' (468~503줄 번호표 및 본문 상세조건)'])assert.equal(matchesCompletionSourceReference(invalid,path),false);
});

import {auditCompletionLedger} from '../scripts/audit-phase2-requirements.mjs';
test('23-171 numbered detailed source reference matches exact archived path only',()=>{
 const path='docs/phase2/requirements/source-23-163-174-response.md';
 const prefix='번호별 상세 원문 대조 근거(구현 검증 아님): ';
 assert.equal(matchesCompletionSourceReference(prefix+path,path),true);
 for(const bad of [prefix+path+'.fake',prefix+path+' extra',prefix+path.replace('163','162'),'유사 '+prefix+path,'전체 승인 근거(구현 검증 아님): '+path])assert.equal(matchesCompletionSourceReference(bad,path),false);
});
test('actual frozen 587-row completion ledger reconciles all verified overlays, including numbered source references',()=>{
 const read=p=>readFileSync(new URL('../docs/phase2/'+p,import.meta.url),'utf8');
 const ledger=JSON.parse(read('completion-first-verified-local-20261215.json'));
 const review=auditCompletionLedger(read('requirements-traceability.csv'),read('completion-first-initial-triage-20261215.csv'),ledger);
 assert.deepEqual(review.issues,[]);
 assert.equal(review.canonical.total,587);
 assert.equal(review.developmentCompletionVerified,ledger.counts.developmentCompletionVerified);
 assert.equal(review.verifiedFromUnconfirmed,ledger.counts.verifiedFromUnconfirmed);
 assert.equal(review.operationalAcceptanceVerified,0);
});
