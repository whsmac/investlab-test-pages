import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {reviewPlan,CHECKS} from '../tools/phase15-review-plan.mjs';
import {priorityBatch,priorityBatchMarkdown} from '../tools/phase15-priority-batch.mjs';
const read=f=>readFileSync(new URL('../docs/'+f,import.meta.url),'utf8');
const parse=f=>JSON.parse(read(f));
const plan=()=>reviewPlan(read('phase15-parity-progress-20261226.md'),{
 d08Evidence:parse('phase15-d08-evidence-20261228.json'),
 d08Comparison:parse('phase15-d08-comparison-20261228-b104.json'),
 d08Runtime:parse('phase15-d08-runtime-20261228-b105.json')});
test('B132 covers all 15 exact history gaps once in source batches, with real prior receipt metadata only',()=>{
 const p=priorityBatch(plan()),history=p.history;
 assert.equal(history.length,15);
 assert.equal(new Set(history.map(r=>r.id)).size,15);
 assert.equal(history.filter(r=>r.nativeLinks.length).length,13);
 assert.equal(history.filter(r=>r.offlineProof).length,14);
 assert.equal(history.find(r=>r.id==='vix').offlineProof.periodsAvailable,6);
 assert.equal(history.find(r=>r.id==='vix').offlineProof.webConnected,false);
 assert.equal(history.find(r=>r.id==='nasdaq100_growth_margin').existingReceipt.asOf,null);
 assert.equal(history.find(r=>r.id==='nasdaq100_growth_margin').existingReceipt.publishedOn,null);
 assert.equal(history.find(r=>r.id==='hbm_price').existingReceipt.asOf,'2026-10-02');
 assert.equal(history.find(r=>r.id==='hbm_price').existingReceipt.publishedOn,'2026-12-18');
 assert.ok(history.every(r=>!r.historyWebConnected&&r.preAssessment.includes('수용 불가')&&
  r.classification&&r.existingReceipt.sourceUrl&&r.sourceReview.needed&&!Object.hasOwn(r.existingReceipt,'value')));
 assert.deepEqual(p.sourceBatches.slice(0,-1).flatMap(g=>g.ids),history.map(r=>r.id));
 assert.equal(p.sourceBatches.at(-1).cellKeys.length,11);
});
test('B132 contract findings (B134 corrected source classification) separate reported summary, forecasts and structurally unpublished without manufactured prices',()=>{
 const p=priorityBatch(plan()),cells=p.contractCells;
 assert.equal(cells.length,12);assert.equal(cells.filter(c=>c.sourceUrl).length,11);
 assert.equal(cells.filter(c=>c.classification==='forecast-range').length,7);
 assert.equal(cells.filter(c=>c.publicationKind==='forecast').length,10);
 const q2=cells.find(c=>c.key==='dram@2026-Q2');
 assert.equal(q2.publicationKind,'reported-summary');assert.equal(q2.candidateDateKind,'보고서 수정일');
 const none=cells.find(c=>c.key==='dram@2027-Q2');
 assert.equal(none.sourceUrl,null);assert.equal(none.candidateDate,null);
 assert.ok(cells.every(c=>!c.exactRangeConnected&&!Object.hasOwn(c,'lower')&&!Object.hasOwn(c,'upper')&&!Object.hasOwn(c,'value')));
 assert.ok(cells.filter(c=>c.sourceUrl).every(c=>c.preAssessment.includes('수용 불가')));
});
test('B132 priority reuses overlapping numeric/date decisions without omitting formal criteria or ETF acceptance',()=>{
 const original=plan(),p=priorityBatch(original);
 assert.equal(p.matrix.length,354);assert.equal(new Set(p.matrix.map(c=>c.itemId+'@'+c.criterion)).size,354);
 assert.equal(p.summary.valueDateUnion,22);assert.equal(p.summary.preBlockedSlots,41);
 assert.equal(p.summary.formalAccepted,0);assert.equal(p.summary.formalReviewed,0);
 assert.ok(p.matrix.every(c=>c.formalResult===null&&c.evidenceRefs.length===0));
 for(const row of original.items)assert.deepEqual(p.matrix.filter(c=>c.itemId===row.id).map(c=>c.criterion),CHECKS.map(c=>c.id));
 assert.equal(p.matrix.filter(c=>c.criterion==='history_reference'&&c.blockers.length).length,17);
 assert.equal(p.matrix.filter(c=>c.criterion==='value_source'&&c.blockers.length).length,24);
 assert.ok(p.matrix.filter(c=>['interpretation','update'].includes(c.criterion)).every(c=>c.required.includes('원본 미제공')&&c.formalResult===null));
 assert.deepEqual([...new Set(p.matrix.slice(-24).map(c=>c.itemId))].sort(),['heatmap_dia','heatmap_qqq','heatmap_soxx','heatmap_spy']);
 assert.ok(original.items.every(x=>x.checks.every(c=>c.review==='실대조 미실시')));
});
test('B132 fails closed if an original criterion, item or designated history gap disappears',()=>{
 for(const mutate of [
  p=>p.items.pop(),p=>p.items[0].checks.pop(),p=>p.d08Residual.lanes.find(l=>l.id==='long-history-gap').ids[0]='sp500',
  p=>p.d08Residual.formalAcceptance=1,
  p=>p.items.find(x=>x.id==='vix').d08TrackerRecheck.history=null
 ]){const p=plan();mutate(p);assert.throws(()=>priorityBatch(p),/불일치/);}
});

