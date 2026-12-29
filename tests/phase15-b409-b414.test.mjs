import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm,readdir,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {appendIntakeRunHistory,compareIntakeRunHistory,parseIntakeRunHistory} from '../scripts/phase15-intake-run-history.mjs';
import {beginReviewStateStore,inspectIntakeHistoryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
const at='2026-12-30T00:00:00.000Z',retry='2026-12-30T01:00:00.000Z',next='2026-12-31T00:00:00.000Z';
const raw=[{feed:'cdx_ig',status:'retry',httpStatus:429,sourceUrl:'https://irates.today/cds_series.json'}];
const audit=(at,rows=raw)=>projectIntakeAudit(rows,{completedAt:at});
test('47 diagnostic rows per run, repeated identical run deduplicated, same-day retry and previous-day comparison separate',()=>{
 const first=appendIntakeRunHistory(null,audit(at));
 assert.deepEqual(appendIntakeRunHistory(first,audit(at)),first);
 assert.throws(()=>appendIntakeRunHistory(first,audit(at,[])));
 const second=appendIntakeRunHistory(first,audit(retry)),third=appendIntakeRunHistory(second,audit(next,[]));
 const c=compareIntakeRunHistory(third,next);
 assert.equal(c.tracked,47);assert.equal(c.items.length,47);assert.equal(c.previousCompletedAt,retry);assert.equal(c.sameDayRunCount,1);
 const r=c.items.find(x=>x.id==='cdx_ig');assert.equal(r.previous.httpFailures,1);assert.equal(r.current.checks,0);
 assert.equal(compareIntakeRunHistory(second,retry).sameDayRunCount,2);
 assert.equal(c.formalOutcome,null);assert.equal(c.marketValueComparison,false);
 const bad=structuredClone(third);bad.runs[0].items[0].checks=100;
 assert.throws(()=>parseIntakeRunHistory(bad,Date.parse(next)));
});
test('private checkpoint carries diagnostics across runs; preview alone is read-only and exact audit retained in run folder',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-b409-')),run=await mkdtemp(join(tmpdir(),'p15-b409-run-'));
 const path=join(dir,'tracker-intake-run-history.json');let store;
 try{
  store=await beginReviewStateStore(dir,{now:new Date(at)});
  const prepared=await store.recordIntakeAudit(audit(at),{persist:false});
  assert.equal(prepared.status,'checkpoint-history-prepared');
  assert.ok(!(await readdir(dir)).includes('tracker-intake-run-history.json'));
  const r=await writeRunReviewArtifacts(run,{audit:raw,completedAt:at,intakeRunHistory:prepared.history});
  assert.equal(r.status,'prepared');assert.ok(r.files.some(x=>x.name==='tracker-intake-audit.json'));
  assert.ok(r.files.some(x=>x.name==='tracker-intake-run-comparison.json'));
  assert.equal((await store.recordIntakeAudit(audit(at))).status,'checkpoint-history-retained');
  assert.equal((await stat(path)).mode&0o777,0o600);
  await store.release();
  assert.deepEqual(await inspectIntakeHistoryCheckpoint(dir,{now:new Date(next)}),{status:'checkpoint-loaded',runs:1,latestCompletedAt:at,stored:false});
  store=await beginReviewStateStore(dir,{now:new Date(next)});
  const second=await store.recordIntakeAudit(audit(next));
  assert.equal(second.history.runs.length,2);assert.equal(second.comparison.previousCompletedAt,at);
  await store.release();
  await writeFile(path,'corrupt');
  store=await beginReviewStateStore(dir,{now:new Date(next)});
  assert.equal((await store.recordIntakeAudit(audit(next))).status,'prior-invalid-retained');
  assert.equal(await readFile(path,'utf8'),'corrupt');
 }finally{await store?.release();await rm(dir,{recursive:true,force:true});await rm(run,{recursive:true,force:true});}
});
test('explicit previous private run is supported when persistent state not configured; failed detailed audit prevents aggregate output',async()=>{
 const old=await mkdtemp(join(tmpdir(),'p15-b410-old-')),run=await mkdtemp(join(tmpdir(),'p15-b410-run-'));
 try{
  await writeFile(join(old,'tracker-intake-run-history.json'),JSON.stringify(appendIntakeRunHistory(null,audit(at))),{mode:0o600});
  const store=await beginReviewStateStore(undefined,{fallbackDir:old,now:new Date(next)});
  const r=await store.recordIntakeAudit(audit(next));
  assert.equal(r.status,'run-directory-only');assert.equal(r.history.runs.length,2);
  await writeFile(join(run,'tracker-intake-audit.json'),'existing');
  const res=await writeRunReviewArtifacts(run,{audit:raw,completedAt:next,intakeRunHistory:r.history});
  assert.equal(res.status,'artifact-error');assert.ok(!res.files.some(f=>f.name==='tracker-intake-run-history.json'));
  assert.ok(res.files.some(f=>f.name==='tracker-daily-review-draft.json'));
  assert.equal(await readFile(join(run,'tracker-intake-audit.json'),'utf8'),'existing');
 }finally{await rm(old,{recursive:true,force:true});await rm(run,{recursive:true,force:true});}
});
test('local run history preview shows prior and current diagnostics without account result or stale state',async()=>{
 const {createIntakeAuditPreview,intakeAuditSummary}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const h=appendIntakeRunHistory(appendIntakeRunHistory(null,audit(at)),audit(next,[]));
 const file=raw=>{const b=new TextEncoder().encode(JSON.stringify(raw));return {name:'history.json',size:b.length,arrayBuffer:async()=>b.buffer};};
 const reader=createIntakeAuditPreview({clock:()=>Date.parse(next)});
 await reader.open(file(h));assert.equal(reader.view().status,'ready');assert.equal(reader.view().data.items.size,47);
 assert.match(intakeAuditSummary(reader,'cdx_ig'),/직전 2026-12-30.*retry 1/);
 assert.match(intakeAuditSummary(reader,'cdx_ig'),/실제 저장\/정식 판정 아님/);
 assert.equal(reader.exportHistory(),null);
 reader.clear();assert.equal(intakeAuditSummary(reader,'cdx_ig'),null);
 const bad=structuredClone(h);bad.runs[0].items[0].checks=999;
 await reader.open(file(bad));assert.equal(reader.view().status,'error');assert.equal(intakeAuditSummary(reader,'cdx_ig'),null);
});
