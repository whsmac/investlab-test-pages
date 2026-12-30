import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareDailyRouteCoverage,dailyRouteCoverageSummary} from '../src/market/phase15-daily-route-coverage.mjs';
import {prepareDailyLanePlan,dailyLaneSummary} from '../src/market/phase15-daily-lane-plan.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {parseIntakeAuditPreview,dailyDraftSummary} from '../src/market/phase15-intake-audit-preview.mjs';
const at='2026-12-30T01:00:00.000Z';
const history=JSON.parse(readFileSync('docs/phase15-b638-public-research-history-20261230.json'));
test('44/47 actual ledger partitions exactly without treating a recorded check as per-feed receipt',()=>{
 const coverage=prepareDailyRouteCoverage({preparedAt:at,publicHistory:history}),p=prepareDailyLanePlan(coverage);
 const d=p.ledgerDisposition;
 assert.deepEqual(d['not-checked'],['hy_spread','vix','fear_greed']);
 assert.equal(d['recorded-check'].length,36);assert.equal(d['checked-attention'].length,8);
 assert.equal(d['no-run'].length,0);assert.equal(new Set(Object.values(d).flat()).size,47);
 assert.deepEqual(p.accountGroups.find(g=>g.feed==='hy').ledgerDisposition['not-checked'],['hy_spread']);
 assert.equal(p.collectionExecuted,false);assert.equal(p.formalOutcome,null);
 assert.match(dailyRouteCoverageSummary(coverage,'vix'),/당일 보존 기록 점검 미실시.*yvix/);
 const broken=structuredClone(coverage);broken.items[0].todayRecorded=null;
 assert.throws(()=>prepareDailyLanePlan(broken),/invalid-lane-day-record/);
});
test('no-run and offline are not falsely classified as not-checked and archive before actual run is unchanged',()=>{
 const coverage=prepareDailyRouteCoverage({preparedAt:'2026-12-29T22:00:00.000Z'});
 assert.equal(coverage.actualRunToday,null);
 const p=prepareDailyLanePlan(coverage);
 assert.equal(p.ledgerDisposition['no-run'].length,47);
 assert.equal(p.ledgerDisposition['not-checked'].length,0);
 assert.match(dailyRouteCoverageSummary(coverage,'fear_greed'),/당일 실행 기록 없음/);
});
test('recurring-shared FNG handoff cannot be interpreted as independent account fetch; true mixed lanes remain separate',()=>{
 const p=prepareDailyLanePlan(prepareDailyRouteCoverage({preparedAt:at}));
 const f=p.accountGroups.find(g=>g.feed==='crypto-fng');
 assert.equal(p.independentAccountFeedCount,25);assert.equal(p.sharedResponseOnlyCount,1);assert.equal(f.sharedResponseOnly,true);assert.equal(f.recurringRoute,'crypto-fng');
 assert.equal(f.action,'reuse-shared-recurring-response-only');
 assert.equal(p.recurringGroups.find(g=>g.route==='crypto-fng').lastFullyEvidencedCycle,'2026-12-28');
 assert.match(dailyLaneSummary(p,'fear_greed'),/원응답 인계만.*독립 추가 요청 없음/);
 const mixed=p.accountGroups.find(g=>g.feed==='WRESBAL');
 assert.equal(mixed.sharedResponseOnly,undefined);assert.match(dailyLaneSummary(p,'bank_reserves'),/별도 계정 준비 경로 WRESBAL 유지/);
});
test('explicit unattempted reviewer input still appears in actionable preview, not a new committed decision or rewritten archive',()=>{
 const confirmed=[{id:'vix',outcome:'not-checked',observedOn:null,sourceUrl:null,receiptKey:null}];
 const raw=prepareDailyReviewDraft({audit:[],completedAt:at,confirmed});
 const before=JSON.stringify(raw),view=parseIntakeAuditPreview(raw,Date.parse(at)),draft=view.reviewDraft;
 assert.equal(draft.suppliedDecisions,1);assert.equal(draft.followups.size,46);assert.equal(draft.pendingReview.size,47);
 assert.equal(draft.pendingReview.get('vix'),'review-existing-account-route');assert.equal(draft.pendingReview.get('hy_spread'),'review-existing-account-route');
 assert.equal(draft.decisions.get('vix').supplied,true);
 assert.match(dailyDraftSummary({view:()=>({data:view})},'vix'),/입력된 검토 의견: 점검 미실시.*기존 계정 준비 경로 우선 대조.*실제 점검 판정 아님/);
 assert.equal(JSON.stringify(raw),before);
});

test('B676 reproducible historical lane handoff uses the B638 timestamp without producing newer observations',()=>{
 const saved=JSON.parse(readFileSync('docs/phase15-b676-daily-lane-plan-20261230.json'));
 const expected=structuredClone(saved);
 expected.items.find(r=>r.id==='cdx_ig').sourceTasks.find(t=>t.sourceUrl==='https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data').targetAction='review-shared-source-for-target';
 expected.items.find(r=>r.id==='hbm_price').sourceTasks.find(t=>t.sourceUrl==='https://market.vlsi.kr/reports/hbm-intelligence-memo-2026-12/').targetAction='review-public-attempt-failed';
 assert.deepEqual(expected,prepareDailyLanePlan(prepareDailyRouteCoverage({preparedAt:history.knownAt,publicHistory:history})));
 assert.equal(saved.stored,false);assert.equal(saved.collectionExecuted,false);
});
