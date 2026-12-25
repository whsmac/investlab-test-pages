import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseQuotedCsv, requirementTextFingerprint, APPROVED_BASELINE_SHA256} from '../scripts/audit-phase2-requirements.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const m=JSON.parse(read('docs/phase2/us-five-monitoring-requirements-20261220.json'));
const trace=read('docs/phase2/requirements-traceability.csv');
const q=parseQuotedCsv(read('docs/phase2/completion-first-acceleration-queue-20261218.csv')).slice(1);
const ledger=JSON.parse(read('docs/phase2/completion-first-verified-local-20261215.json'));
const core=read('src/analysis/phase2-core-indicators.mjs');
const rows=parseQuotedCsv(trace).slice(1);
const plan=read('docs/phase2/us-five-monitoring-development-plan-20261220.md');
test('approved 587 IDs/text and exact queue coverage remain intact',()=>{
 assert.equal(rows.length,587);
 assert.equal(requirementTextFingerprint(trace),APPROVED_BASELINE_SHA256);
 assert.equal(m.baseline.textFingerprint,APPROVED_BASELINE_SHA256);
 assert.equal(new Set(rows.map(r=>r[0])).size,587);
 assert.deepEqual(q.map(r=>r[1]).sort(),rows.map(r=>r[0]).sort());
 assert.equal(ledger.counts.canonical.total,587);
 assert.equal(ledger.counts.developmentCompletionVerified,ledger.verified.length);
 assert.equal(ledger.counts.operationalAcceptanceVerified,0);
 assert.equal(ledger.authorization.newCollection,false);
 for(const key of ['model','db','actualOperations','op57'])assert.equal(ledger.authorization[key],false);
});
test('five separately tracked US metrics; original 40 registry unmodified',()=>{
 assert.deepEqual(m.requirements.map(x=>x.id),['US-MON-01','US-MON-02','US-MON-03','US-MON-04','US-MON-05']);
 assert.deepEqual(m.requirements.map(x=>x.frequency),['daily','monthly','daily','monthly','weekly-to-semiweekly']);
 assert.deepEqual(m.requirements.map(x=>x.coreId),['I13','I01','I10','I25',null]);
 const registry=core.match(/export const CORE_INDICATORS=freezeRows\((\[[\s\S]+?\])\);/);
 assert.ok(registry);
 const coreRows=JSON.parse(registry[1]); assert.equal(coreRows.length,40);
 assert.equal(coreRows.find(x=>x.id==='I13').source,'FRED · BAMLH0A0HYM2');
 assert.equal(coreRows.find(x=>x.id==='I01').source,'FRED · M2SL');
 assert.equal(coreRows.find(x=>x.id==='I10').source,'FRED · VIXCLS');
 assert.equal(coreRows.find(x=>x.id==='I25').source,'FINRA');
 assert.equal(m.baseline.existingStrengthened,4); assert.equal(m.baseline.newExplicitScope,1);
 for(const r of m.requirements){
  assert.equal(r.country,'US'); assert.ok(r.source.url.startsWith('https://'));
  assert.equal(r.developmentComplete,false);assert.equal(r.operationalAccepted,false);
  assert.ok(['planned-not-verified','partial-evidence-only'].includes(r.status));
  if(r.status==='partial-evidence-only'){assert.ok(r.localScope);assert.ok(r.remaining);}
  for(const k of ['definition','publicationLag','rights','use','acceptance','approval'])assert.ok(r[k]);
  for(const id of r.baselineLinks)assert.ok(rows.some(row=>row[0]===id),id);
 }
 assert.equal(m.validation.registerCompleted,0);
});
test('as-of contract, source-specific institutional interpretation, hold and no morning report',()=>{
 for(const key of ['observationStart','observationEnd','publishedAt','publishedAtPrecision','sourceTimezone','collectedAt','verifiedAvailableAt','sourceProvider','seriesId','sourceUrl','evidenceRef','vintageId','isRevision','supersedesVintageId','rightsStatus'])assert.ok(m.pointInTime.requiredFields.includes(key));
 assert.match(m.pointInTime.historicalRule,/max\(publishedAt, verifiedAvailableAt\) <= decisionAt/);
 assert.match(m.pointInTime.operationalRule,/max\(publishedAt, verifiedAvailableAt, collectedAt\) <= decisionAt/);
 assert.equal(m.hold.A05,'hold');assert.equal(m.hold.A10,'hold');
 assert.equal(m.hold.A05toA15,'hold');assert.equal(m.hold.OP01to57,'hold');
 for(const k of ['actualCollection','recurringCollection','actualModelApplication','operationalChanges','morningReport'])assert.equal(m.hold[k],false);
 for(const k of ['actualPointInTimeResearchPerformed','implementationVerified'])assert.equal(m.validation[k],false);
 const ins=m.requirements[4].source.candidates;
 assert.deepEqual(ins.map(x=>x.frequency),['weekly-to-semiweekly']);
 assert.match(m.requirements[2].rights,/cboe-source-rights-review-20261215/);
 assert.match(plan,/매일 아침 보고 기능 추가 없음/);
 assert.ok(read('docs/phase2/integrated-development-plan-20261213.md').includes('us-five-monitoring-requirements-20261220.json'));
});

