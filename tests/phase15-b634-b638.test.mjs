import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {parseIntakeAuditPreview,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {appendIntakeRunHistory} from '../scripts/phase15-intake-run-history.mjs';
const at='2026-12-30T00:00:00.000Z',now=Date.parse(at);
test('bounded audit keeps non-HTTP conflicts and unconfirmed tail ahead of routine entries',()=>{
 const audit=[...Array.from({length:250},()=>({feed:'yvix',status:'checked'})),
  {feed:'yvix',status:'checked',conflicts:2,pendingDates:['2026-12-29'],tailPending:true},
  {feed:'yvix',status:'revision-review'},{feed:'yvix',status:'retry',httpStatus:429},
  {feed:'ndx',status:'checked',sampleDifference:true,metricSampleDifference:true}];
 const p=projectIntakeAudit(audit,{completedAt:at}),v=p.items.find(r=>r.id==='vix');
 assert.equal(v.checks.length+v.omittedChecks,253);
 assert.ok(v.checks.some(r=>r.httpStatus===429));assert.ok(v.checks.some(r=>r.status==='revision-review'));
 const hold=v.checks.find(r=>r.reviewIssues);assert.deepEqual(hold.reviewIssues,[['conflicts',2],['pending-dates',1],['pending-tail',null]]);
 assert.ok(!JSON.stringify(hold).includes('2026-12-29'));
 const draft=prepareDailyReviewDraft({trackerAudit:p,completedAt:at}),data=parseIntakeAuditPreview(draft,now);
 assert.deepEqual(data.items.get('vix').find(r=>r.reviewIssues).reviewIssues,hold.reviewIssues);
 assert.match(intakeAuditSummary({view:()=>({data})},'vix'),/상충 기록 2건 · 미확정 날짜 1건 · 미확정 후행 구간/);
 assert.match(intakeAuditSummary({view:()=>({data})},'nasdaq100_growth_margin'),/모집단 차이 · 지표별 표본 차이/);
 assert.equal(data.reviewDraft.decisions.get('vix').outcome,'not-checked');
 assert.equal(appendIntakeRunHistory(null,p).runs.length,1);
});
test('historical audit without new optional metadata remains identical, false flags not fabricated',()=>{
 const p=projectIntakeAudit([{feed:'yvix',status:'checked',conflicts:0,pending:false,pendingDates:[]}],{completedAt:at});
 const data=parseIntakeAuditPreview(p,now),row=data.items.get('vix')[0];
 assert.ok(!Object.hasOwn(row,'reviewIssues'));
 const old=appendIntakeRunHistory(null,p);
 const same=appendIntakeRunHistory(old,p);assert.deepEqual(same,old);
 const invalid=structuredClone(p);invalid.items.find(r=>r.id==='vix').checks[0].reviewIssues=[['conflicts',-1]];
 assert.throws(()=>parseIntakeAuditPreview(invalid,now));
 invalid.items.find(r=>r.id==='vix').checks[0].reviewIssues=[['conflicts',1],['conflicts',2]];
 assert.throws(()=>parseIntakeAuditPreview(invalid,now));
});

import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('HBM model display date is recorded as excluded estimate, not actual contract date or new observation',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[20];
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(h.uniqueReferences,112);
 const r=h.references.find(x=>x.sourceUrl==='https://memoryindex.io/hbm3e-price');
 assert.deepEqual([r.id,r.asOf,r.kind,r.outcome,r.reason,publicResearchReportDate(r)],['hbm_price','2026-12-29','추정','different-definition','wrong-metric',null]);
 assert.equal(preparePublicSourceQueue({knownAt,publicHistory:h}).uniqueSourceTasks,95);
 const g=prepareGapDisposition({knownAt,publicHistory:h});
 assert.deepEqual([g.tracked,g.explicitGapCount,g.sourceOnlyConstraints,g.confirmedUnavailableCount],[47,14,10,0]);
});

import {prepareRunSourceQueue} from '../scripts/phase15-run-source-queue.mjs';
test('exact-source queue retains distinct conflict counts and never assigns a different indicator',()=>{
 const sourceUrl='https://irates.today/credit.html';
 const rows=[1,2,2].map(conflicts=>({feed:'cdx_ig',status:'checked',sourceUrl,conflicts}));
 const audit=projectIntakeAudit(rows,{completedAt:at}),q=prepareRunSourceQueue({trackerAudit:audit});
 const t=q.tasks.find(t=>t.sourceUrl===sourceUrl);
 assert.equal(t.action,'review-existing-collector-evidence-first');
 assert.deepEqual(t.targets.find(x=>x.id==='cdx_ig').collectorChecks.map(c=>c.reviewIssues),[[['conflicts',1]],[['conflicts',2]]]);
 assert.equal(t.targets.find(x=>x.id==='cdx_hy').collectorChecks.length,0);
 assert.equal(q.formalOutcome,null);
});
