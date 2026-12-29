import {B194_FILE_RECHECK,B194_HISTORY_DISPOSITION} from './phase15-b194-source-recheck.mjs';
import {AP_CLOSE_RECEIPT,AP_CLOSE_BASIS} from '../src/market/phase15-ap-close-local-report.mjs';
import {MEMORY_PRIOR_RECEIPT,MEMORY_PRIOR_COMPARE_SPECS} from '../src/market/phase15-memory-prior-local-report.mjs';
import {CTA_ADDITIONAL_RECEIPT,CTA_ADDITIONAL_SOURCES,CTA_ADDITIONAL_COMPARE_SPECS} from '../src/market/phase15-cta-additional-local-report.mjs';
import {CITI_MEMORY_RECEIPT,CITI_MEMORY_BASIS,CITI_MEMORY_COORDS} from '../src/market/phase15-citi-memory-local-report.mjs';
import {GPU_POET_MONTHLY_RECEIPT,GPU_POET_MONTHLY_COORDS} from '../src/market/phase15-gpu-poet-monthly-local-report.mjs';
import {B181_REPORT_COMPARE_SPECS} from '../src/market/phase15-local-report-existing-editions.mjs';
import {FACTSET_GROWTH_PRIOR_RECEIPT,FACTSET_GROWTH_PRIOR_COMPARE_SPECS} from '../src/market/phase15-factset-growth-prior-local-report.mjs';
import {CTA_MONTHLY_PRIOR_RECEIPT} from '../src/market/phase15-cta-monthly-local-report.mjs';
import {CTA_PRIOR_COMPARE_SPECS,CTA_MONTHLY_PRIOR_COMPARE_SPECS} from '../src/market/phase15-local-report-compare.mjs';
import {FACTSET_QUARTERLY_RECEIPT,FACTSET_QUARTERLY_SOURCES} from '../src/market/phase15-factset-quarterly-local-report.mjs';
import {FARSIDE_B174,FARSIDE_B186} from '../src/market/phase15-btc-farside-audit.mjs';
import {B177_REPORT_COMPARE_SPECS} from '../src/market/phase15-local-edition-compare.mjs';
import {MEMORY_RECEIPT,MEMORY_NEW_COORDS,MEMORY_Q3_DIRECTION} from '../src/market/phase15-memory-same-product-local-report.mjs';
import {DJIA_RECEIPT} from '../src/market/phase15-djia-local-history.mjs';
import {GIW_RECEIPTS,GIW_B195_RECEIPTS,GIW_COMP_TRADER_AUDIT} from '../src/market/phase15-giw-local-history.mjs';
import {NQ_YAHOO_SOURCE} from '../src/market/phase15-nq-yahoo-local-history.mjs';
import {SOX_PE_REPORT_RECEIPT,SOX_PE_REPORT_SOURCES,NQ_LATEST_PUBLIC_AUDIT} from '../src/market/phase15-sox-public-pe-reference.mjs';
import {NQ_ANNUAL_RECEIPT,NQ_ANNUAL_URL,NQ_ANNUAL_METHOD} from '../src/market/phase15-nq-annual-local-history.mjs';
import {MUSE_PUBLIC_RECEIPT,MUSE_PUBLIC_SOURCES} from '../src/market/phase15-muse-public-reference.mjs';
import {HBM_VENDOR_RECEIPT,HBM_VENDOR_COORDS} from '../src/market/phase15-hbm-vendor-per-gb-local-report.mjs';
import {CCIR_B176} from '../src/market/phase15-gpu-public-reports.mjs';
import {HBM_RANGE_RECEIPT,HBM_RANGE_SOURCES} from '../src/market/phase15-hbm-range-local-report.mjs';
import {NDX_MEMBER_RECEIPT,NDX_MEMBER_URL} from '../src/market/phase15-ndx-member-local-history.mjs';
import {NQ_SENTIMENT_SOURCES,FEARGREEDFLOW_SOURCE,FEARGREEDFLOW_COMPARE,FEARGREEDFLOW_POSTCLOSE,FEARGREEDFLOW_POSTCLOSE_COMPARE} from '../src/market/phase15-nq-sentiment-local-history.mjs';
import {SOX_PE_READONLY_AUDIT} from '../src/market/phase15-sox-pe-source-audit.mjs';
import {GPU_OFFER_RECEIPT,GPU_OFFER_URL} from '../src/market/phase15-gpu-offer-local-history.mjs';
import {FACTSET_ANNUAL_RECEIPT,FACTSET_ANNUAL_URL} from '../src/market/phase15-factset-annual-local-report.mjs';
import {contractFollowup,indicatorFollowup,independentFollowupSummary} from './phase15-independent-followup.mjs';
// B132: server-independent prioritization from immutable prior evidence.
// No data fetching, new values, access grants, or formal acceptance decisions.
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {TRACKER_FACT_RECEIPTS} from '../src/market/phase15-tracker-fact-receipts.mjs';
import {NATIVE_HISTORY_LINKS} from '../src/market/phase15-native-history-links.mjs';
import {FRED_LOCAL_SOURCES} from '../src/market/phase15-fred-local-history.mjs';
import {BTC_ETF_HISTORY_RECEIPT,BTC_ETF_HISTORY_SAMPLE,BTC_ETF_HISTORY_DOC} from '../src/market/phase15-btc-etf-local-history.mjs';
import {FED_PE_REPORT_RECEIPT,FED_PE_REPORT_URL} from '../src/market/phase15-fed-pe-local-history.mjs';
import {NASDAQ_CROSSCHECK} from '../src/market/phase15-nasdaq-local-history.mjs';
import {VIX_OFFLINE_FILE_CHECK,VIX_B185_SOURCE_AUDIT} from '../src/market/phase15-vix-policy.mjs';
import {contractTable} from '../src/market/phase15-contracts.mjs';
import {PUBLIC_TABLE_EDITIONS} from '../src/market/phase15-contract-public-editions.mjs';
import {DAILY_REPORT_RECEIPTS} from '../src/market/phase15-daily-report-facts.mjs';
import {contractCellSource,contractPostquarterSource,CONTRACT_SOURCE_TERMS} from '../src/market/phase15-contract-source-candidates.mjs';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';

