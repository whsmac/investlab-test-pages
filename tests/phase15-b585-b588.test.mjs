import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
const history=JSON.parse(readFileSync(new URL('../docs/phase15-b584-public-research-history-20261230.json',import.meta.url)));
const at='2026-12-30T03:00:00.000Z',now=Date.parse(at);
const action=(p,id)=>p.followups.find(x=>x.id===id).action;
test('same-day accumulated public review is current, existing audit and reuse route stay distinct',()=>{
 const audit=[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:'https://irates.today/cds_series.json'}];
 const p=prepareDailyReviewDraft({audit,completedAt:at,publicHistory:history});
 assert.equal(p.format,'P15_DAILY_REVIEW_DRAFT_3');assert.equal(p.draft.items.length,47);assert.equal(p.suppliedDecisions,0);
 assert.equal(action(p,'sox_forward_pe'),'review-public-reference');
 assert.equal(action(p,'cdx_ig'),'review-existing-audit');
 assert.equal(action(p,'sp500'),'review-existing-route');
 assert.equal(action(p,'vix'),'review-prior-public-reference');
 assert.ok(p.draft.items.every(r=>r.outcome==='not-checked'));
 assert.equal(parseIntakeAuditPreview(p,now).reviewDraft.followups.get('sox_forward_pe'),'review-public-reference');
 const bad=structuredClone(p);bad.followups.find(r=>r.id==='sox_forward_pe').action='review-prior-public-reference';
 assert.throws(()=>parseIntakeAuditPreview(bad,now));
});
test('legacy cumulative format preserves prior labels; next day does not reuse today label',()=>{
 const p=prepareDailyReviewDraft({audit:[],completedAt:at,publicHistory:history});
 const old=structuredClone(p);old.format='P15_DAILY_REVIEW_DRAFT_2';
 for(const r of old.followups)if(r.action==='review-public-reference')r.action=r.otherPath?'review-existing-route':'review-prior-public-reference';
 assert.equal(parseIntakeAuditPreview(old,now).reviewDraft.followups.get('sox_forward_pe'),'review-prior-public-reference');
 const nextAt='2026-12-31T03:00:00.000Z',next=prepareDailyReviewDraft({audit:[],completedAt:nextAt,publicHistory:history});
 assert.equal(next.format,'P15_DAILY_REVIEW_DRAFT_2');assert.equal(action(next,'sox_forward_pe'),'review-prior-public-reference');
 assert.equal(parseIntakeAuditPreview(next,Date.parse(nextAt)).researchHistory.uniqueReferences,99);
});
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
test('actual artifact preparation path keeps 47 rows and today-reference priority without collection',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-current-review-'));
 try{
  const out=await writeRunReviewArtifacts(dir,{audit:[],completedAt:at,publicHistory:history});
  assert.equal(out.status,'prepared');assert.equal(out.items,47);assert.equal(out.confirmed,0);assert.equal(out.stored,false);
  const draft=JSON.parse(await readFile(join(dir,'tracker-daily-review-draft.json'),'utf8'));
  assert.equal(draft.format,'P15_DAILY_REVIEW_DRAFT_3');
  assert.equal(action(draft,'sox_forward_pe'),'review-public-reference');
  const parsed=parseIntakeAuditPreview(draft,now);
  assert.equal(parsed.researchHistory.uniqueReferences,99);
  assert.equal(parsed.reviewDraft.decisions.size,47);
  assert.ok(out.files.some(f=>f.name==='tracker-daily-route-coverage.json'));
  assert.ok(out.files.some(f=>f.name==='tracker-daily-lane-plan.json'));
 }finally{await rm(dir,{recursive:true,force:true});}
});
