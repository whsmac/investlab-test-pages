import test from 'node:test';import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';import {tmpdir} from 'node:os';import {join} from 'node:path';import {execFileSync} from 'node:child_process';
import {evidencePairs,matchEvidenceHistory,auditEvidenceHistoryFromGit} from '../scripts/audit-phase2-evidence-history.mjs';
const format='INVESTLAB_COMPLETION_FIRST_VERIFIED_LOCAL_V1';
test('693 historical blob/path linkage distinguishes same bytes elsewhere, absent blob, and updated historical path',()=>{
 const root=mkdtempSync(join(tmpdir(),'investlab-evidence-history-'));const git=(...args)=>execFileSync('git',['-C',root,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
 try{
  git('init','-q');git('config','user.email','test@example.invalid');git('config','user.name','Synthetic audit');
  const p='연구 자료.txt';writeFileSync(join(root,p),'first');writeFileSync(join(root,'other.txt'),'other contents');git('add','.');git('commit','-qm','synthetic first');
  const first=git('rev-parse','HEAD'),blob=git('rev-parse','HEAD:'+p),other=git('rev-parse','HEAD:other.txt');
  writeFileSync(join(root,p),'second');git('add','.');git('commit','-qm','synthetic update');const second=git('rev-parse','HEAD'),secondBlob=git('rev-parse','HEAD:'+p);
  const ledger={format,verifiedDevHead:second,verified:[{id:'23-188',evidence:[{path:p,blob},{path:p,blob:other},{path:'missing.txt',blob:'a'.repeat(40)}]}],verifiedSubcriteria:[{ids:['23-188','23-192'],evidence:[{path:p,blob},{path:p,blob:secondBlob}]}]};
  const r=auditEvidenceHistoryFromGit(root,ledger);assert.deepEqual(r.counts,{located:2,unresolved:2,incomplete:0});assert.equal(r.pairs,4);assert.equal(r.references,5);assert.equal(r.rows.find(x=>x.blob===blob).locatedAtCommit,first);assert.deepEqual(r.rows.find(x=>x.blob===blob).requirementIds,['23-188','23-192']);assert.equal(r.rows.find(x=>x.blob===other).status,'not-located-in-anchor-history');assert.equal(r.actualCompletionVerified,false);assert.equal(r.ciCommitAssociationVerified,false);
  git('rm',p);git('commit','-qm','synthetic removal');assert.deepEqual(auditEvidenceHistoryFromGit(root,ledger).counts,r.counts);
  const next=git('rev-parse','HEAD'),wrong={...ledger,verifiedDevHead:first};assert.equal(auditEvidenceHistoryFromGit(root,wrong).counts.located,1);assert.notEqual(next,second);
 }finally{rmSync(root,{recursive:true,force:true});}
});
test('693 incomplete history cannot be treated as absence or source authenticity; rejects unsafe data',()=>{
 const ledger={format,verifiedDevHead:'1'.repeat(40),verified:[{id:'23-192',evidence:[{path:'docs/source.md',blob:'2'.repeat(40)}]}],verifiedSubcriteria:[]};
 const missing=matchEvidenceHistory(ledger,'',{historyComplete:false,anchorReachable:false});assert.deepEqual(missing.counts,{located:0,unresolved:0,incomplete:1});assert.equal(missing.sourceAuthenticityVerified,false);
 assert.throws(()=>matchEvidenceHistory(ledger,'broken'),/unterminated/);
 assert.throws(()=>matchEvidenceHistory(ledger,'broken\0'),/unexpected/);
 for(const path of ['../escape','/absolute','a/../b','a\\b','a\0b']){const bad=structuredClone(ledger);bad.verified[0].evidence[0].path=path;assert.throws(()=>evidencePairs(bad),/invalid evidence/);}
});