test('compact end-of-batch report preserves disposition counts and explicit formal boundary',()=>{
 const md=priorityBatchMarkdown(priorityBatch(plan()));
 assert.match(md,/59 × 6 = 354칸/);assert.match(md,/현 근거 수용 불가 41칸/);
 assert.match(md,/정식 수용 0\/59/);assert.match(md,/미공표 1칸 별도/);
 assert.match(md,/Muse 읽기 전용/);assert.match(md,/--priority-json/);
 assert.equal(md.split('\n').filter(l=>/^-[ ]+[a-z0-9_]+ \/ [a-z_]+:/.test(l)).length,41);
});
test('current review worksheet carries B134/B135 independent evidence without reclassifying any of the 354 formal slots',()=>{
 const p=priorityBatch(plan()),s=p.summary.independentFollowup;
 assert.deepEqual(s,{privateFacts:17,contractFacts:13,indicatorFacts:4,contractCells:11,reportRanges:8,reportedRanges:1,forecastRanges:7,numericCells:9,directionCells:2,vixLocalViewerBuilt:true,vixActualLocalViewerVerified:false,contractExactRanges:0});
 assert.equal(p.contractCells.filter(c=>c.independentFollowup).length,11);
 assert.equal(p.contractCells.reduce((n,c)=>n+(c.independentFollowup?.recordCount||0),0),13);
 assert.equal(p.history.find(h=>h.id==='vix').independentFollowup.batch,'B135');
 assert.equal(p.history.find(h=>h.id==='sp500_forward_pe').independentFollowup.batch,'B134');
 assert.equal(p.matrix.find(c=>c.itemId==='dram_price'&&c.criterion==='value_source').independentFollowup.batch,'B134');
 assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);
 assert.ok(p.matrix.every(c=>c.formalResult===null&&c.evidenceRefs.length===0));
 assert.ok(p.contractCells.every(c=>!c.exactRangeConnected));
 assert.match(priorityBatchMarkdown(p),/반도체 참고 범위 8\/11/);
});
test('B140 actual source-table coverage and short individual report history evidence are separate from 354 formal coordinates',()=>{
 const p=priorityBatch(plan());
 assert.equal(p.summary.b140PublicEvidence.publicSourceTableCells,11);assert.equal(p.summary.b140PublicEvidence.reported,2);assert.equal(p.summary.b140PublicEvidence.estimatedOrForecast,9);
 assert.equal(p.contractCells.filter(c=>c.publicSourceTable).length,11);assert.equal(p.contractCells.filter(c=>c.exactRangeConnected).length,0);
 assert.equal(p.history.filter(h=>h.newIndividualReports).length,6);assert.equal(p.history.reduce((n,h)=>n+h.newIndividualReports,0),20);
 assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.summary.formalAccepted,0);
});
test('B141 eleven individually stored public facts increase short-history evidence only, not formal accepted or online historical counts',()=>{
 const p=priorityBatch(plan());assert.equal(p.summary.b141PublicEvidence.privateNewFacts,11);assert.equal(p.summary.b141PublicEvidence.combinedFacts,55);
 assert.equal(p.history.filter(h=>h.b141IndividualReports).length,4);assert.equal(p.history.reduce((n,h)=>n+h.b141IndividualReports,0),11);
 assert.equal(p.history.filter(h=>h.b141IndividualReports||h.newIndividualReports).length,10);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);
 assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.summary.formalAccepted,0);
 assert.match(priorityBatchMarkdown(p),/단기 개별 이력 10\/15/);
});
test('B142 all 15 priority ids have added public facts but only 13 have same-group multipoint references and none are formal long-history acceptances',()=>{
 const p=priorityBatch(plan());const s=p.summary.b142PublicEvidence;
 assert.equal(s.privateNewFacts,16);assert.equal(s.combinedFacts,71);assert.equal(s.additionalCoveredIds,5);
 assert.equal(s.combinedCoveredIds,15);assert.equal(s.combinedShortHistoryIds,13);
 assert.equal(p.history.reduce((n,h)=>n+h.b142IndividualReports,0),16);
 assert.equal(p.history.filter(h=>h.b142IndividualReports).length,5);
 assert.equal(p.history.filter(h=>h.newIndividualReports||h.b141IndividualReports||h.b142IndividualReports).length,15);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.formalAccepted,0);assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);
 assert.match(priorityBatchMarkdown(p),/다점 보조 이력 13\/15/);
});
test('B143 remaining two indicators gain multipoint alternative reference groups, preserving all formal criteria and gaps',()=>{
 const p=priorityBatch(plan());const s=p.summary.b143PublicEvidence;
 assert.equal(s.privateNewFacts,5);assert.equal(s.combinedFacts,76);assert.equal(s.combinedShortHistoryIds,15);
 assert.equal(p.history.reduce((n,h)=>n+h.b143IndividualReports,0),5);
 assert.deepEqual(p.history.filter(h=>h.b143IndividualReports).map(h=>h.id).sort(),['hbm_price','sox_forward_pe']);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.formalAccepted,0);assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);
 assert.match(priorityBatchMarkdown(p),/15\/15 다점 참고 이력/);
});