test('842 inventory evidence is metadata only, not actual numerical coverage or rights approval',()=>{
 const i=JSON.parse(read('docs/phase2/us-five-existing-inventory-842-20261220.json'));
 assert.equal(i.m2.countInScope,i.m2.files.reduce((n,x)=>n+x.inScopeSince2000,0));
 assert.equal(i.m2.recent3YearsDeclaredVintageCount,36);
 assert.equal(i.m2.rightsVerified,false);assert.equal(i.m2.firstAvailableVerified,false);assert.equal(i.m2.actualValuesRead,false);
 assert.equal(i.volatility.readActualValues,false);assert.equal(i.holds.newCollection,false);assert.equal(i.holds.recurringCollection,false);
 assert.equal(m.progress.completed,0);assert.equal(m.progress.operationalAccepted,0);
});

test('844 direct government descriptive audit only, current TFF cadence, prior rights limitations',()=>{
 const i=JSON.parse(read('docs/phase2/us-five-existing-inventory-844-20261220.json'));
 assert.equal(m.validation.actualDataResearchPerformed,true);assert.equal(m.progress.round,846);
 assert.equal(i.m2.directH6.rows,322);assert.equal(i.m2.directH6.recentRows,35);
 assert.equal(i.m2.actualValuesRead,false);assert.equal(i.finra.actualValuesRead,false);assert.equal(i.finra.byteIdentical,true);
 assert.deepEqual(i.tff.contracts.map(x=>[x.contractCode,x.rows,x.recentRows,x.postTransitionRows]),[['13874A',1070,155,0],['209742',1070,155,0]]);
 assert.equal(i.tff.schedule.transitionObservation,'2026-12-14');
 assert.equal(i.tff.schedule.firstSemiweeklyRelease,'2026-12-16');
 for(const x of [i.tff,i.m2.directH6])for(const k of ['rawValuesExported','actualCollection','recurringCollection','modelEligible','actualTimelineEligible','firstAvailableVerified','actualReleaseTimeVerified'])assert.equal(x[k],false);
 assert.equal(i.noActualPointInTimeResearch,true);assert.equal(m.progress.completed,0);
});

test('845 bounded one-time acquisition closed; original records/rights/holds preserved',()=>{
 const a=JSON.parse(read('docs/phase2/us-five-one-time-approval-845-20261220.json'));assert.equal(a.baseHead,'306b465b512aba9ffc52a96b0d7c93fa4c57e9ae');assert.equal(a.state,'consumed-closed-no-reuse');assert.equal(a.futureCollectionAuthorized,false);assert.deepEqual(a.scope.map(x=>x.actualNumericRows),[0,4,0,0,0]);assert.equal(new Set(a.scope[0].documentReleaseDates).size,36);assert.equal(a.scope[0].revisionNoticeDates.length,3);assert.deepEqual(a.scope[1].observationDates,['2026-12-14','2026-12-16']);assert.equal(a.scope[1].completeThreeYearPublicationEvidence,false);assert.equal(a.rawFinancialValuesInGitHub,false);assert.equal(a.actualPointInTimeResearch,false);assert.equal(m.validation.actualDataCollected,true);assert.equal(m.approvalHistory.futureCollectionRequiresNewApproval,true);assert.ok(a.scope.every(x=>x.modelEligible===false));assert.equal(a.developmentCompletionDelta,0);assert.equal(a.operationalAcceptance,0);
});