// B140 actual independent readback, not a formal tracker/source-rights verdict.
const b140=DAILY_REPORT_RECEIPTS.find(r=>r.key==='phase15_daily_report_facts_20261228_de02c9c035b77559');
if(b140?.count!==27||PUBLIC_TABLE_EDITIONS.length!==11)throw Error('B140 receipt/source-table coordinates');
const b140Counts={dow:4,nasdaq:4,vix:4,sox:2,cnn_fear_greed:4,btc_etf:2};
const b140Summary=Object.freeze({receiptKey:b140.key,privateNewFacts:27,combinedFacts:44,newContractFacts:7,individualIndicatorFacts:20,publicSourceTableCells:11,reported:2,estimatedOrForecast:9,shortHistoryIds:6,formalContractTableConnected:0});
const b141=DAILY_REPORT_RECEIPTS.find(r=>r.key==='phase15_daily_report_facts_20261228_11475eac6063ab9d');
if(b141?.count!==11)throw Error('B141 receipt/evidence coordinates');
const b141Counts={sp500_forward_pe:2,sp500_growth_margin:5,nasdaq100_futures:2,hy_spread:2};
const b141Summary=Object.freeze({receiptKey:b141.key,privateNewFacts:11,combinedFacts:55,additionalShortHistoryIds:4,combinedShortHistoryIds:10,formalHistoryWebConnected:0});
const b142=DAILY_REPORT_RECEIPTS.find(r=>r.key==='phase15_daily_report_facts_20261228_f2ced684bf486925');
if(b142?.count!==16)throw Error('B142 receipt/evidence coordinates');
const b142Counts={sox_forward_pe:1,algo_buying:6,nasdaq100_growth_margin:4,gpu_price:3,hbm_price:2};
const b142Summary=Object.freeze({receiptKey:b142.key,privateNewFacts:16,combinedFacts:71,additionalCoveredIds:5,combinedCoveredIds:15,additionalShortHistoryIds:3,combinedShortHistoryIds:13,formalHistoryWebConnected:0});
const b143=DAILY_REPORT_RECEIPTS.find(r=>r.key==='phase15_daily_report_facts_20261228_d0d4fa5fd200d994');
if(b143?.count!==5)throw Error('B143 receipt/evidence coordinates');
const b143Counts={sox_forward_pe:2,hbm_price:3};
const b143Summary=Object.freeze({receiptKey:b143.key,privateNewFacts:5,combinedFacts:76,additionalShortHistoryIds:2,combinedShortHistoryIds:15,formalHistoryWebConnected:0});
// B146: actual source bytes read, parsed and rendered in an offline test DOM.
const b146Offline=Object.freeze(Object.fromEntries(Object.entries(FRED_LOCAL_SOURCES).map(([id,source])=>[id,Object.freeze({
 scope:'B146 offline personal-source-file check',source:source.url,receipt:source.receipt,
 count:source.receipt.count,first:source.receipt.first,last:source.receipt.last,
 periodsAvailable:id==='hy_spread'?5:6,missingPeriod:id==='hy_spread'?'3y':null,
 crosscheck:id==='nasdaq'?NASDAQ_CROSSCHECK:null,
 webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false
})])));
const b146Summary=Object.freeze({newIds:4,totalOfflineIds:5,observations:3063,periodsAvailable:23,periodsTotal:24,actualUserBrowserVerified:0,historyWebConnected:0});
const b147Offline=Object.freeze({scope:'B147 offline alternative-source-file check',source:BTC_ETF_HISTORY_DOC,receipt:BTC_ETF_HISTORY_RECEIPT,count:758,first:BTC_ETF_HISTORY_RECEIPT.first,last:BTC_ETF_HISTORY_RECEIPT.last,periodsAvailable:5,missingPeriod:'3y',coverage:'관측행 합계만 · 전체 기간 완전성 미판정',sample:BTC_ETF_HISTORY_SAMPLE,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b147Summary=Object.freeze({newAlternativeIds:1,totalOfflineOrAlternativeIds:6,observations:758,periodsAvailable:5,periodsTotal:6,sampleMatched:15,fullSeriesEqual:false,actualUserBrowserVerified:0,historyWebConnected:0});
const b148Offline=Object.freeze({scope:'B148 offline report-source-file check',source:FED_PE_REPORT_URL,receipt:FED_PE_REPORT_RECEIPT,count:442,first:FED_PE_REPORT_RECEIPT.first,last:FED_PE_REPORT_RECEIPT.last,periodsAvailable:4,unsupportedPeriods:['1d','1w'],cadence:'monthly',webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b148Summary=Object.freeze({newIds:1,totalOfflineOrAlternativeIds:7,observations:442,periodsAvailable:4,periodsTotal:4,actualUserBrowserVerified:0,historyWebConnected:0});
const b149Offline=Object.freeze({gpu_price:Object.freeze({scope:'B149 short alternative offer-source check',source:GPU_OFFER_URL,receipt:GPU_OFFER_RECEIPT,count:22,dates:17,first:GPU_OFFER_RECEIPT.first,last:GPU_OFFER_RECEIPT.last,periodsAvailable:0,graphOnly:true,longHistoryComplete:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false}),sp500_growth_margin:Object.freeze({scope:'B149 reported annual target-year report check',source:FACTSET_ANNUAL_URL,receipt:FACTSET_ANNUAL_RECEIPT,count:14,years:12,periodsAvailable:0,targetYearChartOnly:true,longHistoryComplete:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false})});
const b149Summary=Object.freeze({newSupplementIds:2,totalSourceOrSupplementIds:9,priorLongOrAlternativeHistoryIds:7,fileFacts:36,gpuOfferDates:17,factsetTargetYears:12,actualUserBrowserVerified:0,historyWebConnected:0});
const b151Offline=Object.freeze({cnn_fear_greed:Object.freeze({scope:'B151 stale secondary source archive',source:NQ_SENTIMENT_SOURCES.cnn_fear_greed.url,receipt:NQ_SENTIMENT_SOURCES.cnn_fear_greed.receipt,count:1296,periodsAvailable:6,olderEdition:true,currentValueVerified:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false}),nasdaq100_futures:Object.freeze({scope:'B151 public front-month close sample',source:NQ_SENTIMENT_SOURCES.nasdaq100_futures.page,receipt:NQ_SENTIMENT_SOURCES.nasdaq100_futures.receipt,count:15,periodsAvailable:0,graphOnly:true,longHistoryComplete:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false})});
const b151Summary=Object.freeze({newLongAlternativeIds:1,newSupplementIds:1,totalOfflineOrAlternativeIds:8,totalSourceOrSupplementIds:11,sentimentArchiveRows:1296,frontMonthCloseFacts:15,actualUserBrowserVerified:0,historyWebConnected:0});
const b152Research=Object.freeze({source:FEARGREEDFLOW_SOURCE.url,receipt:FEARGREEDFLOW_SOURCE.receipt,comparison:FEARGREEDFLOW_COMPARE,historyPeriodsAvailable:5,chartPeriodsAvailable:6,currentCloseVerified:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b153Offline=Object.freeze({scope:'B153 offline reported-derived member-backcast reference',source:NDX_MEMBER_URL,receipt:NDX_MEMBER_RECEIPT,count:69,values:138,periodsAvailable:3,unsupportedPeriods:['1d','1w','1m'],cadence:'quarterly',currentMembershipBackcast:true,forecastEquivalent:false,officialIndexEquivalent:false,currentValueVerified:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b153Summary=Object.freeze({newLongAlternativeIds:1,totalOfflineOrAlternativeIds:9,totalSourceOrSupplementIds:12,quarters:69,values:138,actualUserBrowserVerified:0,historyWebConnected:0});
const b154Offline=Object.freeze({scope:'B154 offline original-currency HBM press range reference',sources:HBM_RANGE_SOURCES,receipt:HBM_RANGE_RECEIPT,count:2,periodsAvailable:0,reportOnly:true,mixedCurrency:true,exactContractEquivalent:false,longHistoryComplete:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b154Summary=Object.freeze({newSupplementIds:1,totalOfflineOrAlternativeIds:9,totalSourceOrSupplementIds:13,pressRanges:2,actualUserBrowserVerified:0,historyWebConnected:0});
const b155Offline=Object.freeze({scope:'B155 offline public monthly conditional CTA report reference',sources:MUSE_PUBLIC_SOURCES.algo_buying,receipt:MUSE_PUBLIC_RECEIPT,count:3,horizon:'1m',periodsAvailable:0,memoExactDateVerified:false,actualFlowEquivalent:false,reportOnly:true,longHistoryComplete:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b155Hbm=Object.freeze({scope:'B155 offline public HBM model estimates separate from B154 ranges',sources:MUSE_PUBLIC_SOURCES.hbm_price,receipt:MUSE_PUBLIC_RECEIPT,count:2,modelOnly:true,unit:'USD/GB',bases:['revenue-implied','contract-per-stack'],paidHistoryAccessed:false,exactContractEquivalent:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b155Summary=Object.freeze({newSupplementIds:1,totalOfflineOrAlternativeIds:9,totalSourceOrSupplementIds:14,ctaMonthlyReports:3,hbmModelEstimates:2,priorReceiptRowsResaved:0,actualUserBrowserVerified:0,historyWebConnected:0});
const b156Nq=Object.freeze({scope:'B156 offline public NQ annual ratio-adjusted close summary',source:NQ_ANNUAL_URL,method:NQ_ANNUAL_METHOD,receipt:NQ_ANNUAL_RECEIPT,count:19,cadence:'annual',periodsAvailable:0,annualGraphOnly:true,actualDailyRows:0,completeYears:18,partialYear:2026,rawSettlementEquivalent:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b156Summary=Object.freeze({newAnnualAlternativeIds:1,totalOfflineOrAlternativeIds:10,totalSourceOrSupplementIds:14,annualRows:19,rawDailyRows:0,actualUserBrowserVerified:0,historyWebConnected:0});
const b157Sox=Object.freeze({scope:'B157 offline individual public SOX consensus reports',sources:SOX_PE_REPORT_SOURCES,receipt:SOX_PE_REPORT_RECEIPT,count:9,points:8,averages:1,sourceDisagreement:true,periodsAvailable:0,exactDayScatterOnly:true,longHistoryComplete:false,webConnected:false,actualLocalDomChecked:true,actualUserBrowserVerified:false});
const b157Summary=Object.freeze({newSupplementIds:1,totalOfflineOrAlternativeIds:10,totalSourceOrSupplementIds:15,reportPoints:8,periodAverages:1,sourceDisagreements:1,nqLatestRowsRead:1,nqNewUniqueDates:0,actualUserBrowserVerified:0,historyWebConnected:0});
const b158ContractDisplay=Object.freeze({publicTableCells:11,reportPlotsIndependent:true,referenceProvenance:true,midpointDerived:true,sameDateUrlConflictHeld:true,officialBandUnchanged:true,syntheticDomChecked:true,actualUserBrowserVerified:0,formalContractTableConnected:0});
const b159LocalFiles=Object.freeze({expectedFiles:19,librarySaved:12,priorTemporary:5,existingUserFiles:2,workspaceAudit:Object.freeze({checkedOn:'2026-12-29',exactSavedFiles:12,missingInScratch:7,scope:'development-scratch-only'}),actualUserBrowserVerified:0,formalAccepted:0});
const b160Nq=Object.freeze({source:NQ_YAHOO_SOURCE,actualDailyRows:2010,periodGraphs:6,returnPeriods:0,rawRetained:false,webConnected:false,actualUserBrowserVerified:0,expectedFiles:20,priorTemporary:6,formalAccepted:0});
const b161LocalBatch=Object.freeze({manifestFiles:20,readerGroups:17,actualScratchFiles:12,actualExactReceipts:12,actualOpenedFiles:11,actualOpenedGroups:11,alternateNotMerged:1,unavailableInScratch:8,actualUserBrowserVerified:0,formalAccepted:0,network:false});
const b162LocalHistory=Object.freeze({readerIds:8,sourceVariants:11,numericEligibleVariants:10,vixMetadataOnly:true,actualScratchFiles:5,actualLocalVariants:5,actualTrackerRows:0,actualTrackerCompared:0,formalAccepted:0,merged:false,actualUserBrowserVerified:0});
const b163HbmSku=Object.freeze({displayEntries:2,distinctDisplayedLevels:1,confirmedNewObservations:0,dailyStatusChecks:2,actualPublicPages:3,manifestFiles:21,readerGroups:18,librarySaved:13,actualUserBrowserVerified:0,formalAccepted:0,webConnected:false,formalContractTableConnected:0});
const b166ReportCompare=Object.freeze({localReportGroups:3,sourceRows:15,numericEligibleRows:5,withheldRows:10,contractSameProductDirectionReports:1,exactContractRangesAdded:0,actualTrackerCompared:0,formalAccepted:0});
const b165CtaPrior=Object.freeze({publicReportEditions:3,scenarios:9,explicitShockEditions:1,unknownShockEditions:2,originalMemoDatesVerified:0,actualTradingValues:0,manifestFiles:23,readerGroups:20,librarySaved:15,formalAccepted:0});
const b164SsdPostquarter=Object.freeze({publicPages:3,approximateReports:2,directionReports:1,sameProductQuarterReferences:1,otherProductQuarterReferences:2,formalContractTableConnected:0,manifestFiles:22,readerGroups:19,librarySaved:14,nasdaqPriorYearUnavailable:3,optionalNewEditionPaths:5,actualUserBrowserVerified:0,formalAccepted:0});
const fields=['presence','value_source','history_reference','interpretation','update','storage'];
const labels={
 dow:'개별 종가 보도',nasdaq:'개별 종가 보도',sox:'개별 종가 보도',
 nasdaq100_futures:'B151 근월물 표본 · B156 연도별 집계 · B157 최신 일봉 1행 기존 일치 · B160 Yahoo 2차 일별 2,010행 · 공식 정산/롤 미확정',
 hy_spread:'개별 OAS 사실 · B146 원천 CSV 개인 장치 이력 별도',
 vix:'개별 종가 보도 · 기존 오프라인 이력 별도',
 cnn_fear_greed:'개별 주식 심리지수 보도',
 btc_etf:'개별 현물 ETF 순유입 집계 보도 · B147 CoinBoss 대안 원자료 이력 · B174 Farside 전체 공통일 대조',
 algo_buying:'B142·B165 1주 / B155·B178 1개월 조건부 GS 전망 보도 · B178 동일 보도판 비교 준비 · 실제 매수 아님',
 sp500_forward_pe:'독립 NTM 대체 추정 · B148 연준 FSR 월별 보고 원판 별도',
 sox_forward_pe:'B157 예상이익 배수 공개 보고 8점·평균 1개 · 판본 차이 분리, 원표 미확정',
 sp500_growth_margin:'CY2027 전망 일부 · B149 연간 실적/전망 · B175 분기 보고19·혼합1/후기 판본 및 B179 CY2027 이전 이익·매출 전망19 · 공식 트래커 동일 판본 아님',
 nasdaq100_growth_margin:'CY2027 전망 일부 · 기준일 미확인 / B153 현재 구성 공시 분기 실적 별도',
 hbm_price:'HBM 개별 보도 환산 및 B154 원통화 범위 · 정확한 동일 계약가 아님',
 gpu_price:'B182 GPU Poet 월별 12개월 호가 보고(11 종료·1 부분) · 기존 다른 매물 호가·실제 체결 집계 분리'
};
// One shared research pass for common source/processing. No request to
// extract restricted histories; report an exact existing useable edition or stop.
const group=(id,ids,task)=>({id,ids,task});
const groups=[
 group('price-index',['dow','nasdaq','sox'],'B146 DJIA/COMP/SOX 실제 원천 개인 파일 6/6기간 검증 재사용. 최신 장치 판본·실제 최종 화면 확인. ETF·NDX 대체 금지.'),
 group('futures',['nasdaq100_futures'],'NQ=F 기존 제공판/계약월/롤/정산 정의; 등가 연속물 임의 생성 금지.'),
 group('risk-history',['vix','hy_spread'],'FRED/원 제공자 직접조회 및 기존 보관판만 확인; VIX B125 보유판 및 B185 공개 파일 6기간 근거 재사용, B146 HY 5/6기간 실제 CSV 근거 재사용(3년 시작값 부족); ICE HY OAS·VIX의 별도 이용조건 유지.'),
 group('sentiment',['cnn_fear_greed'],'CNN 주식시장 지수의 실제 공식 이력/판본 확인; 가상자산 심리 대체 금지.'),
 group('fund-flow',['btc_etf'],'B147 CoinBoss 공개 API 758행 재사용 · B174 B186 기존 CoinBoss 응답 SHA 동일, 12/28 Farside 공란 · Farside 전체 공통 758일: 표시 합계 706일 일치(공란 16 포함)·52일 차이; 동일 집계 범위·판본 대조. AUM/NAV 변화 대체 금지.'),
 group('forecast',['algo_buying','sp500_forward_pe','sox_forward_pe','sp500_growth_margin','nasdaq100_growth_margin'],'B148 연준 FSR 선행 P/E 442월 원판 재사용; 제공자별 전망 연도/시나리오/NTM·FY1·TTM 및 작성일과 발표일 구분; 실제 실적/매수와 혼용 금지.'),
 group('memory-and-gpu',['hbm_price','gpu_price'],'보도 추정의 동일 세대/용량/SKU·호가/실제 계약 정의; 업체 실적·다른 규격·보간 대체 금지.')
];
const byKey=(rows,field)=>new Map(rows.map(r=>[r[field],r]));
const exact=(a,b)=>a.length===b.length&&new Set(a).size===a.length&&a.every(x=>b.includes(x));
const fail=()=>{throw Error('B132 우선 검증 좌표 또는 근거 불일치');};
const noAccept='현 근거로 수용 불가 · 정식 실대조 전';
const requirements={
 presence:'실제 최종판 항목/탭/레이아웃 읽기·조작 및 트래커 대응 확인',
 value_source:'동일 정의·단위·기준일/기간·판본·출처·실측/추정/대체 구분을 실환경에서 대조; 미확보 수치 생성 금지',
 history_reference:'실제 이력/지원 기간/그래프/참조선·구간 및 관측점·결측 대조; 없는 원표나 차트는 자동 통과 금지',
 interpretation:'원본 미제공인 경우에도 InvestLab 독립 해석의 출처·근거·불확실성 확인',
 update:'원본 미제공인 경우에도 InvestLab 독립 실제 공표·수집·실패·이전 정상 증거 확인',
 storage:'기존 단일 수집·보존판의 실제 본인 조회/이력 복원, 공용/개인/RLS 및 타계정 차단 확인; 실제 수집/복원과 화면 표기 구별'
};
const isForecast=k=>k?.kind?.startsWith('forecast')||k?.kind==='later-quarters-direction';

export function priorityBatch(plan){
 const official=[...INDICATORS.filter(x=>x.tracker),...SECTIONS].map(x=>x.id);
 if(plan?.total!==59||plan.criteria!==6||plan.comparisonFields!==354||plan.d08Residual?.formalAcceptance!==0||
  !exact(plan.items.map(x=>x.id),official)||plan.items.some(x=>!exact(x.checks.map(c=>c.id),fields)))fail();
 const lane=id=>plan.d08Residual.lanes.find(x=>x.id===id);
 const h=lane('long-history-gap'),n=lane('display-basis'),d=lane('date-basis');
 if(!h||!n||!d||h.ids.length!==15||n.ids.length!==16||d.ids.length!==16||
  !exact(groups.flatMap(g=>g.ids),h.ids)||!exact(Object.keys(labels),h.ids)||!exact(Object.keys(B194_HISTORY_DISPOSITION),h.ids))fail();
 const items=byKey(plan.items,'id'),receipts=[...CURATED_REPORT_RECEIPTS,...TRACKER_FACT_RECEIPTS];
 const history=groups.flatMap(g=>g.ids.map(id=>{
  const row=items.get(id),matches=receipts.filter(r=>r.id===id);
  if(matches.length!==1||matches[0].count!==1||!row.sourceReview||!row.d08TrackerRecheck?.history)fail();
  const receipt=matches[0];
  return {id,label:row.label,batch:g.id,classification:labels[id],
   // These are existing receipt metadata, not the current observation or a new download.
   existingReceipt:{sourceUrl:receipt.url,asOf:receipt.first,publishedOn:receipt.publishedOn??null},
   priorEvidence:'B108 / B109 / B112 / B121'+(id==='vix'?' / B125 / B185':b146Offline[id]?' / B146':id==='btc_etf'?' / B147 / B174 / B186':id==='sp500_forward_pe'?' / B148':b149Offline[id]?(id==='sp500_growth_margin'?' / B149 / B175':' / B149'):id==='sox_forward_pe'?' / B150 / B157':b151Offline[id]?(id==='cnn_fear_greed'?' / B151 / B152 / B188':' / B151 / B156 / B157 / B160'):id==='nasdaq100_growth_margin'?' / B153':id==='hbm_price'?' / B154 / B155':id==='algo_buying'?' / B155 / B165 / B166':''),
   nativeLinks:(NATIVE_HISTORY_LINKS[id]||[]).map(x=>({url:x.url,detail:x.detail})),
   sourceReview:{candidate:row.sourceReview.candidate,definition:row.sourceReview.definition,
    rights:row.sourceReview.rights,needed:row.sourceReview.needed,links:row.sourceReview.links,checkedOn:row.sourceReview.checkedOn},
   ctaAdditionalReports:id==='algo_buying'?{receipt:CTA_ADDITIONAL_RECEIPT,sources:CTA_ADDITIONAL_SOURCES,forecastFacts:7,comparisonConditions:3,withheld:4,actualTrading:false,actualUserBrowserVerified:false}:null,
   hbmVendorReports:id==='hbm_price'?{receipt:HBM_VENDOR_RECEIPT,coordinates:HBM_VENDOR_COORDS,reportFacts:4,exactContractEquivalent:false,actualUserBrowserVerified:false}:null,
   ccirMonthlyAudit:id==='gpu_price'?CCIR_B176:null,
   gpuPoetMonthly:id==='gpu_price'?{receipt:GPU_POET_MONTHLY_RECEIPT,source:GPU_POET_MONTHLY_COORDS[0].url,monthlyReports:12,endedMonths:11,partialMonths:1,actualDailyRows:0,exactTracker:false,actualUserBrowserVerified:false}:null,
   factsetQuarterly:id==='sp500_growth_margin'?{receipt:FACTSET_QUARTERLY_RECEIPT,sources:FACTSET_QUARTERLY_SOURCES,periodsAvailable:3,existingB149Reuse:1,actualUserBrowserVerified:false}:null,
   farsideFullAudit:id==='btc_etf'?FARSIDE_B174:null,
   offlineProof:id==='vix'?{...VIX_OFFLINE_FILE_CHECK}:b146Offline[id]||(id==='btc_etf'?b147Offline:id==='sp500_forward_pe'?b148Offline:b149Offline[id]||b151Offline[id]||(id==='nasdaq100_growth_margin'?b153Offline:id==='hbm_price'?b154Offline:id==='algo_buying'?b155Offline:null)),
   djiaOfficialHistory:id==='dow'?{receipt:DJIA_RECEIPT,threeYearOverlap:753,matching:753,actualLocalDomChecked:true,webConnected:false,actualUserBrowserVerified:false}:null,
   giwOfficialHistory:GIW_RECEIPTS[id]?{receipt:GIW_RECEIPTS[id],previouslyVerifiedDates:id==='nasdaq'?GIW_COMP_TRADER_AUDIT:null,actualLocalDomChecked:true,webConnected:false,actualUserBrowserVerified:false}:null,
   readOnlyResearch:id==='sox_forward_pe'?SOX_PE_READONLY_AUDIT:null,
   separateRecentEdition:id==='cnn_fear_greed'?b152Research:null,
   separatePostcloseEdition:id==='cnn_fear_greed'?{receipt:FEARGREEDFLOW_POSTCLOSE.receipt,comparison:FEARGREEDFLOW_POSTCLOSE_COMPARE,currentCloseVerified:false,actualUserBrowserVerified:false}:null,
   annualAlternative:id==='nasdaq100_futures'?b156Nq:null,
   reportReference:id==='sox_forward_pe'?b157Sox:null,
   latestPublicAudit:id==='nasdaq100_futures'?NQ_LATEST_PUBLIC_AUDIT:null,
   dailySecondaryArchive:id==='nasdaq100_futures'?b160Nq:null,
   museFollowup:id==='hbm_price'?b155Hbm:id==='algo_buying'?b155Offline:id==='nasdaq100_growth_margin'?{sources:MUSE_PUBLIC_SOURCES.nasdaq100_growth_margin,forecastMarginConfirmed:false,priorReportRowsResaved:0,actualUserBrowserVerified:false,disposition:'ChartRow 실제 실적/계산과 CY2027 전망 분리; B142/B153 재사용'}:null,
   b194LocalRecheck:B194_HISTORY_DISPOSITION[id],b195GiwSource:GIW_B195_RECEIPTS[id]?{receipt:GIW_B195_RECEIPTS[id],commonRaw:759,newRows:1,apCloseMatchAtTwoDecimals:id==='nasdaq'?true:null,actualUserBrowserVerified:false,historyWebConnected:false}:null,independentFollowup:indicatorFollowup(id),newIndividualReports:b140Counts[id]||0,b141IndividualReports:b141Counts[id]||0,b142IndividualReports:b142Counts[id]||0,b143IndividualReports:b143Counts[id]||0,
   trackerObservation:row.d08TrackerRecheck.history.note,
   historyWebConnected:false,preAssessment:noAccept,required:'정확한 동일 정의 원자료/판본·기간과 최신 실제 화면 검증; 해당 자료 없으면 수용하지 않음.'};
 }));
 const contractCells=contractTable([]).flatMap(row=>row.cells).map(cell=>{
  const candidate=contractCellSource(cell),excluded=cell.series==='dram'&&cell.quarter==='2027-Q2';
  if(!!candidate===excluded)fail();
  return {key:cell.series+'@'+cell.quarter,label:cell.label,quarter:cell.quarter,
   classification:excluded?'설계상 미공표 · 실제 재확인 필요':candidate.kind,
   publicationKind:excluded?null:isForecast(candidate)?'forecast':'reported-summary',
   // Dates of candidate publications are not observations. No numeric values are returned.
   candidateDate:candidate?.date??null,candidateDateKind:candidate?.dateKind??null,sourceUrl:candidate?.url??null,
   note:candidate?.note??'미공표 구조를 확인하되 354개 기준에서 제외하지 않음.',postquarterEvidence:contractPostquarterSource(cell),
   sourceTerms:CONTRACT_SOURCE_TERMS,exactRangeConnected:false,independentFollowup:contractFollowup(cell.series+'@'+cell.quarter),publicSourceTable:PUBLIC_TABLE_EDITIONS.find(e=>e.series===cell.series&&e.quarter===cell.quarter)||null,
   alternativeCitiForecast:cell.quarter.startsWith('2027-')?{provider:'Citi',reportedOn:CITI_MEMORY_BASIS.reportedOn,product:cell.series==='dram'?'dram':'nand',quarter:cell.quarter,unit:CITI_MEMORY_BASIS.unit,source:CITI_MEMORY_BASIS.source,corroboration:CITI_MEMORY_BASIS.corroboration,originalMemoDate:null,exactTracker:false,sourceUrlSubstitution:false}:null,
   preAssessment:excluded?'미공표 표기 검증 대기':noAccept};
 });
 if(contractCells.length!==12||contractCells.filter(c=>c.sourceUrl).length!==11)fail();
 const contracts=['contracts_table','contracts_band'];
 const numeric=byKey(n.itemActions,'id'),dates=byKey(d.itemActions,'id'),hist=byKey(history,'id');
 if(numeric.size!==16||dates.size!==16)fail();
 const etf=new Set(['heatmap_spy','heatmap_qqq','heatmap_dia','heatmap_soxx']);
 const order=[...history.map(x=>x.id),...contracts,...n.ids,...d.ids,...official.filter(id=>!etf.has(id)),...etf];
 const ids=[...new Set(order)];
 if(!exact(ids,official))fail();
 // All original cells remain; source disposition does NOT count as a formal verdict.
 // A missing candidate must not hold unrelated checks hostage; each cell stays independent.
 const matrix=ids.flatMap(id=>fields.map(criterion=>{
  const blockers=[];
  if(criterion==='history_reference'&&hist.has(id))blockers.push('정확한 온라인 장기 이력 미연결 (B109/B112'+(id==='vix'?'; B125 보유 CSV 확인, B135 장치 그래프 개발/실사용 미검증, B185 12/24까지 공개 CSV 대조':'')+')');
  if(['value_source','history_reference'].includes(criterion)&&contracts.includes(id))blockers.push('계약 원표 11칸 미확보; B140 공개 원천 발표표 11칸 확인 (보고 2·E/F 9), 동일 트래커 원표/실제 화면은 별도');
  if(criterion==='value_source'&&numeric.has(id))blockers.push(numeric.get(id).next);
  if(criterion==='value_source'&&dates.has(id))blockers.push(dates.get(id).next);
  const item=items.get(id),prev=item.d08Observed?.checks?.[criterion],tracker=item.d08TrackerRecheck,runtime=item.d08Runtime;
  // Reuse later partial evidence alongside the original B101 coordinate: not a completed check.
  const laterEvidence=criterion==='value_source'?{numeric:tracker?.numeric??null,date:tracker?.date??null}:
   criterion==='history_reference'?tracker?.history??null:
   criterion==='interpretation'?runtime?.interpretation??null:
   criterion==='update'?runtime?.update??null:null;
  return {itemId:id,criterion,preAssessment:blockers.length?noAccept:'정식 실대조 대기',blockers,
   previousEvidence:prev?.code&&prev.code!=='not-checked'?{code:prev.code,note:prev.note}:null,
   laterEvidence,b195IndependentSourceNote:GIW_B195_RECEIPTS[id]&&['value_source','history_reference','storage'].includes(criterion)?{receipt:GIW_B195_RECEIPTS[id],commonRaw:759,newRows:1,actualUserBrowserVerified:false,formalResult:null}:null,b194IndependentSourceNote:hist.has(id)&&['value_source','history_reference','storage'].includes(criterion)?B194_HISTORY_DISPOSITION[id]:null,independentFollowup:['value_source','history_reference','update','storage'].includes(criterion)?(contracts.includes(id)?{batch:'B134',status:'개별 보도 13건/11칸, 참고 범위 8칸 · 정식 원표 0/11 · 본인 실제 화면 미확인'}:indicatorFollowup(id)):null,required:requirements[criterion],formalResult:null,evidenceRefs:[]};
 }));
 if(matrix.length!==354)fail();
 return {format:'INVESTLAB_PHASE15_PRIORITY_BATCH_V1',scope:'B195까지 독립 개발·실제 저장 근거 및 기존 실환경 증거 재사용 · 새로운 실제 환경 판정 아님',b194LocalFileRecheck:B194_FILE_RECHECK,b195LocalFileRecheck:{expected:42,selected:41,opened:39,paths:37,affected:17,missing:'SPDJI_DJIA_Performance_Graph.xls',additionalConfirmed:2,actualUserBrowserVerified:false,formalAccepted:0},
  policy:{quality:'59개 × 6기준 유지; N/A 제외 금지; 모든 기준 실제 검증 후에만 수용',
   etaStrategy:'같은 원천/처리 배치 한번, 끝에 한번 기록; 기존 증거 재사용, 미해결만 재조회',
   deferred:'ETF 구성종목 추가 연결/비중 비교 등 세부 확장 후순위; ETF 자체 4개 수용 검증은 유지'},
  history,contractCells,
  sourceBatches:[...groups.map(g=>({...g,assignee:'Muse 분담 가능 (읽기 전용)',deliverable:'정확 시리즈/판본·기간·관측 및 발표일·원천 URL·실측/전망/대체 구분·이용범위 또는 미확보 사유; 원시 수치 복제 불필요'})),
   {id:'contracts',ids:contracts,cellKeys:contractCells.filter(c=>c.sourceUrl).map(c=>c.key),task:'TrendForce/DRAMeXchange 동일 분기·품목·원판 11칸 묶음 대조; 실측, 발표 전망, 방향 및 미공표 구별',assignee:'Muse 분담 가능 (읽기 전용)',deliverable:'B127/B134 개별 보도 판본·참고 범위 재사용; 정확한 트래커 누적 기록/분기 원판과 정의/품목/관측·보고/추정 판본의 차이만 확인'}],
  runtimePasses:[
   {id:'preflight',task:'Hansuk 실제 검증 시 최종 개발 SHA·비배포 실행 URL·기준일·기기/세션 고정; 기존 개인 자료는 읽기 전용. B194 39개 로컬 실제 파일 (기존 ZIP 33개 + 재입수 6개) 37개/35경로·17/17 영향 참고 확인; S&P XLS 403, DJIA FRED 대안 별도; 42개 파일/38개 경로 일괄 선택(최대 50개, 파일당 4MB·전체 24MB); 지표별 열린 참고·미선택·미확인 판본 구분, 장기 그래프 충족이나 원천 대조로 인정하지 않음, B188 장 마감 이후 CNN 판본 우선·이전 B152/B151 별도·마감 미확인 마지막 행 제외; 새 FRED 4개와 연준 HTML·DJIA XLS는 명시 선택 시 구조 확인(나스닥 새 CSV는 검증 TXT 필수), 원천 미대조; B195 GIW 12/28 정식 원천 판본 각 760일·구판 759일 일치, 신규 SHA 판본 별도 일괄 경로 활성화; B180 다른 GIW 새 COMP/SOX XLSX는 구판 SHA 확인 후 공통 원시 종가·날짜 20거래일 이상 일치 시 별도 참고(신규 원천·거래일 미대조; B185 최신 전부 0인 행은 미확정으로 제외); B186 VIX 공통 종료 이후 한쪽 관측은 별도 확인; 실제 기기 확인 후 사용'},
   {id:'source-history',task:'15 장기 그래프 + 계약 11 범위/밴드; B140 공개 발표표와 B143 포함 개별 보도판·B135/B146 실제 장치 파일 원천·기간 확인 근거 우선 재사용; B171 COMP/SOX 공식 EOD 원본 각 759거래일(정밀도 별도) · B162 개인 장기 자료와 B166 개인 CTA 보도판의 별도 대조 결과도 확인; B181 Q1·B166 Q3 서버 DRAM 사후 보고는 방향 문맥만, 범위 없음; B170 서버 DDR5 4분기 공개표(보고 2/추정 1/전망 1)는 혼합 서버 DRAM과 구분; 숫자·단위·기간·판본, 원표 미확보는 수용 불가'},
   {id:'value-date',task:'16 수치/정의/전망 + 16 기준일 중복 좌표 통합 후 동일 원천/기준 비교'},
   {id:'all-items',task:'59개 전 항목, 6기준 전부 검증; ETF 4개도 포함, 해석과 갱신 독립, 계정 분리 및 복원·기기 확인'},
   {id:'acceptance',task:'각 셀 개별 증거 연결 및 Hansuk 판단. 불일치/미확보와 미검증은 불합격 또는 보류로 명시, 자동 수용 없음'}],
  summary:{items:59,criteria:6,slots:354,b191SourceAndPreflight:{giwFilesRead:2,giwMatchingOverlapRows:1518,giwPendingDate:'2026-12-28',giwNewValidRows:0,vixFilesRead:2,vixMatchingCloses:9345,vixLastCommon:'2026-12-24',vixNewValidRows:0,selectedFiles:31,openedFiles:29,openedGroups:29,missingFiles:9,alternateNotOpened:2,manifestFiles:40,readerGroups:36,selectionLimit:48,referenceIndicators:17,withOpenedReference:15,withoutOpenedReference:['vix','sp500_forward_pe'],rawRetained:false,actualTrackerCompared:0,formalAccepted:0},b190ApClose:{receipt:AP_CLOSE_RECEIPT,basis:AP_CLOSE_BASIS,reportedCloses:2,newOfficialEodRows:0,sourceRows:121,eligibleRows:105,withheldRows:16,groups:16,manifestFiles:40,readerGroups:36,librarySaved:31,actualTrackerCompared:0,formalAccepted:0},b189ContractEditionReview:{coordinates:11,reusesStoredFacts:true,sameBasisRangeDifferences:true,laterNonRangeSeparated:true,conflictingEditionHeld:true,newExactTrackerRanges:0,newNumericFacts:0,actualTrackerCompared:0,formalAccepted:0},b188SourceRefresh:{sentimentReceipt:FEARGREEDFLOW_POSTCLOSE.receipt,sentimentComparison:FEARGREEDFLOW_POSTCLOSE_COMPARE,giwFilesRead:2,giwMatchingOverlapRows:1518,giwPendingDate:'2026-12-28',giwNewValidRows:0,giwRawRetained:false,manifestFiles:39,readerGroups:35,librarySaved:30,actualTrackerCompared:0,formalAccepted:0},b187MemoryPrior:{receipt:MEMORY_PRIOR_RECEIPT,newRanges:4,sourceEditions:2,existingLaterRanges:2,additionalCoordinates:MEMORY_PRIOR_COMPARE_SPECS.length,sourceRows:119,eligibleRows:103,withheldRows:16,groups:15,manifestFiles:38,readerGroups:35,librarySaved:29,exactTrackerRangesAdded:0,actualTrackerCompared:0,formalAccepted:0},b186BtcSource:FARSIDE_B186,b186NdxRevenueReference:{publicPage:"https://chartinmotion.com/markets/nasdaq-100-pe/",terms:"https://chartinmotion.com/legal/terms/",definition:"CY2027 versus CY2026 · 제공자 자체 전망",referenceOnly:true,revenueForecastVisible:true,netMarginForecastVisible:false,rawNumericFactsSaved:0,formalAccepted:0},b185GiwPending:{publicFilesRead:2,matchingOverlapRows:1518,pendingDates:2,pendingDate:"2026-12-28",lastValidDate:"2026-12-24",newValidRows:0,traderUnchanged:true,rawRetained:false,formalAccepted:0},b185VixSourceAudit:VIX_B185_SOURCE_AUDIT,b140PublicEvidence:b140Summary,b141PublicEvidence:b141Summary,b142PublicEvidence:b142Summary,b143PublicEvidence:b143Summary,b146LocalSourceEvidence:b146Summary,b147LocalAlternativeEvidence:b147Summary,b148MonthlyReportEvidence:b148Summary,b149SupplementEvidence:b149Summary,b150ReadOnlyResearch:SOX_PE_READONLY_AUDIT,b151SourceEvidence:b151Summary,b152RecentEdition:b152Research,b153MemberHistory:b153Summary,b154HbmRanges:b154Summary,b155MusePublicReference:b155Summary,b156NqAnnual:b156Summary,b157PublicReports:b157Summary,b158ContractDisplay,b159LocalFiles,b160NqDaily:b160Nq,b161LocalBatch,b162LocalHistory,b163HbmSku,b164SsdPostquarter,b165CtaPrior,b166ReportCompare,b170Ddr5Public:{publicTables:1,reportedRanges:2,estimateRanges:1,forecastRanges:1,trackerExactRangesAdded:0,manifestFiles:26,readerGroups:23,librarySaved:18,formalAccepted:0},b171GiwOfficial:{officialFiles:2,sourceRows:1518,compTraderRoundedMatches:245,compEarlierDirectRows:512,actualUserBrowserVerified:0,manifestFiles:28,readerGroups:25,librarySaved:20,formalAccepted:0},b172DjiaOfficial:{officialFilesRead:2,fiveYearRows:1255,threeYearRows:753,overlapMatched:753,periodsAvailable:6,actualUserBrowserVerified:0,manifestFiles:29,readerGroups:26,librarySaved:20,formalAccepted:0},b173MemorySameProduct:{newRangeFacts:4,reported:2,estimated:2,reusedPrivateCoordinates:7,expectedReferenceCoordinates:11,exactTrackerRangesAdded:0,receipt:MEMORY_RECEIPT,coordinates:MEMORY_NEW_COORDS,manifestFiles:30,readerGroups:27,librarySaved:21,formalAccepted:0},b174FarsideAudit:FARSIDE_B174,b175FactSetQuarterly:{receipt:FACTSET_QUARTERLY_RECEIPT,periodsAvailable:3,newPartialAlternativeIds:1,totalOfflineOrAlternativeIds:11,totalSourceOrSupplementIds:15,manifestFiles:31,readerGroups:28,librarySaved:22,actualUserBrowserVerified:0,formalAccepted:0},b176HbmGpu:{receipt:HBM_VENDOR_RECEIPT,reportFacts:4,ccirAudit:CCIR_B176,manifestFiles:32,readerGroups:29,librarySaved:23,totalOfflineOrAlternativeIds:11,totalSourceOrSupplementIds:15,exactTrackerRangesAdded:0,formalAccepted:0},b177ReportCompare:{additionalCoordinates:B177_REPORT_COMPARE_SPECS.length,additionalGroups:3,memory:4,factset:26,hbm:4,actualTrackerCompared:0,formalAccepted:0,exactTrackerRangesAdded:0,postquarterDirection:MEMORY_Q3_DIRECTION},b178CtaPrior:{receipt:CTA_MONTHLY_PRIOR_RECEIPT,monthlyNewReports:9,weeklyNewConditionCoordinates:CTA_PRIOR_COMPARE_SPECS.length-5,monthlyCoordinates:CTA_MONTHLY_PRIOR_COMPARE_SPECS.length,groups:8,sourceRows:62,eligibleRows:CTA_PRIOR_COMPARE_SPECS.length+CTA_MONTHLY_PRIOR_COMPARE_SPECS.length+B177_REPORT_COMPARE_SPECS.length,withheldRows:10,manifestFiles:33,readerGroups:30,librarySaved:24,ndxForecastMarginConfirmed:false,actualTrackerCompared:0,formalAccepted:0},b179FactSetGrowth:{receipt:FACTSET_GROWTH_PRIOR_RECEIPT,newFacts:FACTSET_GROWTH_PRIOR_COMPARE_SPECS.length,newEarnings:12,newRevenue:7,uniqueReportEditions:9,retroReferenceFacts:5,retroDisagreeingDates:2,groups:9,sourceRows:62+FACTSET_GROWTH_PRIOR_COMPARE_SPECS.length,eligibleRows:CTA_PRIOR_COMPARE_SPECS.length+CTA_MONTHLY_PRIOR_COMPARE_SPECS.length+B177_REPORT_COMPARE_SPECS.length+FACTSET_GROWTH_PRIOR_COMPARE_SPECS.length,withheldRows:10,manifestFiles:34,readerGroups:31,librarySaved:25,priorMarginForecastConfirmed:false,actualTrackerCompared:0,formalAccepted:0},b180GiwNext:{candidateRoutes:2,minimumCommonDays:20,actualBaseFilesRead:2,actualBaseRows:1518,syntheticExtensionTests:2,newActualRows:0,formalAccepted:0,actualUserBrowserVerified:0},b181ExistingReports:{additionalCoordinates:B181_REPORT_COMPARE_SPECS.length,additionalSourceRows:27,groups:13,sourceRows:108,eligibleRows:96,withheldRows:12,serverDramDirectionSources:2,actualTrackerCompared:0,formalAccepted:0,newActualNumericFacts:0},b184CtaAdditional:{receipt:CTA_ADDITIONAL_RECEIPT,additionalCoordinates:CTA_ADDITIONAL_COMPARE_SPECS.length,newFacts:7,groups:14,sourceRows:115,eligibleRows:99,withheldRows:16,manifestFiles:37,readerGroups:34,librarySaved:28,actualLocalReaderOpened:27,actualTrackerCompared:0,formalAccepted:0},b183CitiMemory:{receipt:CITI_MEMORY_RECEIPT,source:CITI_MEMORY_BASIS.source,corroboration:CITI_MEMORY_BASIS.corroboration,coordinates:CITI_MEMORY_COORDS,forecastFacts:16,prior:8,revised:8,trackerExactRangesAdded:0,trendforceQ2StillMissing:true,manifestFiles:36,readerGroups:33,librarySaved:27,actualLocalReaderOpened:26,formalAccepted:0},b182GpuPoetMonthly:{receipt:GPU_POET_MONTHLY_RECEIPT,monthlyReports:12,endedMonths:11,partialMonths:1,newIndividualFacts:36,actualDailyRows:0,manifestFiles:35,readerGroups:32,librarySaved:26,actualLocalReaderOpened:25,actualUserBrowserVerified:0,formalAccepted:0},historyWebMissing:history.length,vixOfflineVerified:1,contractsMissing:11,contractsUnannounced:1,
   valueDateUnion:new Set([...n.ids,...d.ids]).size,preBlockedSlots:matrix.filter(c=>c.blockers.length).length,
   formalAccepted:0,formalReviewed:0,independentFollowup:independentFollowupSummary()},matrix};
}

// Compact batch-end report; the JSON remains the full item/cell worksheet.
export function priorityBatchMarkdown(batch){
 const s=batch.summary;
 const out=['# 1.5단계 우선 검증 배치','',batch.scope,
  '검증 기준 '+s.items+' × '+s.criteria+' = '+s.slots+'칸 · 정식 수용 '+s.formalAccepted+'/59 · 현 근거 수용 불가 '+s.preBlockedSlots+'칸 (정식 판정 아님).',
  '온라인 장기 이력 미연결 '+s.historyWebMissing+'개 · 계약 원표 '+s.contractsMissing+'칸 미확보 / 설계상 미공표 '+s.contractsUnannounced+'칸 별도 · 수치·기준일 중복 제거 '+s.valueDateUnion+'개.',
  'B134 기존 보관 개별 보도 '+s.independentFollowup.privateFacts+'건 · 반도체 참고 범위 '+s.independentFollowup.reportRanges+'/11 (실적 보도 '+s.independentFollowup.reportedRanges+' · 발표 전망 '+s.independentFollowup.forecastRanges+') · VIX 장치 그래프 개발 완료/실환경 미검증 (온라인 완료와 별도).',
  'B140 공개 원천 발표표 '+s.b140PublicEvidence.publicSourceTableCells+'/11 (보고 2·E/F 9) · 개인 추가 보도 27건/누적 44건 · 장기 미연결 중 6개 단기 개별 기록 추가. 정확한 트래커 원표/장기 온라인 이력 및 수용은 별도.',
  'B141 신규 11건 · 누적 '+s.b141PublicEvidence.combinedFacts+'건 · 단기 개별 이력 10/15 (별도 장기 이력 아님; 특정 선물 월물 및 발표판 포함).',
  'B142 신규 16건 · 누적 '+s.b142PublicEvidence.combinedFacts+'건 · 우선 15개 전부 개별 보완, 다점 보조 이력 13/15 (조건부/호가/발표판 포함, 장기 연속 이력 아님).',
  'B143 신규 보관행 5건(기존 HBM 환산과 동일 날짜의 독립 출처 확인 1건 포함) · 누적 '+s.b143PublicEvidence.combinedFacts+'건 · 15/15 다점 참고 이력(시장 표본·발표판·조건부 전망 포함, 정식 장기 원표 아님).',
  'B146 실제 FRED CSV 원천 4개 추가 · 개인 장치 원자료 오프라인 확인 '+s.b146LocalSourceEvidence.totalOfflineIds+'/15 (VIX 포함) · 신규 3,063관측행 · 23/24기간 · 사용자 실제 화면 및 온라인 장기 이력과 별도. HY 3년 시작값 미확보.',
  'B147 공개 CoinBoss ETF 대안 원자료 758행·Farside 표본 15/15 일치/전체 누적 차이 · 개인 원자료/대안 오프라인 확인 '+s.b147LocalAlternativeEvidence.totalOfflineOrAlternativeIds+'/15 · 3년 합계 미지원 · 정식 원표/온라인 연결 아님.',
  'B148 연준 FSR/LSEG 선행 P/E 실제 월별 공개 원표 442개월·4/4 지원기간 · 개인 원자료/대안 확인 '+s.b148MonthlyReportEvidence.totalOfflineOrAlternativeIds+'/15 · 1일/1주 원천 미지원 · 정식 온라인 수용 별도.',
  'B149 GPU 판매처별 호가 22개/17관측일 및 FactSet 연간 보고·전망 14개/12대상연도 · 원자료/대안·보조 판본 확인 '+s.b149SupplementEvidence.totalSourceOrSupplementIds+'/15 · 기존 장기/대안 이력 7/15와 별도(새 자료 단기 호가/대상연도).',
  'B150 SOX 선행 P/E 원천 실제 조회: 주별 '+s.b150ReadOnlyResearch.weekly.count+'행·별도 일별 '+s.b150ReadOnlyResearch.daily.count+'행; 별도 산식/이용조건 · 원천 링크만, 수치 저장/내부 그래프/수용 아님.',
  'B151 CNN 2차 과거 아카이브 '+s.b151SourceEvidence.sentimentArchiveRows+'행(2026-08-14 종료)·NQ 공개 근월물 표본 '+s.b151SourceEvidence.frontMonthCloseFacts+'개 · 장기/대안 원자료 8/15, 원자료/보조판 11/15 · 최신/온라인 원표 및 정식 수용 별도.',
  'B152 Feargreedflow 별도 최신 공개 CSV '+s.b152RecentEdition.receipt.count+'행(마지막 날짜 장중행 별도) · 이전 판형 겹침 '+s.b152RecentEdition.comparison.shared+'행 중 '+s.b152RecentEdition.comparison.different+'행 차이 · 합성/공식 현재값/정식 수용 아님.',
  'B153 Nasdaq-100 현재 구성 소급 공시 이력 '+s.b153MemberHistory.quarters+'분기 · 138개 표시 사실 · 장기/대안 '+s.b153MemberHistory.totalOfflineOrAlternativeIds+'/15 · 원자료/보조 '+s.b153MemberHistory.totalSourceOrSupplementIds+'/15 · 공식 지수/전망 및 정식 수용 별도.',
  'B154 HBM 원통화 보도 범위 '+s.b154HbmRanges.pressRanges+'건 · 원자료/보조판 '+s.b154HbmRanges.totalSourceOrSupplementIds+'/15 · 장기/대안 9/15 유지 · 품목/통화 차이, 실제 계약 원표/정식 수용 별도.',
  'B155 Muse 분담 인수: CTA 1개월 신규 사실 '+s.b155MusePublicReference.ctaMonthlyReports+'건·HBM 자체 모델 '+s.b155MusePublicReference.hbmModelEstimates+'건 · 이전 B142/B143 재저장 0 · 개인 원자료/보조판 '+s.b155MusePublicReference.totalSourceOrSupplementIds+'/15 · 정확한 원표/실제 흐름/수용과 별도.',
  'B156 NQ 비율조정 연도별 마지막 종가 '+s.b156NqAnnual.annualRows+'개(일별 0행, 2026 부분연도) · 장기/대안 '+s.b156NqAnnual.totalOfflineOrAlternativeIds+'/15(연간 요약 포함) · 보조판 '+s.b156NqAnnual.totalSourceOrSupplementIds+'/15 · 정식 일별/온라인 이력 별도.',
  'B157 SOX 공개 보고 '+s.b157PublicReports.reportPoints+'점·기간평균 '+s.b157PublicReports.periodAverages+'개(판본 차이 분리) · 미연결 지표 원자료/보조판 '+s.b157PublicReports.totalSourceOrSupplementIds+'/15 · NQ 최신 일봉 기존 기준일 일치, 신규 일별 관측 0 · 정식 원표/온라인/수용 아님.',
  'B158 반도체 공개 원천·개별 보도 범위 모두 독립점 표시 · 출처/발표일 및 중앙점 산술평균 구분 · 동일 날짜 다른 URL의 개별 보도 선택 보류 · 정식 원표 0/11 및 단일 승인판 밴드 유지.',
  'B159 개인 파일 준비 19개(저장12·이전 임시5·기존 VIX2) · 개발 작업공간 저장 12/12 정확 SHA, 나머지 7개는 이 작업공간 미존재 · Hansuk 기기/실환경/수용 아님.',
  'B160 Yahoo NQ=F 2차 일별 2,010행 · B151 중복 15일 중 5일 불일치, 혼합 금지 · 개인 파일 20개(임시 6) · 공식 정산/온라인/수용 아님.',
  'B161 20개 파일/17개 reader 일괄 열기 · 작업공간 실제 12개 중 11개 파일 확인·열기, CNN 이전 판본은 의도적으로 미병합 · 실제 기기/수용 아님.',
  'B162 장치 장기 자료 8지표/11 원천 판본 유형 별도 대조 · 실제 개인 파일 5개로 대조 경로 준비 확인 · 트래커 실제 입력/수용0 · VIX 고정 SHA 미확인 숫자 대조 제외.',
  'B163 HBM SKU 공개 표시가격 2행(한 가격 수준)·일반 HBM 갱신 미확인 2건 · 정확 개인 파일 연결 · 실측/계약/공식 갱신으로 승격하지 않음.',
  'B164 기업용 SSD 분기 후 공개 보고 3건(근사 수치 2·방향 1) · Q1 동일 품목, Q2/Q3 NAND 전체로 대체 금지 · 기존 원표/밴드/정식 수용 불변.',
  'B165 Goldman CTA 이전 미국 1주 조건부 전망 3보도판/9건 · 상승/하락 폭 명시 1판·미기재 2판 · 원메모 발행·모델 기준일 미확인 · 실제 거래/장기 연속 이력/정식 수용 아님.',
  'B166 서버 DRAM Q3 사후 상승 방향 1건(수치 미공개) · 개인 CTA/SSD 보도 15건 중 정확 조건/보도판 대조 가능 5개, 미확인 10개 별도 · 트래커 실제 대조/정식 수용 0.',
  'B167 실제 화면과 같은 로컬 reader 사전 처리 CLI · B168 HY OAS 3년 비교용 공개 기준점 2개(이전 2차·최신 ALFRED) · 개인 자료 24개/21경로 · 정식 3년 원표/온라인/수용 아님.',
  'B191 GIW 12/28 전부 0 미확정 유지(공통 1,518행)·VIX 공개 CSV 해시 불변(12/24까지 9,345일)·신규 유효 0. 실제 파일 31개 중 29개/29경로 열기·17개 지표 중 15개에 열린 참고 자료·VIX와 S&P500 선행 PER은 개인 파일 미보유. 일괄 선택 상한 48개; 원천/장기/수용 충족과 구별.',
  'B190 AP 12/28 다우·COMP 종가 신규 보도 2건 · 공식 EOD/현재값 별도 · 보도판 121행/105조건/16보류 · 개인 파일 40개/36경로 · 수용 불변.',
  'B189 기존 반도체 공개 원천 발표표 11칸에 초기/후속 동일 품목·기간·보고구분·날짜 유형 범위 차이 및 후속 방향/근사 분리 표시 · 신규 원자료 0 · 실제 대조/수용 아님.',
  'B188 Feargreedflow 장 마감 이후 후속판 752행 중 마지막 1행 수정 · JSON/CSV 일치 · 마감 미확인 제외 · GIW 신규 유효 0행 · 개인 파일 39개/35경로 · 수용 불변.',
  'B187 일반 DRAM·전체 NAND Q1 이전/수정 전망 4개 · 후기 B173 2범위 재사용 · 별도 보도판 비교 119행/103조건/16보류 · 38개/35경로 · 정식 원표와 분리.',
  'B186 BTC 공개 API 기존 SHA 동일·Farside 12/28 공란, 신규0 · 새 판본 말미 0행 보류 · VIX 한쪽 관측일 제외 표시/판본 집계 구분 · NDX 대체 매출 전망 링크만(순이익률 미확보).',
  'B185 GIW COMP/SOX 공개 EOD 2파일 최신 12/28 전부 0행 제외 · 기존 원시 종가 1,518행 일치 · 신규 유효 0행. VIX Cboe/FRED 공개 CSV 9,345일 일치·12/24까지 6기간·원자료 미보존 · 수용 불변.',
  'B184 CTA 미국 1주·1개월 공개 보도 7건 추가(횡보3·가정 폭 미기재4) · 보도판 별도 대조 115행/99조건/16보류 · 개인 파일 37개/34경로 · 실제 대조/수용 아님.',
  'B183 Citi DRAM/NAND 계약 ASP 2027년 4분기 기존/수정 전망 16개(12/17 보도) · 2027-Q2 일반 DRAM TrendForce 원표 미확보 유지 · 개인 파일 36개/33경로 · 실제 계약/수용 아님.',
  'B182 GPU Poet H100 PCIe 월별 공개 보고 12개월(종료11·부분1) · 표시값12/범위 양끝24 · 일별/정확 트래커 원표 아님 · 개인 파일 35개/32경로, 정식 수용 불변.',
  'B181 기존 5개 보고판 재사용 · 별도 대조 108행/96조건/12보류(정식 11칸 제외) · 서버 DRAM Q1 사후 방향 문맥 추가, 정확 범위 없음 · 신규 수치 저장 0.',
  'B180 GIW COMP/SOX 새 EOD 개인 판본 별도 참고 경로 2개 · 구판 SHA/공통일 원시 정밀도 확인, 신규 원천/공표/거래일 미대조 · 실제 신규 행 0 · 기존 대장/수용 불변.',
  'B179 FactSet CY2027 이전 성장률 전망 19개(이익12·매출7) · 두 과거 기준일의 사후 인용 판본 차이 분리 · 별도 대조 81행/71조건/10보류 · 연간 순이익률 초기판 미확보.',
  'B178 CTA 미국 1개월 이전 3판/9건 신규 · 1주 기존 4개 조건 보완(원파일 불변) · 보도판 전체 62행/52개 조건 확인 가능/10개 보류 · 원메모/모델 관측일·실제 매매 아님.',
  'B177 이전 개인 보고판 34개 별도 대조 좌표 연결(일반 DRAM/NAND 4·FactSet 26·HBM 4) · 실대조/정식 판정 0 · 일반 DRAM Q3 사후 방향 링크 보강.',
  'B176 HBM 공급사·Gb 단위 보고 4건 · CCIR 동일 판본 180일 집계/월별 표본 구조 확인, 시계열 저장 없음 · 장기 개인/대안 11/15 및 정식 수용 0 유지.',
  'B175 FactSet S&P500 분기 순이익률 20분기(보고 19·혼합 추정 1), 후기 판본 2점 및 CY2027 매출 전망 기준일 4점 · B149 최신행 확인 원판만 재사용 · 3기간 분기 그래프 (순이익률 부분 이력) · 장기 개인/대안 11/15(부분 포함), 정식 트래커 별도.',
  'B174 BTC ETF B147 원판과 Farside 전체 공개표 공통 758일 대조: 표시 합계 706일 일치(개별 ETF 공란 16일 포함)·52일 차이. 해당 공란 16일은 원판 그래프/수치 대조 보류, 원본 보존 · 트래커 동일성 및 정식 판정 보류.',
  'B173 일반 DRAM/전체 NAND 품목 고정 분기 참고 신규 4개(보고2·추정2), 기존 B140 7개 복원 시 동일 품목 비교 · 다른 발표판/정식 트래커 원표 별도.',
  'B172 S&P DJI DJIA USD Price Return 5년 공식 XLS 1,255거래일 · 개인 장치 원본 직접 열기 · 3년 export 겹침 753/753 · 온라인·수용 승격 없음.',
  'B171 Nasdaq GIW COMP/SOX 공식 EOD 각 759거래일 · 기존 COMP Trader 245일 소수 둘째 자리 일치/원시 정밀도 별도 · 온라인·수용 승격 없음 · 개인 자료 28개/25경로.',
 'B170 TrendForce 8월 서버 DDR5 직접 공개 원표 4분기 · 보고 2/추정 1/전망 1 · 기존 혼합 서버 DRAM/11칸 대체 없음 · 개인 자료 26개/23경로.',
 'B169 H100 PCIe 80GB Newegg 공개 설명 6점(2023~2026) 및 CCIR 중고 거래/호가 집계 · 원표 미확보·추적 중단·별도 참고판 · 개인 자료 25개/22경로.',
  '',batch.policy.deferred,'','## 원천/처리 묶음 (Muse 읽기 전용 분담 가능)'];
 for(const g of batch.sourceBatches)out.push('- '+g.id+' — '+(g.cellKeys||g.ids).join(', ')+': '+g.task);
 out.push('','## 현 근거로 수용 불가 (좌표 단위)');
 for(const c of batch.matrix.filter(c=>c.blockers.length))out.push('- '+c.itemId+' / '+c.criterion+': '+c.blockers.join(' · '));
 out.push('','## 실제 검증 순서');
 for(const step of batch.runtimePasses)out.push('- '+step.task);
 out.push('','전체 354개 검증칸과 개별 출처/기준일/분류는 --priority-json. 실제 검증 없이 수용 판정으로 승격하지 않음.');
 return out.join('\n')+'\n';
}