test('B146 actual personal-source file evidence does not promote online connection or any formal cell',()=>{
 const p=priorityBatch(plan()),s=p.summary.b146LocalSourceEvidence;
 assert.deepEqual(s,{newIds:4,totalOfflineIds:5,observations:3063,periodsAvailable:23,periodsTotal:24,actualUserBrowserVerified:0,historyWebConnected:0});
 const rows=p.history.filter(h=>h.offlineProof?.scope==='B146 offline personal-source-file check');
 assert.equal(rows.length,4);assert.equal(rows.reduce((n,h)=>n+h.offlineProof.count,0),3063);
 assert.equal(rows.reduce((n,h)=>n+h.offlineProof.periodsAvailable,0),23);
 assert.equal(rows.find(h=>h.id==='hy_spread').offlineProof.missingPeriod,'3y');
 assert.equal(rows.find(h=>h.id==='nasdaq').offlineProof.crosscheck.matched,245);
 assert.ok(rows.every(h=>h.offlineProof.actualLocalDomChecked&&!h.offlineProof.actualUserBrowserVerified&&!h.historyWebConnected));
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);
 assert.ok(p.matrix.every(c=>c.formalResult===null&&c.evidenceRefs.length===0));
 assert.match(priorityBatchMarkdown(p),/오프라인 확인 5\/15/);
});