test('current queue matches verified development IDs and preserves the 854 P4 and P5 boundaries',()=>{
 const counts={};
 // Freeze the actual pre-2676 set. 05 and 09 moved at 2676, then 18 at 2687.
 const beforeDisplayReview='05 09 10 14-2 14-7 15 17 17-14 17-15 17-16 17-18 17-22 17-23 17-24 17-25 17-28 17-29 17-30 17-33 17-34 17-8 18 20-5 21-1 21-12 21-2 21-7 21-8 22-12 22-18 22-20 22-48 23-101 23-116 23-125 23-128 23-129 23-130 23-141 23-166 23-177 23-179 23-182 23-192 23-200 23-23 23-28 23-31 23-35 23-38 23-46 23-68 23-75 23-84 23-93 24 24-11 24-13 24-15 24-17 24-18 24-25 24-26 24-27 24-28 24-31 25-1 25-20 25-21 25-34 25-37 25-41 25-48 25-50 25-58 25-60 25-61 25-62 25-63 25-64 25-66 25-70 25-71 25-72 25-73 25-74 25-76 25-77 25-78 25-79 25-8 25-80 25-82 25-83 25-84 25-85 25-87 25-88 25-89 25-9 25-90 25-91 25-93 26 26-5 26-6 26-7 26-9 27-10 27-28 27-29 27-30'.split(' ');
 const moved=['05','09','18'];
 const localNotices=['25-61','25-63','25-82','25-83','25-84','25-85'];
 const stillHeld=q.filter(row=>row[4]==='P4-approval-dependent').map(row=>row[1]).sort();
 // Hansuk 2026-12-25 approved exact TEST revision archive and official SEP source; both verified on d62cf8a.
 for(const id of ['23-179','27-29']){const e=ledger.verified.find(e=>e.id===id);assert.equal(e?.previousRoute,'B');assert.equal(e?.ci?.runId,51683876143);assert.equal(e?.ci?.result,'success');assert.equal(e?.operationalAcceptance,'pending');assert.ok(q.some(row=>row[1]===id&&row[4]==='P0-verified'));}
 const sepRevision=ledger.verified.find(e=>e.id==='23-166');assert.equal(sepRevision?.previousRoute,'B');assert.equal(sepRevision?.ci?.runId,51689812709);assert.equal(sepRevision?.ci?.result,'success');assert.equal(sepRevision?.operationalAcceptance,'pending');assert.ok(q.some(row=>row[1]==='23-166'&&row[4]==='P0-verified'));
 assert.deepEqual([...stillHeld,'23-116','17-22','17-23','17-28','17-29','17-14','17-24','25-64','25-73','25-62','25-79','25-80','25-41','25-93','25-89','25-90','21-7','21-2','27-28','27-30',...localNotices,...moved,'23-75','23-200','23-192','23-68','27-10','22-12','24-17','23-38','23-179','27-29','23-166'].sort(),beforeDisplayReview);
 for(const [id,files] of [
  ['23-75',['src/analysis/notebook-event-sources.mjs','tests/market-inflection.browser.test.mjs','tests/phase2-event-notebook.test.mjs','docs/phase2/fomc-source-samples-20261215.json','docs/phase2/sep-policy-samples-20261215.json']],
  ['23-200',['src/analysis/sep-claim-archive.mjs','tests/phase2-institution-fed-panel.browser.test.mjs','tests/phase2-stored-sep-distribution.test.mjs','docs/phase2/sep-policy-samples-20261215.json']]
 ]){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'B');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2749차')&&r[6]===(id==='23-75'?'실제 영구 사건 ID 연결':'외부 분석별 실제 사후 결과 자동 연결')));
  for(const path of files)assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
 }
 for(const [id,prior,path] of [
  ['23-192','B','docs/phase2/research/monthly-replay-20261224.json'],
  ['23-68','B','docs/phase2/research/policy-research-numbers-20261224.json'],
  ['27-10','D','tests/phase2-institution-group-summary.browser.test.mjs']
 ]){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,prior);
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2761차')&&r[6]));
 }
 {
  const record=ledger.verified.find(e=>e.id==='22-12');
  assert.equal(record.previousRoute,'B');
  assert.equal(record.original,rows.find(r=>r[0]==='22-12')[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['my-portfolio.html','src/ui/phase2-position-export.mjs','long-risk-research.html','tests/phase2-portfolio-path-fees.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]==='22-12'&&r[4]==='P0-verified'&&r[5].includes('2789차')&&r[6]==='10번 화면에 실제 보유자산 read-only 연결 및 실제 권한'));
 }
 {
  const record=ledger.verified.find(e=>e.id==='24-17');
  assert.equal(record.previousRoute,'B');
  assert.equal(record.original,rows.find(r=>r[0]==='24-17')[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/phase2-statement-dates.mjs','src/ui/phase2-forecast-view-panel.mjs','tests/forecast-view.browser.test.mjs','scripts/replay-statement-dates.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]==='24-17'&&r[4]==='P0-verified'&&r[5].includes('2834차')&&r[6].includes('자동수집/DB')));
 }
 {
  const record=ledger.verified.find(e=>e.id==='24-16');
  assert.equal(record.previousRoute,'B');
  assert.equal(record.original,rows.find(r=>r[0]==='24-16')[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/ui/phase2-statement-dates.mjs','src/ui/phase2-forecast-view-panel.mjs','tests/forecast-view.browser.test.mjs','scripts/replay-event-paths.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]==='24-16'&&r[4]==='P0-verified'&&r[5].includes('2848차')&&r[6].includes('공통 그래프')));
 }
 {
  const record=ledger.verified.find(e=>e.id==='21-7');
  assert.equal(record.previousRoute,'D');
  assert.equal(record.original,rows.find(r=>r[0]==='21-7')[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/phase2-institution-collection.mjs','src/ui/important-missing-reports.mjs','src/ui/knowledge-center-page.mjs','src/ui/market-overview-page.mjs','tests/phase2-institution-collection-privacy.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]==='21-7'&&r[4]==='P0-verified'&&r[5].includes('2885차')&&r[6].includes('실제 사용자 알림')));
 }
 for(const id of ['21-2','27-28','27-30']){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,id==='27-30'?'B':'D');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/institution-watchlist.mjs','src/ui/institution-watchlist.mjs','tests/phase2-institution-collection.test.mjs','tests/phase2-institution-collection-privacy.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2900차')&&r[6].length));
 }
 for(const id of ['25-89','25-90']){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'B');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/shared-report-discussion-summary.mjs','src/ui/shared-meeting-followup-panel.mjs','tests/shared-report-demo.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2910차')&&r[6].length));
 }
 for(const id of ['25-41','25-93']){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'B');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/shared-report-discussion-summary.mjs','src/ui/shared-meeting-followup-panel.mjs','tests/shared-report-demo.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2920차')&&r[6].length));
 }
 for(const id of ['25-62','25-79','25-80']){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'D');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/demo-popup-receipts.mjs','src/ui/common-alert-review-panel.mjs','tests/common-alert-review.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2935차')&&r[6].length));
 }
 for(const id of ['25-64','25-73']){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'D');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['assets/common-alert-review.css','src/ui/common-alert-review-panel.mjs','tests/common-alert-review.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2946차')&&r[6].length));
 }
 for(const id of ['17-14','17-24']){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'D');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/knowledge-drafts.mjs','src/ui/knowledge-center-page.mjs','tests/knowledge-center.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2952차')&&r[6].length));
 }
 for(const id of ['17-28','17-29']){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'B');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/knowledge-drafts.mjs','src/ui/knowledge-center-page.mjs','tests/knowledge-center.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2966차')&&r[6].length));
 }
 for(const id of ['17-22','17-23']){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,id==='17-22'?'D':'B');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/knowledge-drafts.mjs','src/ui/knowledge-center-page.mjs','src/ui/phase2-inline-research.mjs','tests/phase2-mobile-research-readability.browser.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('3035차')&&r[6].length));
 }
 {
  const record=ledger.verified.find(e=>e.id==='23-116');
  assert.equal(record.previousRoute,'B');
  assert.equal(record.original,rows.find(r=>r[0]==='23-116')[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/ui/phase2-event-range-chart.mjs','src/analysis/phase2-display-range.mjs','tests/phase2-chart-coverage.test.mjs','tests/phase2-display-range.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
 }
 for(const id of localNotices){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'D');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.equal(record.operationalAcceptance,'pending');
  for(const path of ['src/analysis/phase2-alert-policy.mjs','src/ui/common-warning-summary.mjs','tests/common-alert-review.browser.test.mjs','tests/common-alert-review.test.mjs']){
   assert.ok(record.evidence.some(e=>e.path===path&&/^[a-f0-9]{40}$/.test(e.blob)));
  }
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes('2878차')&&r[6].includes('기기 동기화')));
 }
 for(const id of moved){
  const record=ledger.verified.find(e=>e.id===id);
  assert.equal(record.previousRoute,'B');
  const history=q.find(r=>r[1]===id)[5];
  assert.ok(history.includes(id==='09'?'852':'854'));
  assert.equal(record.operationalAcceptance,'pending');
  assert.equal(record.original,rows.find(r=>r[0]===id)[2]);
  assert.ok(record.evidence.some(e=>e.path==='tests/phase2-display-inventory.test.mjs'));
  assert.ok(q.some(r=>r[1]===id&&r[4]==='P0-verified'&&r[5].includes(id==='18'?'2687차':'2676차')));
 }
 for(const row of q)counts[row[4]]=(counts[row[4]]||0)+1;
 const verified=ledger.verified.map(x=>x.id).sort();
 assert.equal(verified.length,new Set(verified).size);
 assert.deepEqual(q.filter(x=>x[4]==='P0-verified').map(x=>x[1]).sort(),verified);
 assert.equal(verified.length,ledger.counts.developmentCompletionVerified);
 assert.ok(ledger.verified.every(x=>x.ci.result==='success'&&x.operationalAcceptance==='pending'));
 assert.deepEqual(counts,{
  'P0-verified':verified.length,'P4-approval-dependent':72,
  'P3-empirical-research':587-verified.length-72-(80-ledger.counts.verifiedFromUnconfirmed),
  'P5-preserve-collaboration':28,'P5-preserve-superseded':1,'P5-preserve-unconfirmed':51-ledger.counts.verifiedFromUnconfirmed
 });
 assert.equal(ledger.counts.operationalAcceptanceVerified,0);
});

