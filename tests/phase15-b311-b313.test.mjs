import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,readFile,stat,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
import {parseDailyPrecheck} from '../src/market/phase15-daily-precheck.mjs';
import {parseIntakeAuditPreview,dailyDraftSummary,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
const completedAt='2026-12-30T01:00:00.000Z';
test('runner artifacts persist only read-only 47-row audit and draft in private run folder, preserve failures',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-artifacts-test-'));
 try{
  const audit=[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:'https://irates.today/cds_series.json'}];
  const result=await writeRunReviewArtifacts(dir,{audit,completedAt});
  assert.equal(result.status,'prepared');assert.equal(result.items,47);assert.equal(result.confirmed,0);assert.equal(result.stored,false);
  for(const f of result.files){
   const name=join(dir,f.name),b=await readFile(name);assert.equal((await stat(name)).mode&0o077,0);assert.equal(f.bytes,b.length);
   assert.equal(f.sha256,createHash('sha256').update(b).digest('hex'));
   const raw=JSON.parse(b);
   if(['tracker-public-source-queue.json','tracker-daily-route-coverage.json','tracker-daily-lane-plan.json','tracker-gap-disposition.json'].includes(f.name)){assert.equal(raw.tracked,47);assert.equal(raw.formalOutcome,null);}
   else{const parsed=parseIntakeAuditPreview(raw,Date.parse(completedAt));assert.equal(parsed.items.size,47);}
  }
  const p=JSON.parse(await readFile(join(dir,'tracker-daily-review-draft.json'),'utf8'));
  assert.ok(p.draft.items.every(r=>r.outcome==='not-checked'&&r.receiptKey===null));
  assert.equal((await writeRunReviewArtifacts(dir,{audit,completedAt})).status,'artifact-error');
  assert.deepEqual(JSON.parse(await readFile(join(dir,'tracker-daily-review-draft.json'),'utf8')),p);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('B310 precheck is now readable without claiming previous records as current result',async()=>{
 const p=JSON.parse(await readFile(new URL('../docs/phase15-b310-daily-precheck-20261230.json',import.meta.url),'utf8'));
 const knownAt=Date.parse(p.preparedAt);
 assert.deepEqual(parseDailyPrecheck(p,knownAt),p);
 const d=parseIntakeAuditPreview(p,knownAt),reader={view:()=>({data:d})};
 assert.equal(d.items.size,47);assert.equal(d.precheck.actualRunToday,null);
 assert.match(dailyDraftSummary(reader,'sp500'),/사전 준비표.*기존 보관\/1단계 우선.*준비 시점 당일 실제 기록 없음.*직전 2026-12-29.*새 실행\/저장 아님/);
 assert.match(intakeAuditSummary(reader,'vix'),/기존 자료 기록 대조.*Yahoo|기존 자료 기록 대조.*yahoo/);
 assert.match(intakeAuditSummary(reader,'inventory'),/구매 안 함/);
 assert.throws(()=>parseIntakeAuditPreview({...p,actualRunToday:p.preparedAt},knownAt));
 const forged=structuredClone(p);forged.items[0].previousRecorded.outcome='not-checked';
 assert.throws(()=>parseIntakeAuditPreview(forged,knownAt));
 assert.throws(()=>parseIntakeAuditPreview(p,knownAt-1));
});