test('B147 ETF alternative receipt and sampled comparisons do not assert source equality or formal acceptance',()=>{
 const p=priorityBatch(plan()),s=p.summary.b147LocalAlternativeEvidence;
 assert.deepEqual(s,{newAlternativeIds:1,totalOfflineOrAlternativeIds:6,observations:758,periodsAvailable:5,periodsTotal:6,sampleMatched:15,fullSeriesEqual:false,actualUserBrowserVerified:0,historyWebConnected:0});
 const h=p.history.find(x=>x.id==='btc_etf');assert.equal(h.offlineProof.sample.aggregateMismatch,true);assert.equal(h.offlineProof.missingPeriod,'3y');
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('B148 FSR P/E monthly exact report evidence cannot become daily or formal online history',()=>{
 const p=priorityBatch(plan()),s=p.summary.b148MonthlyReportEvidence;
 assert.deepEqual(s,{newIds:1,totalOfflineOrAlternativeIds:7,observations:442,periodsAvailable:4,periodsTotal:4,actualUserBrowserVerified:0,historyWebConnected:0});
 const h=p.history.find(x=>x.id==='sp500_forward_pe');assert.deepEqual(h.offlineProof.unsupportedPeriods,['1d','1w']);assert.equal(h.offlineProof.receipt.dataClose,'2026-10-28');
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('B149 short offers and target-year facts remain supplemental, not long history or formal acceptance',()=>{
 const p=priorityBatch(plan()),s=p.summary.b149SupplementEvidence;
 assert.deepEqual(s,{newSupplementIds:2,totalSourceOrSupplementIds:9,priorLongOrAlternativeHistoryIds:7,fileFacts:36,gpuOfferDates:17,factsetTargetYears:12,actualUserBrowserVerified:0,historyWebConnected:0});
 const gpu=p.history.find(x=>x.id==='gpu_price'),sp=p.history.find(x=>x.id==='sp500_growth_margin');
 assert.equal(gpu.offlineProof.graphOnly,true);assert.equal(sp.offlineProof.targetYearChartOnly,true);
 assert.ok([gpu,sp].every(x=>!x.offlineProof.longHistoryComplete&&!x.historyWebConnected));
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});


test('B150 exact read-only SOX source audit stays out of observations, offline proof and acceptance',()=>{
 const p=priorityBatch(plan()),h=p.history.find(x=>x.id==='sox_forward_pe'),r=h.readOnlyResearch;
 assert.equal(r.httpStatus,200);assert.equal(r.bytes,292092);assert.equal(r.weekly.count,1237);assert.equal(r.weekly.cleanStatsCount,814);assert.equal(r.daily.count,98);
 assert.equal(r.weekly.last,r.daily.first);assert.notEqual(r.weekly.method,r.daily.method);
 assert.equal(r.daily.weekendDates,2);
 assert.equal(r.dataPersisted,false);assert.equal(r.productUseLicensed,false);assert.equal(r.webConnected,false);
 assert.ok(!Object.hasOwn(r.weekly,'value')&&!Object.hasOwn(r.daily,'value'));
 assert.equal(h.offlineProof,null);assert.equal(h.historyWebConnected,false);
 assert.ok(h.nativeLinks.some(l=>l.url==='https://historyofmarket.com/semi/semi-fwdpe/'));
 assert.equal(p.history.filter(x=>x.offlineProof).length,14);
 assert.equal(p.history.filter(x=>x.readOnlyResearch).length,1);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.preBlockedSlots,41);
 assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
 assert.match(priorityBatchMarkdown(p),/원천 링크만, 수치 저장\/내부 그래프\/수용 아님/);
});


test('B151 stale archive and short NQ close sample are separate from live and acceptance',()=>{
 const p=priorityBatch(plan()),a=p.history.find(x=>x.id==='cnn_fear_greed').offlineProof,b=p.history.find(x=>x.id==='nasdaq100_futures').offlineProof;
 assert.deepEqual(p.summary.b151SourceEvidence,{newLongAlternativeIds:1,newSupplementIds:1,totalOfflineOrAlternativeIds:8,totalSourceOrSupplementIds:11,sentimentArchiveRows:1296,frontMonthCloseFacts:15,actualUserBrowserVerified:0,historyWebConnected:0});
 assert.equal(a.receipt.last,'2026-08-14');assert.equal(a.olderEdition,true);assert.equal(a.currentValueVerified,false);assert.equal(a.periodsAvailable,6);assert.equal(b.receipt.csvDownloaded,false);assert.equal(b.periodsAvailable,0);assert.equal(b.graphOnly,true);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});


test('B152 newer secondary edition is isolated from prior historical file, latest unsettled row and formal checks',()=>{
 const p=priorityBatch(plan()),r=p.history.find(x=>x.id==='cnn_fear_greed').separateRecentEdition;
 assert.equal(r.receipt.count,752);assert.equal(r.receipt.historyCount,751);assert.equal(r.receipt.partialDay,'2026-12-28');
 assert.equal(r.comparison.shared,657);assert.equal(r.comparison.matched,610);assert.equal(r.comparison.different,47);assert.equal(r.comparison.merged,false);
 assert.equal(r.currentCloseVerified,false);assert.equal(r.historyPeriodsAvailable,5);assert.equal(r.chartPeriodsAvailable,6);
 assert.equal(p.history.filter(x=>x.offlineProof).length,14);assert.equal(p.summary.historyWebMissing,15);
 assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('B153 69-quarter present-member backcast is separate from official NDX and CY2027 acceptance',()=>{
 const p=priorityBatch(plan()),h=p.history.find(x=>x.id==='nasdaq100_growth_margin'),r=h.offlineProof;
 assert.deepEqual(p.summary.b153MemberHistory,{newLongAlternativeIds:1,totalOfflineOrAlternativeIds:9,totalSourceOrSupplementIds:12,quarters:69,values:138,actualUserBrowserVerified:0,historyWebConnected:0});
 assert.equal(r.receipt.first,'2009-Q3');assert.equal(r.receipt.last,'2026-Q3');assert.equal(r.receipt.coveredCompanies,90);
 assert.equal(r.currentMembershipBackcast,true);assert.equal(r.forecastEquivalent,false);assert.equal(r.officialIndexEquivalent,false);assert.deepEqual(r.unsupportedPeriods,['1d','1w','1m']);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('B154 HBM range supplement does not connect official contract or currency-combined history',()=>{
 const p=priorityBatch(plan()),h=p.history.find(x=>x.id==='hbm_price'),r=h.offlineProof;
 assert.deepEqual(p.summary.b154HbmRanges,{newSupplementIds:1,totalOfflineOrAlternativeIds:9,totalSourceOrSupplementIds:13,pressRanges:2,actualUserBrowserVerified:0,historyWebConnected:0});
 assert.equal(r.count,2);assert.equal(r.mixedCurrency,true);assert.equal(r.exactContractEquivalent,false);assert.equal(r.periodsAvailable,0);assert.equal(r.longHistoryComplete,false);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('B155 Muse new monthly CTA / separate HBM model reference do not replace prior evidence or formal checks',()=>{
 const p=priorityBatch(plan()),cta=p.history.find(x=>x.id==='algo_buying'),hbm=p.history.find(x=>x.id==='hbm_price'),ndx=p.history.find(x=>x.id==='nasdaq100_growth_margin');
 assert.deepEqual(p.summary.b155MusePublicReference,{newSupplementIds:1,totalOfflineOrAlternativeIds:9,totalSourceOrSupplementIds:14,ctaMonthlyReports:3,hbmModelEstimates:2,priorReceiptRowsResaved:0,actualUserBrowserVerified:0,historyWebConnected:0});
 assert.equal(cta.b142IndividualReports,6);assert.equal(cta.offlineProof.horizon,'1m');assert.equal(cta.offlineProof.actualFlowEquivalent,false);
 assert.equal(hbm.b142IndividualReports,2);assert.equal(hbm.b143IndividualReports,3);assert.equal(hbm.offlineProof.count,2);assert.equal(hbm.museFollowup.modelOnly,true);assert.equal(hbm.museFollowup.paidHistoryAccessed,false);
 assert.equal(ndx.b142IndividualReports,4);assert.equal(ndx.museFollowup.forecastMarginConfirmed,false);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('B156 NQ annual ratio-adjusted summary is a separate alternative, not full daily rows or formal acceptance',()=>{
 const p=priorityBatch(plan()),h=p.history.find(x=>x.id==='nasdaq100_futures'),b=h.annualAlternative;
 assert.deepEqual(p.summary.b156NqAnnual,{newAnnualAlternativeIds:1,totalOfflineOrAlternativeIds:10,totalSourceOrSupplementIds:14,annualRows:19,rawDailyRows:0,actualUserBrowserVerified:0,historyWebConnected:0});
 assert.equal(h.offlineProof.count,15);assert.equal(b.count,19);assert.equal(b.rawSettlementEquivalent,false);assert.equal(b.annualGraphOnly,true);assert.equal(b.actualDailyRows,0);assert.equal(b.receipt.advertisedDailyBars,4787);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('B157 public report supplement completes 15/15 evidence coverage without formal history or duplicate NQ observation',()=>{
 const p=priorityBatch(plan()),sox=p.history.find(x=>x.id==='sox_forward_pe'),nq=p.history.find(x=>x.id==='nasdaq100_futures');
 assert.deepEqual(p.summary.b157PublicReports,{newSupplementIds:1,totalOfflineOrAlternativeIds:10,totalSourceOrSupplementIds:15,reportPoints:8,periodAverages:1,sourceDisagreements:1,nqLatestRowsRead:1,nqNewUniqueDates:0,actualUserBrowserVerified:0,historyWebConnected:0});
 assert.equal(sox.readOnlyResearch.dataPersisted,false);assert.equal(sox.reportReference.count,9);assert.equal(sox.reportReference.exactDayScatterOnly,true);assert.equal(sox.reportReference.longHistoryComplete,false);assert.equal(sox.offlineProof,null);
 assert.equal(nq.offlineProof.count,15);assert.equal(nq.annualAlternative.count,19);assert.equal(nq.latestPublicAudit.newUniqueDates,0);assert.equal(nq.latestPublicAudit.cmeHttpStatus,503);assert.equal(nq.latestPublicAudit.officialSettlementVerified,false);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(c=>c.formalResult===null));assert.equal(p.summary.formalAccepted,0);
});


test('B158 presentation refinement does not promote contract source or acceptance disposition',()=>{
 const p=priorityBatch(plan()),s=p.summary.b158ContractDisplay;
 assert.deepEqual(s,{publicTableCells:11,reportPlotsIndependent:true,referenceProvenance:true,midpointDerived:true,sameDateUrlConflictHeld:true,officialBandUnchanged:true,syntheticDomChecked:true,actualUserBrowserVerified:0,formalContractTableConnected:0});
 assert.equal(p.summary.b157PublicReports.totalSourceOrSupplementIds,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.historyWebMissing,15);
 assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.summary.formalAccepted,0);assert.ok(p.matrix.every(c=>c.formalResult===null));
});


test('B159 file readiness describes scratch audit, not Hansuk device verification or acceptance',()=>{
 const p=priorityBatch(plan()),r=p.summary.b159LocalFiles;
 assert.equal(r.expectedFiles,19);assert.equal(r.librarySaved,12);assert.equal(r.priorTemporary,5);assert.equal(r.existingUserFiles,2);
 assert.deepEqual(r.workspaceAudit,{checkedOn:'2026-12-29',exactSavedFiles:12,missingInScratch:7,scope:'development-scratch-only'});
 assert.equal(r.actualUserBrowserVerified,0);assert.equal(r.formalAccepted,0);assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);assert.ok(p.matrix.every(c=>c.formalResult===null));
});

test('B162 native-source comparison preparation is separate from official history, tracker data and acceptance',()=>{
 const p=priorityBatch(plan()),b=p.summary.b162LocalHistory;
 assert.deepEqual(b,{readerIds:8,sourceVariants:11,numericEligibleVariants:10,vixMetadataOnly:true,actualScratchFiles:5,actualLocalVariants:5,actualTrackerRows:0,actualTrackerCompared:0,formalAccepted:0,merged:false,actualUserBrowserVerified:0});
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.ok(p.matrix.every(x=>x.formalResult===null));assert.equal(p.summary.formalAccepted,0);
});

test('B166 post-quarter direction and local report preparation never promote contract range or formal acceptance',()=>{
 const p=priorityBatch(plan()),post=p.contractCells.filter(c=>c.postquarterEvidence);
 assert.deepEqual(post.map(c=>c.key),['dram@2026-Q1','dram@2026-Q3']);assert.equal(post[0].postquarterEvidence.kind,'reported-direction');assert.equal(post[0].postquarterEvidence.lower,null);assert.equal(post[0].postquarterEvidence.upper,null);
 assert.equal(post[0].classification,'forecast-one-sided');assert.equal(post[1].classification,'forecast-range');assert.ok(post.every(x=>x.exactRangeConnected===false&&x.postquarterEvidence.lower===null&&x.postquarterEvidence.upper===null));
 assert.equal(p.summary.b166ReportCompare.numericEligibleRows,5);assert.equal(p.summary.b166ReportCompare.withheldRows,10);assert.equal(p.summary.b166ReportCompare.actualTrackerCompared,0);
 assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.historyWebMissing,15);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.matrix.length,354);assert.equal(p.summary.formalAccepted,0);
});
test('B185 live-source file inspection does not overwrite the B125 user-held VIX evidence or formal acceptance',()=>{
 const p=priorityBatch(plan()),v=p.summary.b185VixSourceAudit,g=p.summary.b185GiwPending;
 assert.equal(v.matchingCloses,9345);assert.equal(v.commonThrough,'2026-12-24');assert.equal(v.additionalMatchingDatesVsB125,12);assert.equal(v.rawRetained,false);
 assert.equal(p.history.find(h=>h.id==='vix').offlineProof.commonThrough,'2026-12-08');
 assert.equal(g.pendingDate,'2026-12-28');assert.equal(g.newValidRows,0);assert.equal(g.matchingOverlapRows,1518);assert.equal(g.rawRetained,false);
 assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.summary.formalAccepted,0);
});
test('B186 read-only source snapshot and alternate NDX revenue reference preserve evidence and all 354 formal slots',()=>{
 const p=priorityBatch(plan()),b=p.summary.b186BtcSource,n=p.summary.b186NdxRevenueReference;
 assert.equal(b.exactReceiptUnchanged,true);assert.equal(b.pendingDate,'2026-12-28');assert.equal(b.newRows,0);
 assert.equal(n.revenueForecastVisible,true);assert.equal(n.netMarginForecastVisible,false);assert.equal(n.rawNumericFactsSaved,0);
 assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.summary.formalAccepted,0);
});
test('B187 four earlier source editions add comparison coordinates but never replace formal contract ranges',()=>{
 const p=priorityBatch(plan()),b=p.summary.b187MemoryPrior;
 assert.equal(b.newRanges,4);assert.equal(b.eligibleRows,103);assert.equal(b.manifestFiles,38);assert.equal(b.exactTrackerRangesAdded,0);assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);assert.equal(p.summary.formalAccepted,0);
});

test('B188 new provider receipt does not expand verified history or formal acceptance',()=>{
 const p=priorityBatch(plan()),b=p.summary.b188SourceRefresh;
 assert.equal(b.sentimentComparison.different,1);assert.equal(b.sentimentReceipt.finalCloseConfirmed,false);assert.equal(b.giwNewValidRows,0);
 assert.equal(b.manifestFiles,39);assert.equal(b.librarySaved,30);assert.equal(b.actualTrackerCompared,0);assert.equal(p.summary.preBlockedSlots,41);
 assert.equal(p.summary.historyWebMissing,15);assert.equal(p.matrix.length,354);assert.equal(p.summary.formalAccepted,0);
});

test('B189 existing public edition context does not alter coordinates, stored receipts or acceptance',()=>{
 const p=priorityBatch(plan()),b=p.summary.b189ContractEditionReview;
 assert.equal(b.coordinates,11);assert.equal(b.newNumericFacts,0);assert.equal(b.newExactTrackerRanges,0);
 assert.equal(b.actualTrackerCompared,0);assert.equal(b.formalAccepted,0);
 assert.equal(p.matrix.length,354);assert.equal(p.summary.preBlockedSlots,41);
 assert.equal(p.summary.formalAccepted,0);assert.equal(p.summary.contractsMissing,11);assert.equal(p.summary.historyWebMissing,15);
});

test('B194 source recovery remains separate from all 354 actual acceptance coordinates',()=>{
 const p=priorityBatch(plan());
 assert.equal(p.b194LocalFileRecheck.reacquired,6);assert.equal(p.b194LocalFileRecheck.opened,37);
 assert.equal(p.b194LocalFileRecheck.affected,17);
 assert.ok(p.history.every(r=>r.b194LocalRecheck&&!r.b194LocalRecheck.mainGraphConnected&&!r.b194LocalRecheck.actualNewBrowserVerified));
 assert.equal(p.matrix.filter(r=>r.b194IndependentSourceNote).length,45);
 assert.ok(p.matrix.every(r=>r.formalResult===null));assert.equal(p.summary.formalAccepted,0);
});
