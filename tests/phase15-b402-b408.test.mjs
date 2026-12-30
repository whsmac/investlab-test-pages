import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
import {parseIntakeAuditPreview,dailyDraftSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
const doc=n=>JSON.parse(readFileSync(new URL('../docs/'+n,import.meta.url)));
const h=doc('phase15-b404-public-research-history-20261230.json'),at='2026-12-30T22:00:00.000Z';
test('two new public source pages add three exact reference checks only, and no quote is substituted',()=>{
 const old=doc('phase15-b391-public-research-history-20261230.json'),note=doc('phase15-b404-public-research-notes-20261230.json');
 assert.equal(note.items.length,3);
 assert.ok(note.items.every(r=>r.origin==='public-check'&&r.asOf===null&&['different-definition','no-public-value'].includes(r.outcome)));
 assert.deepEqual(mergePublicResearchHistory([old,note],{knownAt:h.knownAt}),h);
 assert.equal(h.uniqueReferences,54);assert.equal(h.days[0].publicReferences,3);
 const queue=preparePublicSourceQueue({knownAt:h.knownAt,publicHistory:h});assert.equal(queue.uniqueSourceTasks,57);
 assert.equal(queue.tasks.find(r=>r.sourceUrl.includes('ice.com/cds')).targets.length,2);
 assert.equal(queue.tasks.find(r=>r.sourceUrl.includes('ice.com/cds')).action,'reuse-today-public-evidence-first');
 assert.equal(queue.formalOutcome,null);
});
test('run artifacts automatically compare prior ledger and source references on the actual diagnostic day; no formal result',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-b405-'));
 try{
  const audit=[{feed:'cdx_ig',status:'retry',httpStatus:429,sourceUrl:'https://irates.today/cds_series.json'}];
  const r=await writeRunReviewArtifacts(dir,{audit,completedAt:at,publicHistory:h});
  assert.equal(r.status,'prepared');assert.equal(r.confirmed,0);
  const pre=JSON.parse(await readFile(join(dir,'tracker-daily-precheck.json'),'utf8'));
  assert.equal(pre.checkedOn,'2026-12-31');assert.equal(pre.actualRunToday,null);assert.equal(pre.items.length,47);
  const comp=JSON.parse(await readFile(join(dir,'tracker-public-reference-comparison.json'),'utf8'));
  assert.equal(comp.comparison.day,'2026-12-31');assert.equal(comp.comparison.totals.previousReferences,54);
  assert.equal(comp.comparison.totals.currentReferences,0);assert.equal(comp.collectionExecuted,false);
  const draft=JSON.parse(await readFile(join(dir,'tracker-daily-review-draft.json'),'utf8'));
  const p=parseIntakeAuditPreview(draft,Date.parse(at));
  // The retained 12/30 daily run was appended after this fixture was
  // originally written. A 12/31 draft must use that newer exact ledger,
  // without promoting the unattempted VIX into a confirmed review.
  assert.match(dailyDraftSummary({view:()=>({data:p})},'vix'),/직전 2026-12-30 점검 미실시/);
  assert.equal(p.reviewDraft.priorRecorded.get('vix').prior.completedAt,'2026-12-29T22:36:05.415Z');
  assert.ok(draft.draft.items.every(x=>x.outcome==='not-checked'&&x.receiptKey===null));
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('comparison/precheck output failure leaves current run audit and draft accessible',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-b406-'));
 try{
  const f=join(dir,'tracker-public-reference-comparison.json');await writeFile(f,'existing');
  const r=await writeRunReviewArtifacts(dir,{audit:[],completedAt:at,publicHistory:h});
  assert.equal(r.status,'artifact-error');assert.equal(await readFile(f,'utf8'),'existing');
  assert.ok(r.files.some(x=>x.name==='tracker-intake-audit.json'));assert.ok(r.files.some(x=>x.name==='tracker-daily-precheck.json'));
 }finally{await rm(dir,{recursive:true,force:true});}
});
