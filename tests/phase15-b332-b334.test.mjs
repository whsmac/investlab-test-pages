import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareDailyPrecheck,parseDailyPrecheck} from '../src/market/phase15-daily-precheck.mjs';
import {buildTrackerSourceGapRegister} from '../src/market/phase15-tracker-source-gap-register.mjs';
import {parseIntakeAuditPreview,dailyDraftSummary,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
const doc=x=>JSON.parse(readFileSync(new URL('../docs/'+x,import.meta.url),'utf8'));
const h=doc('phase15-b328-public-research-history-20261230.json');
const p=doc('phase15-b332-cumulative-daily-precheck-20261230.json');
const now=Date.parse(p.preparedAt);
const item=(p,id)=>p.items.find(x=>x.id===id);
test('actual day preparation reuses prior archive without counting a source check or scheduled run',()=>{
 assert.deepEqual(parseDailyPrecheck(p,now),p);
 assert.equal(p.items.length,47);assert.equal(p.actualRunToday,null);
 assert.equal(p.executionPerformedByPrecheck,false);assert.equal(p.formalOutcome,null);
 assert.equal(item(p,'vix').publicHistoryStatus.archiveToday,1);
 assert.equal(item(p,'vix').publicHistoryStatus.publicToday,0);
 assert.equal(item(p,'vxn'),undefined);
 assert.equal(item(p,'sp500').preparation,'reuse-existing-first');
 const data=parseIntakeAuditPreview(p,now),reader={view:()=>({data})};
 assert.equal(data.precheck.cumulative,true);
 assert.match(dailyDraftSummary(reader,'vix'),/당일 기존 기록 대조 1개.*당일 공개 원문 점검 기록 0개.*당일 수집을 대체하지 않음/);
 assert.match(intakeAuditSummary(reader,'inventory'),/구매 안 함/);
});
test('later day does not carry forward archive as current check; gap reasons remain unchanged',()=>{
 const preparedAt='2026-12-31T00:01:00.000Z';
 const late=prepareDailyPrecheck({preparedAt,publicHistory:h});
 assert.equal(item(late,'vix').publicHistoryStatus.lastArchiveDay,'2026-12-30');
 assert.equal(item(late,'vix').publicHistoryStatus.archiveToday,0);
 assert.equal(item(late,'vix').publicHistoryStatus.publicToday,0);
 assert.equal(late.actualRunToday,null);
 const gap=buildTrackerSourceGapRegister({knownAt:preparedAt,publicHistory:h});
 assert.equal(gap.tracked,47);assert.equal(gap.explicitGapCount,14);
 assert.equal(gap.sections[0].gap.availability,'paid-detail-observed');
 assert.equal(gap.sections[0].publicHistoryStatus.archiveToday,0);
 assert.equal(gap.sections[0].publicHistoryStatus.uniqueReferences,2);
 assert.equal(item(gap,'vix').approvedReference.asOf,'2026-12-28');
 assert.equal(item(gap,'vix').gap,null);assert.equal(gap.collectionExecuted,false);
});
test('forged provenance or recollection rejected, no mixed history and same-day source notes',()=>{
 for(const mutate of [x=>item(x,'vix').publicHistoryStatus.publicToday=1,x=>x.actualRunToday=x.preparedAt,x=>x.publicHistory.collectionExecuted=true,x=>x.executionPerformedByPrecheck=true,x=>x.publicHistory=null]){
  const bad=structuredClone(p);mutate(bad);assert.throws(()=>parseDailyPrecheck(bad,now));
 }
 assert.throws(()=>prepareDailyPrecheck({preparedAt:p.preparedAt,publicHistory:h,publicResearch:{}}));
 assert.throws(()=>buildTrackerSourceGapRegister({knownAt:p.preparedAt,publicHistory:h,publicResearch:{}}));
 assert.throws(()=>prepareDailyPrecheck({preparedAt:'2026-12-29T00:00:00.000Z',publicHistory:h}));
});