test('846 current B decision preserves consumed 845 scope, no 13F or new acquisition',()=>{const d=m.institutionSourceDecision;assert.equal(d.choice,'B');assert.deepEqual(d.routeIds,['CFTC-TFF-ES','CFTC-TFF-NQ']);assert.deepEqual(d.contractCodes,['13874A','209742']);assert.equal(d.contractScope,'futures-only');assert.equal(d.participantCategory,'asset-manager-institutional');assert.equal(d.excluded13F,true);for(const k of ['newCollectionAuthorized','recurringCollectionAuthorized','actualDailyCashFlow'])assert.equal(d[k],false);assert.equal(d.previousApprovalState,'consumed-closed-no-reuse');assert.equal(m.progress.thisRoundActualCollection,false);assert.equal(m.validation.thisRoundActualCollection,false);assert.match(plan,/B안 확정/);});

test('851 local-only preservation and differential verification policy',()=>{const a=JSON.parse(read('docs/phase2/local-only-verification-policy-20261220.json'));assert.deepEqual(q.filter(x=>x[4]===a.p5.category).map(x=>x[1]).sort(),a.p5.moved.map(x=>x.id).sort());assert.ok(a.p5.mixedLocalOnly.every(id=>q.some(x=>x[1]===id&&!x[4].startsWith('P5')&&x[5].includes('P5'))));assert.ok(a.p5.p0ExistingLocalEvidence.every(id=>q.some(x=>x[1]===id&&x[4]==='P0-verified')));assert.deepEqual(a.completion,{baseline:150,delta:0,operational:0});assert.equal(a.p5.retainOriginalText,true);assert.equal(a.p5.retainExistingCode,true);assert.equal(a.p5.completionOrOperationalAcceptance,false);assert.equal(a.holds.A05toA15,true);assert.equal(a.holds.OP01to57,true);for(const [key,v] of Object.entries(a.holds))if(!['A05toA15','OP01to57'].includes(key))assert.equal(v,false);for(const key of ['batchEnd','reuseUnchangedPassingEvidence','reportBatchEndOnly','criteriaBeforeExecution','stopRepeatedZeroIncrease'])assert.equal(a.verification[key],true);});

test('854 zero-gain routing preserves P5 and finishes P2 naming review',()=>{assert.deepEqual(q.filter(x=>x[4]==='P2-functional-gap'),[]);assert.ok(q.some(x=>x[1]==='18'&&x[4]==='P0-verified'&&x[5].includes('854')&&x[5].includes('2687차')));for(const id of ["24","23-35","23-88","24-11","24-15","24-16","23-116","23-130","17-23"])assert.ok(q.some(x=>x[1]===id&&x[5].includes('852')&&
 (['24-16','17-23','23-116'].includes(id)?x[4]==='P0-verified'&&x[5].includes(id==='24-16'?'2848차':id==='23-116'?'3100차':'3035차'):['P3-empirical-research','P4-approval-dependent'].includes(x[4]))));for(const id of ['27-9','27-28'])assert.ok(q.some(x=>x[1]===id&&x[5].includes('표시 선호')));});
