import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareDailyRouteCoverage} from '../src/market/phase15-daily-route-coverage.mjs';
import {parseIntakeAuditPreview,dailyRouteSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {parsePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
const read=n=>JSON.parse(readFileSync(new URL('../docs/phase15-b423-'+n+'-20261230.json',import.meta.url)));
test('47-route daily readiness separates real ledger and source checks from route preparation',()=>{
 const h=read('public-research-history'),d=read('daily-route-coverage');
 assert.deepEqual(prepareDailyRouteCoverage({preparedAt:d.preparedAt,publicHistory:h}),d);
 assert.equal(new Set(d.items.map(r=>r.id)).size,47);assert.equal(d.actualRunToday,null);
 assert.equal(d.collectionExecuted,false);assert.equal(d.formalOutcome,null);
 const get=id=>d.items.find(r=>r.id===id);
 assert.equal(get('sp500').next,'reuse-phase-one-first');
 assert.equal(get('vix').next,'use-existing-account-route');assert.match(get('vix').source,/VIX/);
 assert.equal(get('sox_forward_pe').next,'review-public-reference');
 assert.ok(d.items.every(r=>r.todayRecorded===null&&r.audit.checks===0));
 const p=parseIntakeAuditPreview(h,Date.parse(h.knownAt));
 assert.match(dailyRouteSummary({view:()=>({data:p})},'vix'),/yvix.*실행\/저장 아님/);
});
test('prior public routes are kept without converting sources to observations or issuing duplicate requests',()=>{
 const h=read('public-research-history'),q=read('public-source-queue'),n=read('public-research-notes');
 assert.equal(parsePublicResearchHistory(h,Date.parse(h.knownAt)).uniqueReferences,69);
 assert.equal(q.uniqueSourceTasks,67);assert.equal(new Set(q.tasks.map(r=>r.sourceUrl)).size,67);
 assert.deepEqual(n.items.map(r=>r.outcome),['no-public-value','access-failed']);
 assert.ok(n.items.every(r=>r.asOf===null&&r.origin==='public-check'));
 assert.ok(q.tasks.filter(t=>n.items.some(n=>n.sourceUrl===t.sourceUrl)).every(t=>t.action==='reuse-today-public-evidence-first'));
});
test('audit reflects existing checks, not a successful observation or account write',()=>{
 const h=read('public-research-history'),completedAt=h.knownAt;
 const raw=prepareDailyReviewDraft({completedAt,audit:[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:'https://irates.today/cds_series.json'}],publicHistory:h});
 const parsed=parseIntakeAuditPreview(raw,Date.parse(completedAt)),r=parsed.routeCoverage.items.find(r=>r.id==='cdx_ig');
 assert.equal(r.next,'review-existing-audit-first');assert.equal(r.audit.checks,1);
 assert.ok(r.sourceTasks.some(t=>t.action==='skip-paid-detail'));
 assert.equal(r.todayRecorded,null);assert.equal(parsed.reviewDraft.decisions.get(r.id).outcome,'not-checked');
});
