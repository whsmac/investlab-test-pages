import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {readRunPublicHistory,writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
import {parseIntakeAuditPreview,dailyDraftSummary,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
const history=JSON.parse(await readFile(new URL('../docs/phase15-b328-public-research-history-20261230.json',import.meta.url),'utf8'));
const completedAt='2026-12-30T03:00:00.000Z',now=Date.parse(completedAt);
const audit=[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:'https://irates.today/cds_series.json'}];
test('review draft preserves live-audit priority, existing routes, and prior public evidence without decisions',()=>{
 const p=prepareDailyReviewDraft({audit,completedAt,publicHistory:history});
 assert.equal(p.format,'P15_DAILY_REVIEW_DRAFT_2');assert.equal(p.suppliedDecisions,0);assert.equal(p.draft.items.length,47);
 assert.ok(p.draft.items.every(x=>x.outcome==='not-checked'));
 const action=id=>p.followups.find(x=>x.id===id).action;
 assert.equal(action('cdx_ig'),'review-existing-audit');assert.equal(action('sp500'),'review-existing-route');assert.equal(action('vix'),'review-prior-public-reference');
 const d=parseIntakeAuditPreview(p,now),reader={view:()=>({data:d})};
 assert.match(intakeAuditSummary(reader,'cdx_ig'),/HTTP 402/);
 assert.match(intakeAuditSummary(reader,'vix'),/누적 공개자료/);
 assert.match(dailyDraftSummary(reader,'vix'),/누적 공개자료 대조 후/);
 const bad=structuredClone(p);bad.followups.find(x=>x.id==='cdx_ig').action='review-prior-public-reference';
 assert.throws(()=>parseIntakeAuditPreview(bad,now));
 assert.throws(()=>parseIntakeAuditPreview({...p,publicHistory:{...history,collectionExecuted:true}},now));
});
test('optional local history file yields normal audit and cumulative draft; unavailable input safe fallback',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-history-'));
 try{
  const path=join(dir,'history.json');await writeFile(path,JSON.stringify(history));
  const loaded=await readRunPublicHistory(path,{knownAt:completedAt});
  assert.equal(loaded.status,'loaded');assert.equal(loaded.history.uniqueReferences,11);
  assert.equal((await readRunPublicHistory(path,{knownAt:'2026-12-28T00:00:00.000Z'})).status,'invalid-or-unreadable');
  assert.equal((await readRunPublicHistory(undefined,{knownAt:completedAt})).status,'not-supplied');
  assert.equal((await readRunPublicHistory(path+'.missing',{knownAt:completedAt})).status,'invalid-or-unreadable');
  const r=await writeRunReviewArtifacts(dir,{audit,completedAt,publicHistory:loaded.history});assert.equal(r.status,'prepared');
  const parsed=JSON.parse(await readFile(join(dir,'tracker-daily-review-draft.json'),'utf8'));
  assert.equal(parsed.format,'P15_DAILY_REVIEW_DRAFT_2');assert.equal(parsed.stored,false);
  assert.equal(JSON.parse(await readFile(join(dir,'tracker-intake-audit.json'),'utf8')).format,'P15_TRACKER_INTAKE_AUDIT_1');
 }finally{await rm(dir,{recursive:true,force:true});}
});
