import {stackReferences} from './hbm-stack.mjs';
import {ntmReference} from './ntm-reference.mjs';
import {flowContext} from './flow-context.mjs';
import {riskContext} from './risk-context.mjs';
import {indexSourceReviews} from './index-source-reviews.mjs';
import {rateContext} from './rate-context.mjs';
import {gpuMonthCitations,sxmCitations} from './gpu-months.mjs';
import {yahooFxEvidence} from './public-inputs.mjs';
import {ndxAnnualReport,spAnnualReport,ndxYearGap,consensusGap} from './annual-reports.mjs';
import {ctaMonthlyPairs,modelDateReceipt,pensionEditions,pensionBreakdown} from './flow-editions.mjs';
import {btcReview} from './btc-daily.mjs';
import {BTC_ETF_HISTORY_DOC} from '../market/phase15-btc-etf-local-history.mjs';
import {verifiedEtfTotals,etfSessions,verifiedEtfReads} from './etf-reconciliation.mjs';
import {esUpdatesUrl,tffSampleUrl,cftcWeeklyUrl,cftcArchive,cftcCurrentUrl,earlierGpuOffer} from './archived-reports.mjs';
import {roundedFlow,clientBreakdown,clientWeekComparison,clientWeekTotal,fundReportPair,fundFlowAt} from './fund-flow-reference.mjs';
import {indexGap} from './index-sessions.mjs';
import {yahooBase,yahooHistory} from '../market/phase15-yahoo-vix.mjs';
import {pairedReports,pairSummary,nqCoverage} from './paired-reports.mjs';
import {scalarReferences} from './scalar-reference.mjs';
import {historyReferences,indexReferences,policyMove} from './public-history-reference.mjs';
import {cnnTracker,priorCnnReport,cnnClosePairs,cnnPublicationSummary} from './cnn-tracker.mjs';
import {BASE_EDITION as fsrPublished,FED_PE_REPORT_RECEIPT,FED_PE_REPORT_URL} from '../market/phase15-account-fsr.mjs';
import {WTS_SOX_REPORT} from '../market/phase15-sox-wts-public-reference.mjs';
import {FINRA_REFERENCE} from '../market/phase15-finra-reference.mjs';
import {dashboardNote,dashboardReports} from './dashboard-valuation.mjs';
import {spxBoyce} from './valuation-history.mjs';
import {annual} from './earnings.mjs';
import {HY_BOUNDARY_SOURCES} from '../market/phase15-hy-boundary-local-report.mjs';
import {SOX_PE_REPORT_SOURCES} from '../market/phase15-sox-public-pe-reference.mjs';
import {DGS2_ROWS,publicIndexReference,BTC_UTC_CLOSE_REFERENCE,NQ_RTH_REFERENCE,NQ_YAHOO_PUBLIC_ACCESS} from '../market/phase15-index-public-history.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {waferEvidence,chipReferences,DRAM_LATEST_PUBLIC,gpuOfferPair} from './chip-references.mjs';
import {moodEvidence} from './sentiment-evidence.mjs';
import cryptoMood from './reviewed-crypto.mjs';
import {adjacentPeriods,boardEdition,isBoardBalance} from './observation-status.mjs';
import {releases} from './release-calendar.mjs';
import {operationBasis} from './rate-editions.mjs';
// Phase 1.5 through 26cf5aab, public display evidence only. Never join these snapshots
// to model histories, private receipts or an earlier forecast's inputs.
import {dashboardReference} from '../market/phase15-dashboard-reference.mjs';
import {CLOSE_CROSSCHECK} from '../market/phase15-close-crosscheck.mjs';
import {FARSIDE_B174} from '../market/phase15-btc-farside-audit.mjs';
import {reviewedWeek} from './balance-comparison.mjs';
import {GPU_EXECUTION_LINK,CDX_LCH_REFERENCE,NDX_SIBLIS_REFERENCE,NDX_Q3_REFERENCE,CDX_NEW_REPORT,GS_FLOW,ICI_DOMESTIC,ICI_COMBINED_DOMESTIC,BNP_FORWARD_PE_REFERENCE,CDX_LCH_IG_FOLLOWUP,CDX_LCH_HY_FOLLOWUP} from '../market/phase15-public-gap-followup.mjs';
import {CDX_PUBLIC_DAILY,CDX_LATEST_PUBLIC} from '../market/phase15-cdx-public-daily.mjs';
import {NDX_Q3_PRESEASON,HBM_SPOT_REPORT,CTA_EARLIER_REPORTS,ctaComparablePoints,RETAIL_REPORT,NDX_KRUNGSRI_EPS,GPU_DIRECT_OFFER,CTA_CORROBORATED_REFERENCE,PENSION_MID_REVISION,CTA_PUBLIC_REFERENCE,PENSION_NOVEMBER_REPORT,PENSION_PRIOR_REPORTS} from '../market/phase15-use-followup.mjs';
import {ndxOverview,etfComparisonSource,cnnSnapshots,hbmEstimate,hbmRangeSeries,valuationLinks,gpuRentalUrl,chipSourceLabels} from './alternative-editions.mjs';
import {HBM_LTA_RANGE_REFERENCE,NDX_SIGNAL_FRESCO_PE,CDX_MATTERFACT_HISTORY,NDX_BOYCE_PE,NDX_NTM_EARNINGS_FORECAST,GPU_BUYSELLRAM_SAMPLE,GPU_SOLD_SAMPLE_MONTHS,GPU_EXECUTED_ROLLING,BOFA_CLIENT_FLOW,GPU_RETAIL_OFFER_REFERENCE,NDX_SIBLIS_SEPT,NDX_STERLING_EPS,NDX_NET_INCOME_Q_REPORT,CNN_BENZINGA_HISTORY,HBM_PUBLIC_METHOD,CNN_CLOSE_CORROBORATION,CNN_CLOSE_REFERENCE,GPU_PUBLIC_MTD,PENSION_REVISION_REFERENCE,NDX_CY_ESTIMATE,NDX_QUARTER_REPORT,NDX_Q2_OFFICIAL,NDX_Q2_EARNINGS_RELEASES,NDX_Q3_BREADTH,NDX_Q3_OFFICIAL_REPORTS,LIPPER_US_EQUITY,CDX_TERMINALFIN,SENTIMENT_PUBLIC,HBM_GB_REPORTS,NASDAQ_NTM,SOX_NTM} from '../market/phase15-use-followup.mjs';
import {MEMORY_SPOT} from '../market/phase15-memory-spot-reference.mjs';
import {DEFINITION_NOTES,PUBLIC_FACTS} from '../market/phase15-public-evidence.mjs';

import {NDX_XTB_REPORT} from '../market/phase15-ndx-valuation-report.mjs';

// The same forecast may be quoted by several publishers. Keep the report
// and observation dates separate and never sum across populations.
// 6f5e3bb2 docs/phase15-spy-coverage-followup-20261231.md. Conflicting
// secondary readings describe the discrepancy, never a new daily close.
const reviewDay='2026-12-31';
export const reviewEdition=reviewDay+' KST 대조판';
// 35e7f113 docs/phase15-spy-adr-coverage-20261231.md. Keep the same
// citation-only policy as source-notes for product-restricted estimates.
function valuationComparison(id,asOf){
 return {source:'Dollar Liquidity · 공개 표시',url:valuationLinks[id],
  detail:'선행 P/E 추정 · 2026-12-28 및 2026-12-29 기준 · 앱 편입 조건으로 수치 제외 · 동일 산식 장기 이력 미확인'+reviewNote('2026-12-29',asOf)};
}
// Editions are dated references only. Repeated SOX estimates do not
// establish a daily history, and an unknown release must stay unknown.
// Public samples from 1.5 d946d67c, src/ui/phase15-tracker-layout.mjs
// lines 308–319. Never reconstruct missing sessions or load account rows.
export const hyPrior=HY_BOUNDARY_SOURCES.find(p=>p.asOf==='2026-12-24');
export const hyPriorPct=3.53;
export const fsrPrior=Object.freeze({date:'2026-09-30',value:19.31});

function publicationNote(published,asOf,prefix=' · '){
 return published&&asOf&&published>asOf?prefix+'전망 기준일 이후 공개':'';
}
// A later review of an older observation does not date its first release.
function reviewNote(checked,asOf){
 return validDay(asOf)&&validDay(checked)&&checked>asOf?' · 전망 기준일 이후 확인':'';
}
// Month-only citations cannot establish availability by a particular close.
function monthTiming(month,asOf){
 if(!validDay(asOf)||!month)return '';
 const cutoff=asOf.slice(0,7);
 if(month>cutoff)return ' · 전망 기준일 이후 발간';
 return month===cutoff?' · 기준일 종가 전 공개 미확인':'';
}
function observationTiming(date,asOf){
 return validDay(asOf)&&validDay(date)&&date>asOf?' · 전망 기준일 이후 관측':'';
}
function earningsTiming(row,asOf){
 return ' · 발표일 미확인'+monthTiming(row.publishedMonth,asOf);
}
function ntmPublication(r){
 if(!r.published)return (r.publishedMonth?r.publishedMonth+' 발간 · ':'')+'발표일 미확인';
 if(r.basis?.includes('연결 기사'))return r.published+' 기사 공개 · PDF 발표시각 미확인';
 return r.published+' 발표';
}
function ntmEditions(rows,index,asOf){
 return rows.slice().reverse().map(r=>({
  source:(r.url===NDX_Q2_OFFICIAL.url?NDX_Q2_OFFICIAL.source:r.url===NDX_NTM_EARNINGS_FORECAST.url?'Nasdaq 시장 분석':r.url.includes('/articles/')?'Nasdaq Biweekly Investment Insights':'Nasdaq Global Markets Dashboard')+' · '+index,url:r.url,
  detail:r.date+' 기준 · '+ntmPublication(r)+
   (r.published?publicationNote(r.published,asOf):r.publishedMonth?monthTiming(r.publishedMonth,asOf):
    observationTiming(r.date,asOf))+(r.basis?' · '+r.basis:'')+' · 보고서의 12개월 선행 P/E 추정 '+r.value.toFixed(2)+'배 · '+
   (dashboardNote(r,index)||(index==='SOX'?'5년':'10년')+' 평균 미확인')+' · 일별 이력 제외'
 }));
}
// The NTM and Forward tables are on different pages of the same report.
// Never borrow a valuation date or horizon from the other table.
function bnpValuations(index,asOf){
 const b=BNP_FORWARD_PE_REFERENCE,n=b.ntm,quote=n[index];
 const edition=month=>month+' 보고판 · 발표일 미확인'+
  monthTiming(month,asOf);
 const record=(row,text)=>({source:b.source,url:row.url,
  detail:text+' · '+b.kind+' · '+b.checkedOn+' 대조 · 모델 입력 제외'+reviewNote(b.checkedOn,asOf)});
 const ntm=record(n,edition(n.edition)+' · 평가일 미확인 · 12개월 선행 P/E 추정 '+quote.value+
  '배 · '+n.averageYears+'년 평균 '+quote.average+'배 · 기존 평균과 분리');
 if(index==='sox')return [ntm];
 const m=b.monthOnly;
 return [ntm,...b.tablePoints.map(p=>record(p,p.date+' 평가 · '+
  (p.published?p.published+' 발표'+publicationNote(p.published,asOf):edition(p.publishedMonth))+
  ' · Forward P/E 추정 '+p.value.toFixed(2)+'배 · 산식·전망 기간 미확인')),
  record(m,edition(m.month)+' · 평가일 미확인 · Forward P/E 추정 '+m.value+'배 · 산식·전망 기간 미확인')];
}

// A publication, a quoted close and the model's as-of are different dates.
// The four US flat scenarios each have two horizons, never two trades.
function flowCitations(report,asOf){
 return [report.corroboration,report.modelDateSource].map(r=>({
  source:r.source,url:r.url,detail:r.published+' 보도 · '+(r===report.modelDateSource?
   (report.modelAsOf??report.date)+' 모델 기준일 확인':'동일 추정값 대조')+' · 추가 관측 제외'+publicationNote(r.published,asOf)
 }));
}

export function pensionCitations(asOf){
  const mid=PENSION_MID_REVISION,alt=mid.alternate;
  // A later report can date an earlier estimate without backdating that knowledge.
  const midDate=!asOf||asOf>=mid.modelDateSource.published?mid.date+' 모델 기준 ('+mid.modelDateSource.published+' 확인)':'모델 기준일 미확인';
  return [{source:mid.source,url:mid.url,detail:mid.published+' 보도 · '+mid.kind+' · '+midDate+' · '+mid.target+
    ' 연말 매수 예상 '+mid.value+' 십억 USD · 월말 전망 수정치 · 실거래 아님'+publicationNote(mid.published,asOf)},
   ...flowCitations(mid,asOf),
   {source:alt.source,url:alt.url,detail:alt.published+' 보도 · '+alt.kind+' · '+alt.date+' 종가 기준 · '+alt.target+
    ' 매수 예상 '+alt.value+' 십억 USD · BofA 별도 모델 · Goldman 전망과 합산 제외'+publicationNote(alt.published,asOf)}];
}

export function soxCitations(rows,asOf){
 return ntmEditions(rows,'SOX',asOf);
}

function ctaReports(asOf){
 const {source,kind,unit,points,separate}=CTA_PUBLIC_REFERENCE;
 const pairs=ctaMonthlyPairs(asOf);
 const reports=[...CTA_EARLIER_REPORTS,...points].map(r=>{
  const pair=pairs.get(r.url);
  const detail=[
   r.date+' 보도',kind,r.referenceDate&&r.referenceDate+' 종가 참조',
   r.modelAsOf?r.modelAsOf+' 모델 기준':'원모델 기준일 미확인',
   r.basis||'미국 주식 횡보 가정','1주 '+(r.approximate?'약 ':'')+r.weekly+' '+unit,
   Number.isFinite(r.monthly)?'1개월 '+r.monthly+' '+unit:'미국 1개월 값 미확인',
   '기간별 추정 · 합산 제외',pair?.note,publicationNote(r.date,asOf,'')
  ].filter(Boolean).join(' · ');
  return {source:r.source??source,url:r.url,detail,
   ...(pair&&{comparisonSource:pair.comparisonSource,comparisonUrl:pair.comparisonUrl})};
 });
 reports.push({source:separate.source,url:separate.url,detail:separate.published+' 보도 · '+kind+
  ' · '+separate.referenceDate+' 종가 참조 · 원모델 기준일 미확인 · 미국 주식 횡보 가정 · 1주 '+separate.value+
  ' '+unit+' · 1개월 값 미확인 · 다른 판본과 연결 제외'+publicationNote(separate.published,asOf)});
 const range=CTA_PUBLIC_REFERENCE.latestRange;
 reports.push({source:range.source,url:range.url,detail:range.published+' 보도 · '+range.kind+' · '+range.target+
  '까지 매수 전망 +'+range.low+'~+'+range.high+' '+unit+' · '+range.basis+publicationNote(range.published,asOf)});
 return [...reports,...flowCitations(CTA_CORROBORATED_REFERENCE,asOf)];
}

function pensionReports(asOf){
 const {month:m,quarter:q}=PENSION_PRIOR_REPORTS;
 const projection=value=>'미국 연기금 주식 '+(value<0?'매도':'매수')+' 예상 약 '+Math.abs(value)+' 십억 USD';
 // Reuters corroborates the same desk note, not a second observation.
 return [
  ...[m,PENSION_NOVEMBER_REPORT].map(r=>({source:r.source,url:r.url,detail:r.publishedOn+' 보도 · '+r.kind+' · '+r.target+
   ' 월말 대상 · '+projection(r.value)+' · 원모델 기준일 미확인 · 분기말과 구분'+publicationNote(r.publishedOn,asOf)})),
  {source:q.source,url:q.url,detail:q.memoDate+' 메모 · '+q.publishedOn+' 보도 · '+q.kind+' · '+q.target+
   ' 분기말 대상 · '+projection(q.value)+' · 실거래 미확인'+publicationNote(q.publishedOn,asOf)},
  {source:'Reuters · Goldman Sachs 인용',url:q.corroborationUrl,detail:q.corroborated+
   ' 보도 · '+q.kind+' · '+q.target+' 분기말 동일 전망 재인용 · 중복 집계 제외'+publicationNote(q.corroborated,asOf)}
 ];
}

const closePairs=cnnClosePairs(CNN_BENZINGA_HISTORY.points,CNN_CLOSE_REFERENCE);
const closeByDate=new Map(closePairs.map(p=>[p.date,p]));
function closeSummary(asOf){
 const through=validDay(asOf)&&asOf<CNN_CLOSE_REFERENCE.asOf?asOf:CNN_CLOSE_REFERENCE.asOf;
 const shared=closePairs.filter(p=>p.date<=through);
 const intervals=shared.filter(p=>p.interval);
 const different=intervals.filter(({interval:i})=>i.left!==i.right);
 const publications=cnnPublicationSummary(shared,asOf,CNN_CLOSE_REFERENCE.checked);
 return through+'까지 '+pairSummary(shared)+(intervals.length?' · 연속 '+intervals.length+'구간 중 방향 불일치 '+
  different.length+'구간 · 출처별 표시값 대조용 · 모델 제외':'')+(publications?' · '+publications:'');
}
function cnnReports(asOf){
 const latest=CNN_CLOSE_CORROBORATION;
 const prior=priorCnnReport(CNN_BENZINGA_HISTORY.points,latest);
 return CNN_BENZINGA_HISTORY.points.slice().reverse().map(p=>{
  const current=p.url===latest.url;
  const revision=p===prior&&p.value!==latest.prior;
  const pair=closeByDate.get(p.date);
  const interval=pair?.interval;
  const contrast=interval&&interval.left!==interval.right?
   ' · '+interval.from+' 대비 Benzinga '+interval.left+' / The Stock Check '+interval.right:'';
  return {source:current?latest.source:CNN_BENZINGA_HISTORY.source,url:p.url,
   ...(pair?{comparisonSource:CNN_CLOSE_REFERENCE.source,comparisonUrl:CNN_CLOSE_REFERENCE.url}:{}),
   detail:p.date+' 마감 '+p.value+'점'+(current?' · 전일 '+latest.prior+'점':'')+
    ' · '+p.published+' 보도 · '+CNN_BENZINGA_HISTORY.kind+' · 공식 종가 미확인'+publicationNote(p.published,asOf)+
    (p.basis?' · '+p.basis:'')+
    (p.breakBefore?' · 직전 마감과 연결 제외':'')+
    (p.date==='2026-11-10'&&p.published===p.date?' · 23:37 ET 장 마감 후 보도':'')+
    (revision?' · '+latest.published+' 후속 보도 전일값 '+latest.prior+'점과 불일치'+publicationNote(latest.published,asOf):'')+
    (pair?' · The Stock Check '+pair.second.value+'점'+(pair.difference?'과 불일치 · 절대 차이 '+pair.difference+'점':'과 일치')+
     contrast+' ('+CNN_CLOSE_REFERENCE.checked+' 확인)'+reviewNote(CNN_CLOSE_REFERENCE.checked,asOf):'')};
 });
}

function referenceComparisons(id,asOf){
 const chip=(chipReferences[id]??[]).map(({source,url,date,published,detail,changeNote,check})=>{
  const extra=check?.(asOf);
  return {source,url,...(extra?.comparisonUrl&&{comparisonSource:extra.comparisonSource,comparisonUrl:extra.comparisonUrl}),
   detail:detail+(extra?' · '+extra.note:'')+(changeNote&&validDay(asOf)&&date<=asOf?' · '+changeNote:'')+(published?' · '+published+' 발표'+publicationNote(published,asOf):
   date&&asOf&&date>asOf?' · 전망 기준일 이후 자료':'')};
 });
 if(id==='dram_price'||id==='nand_price')return chip;
 if(id==='btc_etf'&&etfSessions&&validDay(asOf)&&asOf>=FARSIDE_B174.checkedOn){
  const {source,url,checked,note,windowNote}=etfSessions;
  const records=[{source,url,comparisonSource:etfComparisonSource,comparisonUrl:FARSIDE_B174.sourceUrl,
   detail:checked+' 달력 대조 · '+note+' · '+windowNote+' · 모델 입력 제외'+reviewNote(checked,asOf)}];
  if(verifiedEtfReads)records.push({source:'CoinBoss · API 설명',url:BTC_ETF_HISTORY_DOC,
   detail:verifiedEtfReads+' · 모델 입력 제외'});
  return records;
 }
 if(id==='fear_greed'){
  const r=cryptoMood,next=SENTIMENT_PUBLIC.fear_greed;
  return [{source:r.source,url:r.url,detail:r.priorCommittedThrough+' '+r.priorProviderReported+'점 → '+
   r.asOf+' '+r.value+'점 보고 · UTC 관측일 · '+r.checkedOn+' 확인 · 최초 발표 시각 미확인'+reviewNote(r.checkedOn,asOf)},
   {source:'Exchanges.com · Alternative.me 대조',url:next.crosscheck,
    detail:next.crosscheckReadAt+' 조회 · '+next.priorDate+' '+next.prior+'점 → '+next.date+' '+next.value+
     '점 보고 · UTC · '+next.classification+' · 공개 표시 대조 · API 수집·계정 저장과 별도'+reviewNote(next.checkedOn,asOf)}];
 }
 if(id==='hy_spread'&&hyPrior)return [{source:hyPrior.source,url:hyPrior.url,
  detail:'BAMLH0A0HYM2 · '+hyPrior.asOf+' 종가 '+hyPriorPct+'% 보고 · '+hyPrior.publicationDate+
   ' ALFRED 발표판 · 이후 관측의 발표일과 구분'+publicationNote(hyPrior.publicationDate,asOf)}];
 if(id==='sp500_forward_pe')return [{source:spxBoyce.source,url:spxBoyce.sourceUrl,
  detail:spxBoyce.asOf+' 기준 · 정확한 일자 미확인 · '+spxBoyce.published+' 발표 · '+spxBoyce.kind+' '+spxBoyce.value+'배 · 연준 계열과 분리'+publicationNote(spxBoyce.published,asOf)}];
 if(id==='sp500_growth_margin'){
  const report=spAnnualReport(annual.published);
  return report?[{...report,detail:report.detail+publicationNote(annual.published,asOf)}]:[];
 }
 if(id==='nasdaq100_futures'){
  const access=NQ_YAHOO_PUBLIC_ACCESS;
  return [
   {source:access.source,url:access.url,detail:access.effective+' 적용 · 공개 공지 검색 색인 · '+access.note},
   {source:'CME Group · 공개 시세 이용 공지',url:access.cmeUrl,detail:access.cmeEffective+' 적용 · '+access.cmeNote}
  ].filter((_,i)=>!validDay(asOf)||(i?access.cmeEffective:access.effective)<=asOf);
 }
 if(id==='us2y'){
  const treasury=publicIndexReference(id,'1d');
  const last=DGS2_ROWS.at(-1);
  return [{source:'연준 H.15 · FRED DGS2',url:'https://fred.stlouisfed.org/data/DGS2',
   detail:DGS2_ROWS[0].date+' ~ '+last.date+' 보고 '+DGS2_ROWS.length+'개 관측 · 마지막 '+last.value.toFixed(2)+
    '% · 2026-12-30 공개판 · 과거 최초 발표판 미확인 · 모델 입력 제외'+publicationNote('2026-12-30',asOf)},
   {source:'미 재무부 · 2년 CMT',url:treasury.url,detail:treasury.asOf+' 20:44 UTC 발표 · '+treasury.value.toFixed(2)+
    '% 보고 · DGS2 보관본과 별도 · 모델 입력 제외'+publicationNote(treasury.asOf,asOf)}];
 }
 if(id==='sox_forward_pe'){
  const report=SOX_PE_REPORT_SOURCES.corgi;
  return [valuationComparison(id,asOf),...soxCitations(SOX_NTM,asOf),...bnpValuations('sox',asOf),
   {source:report.publisher,url:report.url,detail:report.published+' 보도 · '+report.provider+
    ' · SOX NTM P/E 추정 · 2026-06-22 29.6배 / 2026-12-07 13.2배 · WTS 상한 및 Nasdaq 발표판과 별도'+publicationNote(report.published,asOf)}];
 }
 // 226048ff docs/phase15-dow-semiconductor-coverage-20261231.md (MacroMicro, MemoryIndex)
 // d71ca8cc docs/phase15-etf-crossfund-followup-20261231.md
 if(id==='nasdaq100')return [{
  ...ndxOverview,
  detail:'2026-12-29 기준 · 기존 표시 27,747.73pt 보고 · 2026-12-31 KST 대조 · 전일 종가 표시 불일치로 일별 확정 표 우선'+reviewNote(reviewDay,asOf)
 }];
 if(id==='cnn_fear_greed'){
  const excluded=CNN_BENZINGA_HISTORY.excluded;
  const secondary=SENTIMENT_PUBLIC.cnn_fear_greed;
  return [
   {source:secondary.source,url:secondary.url,date:secondary.date,
    detail:secondary.date+' '+secondary.value+'점 · '+secondary.kind+' · 1주 전 '+secondary.week+'점 · 직전 마감 '+secondary.prior+'점 · 트래커 화면과 별도 · 공식 종가 미확인 · 마감 이력 제외'+publicationNote(secondary.date,asOf)},
   ...cnnSnapshots.filter(r=>!(r.url===secondary.url&&r.date===secondary.date&&
    r.detail.startsWith(secondary.date+' 기준 · '+secondary.value+'점 '))).map(r=>({...r,detail:r.detail+(asOf&&r.date>asOf?' · 전망 기준일 이후 관측':'')})),
   ...cnnReports(asOf),{
    source:'날짜 대조 · '+CNN_BENZINGA_HISTORY.source,url:excluded.url,
    detail:excluded.published+' 보도 · '+excluded.date+' 마감 제외 · '+excluded.basis+publicationNote(excluded.published,asOf)
   },{
    source:CNN_CLOSE_REFERENCE.source,url:CNN_CLOSE_REFERENCE.url,
    detail:CNN_CLOSE_REFERENCE.asOf+'까지 마감 2차 보고 (반올림) · '+CNN_CLOSE_REFERENCE.checked+' KST 확인 · '+
     CNN_CLOSE_REFERENCE.points.map(p=>p.date.slice(5)+' '+p.value+'점'+observationTiming(p.date,asOf)).join(' / ')+
     ' · Benzinga와 '+closeSummary(asOf)+' · 공식 종가 미확인 · 장중값과 분리'+reviewNote(CNN_CLOSE_REFERENCE.checked,asOf)
  }];
 }
 if(id==='gpu_price'){
  const trade=GPU_EXECUTED_ROLLING,m=GPU_PUBLIC_MTD,offer=GPU_RETAIL_OFFER_REFERENCE;
  const usd=n=>n.toLocaleString('en-US');
  const executions=trade.points.slice().reverse().map(p=>({
   source:p.source,url:p.url,detail:p.date+' 기준 · '+trade.sku+' 중고 체결가 중앙값 '+usd(p.value)+' USD 보고 · '+
    p.sample+'건 · '+(p.published?p.published+' 보도'+publicationNote(p.published,asOf):'발표일 미확인'+(asOf&&p.date>asOf?' · 전망 기준일 이후 관측':''))+
    (p.basis?' · '+p.basis:'')+(p.url===GPU_EXECUTION_LINK.url?' · '+GPU_EXECUTION_LINK.note:'')+' · '+trade.method+' · 일별 가격·호가와 구분'
  }));
  const citations=trade.points.filter(p=>p.corroboration).map(({source,corroboration:c})=>({
   source,url:c.url,detail:c.published+' 보도 · '+c.through+'까지 · '+c.basis+publicationNote(c.published,asOf)
  }));
  const ask=trade.askComparison,later=ask.later,seller=GPU_DIRECT_OFFER;
  const checkedAfter=date=>reviewNote(date,asOf);
  const survey=GPU_BUYSELLRAM_SAMPLE;
  const aggregate={source:survey.source,url:survey.url,detail:survey.asOf+' 기준 · '+survey.first+' ~ '+survey.last+
   ' · '+survey.sku+' · '+survey.kind+' '+usd(survey.value)+' '+survey.unit+' ('+survey.sample+'건) · '+
   survey.note+' · '+survey.checked+' 확인 · 최초 공개일 미확인 · 모델 입력 제외'+checkedAfter(survey.checked)};
  const sample=GPU_SOLD_SAMPLE_MONTHS;
  const monthly={source:sample.source,url:sample.url,comparisonSource:'GPU Sold 집계 방법',comparisonUrl:sample.methodUrl,
   detail:sample.first+' ~ '+sample.last+' · '+sample.sku+
   ' · '+sample.kind+' · 최근 '+sample.sample+'건 · 월별 중앙값 ('+sample.unit+') · '+
   sample.points.map(p=>p.month+' '+usd(p.value)+' ('+p.sample+'건) · 마지막 거래일 '+p.date).join(' / ')+
   ' · 마지막 거래 '+sample.latest.condition+' · '+sample.note+' · '+sample.checked+' 확인 · 최초 공개일 미확인 · 호가 변화 및 모델 입력 제외'+
   checkedAfter(sample.checked)};
  const original=asOf>=gpuOfferPair.published&&earlierGpuOffer(asOf);
  if(original)citations.push({source:original.source,url:original.url,
   detail:original.date+' 기준 · '+original.event.published+' 보도 · '+original.value+' · '+original.note});
  return [...executions,...citations,...chip,monthly,aggregate,
   {source:seller.source,url:seller.url,detail:seller.checked+' 판매 페이지 확인 · '+seller.sku+' · '+seller.mpn+
    ' · '+usd(seller.value)+' USD · '+seller.kind+' · 제품 상태·주문·체결 미확인 · 이동 중앙값 제외'+
    checkedAfter(seller.checked)},
   {source:seller.source,url:seller.datedSource,detail:seller.asOf+' 가격 안내 검색 요약 · 같은 호가의 날짜 참고 · 별도 관측 제외'+
    (asOf&&seller.asOf>asOf?' · 전망 기준일 이후 자료':'')},
   {source:ask.source,url:ask.url,detail:ask.asOf+' 기준 · '+ask.published+' 보도 · 호가 '+usd(ask.value)+
    ' USD · 체결 중앙값 '+usd(ask.executedMedian)+' USD · 표본 수 미확인 · '+ask.basis+publicationNote(ask.published,asOf)},
   {source:later.source,url:later.url,detail:later.asOf+' 기준 · H100 PCIe 호가 '+usd(later.value)+' USD 보고 · '+
    later.sample+'건 · 체결 표본과 구분'+(asOf&&later.asOf>asOf?' · 전망 기준일 이후 관측':'')},
   {source:offer.source,url:offer.url,
    detail:offer.asOf+' 조회 · '+offer.updatedAt+' 갱신 · H100 PCIe · '+offer.kind+' · eBay 중고 '+usd(offer.ebayUsed)+' USD · Amazon 신품 '+
     usd(offer.amazonNew)+' USD · '+offer.priorDate+' eBay '+usd(offer.priorEbay)+' USD (당시 상태 미확인)'+
     ' · 배송·세금 제외 · 일별 체결가로 사용하지 않음'+(asOf&&offer.asOf>asOf?' · 전망 기준일 이후 조회':'')},
   {source:chipSourceLabels.gpuRental,url:gpuRentalUrl,
    detail:'2026-12-30 조회 · 클라우드 임대료 참고 · 카드 매매 체결가와 별도'+checkedAfter('2026-12-30')},
   ...gpuMonthCitations(asOf),
   ...sxmCitations(asOf),
   {source:chipSourceLabels.gpuMonth,url:m.url,detail:m.month+' 월중 호가 추정 · '+m.checked+' KST 확인 · 매일 최저 호가 3건 기준 평균 '+
    usd(m.value)+' USD · 일별 범위 '+usd(m.low)+'~'+usd(m.high)+' USD · 집계 종료일 미확인 · 체결가 및 완결 월과 분리'+checkedAfter(m.checked)}];
 }
 if(id==='hbm_price'){
  const h=HBM_LTA_RANGE_REFERENCE,spot=HBM_SPOT_REPORT,c=spot.corroboration;
  return [{
   source:HBM_PUBLIC_METHOD.source,url:HBM_PUBLIC_METHOD.url,
   detail:HBM_PUBLIC_METHOD.published+' 보고 · 공개 월별 계약가 시계열 미확인 · 보도 범위·현물가를 동일 규격 계약가로 대체하지 않음'+publicationNote(HBM_PUBLIC_METHOD.published,asOf)
  },{
   source:h.source,url:h.url,detail:h.published+' 보도 · '+h.sku+' 장기 계약가 '+h.low+'~'+h.high+' '+h.unit+
    ' · '+h.kind+' · '+h.basis+publicationNote(h.published,asOf)
  },{
   source:h.originalSource,url:h.originalURL,detail:h.published+' 원보도 · 장기 계약가 약 '+
    h.originalKRW.map(v=>v.toLocaleString('ko-KR')).join('~')+'원 · 계약일 미확인'+publicationNote(h.published,asOf)
  },{
   source:chipSourceLabels.hbmRange,url:hbmRangeSeries,
   detail:'2026-10-02 표기 · 일일 보드와 날짜 불일치 · 동일 범위의 중복 관측 제외'+(validDay(asOf)&&asOf<'2026-10-02'?' · 전망 기준일 이후 표기':'')
  },{
   source:spot.source,url:spot.url,detail:spot.published+' 보도 · '+spot.sku+' '+spot.value.toLocaleString('en-US')+' '+spot.unit+
    ' · '+spot.kind+' · '+spot.basis+publicationNote(spot.published,asOf)
  },{
   source:c.source,url:c.url,detail:c.published+' 보도 · 동일 현물 보도 재인용 · 추가 관측 제외'+publicationNote(c.published,asOf)
  },...chip,{...hbmEstimate,detail:hbmEstimate.detail+reviewNote(hbmEstimate.checked,asOf)},{
   source:chipSourceLabels.hbmChart,url:HBM_PUBLIC_METHOD.excludedURL,
   detail:reviewEdition+' · 역산 추정 · 관측일 미확인 · '+HBM_PUBLIC_METHOD.excludedNote+reviewNote(reviewDay,asOf)
  },...HBM_GB_REPORTS.slice(0,-1).map(p=>({source:p.source,url:p.url,
   detail:p.date+' 보도 · HBM3E '+p.low+'~'+p.high+' USD/Gb 추정 · 규격·계약조건 미확인 · 변동률 제외'+publicationNote(p.date,asOf)}))];
 }
 if(id==='nasdaq100_growth_margin'){
  const report=ndxAnnualReport(NDX_CY_ESTIMATE.asOf);
  const breadth=NDX_Q3_BREADTH;
  const q=NDX_QUARTER_REPORT,h=NDX_Q2_OFFICIAL,income=NDX_NET_INCOME_Q_REPORT;
  const annual=report?[{source:report.source,url:report.url,detail:(validDay(asOf)&&asOf>=report.date?report.detail:report.base)+reviewNote(report.date,asOf)}]:[];
  const consensus=NDX_STERLING_EPS,ntm=NDX_NTM_EARNINGS_FORECAST;
  const past=NDX_KRUNGSRI_EPS,pre=NDX_Q3_PRESEASON;
  const oldGap=validDay(asOf)&&past.publishedMonth<asOf.slice(0,7)&&ndxYearGap(past.points,'EPS',2);
  const recentGap=validDay(asOf)&&consensus.published<asOf&&ndxYearGap(consensus.points);
  const previous=past.points.map(p=>p.year+'년 EPS 성장률 '+p.value.toFixed(2)+'%').join(' / ');
  const estimates=consensus.points.filter(p=>!recentGap||p.year<2026)
   .map(p=>p.year+'년 '+p.value+'% '+(p.estimate?'추정':'보고'));
  if(recentGap)estimates.push(recentGap);
  return [...annual,{source:past.source,url:past.url,detail:past.asOf+' 기준 · '+past.publishedMonth+' 발간 · '+past.kind+
   ' · '+(oldGap||previous)+
   ' · '+past.basis+' · 연간 매출·순이익률과 구분'+
   earningsTiming(past,asOf)},{source:ntm.source,url:ntm.url,
   detail:ntm.published+' 공개 · 기준일 미확인 · '+ntm.kind+' '+ntm.value+'% · 직전 10년 평균 '+ntm.priorTenYearAverage+
    '% · 연간 매출 성장률·순이익률과 구분'+publicationNote(ntm.published,asOf)},{source:consensus.source,url:consensus.url,
   detail:consensus.asOf+' 기준 · '+consensus.published+' 보고 · 연간 EPS 성장률 · '+
    estimates.join(' / ')+
    ' · 매출·순이익률과 구분'+publicationNote(consensus.published,asOf)},{source:q.source,url:q.url,detail:q.publishedMonth+' 발간 · '+q.quarter+
   ' 보고 · 매출 성장률 '+q.salesGrowth+'% · EPS 성장률 '+q.epsGrowth+'% · '+q.ltmAsOf+
   ' 기준 직전 12개월 주당 매출 성장률 '+q.ltmSalesPerShareGrowth+'% · EPS 성장률 '+q.ltmEpsGrowth+
   '% · 이익률 '+q.profitMarginReported+'%는 기준일 미확인 · 연간 전망 입력 제외'+earningsTiming(q,asOf)},
   {source:h.source,url:h.url,detail:h.publishedMonth+' 발간 · '+h.quarter+' 보고 · 주당 매출 전년비 '+h.salesPerShareGrowth+
    '% · EPS 전년비 '+h.epsGrowth+'% · '+h.asOf+' 기준 주당 매출 전년비 '+h.salesPerShareYoY+'% · EPS 전년비 '+h.epsYoY+
    '% · 순이익률 '+h.profitMargin+'% (직전 '+h.priorQuarterEnd+' 약 '+h.priorMarginApprox+'%) · 연간 전망과 구분'+earningsTiming(h,asOf)},
   ...NDX_Q2_EARNINGS_RELEASES.map(r=>({source:r.source,url:r.url,detail:r.quarter+' · '+(r.asOf?r.asOf+' 기준':'기준일 미확인')+
    ' · '+r.published+' 공개 · '+r.kind+' · 이익 성장률 '+r.growth+'%'+(Number.isFinite(r.consensus)?' (예상 '+r.consensus+'%)':'')+
    ' · '+r.basis+' · 연간 순이익률 전망과 구분'+publicationNote(r.published,asOf)})),
   {source:breadth.source,url:breadth.url,detail:breadth.quarter+' · 기준일 미확인 · '+breadth.published+' 공개 · '+breadth.kind+
    ' · 이익 성장률 '+breadth.earningsGrowth+'% · 적자 구성사 비율 '+breadth.lossMakingShare+'% · 순이익률 아님'+publicationNote(breadth.published,asOf)},
   {source:pre.source,url:pre.url,detail:pre.published+' 공개 · '+pre.quarter+' · 기준일 미확인 · '+pre.kind+
    ' 약 '+pre.epsGrowthApprox+'% · 발표 실적 및 연간 순이익률과 구분'+publicationNote(pre.published,asOf)},
   ...NDX_Q3_OFFICIAL_REPORTS.map(r=>({source:r.source,url:r.url,detail:r.quarter+' · '+r.asOf+' 기준 · '+r.published+
    ' 발표 · '+r.kind+' · EPS 전년비 '+r.epsGrowth+'% (예상 '+r.epsConsensus+'%)'+
    (validDay(asOf)&&r.published<asOf?consensusGap(r.epsGrowth,r.epsConsensus):'')+
    (Number.isFinite(r.revenueGrowth)?' · 매출 전년비 '+r.revenueGrowth+'% (예상 '+r.revenueConsensus+'%)'+
     (validDay(asOf)&&r.published<asOf?consensusGap(r.revenueGrowth,r.revenueConsensus):''):
     ' · 실적 발표 '+r.reportingCompanies+'개사 (비중 약 '+r.reportedWeightApprox+'%) · 매출 미확인')+' · 연간 전망과 구분'+publicationNote(r.published,asOf)})),
   {source:income.source,url:income.url,detail:income.asOf+' 기준 · '+income.publishedMonth+' 발간 · 분기 순이익 전년비 · '+
    income.points.map(p=>p.date+' '+p.value+'% '+(p.forecast?'당시 추정':'보고')).join(' / ')+
    ' · 발표 '+income.reportingCompanies+'개사 (비중 '+income.reportedWeight+'%) · EPS·연간 순이익률 전망과 구분'+earningsTiming(income,asOf)}];
 }
 if(id==='cdx_ig'||id==='cdx_hy'){
  const l=CDX_LCH_REFERENCE,t=CDX_TERMINALFIN;
  const comparisons=[{source:l.source,url:l.url,detail:l.date+' 평가 · '+l.published+' 공개 · S'+l.series+
   ' V'+l.version+' '+l.tenor+' · '+l.maturity+' 만기 · 정산가격 '+(id==='cdx_ig'?l.ig:l.hy)+
   ' · '+l.kind+' · 원표 표시값 · 시장 스프레드(bp)로 환산하지 않음'+publicationNote(l.published,asOf)}];
  {
   const q=id==='cdx_ig'?CDX_LCH_IG_FOLLOWUP:CDX_LCH_HY_FOLLOWUP;
   comparisons.push({source:q.source,url:q.url,detail:q.date+' 평가 · '+q.published+' '+q.publishedAt+
    ' 공개 · S'+q.series+' V'+q.version+' '+q.tenor+' · '+q.maturity+' 만기 · 정산가격 '+q.value+
    ' · '+q.kind+' · '+q.note+' · 모델 입력 제외'+publicationNote(q.published,asOf)});
  }
  const prior=CDX_PUBLIC_DAILY.rows.find(r=>r.id===id);
  comparisons.push({source:CDX_PUBLIC_DAILY.source,url:CDX_PUBLIC_DAILY.url,
   detail:CDX_PUBLIC_DAILY.asOf+' 기준 · '+CDX_PUBLIC_DAILY.checkedOn+' 확인 · '+prior.value+' '+prior.unit+' '+prior.kind+
    (prior.equivalentSpread!=null?' · 등가 스프레드 '+prior.equivalentSpread+'bp 환산 추정':'')+' · 정확 게시시각 미확인'+reviewNote(CDX_PUBLIC_DAILY.checkedOn,asOf)});
  if(id==='cdx_ig')comparisons.push(
   {source:t.source,url:t.url,detail:t.asOf+' 기준 · '+t.kind+' · '+t.value+
    'bp · '+t.trades+'건 · 전일 대비 '+t.dayChange+'bp · 전주 대비 '+t.weekChange+'bp · 공식 종가와 구분'+
    (asOf&&t.asOf>asOf?' · 전망 기준일 이후 관측':'')},
   {source:t.source,url:t.methodUrl,detail:t.asOf+' 기준 집계 방식 · 5년물 거래 명목금액 가중 · 거래 중앙값 및 정산가격과 구분'+reviewNote(t.asOf,asOf)});
  const h=CDX_MATTERFACT_HISTORY,group=id==='cdx_ig'?h.ig:h.hy;
  // A weekly trade median is neither a close nor a continuous contract.
  for(const series of group.series.slice().reverse()){
   const points=series.points.map(p=>p.date+' '+p.value+' '+group.unit+
    (p.date===series.narrativeDate?' (본문 일별)':'')+
    (series.latestSample&&p.date===h.asOf?' ('+series.latestSample+'건)':''));
   comparisons.push({source:h.source,url:h.url,detail:series.maturity+' 만기 · '+h.published+' 공개 · '+h.kind+
    publicationNote(h.published,asOf)+' · '+points.join(' / ')+' · '+h.basis});
  }
  return comparisons;
 }
 if(id==='nasdaq100_forward_pe'){
  const current=ndxEdition(asOf);
  const s=NDX_SIBLIS_REFERENCE,sept=NDX_SIBLIS_SEPT,b=NDX_BOYCE_PE,f=NDX_SIGNAL_FRESCO_PE;
  return [{source:s.source,url:s.url,detail:s.month+' 월간 · '+s.value+'배 · '+s.kind+
   ' · 선행 추정 · 정확한 발표일과 산식 미확인 · Nasdaq 시계열과 별도'+
   (validDay(asOf)&&s.month>asOf.slice(0,7)?' · 전망 기준일 이후 관측월':'')},
   {source:sept.source,url:sept.url,detail:sept.date+' 기준 · '+sept.value+'배 · '+sept.kind+
    ' · 발표일 미확인 · 10월 미확보 · 보간 제외'+observationTiming(sept.date,asOf)},
   {source:f.source,url:f.url,detail:f.asOf+' 기준 · '+f.published+' 공개 · '+f.kind+' · 선행 P/E 추정 '+
    f.value.toFixed(1)+'배 · '+f.averageYears+'년 평균 '+f.average+'배 · '+f.peakMonth+' 고점 '+f.peak+
    '배 · '+f.basis+' · 10년 평균·공식 이력과 분리'+publicationNote(f.published,asOf)},
   {source:b.source,url:b.url,detail:b.reportDate+' 분석 · '+b.published+' 공개 · 혼합 12개월 선행 P/E 추정 · '+
    b.firstDate+' '+b.firstValue+'배 → '+b.lastMonth+' '+b.lastValue+'배 · 11월 정확 기준일 미확인 · 일별 이력 제외'+publicationNote(b.published,asOf)},
   {source:NDX_CY_ESTIMATE.source,url:NDX_CY_ESTIMATE.url,
    detail:'2026-12-29 기준 · 선행 P/E 18.4배 자체 추정 · 트래커 18.9배와 산식 일치 미확인 · 시계열 연결 제외'+reviewNote('2026-12-29',asOf)},
   {source:'History of Market',url:valuationLinks.weekly,
    detail:'2026-12-29 기준 · 18.9배 선행 추정 · 8월 5일까지의 주간 이력과 별도 · 산식과 이력 이용 조건 미확인'+reviewNote('2026-12-29',asOf)},valuationComparison(id,asOf),
   {source:'ChartRow · Nasdaq-100',url:valuationLinks.trailing,
    detail:'2026-12-29 기준 · 후행 P/E 28.2배 보고 · 선행 추정치와 구분'+reviewNote('2026-12-29',asOf)},
   ...ntmEditions(NASDAQ_NTM.filter(p=>p!==current),'NDX',asOf),...bnpValuations('ndx',asOf)];
 }
 if(id==='algo_buying')return ctaReports(asOf);
 if(!['retail_buying','pension_buying','institutional_buying'].includes(id))return [];
 const facts=PUBLIC_FACTS.filter(f=>f.id===id&&Number.isFinite(f.value));
 const reports=facts.filter(f=>id!=='pension_buying'||f.url!==PENSION_MID_REVISION.url||f.value!==PENSION_MID_REVISION.value).map(f=>{
  const parts=pensionBreakdown(f,asOf);
  return {url:f.url,source:f.source,
   ...(parts?.comparisonUrl&&{comparisonSource:parts.comparisonSource,comparisonUrl:parts.comparisonUrl}),
   detail:[f.metric,f.value+' '+f.unit,f.kind,f.target,parts?.detail??'기준일 '+(f.asOf??'미확인'),
    '보도 '+f.publishedOn,f.population,parts?'32 십억 USD 전망과 시작일·잔여 기간·메모 동일성 미확인 · 직접 차감 제외':f.note].filter(Boolean).join(' · ')+publicationNote(f.publishedOn,asOf)};
 });
 if(id==='retail_buying'){
  const {source,url,published,points}=RETAIL_REPORT;
  const [a,b]=points;
  // Match only the two Vanda Jan-Nov estimates, never the Goldman YTD figure.
  if(a.date.slice(5)==='11-30'&&b.date.slice(5)==='11-30'&&a.date<b.date&&a.value>0&&Number.isFinite(b.value)){
   const delta=Math.round((b.value/a.value-1)*100);
   reports.push({source,url,detail:published+' 보도 · Vanda 개인 순매수 1~11월 누적 추정 · '+
    a.date+' 약 '+a.value+' → '+b.date+' 약 '+b.value+' 십억 USD · 전년 동기 대비 약 '+delta+
    '% · 원차트 미대조 · Goldman 연간 누적과 분리'+publicationNote(published,asOf)});
  }
 }
 if(id==='institutional_buying'||id==='retail_buying'){
  const sample=BOFA_CLIENT_FLOW,d=sample.direction;
  const institution=id==='institutional_buying',key=institution?'institutional':'retail';
  const label=institution?'기관':'개인';
  const basis=r=>r.weekEnding+' 종료 주간'+(r.periodInferred?' 추정':'')+' · '+r.published+' 보도 · '+sample.kind+' · '+label+' 고객 ';
  const {weekly,ytd}=sample;
  const amount=r=>(r[key]<0?'순매도 ':'순매수 ')+Math.abs(r[key])+' '+sample.unit;
  const pair=clientWeekComparison(sample,key,asOf);
  const total=institution&&clientWeekTotal(sample,asOf);
  const allClients=institution&&pair&&Number.isFinite(weekly.total)?
   ' · BofA 전체 고객 표본 '+weekly.total+' '+sample.unit+' (보고) · 기관 금액과 별도':'';
  reports.push({source:weekly.source,url:weekly.url,
   ...(pair&&{comparisonSource:pair.comparisonSource,comparisonUrl:pair.comparisonUrl}),
   detail:basis(weekly)+amount(weekly)+(pair?' · '+pair.note:'')+allClients+
   ' · 시장 전체 합산 제외'+publicationNote(weekly.published,asOf)},
   {source:ytd.source,url:ytd.url,detail:ytd.reportDate+' 보고서 기준 · '+ytd.published+' 보도 · '+sample.kind+' · '+
    label+' 고객 '+amount(ytd)+' · '+ytd.basis+
    ' · 주식 '+ytd.breakdown[key].stock+' / ETF '+ytd.breakdown[key].etf+' '+sample.unit+' ('+(clientBreakdown(sample,key)?.note??'세부 합계 확인 보류')+') · 주간 합산 제외'+(total?' · '+total:'')+publicationNote(ytd.published,asOf)},
   {source:sample.source,url:sample.url,detail:basis(sample)+amount(sample)+
   ' · 시장 전체 합산 제외'+publicationNote(sample.published,asOf)},
   {source:d.source,url:d.url,detail:basis(d)+(d[key]==='sell'?'순매도':'순매수')+
    ' · 방향만 확인 · 금액 미확인'+publicationNote(d.published,asOf)});
 }
 if(id==='pension_buying'){
  const mid=PENSION_MID_REVISION;
  const r=PENSION_REVISION_REFERENCE,d=r.latestDirection;
  reports.push(...pensionCitations(asOf),
   {source:r.source,url:r.url,
   detail:r.published+' 보도 · '+r.kind+' · 연말 매수 전망 '+r.priorDate+' '+r.prior+
    ' → '+mid.date+' '+mid.value+' → '+r.date+' '+r.value+' 십억 USD · '+r.target+' 대상 · 수정 전망은 월말 '+d.monthly+'·분기말 '+d.quarterly+
    ' (각 금액 미확인) · 같은 목표일의 수정 전망 · 합산 및 실거래 반영 제외'+publicationNote(r.published,asOf)});
  reports.push(...pensionReports(asOf));
 }
 // One article can report several observation weeks. Match the full
 // observation and edition, never discard a second date on the same URL.
 if(id==='institutional_buying'){
  const combined=ICI_COMBINED_DOMESTIC;
  const prior=combined.points.at(-2),latest=combined.points.at(-1);
  const change=adjacentPeriods('주간',prior,latest)?latest.value-prior.value:null;
  reports.push({source:combined.source,url:combined.url,
   detail:combined.published+' 발표 · '+combined.kind+' · '+combined.unit+' · '+
    combined.points.map(p=>p.date+' '+p.value.toFixed(3)).join(' / ')+
    (change===null?'':' · 전주 대비 '+(change>0?'+':'')+change.toFixed(3))+
    ' · '+combined.note+publicationNote(combined.published,asOf)});
  const l=LIPPER_US_EQUITY;
  for(const r of l.points){
   if(facts.some(f=>f.url===r.url&&f.asOf===r.date&&f.publishedOn===r.published&&
      f.value===r.value&&f.unit==='USD 십억'))continue;
   reports.push({source:l.source,url:r.url,detail:r.date+' 종료 주간 · '+r.published+' 보도 · '+l.kind+
    ' · 미국 주식형 펀드 순유입 '+r.value+' 십억 USD · 기관별 거래 구분 없음'+
    (r.basis?' · '+r.basis:'')+publicationNote(r.published,asOf)});
  }
  for(const r of [...l.otherVintages,l.priorVintage]){
   const pair=fundReportPair(r);
   const earlier=pair?.first;
   reports.push({source:l.source,url:r.url,
    ...(pair?{comparisonSource:pair.comparisonSource,comparisonUrl:pair.comparisonUrl}:{}),
    detail:r.date+' 종료 주간 · '+r.published+' 후속 보도 · '+l.kind+
    ' · 미국 주식형 펀드 순유입 '+(roundedFlow(r)?'약 ':'')+r.value+' 십억 USD'+
    (earlier?' · '+earlier.published+' 보도 '+earlier.value+' 십억 USD와 차이 · '+pair.note:'')+
    (r.basis?' · '+r.basis:'')+' · 덮어쓰기 및 중복 집계 제외'+publicationNote(r.published,asOf)});
  }
 }
 // Public review metadata only. A rotating URL is not a dated report.
 if(id==='institutional_buying'){
  const source=cftcArchive.source;
  const current=cftcCurrentUrl;
  if(asOf>'2026-12-10')reports.push({source:source+' · CFTC gpe5-46if 인용 테스트 자료',url:tffSampleUrl,
   detail:'2026-12-01 기준 · 12-10 보관 · 자산운용사 순계약 보고값 기반 계산 ES 931,356 · NQ 82,414 · 테스트 표본 단독 입력 제외 · NQ 원본 미확인'});
  const es=riskContext.SPX.annual,nq=riskContext.NDX.annual;
  if(asOf>es.checked&&asOf>nq.checked)reports.push({
   source:source+' · 공개 보고 보관판',url:es.extra,
   comparisonSource:'CFTC gpe5-46if · 11월 17일 두 보관판 일치',comparisonUrl:es.archive,
   detail:es.through+' 기준 · '+es.checked+' 보관 · 연초부터 '+(es.n+1)+'주 · 자산운용사 순포지션/미결제약정 보고값 기반 계산 ES '+es.netPct+'% · NQ '+nq.netPct+'% · 최초 공개 시각 미확인 · 직접 입력 제외'
  });
  if(asOf>='2026-06-29')reports.push({
   source:source+' · 연간 파일 보관본',
   url:cftcWeeklyUrl,
   detail:'2026-01-06~06-23 주간 보고 25주 · 06-27 보관 · 자산운용사 순포지션/미결제약정 계산값 06-16 → 06-23 ES 38.14% → 50.13% · NQ 20.42% → 23.73% · 최초 공표 시각 미확인 · 현물 매수 환산 및 모델 입력 제외'
  });
  for(const [date,review,url,note] of [
   ['2026-12-08','2026-12-15',current,'보고 표본 · 5개 분류 매수·매도별 합계와 미결제약정 일치'],
   [cftcArchive.date,cftcArchive.checked,cftcArchive.url,'보고 · 5개 주체'],
   ['2026-12-21','2026-12-25',current,'보고 · 연속 이력 미확인']
  ])reports.push({source:source+(url===current?' · 갱신형 링크':''),url,
   detail:date+' 기준 · '+note+' · '+review+' 대조 기록 · 최초 공개 시각 미확인'+reviewNote(review,asOf)});
 }
 return reports;
}

const inflation=/^(cpi|ppi|pce)_(headline|core)$/;
// A release identifies the period, not the vintage of every historical
// point in today's table. Only use a calendar entry for that exact period.
function releaseNote(id,r,asOf){
 const weekly=isBoardBalance(id);
 const period=inflation.test(id)||id==='m2'?r.asOf.slice(0,7):r.asOf;
 const date=weekly?boardEdition(id,'Federal Reserve Board',period)?.date:
  releases.find(([ids,key])=>ids.includes(id)&&key===period)?.[2];
 if(!date)return {note:r.note,late:!!(asOf&&validDay(r.published)&&r.published>asOf)};
 const label=date+' 발표';
 const short=date.slice(5).replace('-','/')+' 발표';
 const original=r.note??'';
 const text=original.includes(label)?original:original.includes(short)?original.replace(short,label):
  [original,label].filter(Boolean).join(' · ');
 const timing=weekly?' · 미국 장 마감 후':'';
 const late=asOf&&(date>asOf||(weekly&&date===asOf));
 return {note:text+timing+(late?' · 전망 기준일 종가 이후 발표':''),late:!!late};
}

// 1.5 release 313c40c3 supplies two reported closes, not a period series.
function closeComparison(id,r){
 if(!['dow','nasdaq','sox'].includes(id)||r.points?.length!==2||!['직전 거래일 대비','직전 확인 종가 대비'].includes(r.changeBasis))return;
 const [previous,current]=r.points;
 if(previous.date>=current.date||current.date!==r.asOf||current.value!==r.value||
    ![previous.value,current.value].every(n=>Number.isFinite(n)&&n>0))return;
 const delta=(current.value/previous.value-1)*100;
 const label=r.changeBasis+' '+(delta>0?'+':'')+delta.toFixed(2)+'%';
 return {label,priorEvidence:id==='sox'?{date:previous.date,end:current.date,url:previous.sourceUrl,basis:'종가 보고 · FRED와 Nasdaq 출처 차이'}:undefined,
  priorLabel:id==='sox'?previous.date+' 보고 종가 '+previous.value.toFixed(2)+' pt':undefined,note:previous.date+' 보고 종가 '+previous.value.toFixed(2)+' pt · '+label+' · '+r.periodNote};
}

// Only explain why this particular snapshot lacks a comparable pair.
// These are not claims about whether a series exists elsewhere.
const comparisonLimits={
 btc:'장중 보도와 일말 종가의 시점 차이',
 nasdaq100_futures:'세션 종가 불일치 · CME 정산가 미확인',
 hy_spread:'동일 기준 직전 보고값 미확인',
 cnn_fear_greed:'출처별 수치 불일치 · 종가 미확정',
 retail_buying:'연간 누적 추정의 종료일 미확인',
 algo_buying:'기준일까지 같은 조건의 1주 전망 보도 두 건 미확인',
 pension_buying:'연말 매수 전망 · 잔여 기간 일치 미확인 · 실거래 증감 아님',
 btc_etf:'공란과 출처별 순유입 합계 불일치',
 sp500_forward_pe:'같은 산식의 직전 관측값 미연결',
 nasdaq100_forward_pe:'기준일 전 발표가 확인된 동일 기준 보고판 두 건 미확보',
 sox_forward_pe:'상한만 보도 · 정확한 배수 미확인',
 sp500_growth_margin:'같은 전망 연도의 직전 추정 미확인',
 nasdaq100_growth_margin:'EPS 성장률과 순이익률은 다른 지표',
 hbm_price:'동일 규격·계약조건의 가격 쌍 미확인',
 gpu_price:'같은 매물 호가의 비교 보도일 미도래 또는 기준일 미확인'
};

// Separate evidence never substitutes for a held observation. The cited
// editions remain linked in the source list and in the same CSV row.
function btcMoves(pair){
 const pct=v=>(v>0?'+':'')+v.toFixed(2)+'%';
 return 'StatMuse 일말 '+pct(pair.stat.change)+' / Coin Metrics UTC 기준가격 '+pct(pair.utc.change)+
  (pair.opposite?' · 방향 불일치':'');
}
function btcCitation(pair,asOf){
 const {stat,utc}=pair;
 const a=stat.points[0],b=utc.points[0];
 const range=span=>span.points[0].value.toFixed(2)+' → '+span.points.at(-1).value.toFixed(2);
 return {source:stat.source,url:a.sourceUrl,comparisonSource:b.source,comparisonUrl:b.sourceUrl,
  detail:a.date+' ~ '+asOf+' · '+(stat.points.length===8?'7일':'1일')+' 변동률 계산 · '+btcMoves(pair)+
   ' · 보고값 (USD/BTC) · StatMuse '+range(stat)+' / Coin Metrics '+range(utc)+
   ' · 각 출처 원값으로 계산 · UTC 일말은 미국 장 마감 후 · 장중가와 분리 · 모델 제외 · '+reviewEdition+reviewNote(reviewDay,asOf)};
}
function sessionEvidence(id,asOf){
 if(!['btc','nasdaq100_futures'].includes(id)||!validDay(asOf))return;
 const btc=id==='btc'?btcReview(asOf):null;
 const daily=id==='btc'?btc?.daily:publicIndexReference(id,'1d');
 if(!daily)return;
 const {points,source,unit,asOf:day,change}=daily;
 if(day>asOf||points.length!==2||points[0].date>=day)return;
 const basis=id==='btc'?'일말 종가':'정규장 마감';
 const rows=points.map(p=>({source,url:p.sourceUrl,
  detail:p.date+' '+basis+' '+p.value.toFixed(2)+' '+unit+' 보고 · '+reviewDay+' 대조 · 모델 입력 제외'+reviewNote(reviewDay,asOf)}));
 for(const pair of [btc?.dayPair,btc?.weekPair])if(pair)rows.push(btcCitation(pair,asOf));
 const week=btc?.weekPair;
 const weekly=week?' · '+week.stat.points[0].date+' 대비 '+(week.stat.change>0?'+':'')+
  week.stat.change.toFixed(2)+'% (8개 일말 종가)'+(week.opposite?
   ' · Coin Metrics UTC 기준가격은 '+(week.utc.change>0?'+':'')+week.utc.change.toFixed(2)+'%로 방향 불일치':''):'';
 const note=source+' · '+points.map(p=>p.date+' '+p.value.toFixed(2)).join(' / ')+' '+unit+
  (id==='btc'?' · 일말 대비 '+change.toFixed(2)+'%'+weekly+' · 장중가와 별도 · 미국 증시 종가 전 공개 미확인':' · 월물·정산 기준 미확인으로 등락률 제외')+reviewNote(reviewDay,asOf);
 return {rows,note};
}

// Keep later closes in the source drawer only. No cross-provider price deltas.
function laterClose(id,asOf){
 if(!validDay(asOf)||!['btc','sox','nasdaq','dow'].includes(id))return;
 const btc=id==='btc';
 const ref=btc?BTC_UTC_CLOSE_REFERENCE:publicIndexReference(id,'1d');
 if(ref.asOf<=asOf)return;
 const basis=btc?ref.priorDate+' '+ref.prior+' → ':'';
 return {source:ref.source,url:ref.url,detail:basis+ref.asOf+' '+ref.value.toFixed(btc?0:2)+' '+ref.unit+
  ' 종가 보고 · 전망 기준일 이후 · 모델 입력 제외'+(btc?' · StatMuse와 별도':'')};
}

function supplementalBasis(id,r,asOf,gap){
 if(!validDay(asOf))return;
 if(id==='cnn_fear_greed'){
  const latest=CNN_CLOSE_CORROBORATION;
  const prior=priorCnnReport(CNN_BENZINGA_HISTORY.points,latest);
  if(prior&&prior.value!==latest.prior&&latest.asOf<=asOf)
   return 'Benzinga '+prior.date+' 마감 2차 보고 '+prior.value+'점 / '+latest.published+' 후속 보도 전일값 '+latest.prior+'점 · '+(latest.published>asOf?'전망 기준일 이후 대조 · ':'')+'변화량 제외';
 }
 if(id==='sp500_forward_pe'&&spxBoyce.published<=asOf)
  return spxBoyce.source+' '+spxBoyce.asOf+' 월간 추정 '+spxBoyce.value+'배 · 정확한 일자 미확인 · 연준 수치와 증감 비교 제외';
 if(id==='sp500_growth_margin'&&annual.published<=asOf&&annual.margin===r.value)
  return annual.source+' '+annual.target+' 이익 성장률 '+annual.earnings+'% 추정 · 순이익률과 수치가 같아도 별개 항목';
 if(id==='btc_etf'&&FARSIDE_B174.checkedOn<=asOf&&verifiedEtfTotals){
  const a=FARSIDE_B174;
  return 'Farside / CoinBoss '+a.first+' ~ '+a.last+' 대조 · 공란 제외 '+a.nonblankRows+
   '일 중 표시 합계 일치 '+a.matchedNonblank+'일 · 소수 첫째 자리 일치 '+a.matchedNonblankAtOneDecimal+'일 · 순유입 추정 제외';
 }
 if(id==='pension_buying'){
  const pair=pensionEditions(asOf);
  if(!pair)return;
  const {a,b}=pair;
  return a.target+' 매수 추정 · Goldman '+a.date+' 기준 '+a.value+' / BofA '+b.date+' 기준 '+b.value+' 십억 USD · 기관별 전망으로 합산 제외';
 }
 if(id==='algo_buying'){
  const a=CTA_PUBLIC_REFERENCE.separate;
  if(a.published<=asOf&&GS_FLOW.date<=asOf)
   return a.published+' 보도 · '+a.referenceDate+' 종가 참조 · 미국 주식 횡보 시 CTA 1주 '+a.value+' 십억 USD 추정 · 원모델 기준일 미확인';
 }
 if(id==='nasdaq100_growth_margin'){
  const report=ndxAnnualReport(asOf);
  if(report)return 'Chart in Motion '+report.date+' 자료 기준 · CY2027 자체 추정 · EPS 성장률 '+report.eps+'% / 매출 성장률 '+report.sales+'% · 컨센서스와 분리';
 }
 if(gap&&inflation.test(id)){
  const [a,b]=r.points.slice(-2);
  if(b.date>asOf||!releases.some(([ids,key,day])=>ids.includes(id)&&key===b.date.slice(0,7)&&day<=asOf))return;
  const delta=Number((b.value.toFixed(1)-a.value.toFixed(1)).toFixed(1));
  // A missing prior month does not invalidate a same-month comparison
  // of reported annual rates. Never use this as the monthly change.
  const priorMonth=(Number(b.date.slice(0,4))-1)+b.date.slice(4,7);
  const yearly=r.points.filter(p=>p.date.slice(0,7)===priorMonth);
  let annualNote='';
  if(id.startsWith('cpi_')&&yearly.length===1&&Number.isFinite(yearly[0].value)){
   const prior=yearly[0].value.toFixed(1);
   const points=(Math.round(b.value*10)-Math.round(yearly[0].value*10))/10;
   annualNote=' · 1년 전 같은 달 상승률 '+priorMonth+' '+prior+'% 대비 '+(points>0?'+':'')+points.toFixed(1)+'%p';
  }
  return 'BLS 전년 동월비 보고값 · '+a.date.slice(0,7)+' '+a.value.toFixed(1)+'% → '+b.date.slice(0,7)+' '+b.value.toFixed(1)+
   '% · 두 관측월 차이 '+(delta>0?'+':'')+delta.toFixed(1)+'%p · 전월 변화 아님'+annualNote;
 }
 if(id==='sox_forward_pe'){
  const pair=dashboardReports('SOX',asOf).slice(-2);
  if(pair.length===2&&pair[0].date<pair[1].date)
   return 'Nasdaq 대시보드 선행 P/E 추정 · '+pair.map(p=>p.date+' '+p.value.toFixed(2)+'배').join(' / ')+
    ' · WTS와 별도 · 반복 표시는 일별 변동 근거에서 제외';
 }
 if(id==='gpu_price'){
  const pair=GPU_EXECUTED_ROLLING.points.filter(p=>validDay(p.published)&&p.published<=asOf&&p.date<=asOf).slice(-2);
  if(pair.length===2&&pair[0].source===pair[1].source)
   return 'CCIR 중고 체결 중앙값 2차 보고 · '+pair.map(p=>p.date+' '+p.value.toLocaleString('en-US')+' USD ('+p.sample+'건)').join(' / ')+
    ' · 이동 표본 중복 가능 · 호가와 별도';
 }
 if(id==='retail_buying'){
  const {direction:a,weekly:b}=BOFA_CLIENT_FLOW;
  if(a.published<=asOf&&b.published<=asOf&&a.retail==='sell'&&b.retail<0)
   return 'BofA 개인 고객 표본 2차 보고 · '+a.weekEnding+' 및 '+b.weekEnding+' 종료 주간(추정) 모두 순매도 · 시장 전체 누적액과 별도';
 }
 if(id==='hbm_price'){
  const prior=HBM_GB_REPORTS.at(-2);
  if(prior&&prior.date<r.asOf&&r.asOf<=asOf)
   return prior.date+' 보도 추정 '+prior.low+'~'+prior.high+' USD/Gb · 두 보도 범위를 계약가 추이로 연결하지 않음';
 }
}

function missingMonth(latest,prefix){
 const month=new Date(latest.date);
 month.setUTCMonth(month.getUTCMonth()-1,1);
 return {gap:true,label:'전월 공표 공백 · 비교 제외',note:prefix+month.toISOString().slice(0,7)+' 공표 공백 · 전월 비교 제외'};
}

// Compare published annual rates at the precision shown on the card.
export function inflationComparison(prev,latest,prefix=''){
 const prior=prev.date.slice(0,7);
 if(!adjacentPeriods('월간',prev,latest))return missingMonth(latest,prefix);
 const delta=(Number(latest.value.toFixed(1))-Number(prev.value.toFixed(1))).toFixed(1);
 const label='전월 대비 '+(delta>0?'+':'')+delta+'%p';
 return {label,note:prefix+prior+' '+prev.value.toFixed(1)+'% · 표시값 기준 '+label};
}

function publicChange(id,r,asOf){
 if(id==='hy_spread'){
  if(!validDay(asOf)||!validDay(hyPrior?.publicationDate)||hyPrior.publicationDate>asOf||r.asOf>asOf||
     r.asOf!=='2026-12-28'||r.unit!=='%'||r.url!=='https://fred.stlouisfed.org/series/BAMLH0A0HYM2'||
     !Number.isFinite(r.value))return;
  const bp=Math.round(r.value*100)-Math.round(hyPriorPct*100);
  const label=hyPrior.asOf+' 대비 '+(bp>0?'+':'')+bp+' bp';
  return {label,priorEvidence:{date:hyPrior.asOf,end:r.asOf,url:hyPrior.url,basis:'ALFRED 이전 발표판과 FRED 보고값'},
   priorLabel:hyPrior.asOf+' 보고 '+hyPriorPct+'%',note:'BAMLH0A0HYM2 보고 · '+hyPrior.asOf+' '+hyPriorPct+'% → '+r.asOf+' '+r.value+
   '% · '+label+' · 최신값 최초 발표 시각 미확인 · 모델 입력 제외'};
 }
 if(id==='sp500_forward_pe'){
  if(!validDay(asOf)||r.published!==fsrPublished||fsrPublished>asOf||r.unit!=='배'||
     r.asOf!==FED_PE_REPORT_RECEIPT.dataClose||!Number.isFinite(r.value))return;
  const delta=Number((r.value-fsrPrior.value).toFixed(2));
  const label=fsrPrior.date+' 대비 '+(delta>0?'+':'')+delta+'배';
  return {label,note:'연준 FSR 그림 1.4 · 같은 발표판 선행 추정 '+fsrPrior.value+'배 → '+r.value+
   '배 · '+label+' · 마지막 관측은 '+r.asOf+' 자료 마감 기준'};
 }
 if(id==='algo_buying'){
  // Follow 1.5's US flat-market weekly series. Compare reported estimates
  // by publication date, never model vintages, realized flows or other horizons.
  if(!validDay(asOf)||r.published>asOf)return;
  const [prev,last]=ctaComparablePoints().filter(p=>p.date<=r.published).slice(-2);
  if(!prev||prev.date>=last.date||last.date!==r.published||last.url!==r.url||
     last.weekly!==r.value||!Number.isFinite(prev.weekly)||prev.approximate||
     !CTA_PUBLIC_REFERENCE.points.some(p=>p.url===prev.url&&p.date===prev.date))return;
  const delta=Number((last.weekly-prev.weekly).toFixed(2));
  const label='1주 전망 보도값 차이 '+(delta>0?'+':'')+delta+' '+r.unit;
  return {label,priorEvidence:{date:prev.date,end:last.date,url:prev.url,basis:'보도일 기준 · 1주 전망 추정 · 실제 매매 아님'},
   priorLabel:prev.date+' 보도 추정 '+prev.weekly+' '+r.unit+' → '+last.date+' 보도',note:'Goldman 미국 주식 횡보 가정 · '+prev.date+' 보도 '+prev.weekly+' → '+last.date+
   ' 보도 '+last.weekly+' '+r.unit+' · '+label+' · 직전 원모델 기준일 미확인 · 실제 매매 증감 아님'};
 }
 if(id==='gpu_price'){
  if(!validDay(asOf)||asOf<r.published||r.priorDate>=r.date||!(r.prior>0&&r.value>0))return;
  const delta=(r.value/r.prior-1)*100;
  const label='직전 보도 호가 대비 '+(delta>0?'+':'')+delta.toFixed(2)+'%';
  return {label,note:r.published+' 보도 · eBay 매물 3건 평균 추정 · '+r.priorDate+' 참고 '+
   r.prior.toLocaleString('en-US')+' → '+r.date+' '+r.value.toLocaleString('en-US')+' USD/카드 · '+label+' · 체결가 아님'};
 }
 if(id==='fed_target_range'){
  const move=policyMove(r,asOf);
  if(!move)return;
  const {amount,before,after,a,b}=move;
  return {priorEvidence:{date:a.date,end:b.date,url:a.sourceUrl,upperUrl:a.upperUrl,basis:'효력일 전후 목표 범위 · 하한·상한 보고값'},
   priorLabel:a.date+' '+before+'%',label:'직전 결정 대비 '+(amount>0?'+':'')+amount+' bp',
   note:'목표 범위 변경 · 실효금리와 별도 · '+a.date+' '+before+'% → '+b.date+' '+after+'% · 상·하한 보고값 대조'};
 }
 if((id==='dram_price'||id==='nand_price')&&Number.isFinite(r.change)){
  // The board reports a rate, not a second execution price.
  const label='공개 호가 변동률 '+(r.change>0?'+':'')+r.change.toFixed(2)+'%';
  const prior=r.wafer?.prior;
  const weekly=prior&&validDay(asOf)&&r.report.published<=asOf?
   ' · 전주 '+prior.date+' '+prior.value+' → '+r.asOf.slice(0,10)+' '+r.value+' USD/wafer 보고':'';
  return {label,note:label+' · 게시판 표시 기준'+weekly};
 }
 if(id==='institutional_buying'){
  const prev=ICI_DOMESTIC.points.at(-2),last=ICI_DOMESTIC.points.at(-1);
  if(!prev||last.date!==r.asOf||last.value!==r.value||!adjacentPeriods('주간',prev,last))return;
  const delta=Number((r.value-prev.value).toFixed(3));
  const label='ETF 순발행 전주 대비 '+(delta>0?'+':'')+delta+' '+r.unit;
  return {label,note:label+' · 같은 발표판 추정'};
 }
 if(id==='pension_buying'&&r.published===PENSION_REVISION_REFERENCE.published){
  const prev=PENSION_MID_REVISION;
  if(r.target!==prev.target||prev.date>=r.date||!Number.isFinite(r.value-prev.value))return;
  const label='연말 전망 수정 '+(r.value-prev.value)+' '+r.unit;
  return {label,note:prev.date+' 모델 대비 '+label+' · 실거래 아님'};
 }
 // Compare only successive observations of the same public series.
 if(id==='vix'||id==='fear_greed'){
  if(!validDay(r.priorDate)||r.priorDate>=r.date||![r.prior,r.value].every(Number.isFinite))return;
  const delta=Number((r.value-r.prior).toFixed(2));
  const basis=id==='vix'?'직전 종가':'직전 UTC 관측';
  const label=basis+' 대비 '+(delta>0?'+':'')+delta+'점';
  return {label,note:r.priorDate+(id==='vix'?' 종가 ':' UTC ')+r.prior+'점 · '+label};
 }
 if(id==='margin_debt'){
  const prev=r.points?.at(-2),last=r.points?.at(-1);
  if(!prev||last.date.slice(0,7)!==r.asOf||last.value!==r.value||
     !adjacentPeriods('월간',prev,last)||!Number.isFinite(r.change))return;
  const label='전월 대비 '+(r.change>0?'+':'')+r.change.toFixed(2)+'%';
  return {label,note:prev.date.slice(0,7)+' '+prev.value+' '+r.unit+' · '+label+' · 월말 잔고 기준'};
 }
 if(id==='nasdaq100_forward_pe'){
  const prev=dashboardReports('NDX',asOf).at(-2);
  if(!prev||prev.date>=r.date||![prev.value,r.value].every(Number.isFinite))return;
  const delta=Number((r.value-prev.value).toFixed(2));
  const label=prev.date+' 대비 '+(delta>0?'+':'')+delta+'배';
  return {label,note:'Nasdaq 선행 추정 배수 · '+prev.value+'배 → '+r.value+'배 · '+label};
 }
 const credit=id==='cdx_ig'||id==='cdx_hy';
 if(credit&&r.unit!==(id==='cdx_ig'?'bp':'가격 포인트'))return;
 const monthly=inflation.test(id)||id==='m2';
 const weekly=isBoardBalance(id);
 if(!credit&&!monthly&&!weekly&&!['sofr','us2y','on_rrp','srf'].includes(id))return;
 const prev=r.points?.at(-2),latest=r.points?.at(-1);
 if(!prev||!latest||latest.date!==r.asOf||prev.date>=latest.date||
    ![prev.value,latest.value,r.change].every(Number.isFinite)||latest.value!==r.value)return;
 if(credit){
  // HY is a traded price, never the equivalent spread or a clearing settlement.
  const delta=Number((latest.value-prev.value).toFixed(2));
  const label=prev.date+' 대비 '+(delta>0?'+':'')+delta+' '+r.unit;
  return {label,note:'공개 거래 중앙값 · '+prev.value+' → '+latest.value+' · '+label};
 }
 const prior=monthly?prev.date.slice(0,7):prev.date;
 const prefix=inflation.test(id)?'전년 동월비 '+r.points.length+'개 관측월 · ':'';
 if(inflation.test(id))return inflationComparison(prev,latest,prefix);
 if(monthly&&!adjacentPeriods('월간',prev,latest))return missingMonth(latest,prefix);
 if(weekly&&!adjacentPeriods('주간',prev,latest))return {gap:true,label:'전주 관측 공백 · 비교 제외',note:'전주 관측 공백 · 전주 비교 제외'};

 const change=Number(r.change.toFixed(3));
 const amount=(change>0?'+':'')+change+' '+r.changeUnit.trim();
 const basis=weekly?'전주':monthly?'전월':prior;
 return {label:basis+' 대비 '+amount,note:prior+' '+prev.value+' '+r.unit+' · '+r.changeBasis+' '+amount};
}

function comparison(id,r,asOf){
 if(Object.hasOwn(operationBasis,id))return operationBasis[id];
 if(id==='algo_buying')return '같은 보도 · CTA 1개월 횡보 가정 '+GS_FLOW.ctaMonth+' 십억 USD 추정 · 1주 전망과 합산하지 않음';
 if(id==='institutional_buying')return [fundFlowAt(asOf)?.detail,'CFTC ES·NQ 선물 포지션(계약 수) 별도 대조 · 현물 순매수·ETF 순발행과 구분 · 매매 목적 미확인 · 직접 입력 제외'].filter(Boolean).join(' · ');
 if(isBoardBalance(id)&&r.unit==='USD 백만'&&r.kind==='보고'){
  const edition=boardEdition(id,'Federal Reserve Board',r.asOf);
  const basis=reviewedWeek(id,r.asOf,r.value,{day:edition?.date,link:r.url},asOf??reviewDay);
  if(basis){
   const delta=basis.averageWeeklyChange;
   return '같은 주 평균 '+basis.average+' USD 백만 (보고) · 평균 전주 대비 '+
    (delta>0?'+':'')+delta+' USD 백만 · '+basis.checkedOn+' 대조';
  }
 }
 if(id==='nasdaq100_growth_margin'){
  const q=NDX_Q3_REFERENCE;
  return q.source+' · '+q.asOf+' 분기 실적 보고 · 매출 성장률 '+q.revenue+'% ('+q.revenueSample+'/'+q.total+'개사) · 순이익률 '+q.margin+'% ('+q.marginSample+'/'+q.total+'개사) · 구성사 기준 '+q.membershipAsOf+' · '+q.checkedOn+' 확인 · 연간 전망과 별도'+reviewNote(q.checkedOn,asOf);
 }
 if(id==='cdx_ig'||id==='cdx_hy'){
  const first=r.points[0],x=CDX_NEW_REPORT;
  const quote=id==='cdx_ig'?x.ig+'bp · '+x.igTrades+'건 · 공식 지수 호가 미대조':
   x.hy+' (단위 미확정) · '+x.hyTrades+'건 · '+x.note;
  return CDX_LATEST_PUBLIC.checkedOn+' KST 확인'+reviewNote(CDX_LATEST_PUBLIC.checkedOn,asOf)+' · '+CDX_LATEST_PUBLIC.reportStatus+' · '+first.date+' 보고 '+first.value+' '+r.unit+' · '+r.periodNote+
   ' / 별도 집계 · '+x.source+' · '+x.date+' 관측 · '+x.maturity+' 만기 · '+x.kind+' · '+quote;
 }
 if(id==='cnn_fear_greed'){
  const {comparison:c,points}=CNN_BENZINGA_HISTORY;
  return '트래커 화면 기준 전일 마감 '+r.prior+'점 · 1주 전 '+r.week+'점 · 1개월 전 '+r.month+'점 · 1년 전 '+r.year+'점 · 직접 원표 미확인'+
   ' · 1.5 대조 기록 · Benzinga '+points[0].date+' ~ '+points.at(-1).date+' 마감 보도와 '+c.otherEdition+
   ' 중 12/28 미확정 저장값 제외 · 정수 반올림 일치 '+c.sameRounded+'/'+c.count+' · 시계열 결합 제외 · 마지막 보도 '+points.at(-1).published+publicationNote(points.at(-1).published,asOf);
 }
 if(id==='nasdaq100_forward_pe'){
  const {publisher,publishedOn,kind,comparison:c}=NDX_XTB_REPORT;
  return publisher+' '+publishedOn+' '+kind+' '+c.current+'배 · 관측 시각 미확인 · '+c.startYear+'~'+c.endYear+' 평균 '+c.average+'배 · '+c.percentile+'백분위 · Nasdaq 평가일 자료와 별도'+publicationNote(publishedOn,asOf);
 }
}

function ndxEdition(asOf){
 return asOf==null?NASDAQ_NTM.at(-1):dashboardReports('NDX',asOf).at(-1);
}

export function publicSnapshot(id,asOf){
 const latest=asOf&&asOf<DRAM_LATEST_PUBLIC.date?DRAM_LATEST_PUBLIC.prior:DRAM_LATEST_PUBLIC;
 if(id==='dram_price'&&(!asOf||asOf>=latest.date))return {...latest,unit:MEMORY_SPOT.unit,
  note:'DDR5 16Gb (2Gx8) 4800/5600 · 세션 평균 · 일말 종가 미확인 · '+MEMORY_SPOT.scope};
 const revision=PENSION_REVISION_REFERENCE;
 if(id==='pension_buying'&&asOf>=revision.published)return {...revision,asOf:revision.date,unit:'십억 USD',
  note:revision.published+' 보도 · '+revision.target+' 연말 매수 수정 전망 · 실거래 아님'};
 const mood=id==='cnn_fear_greed'?cnnTracker:SENTIMENT_PUBLIC[id];
 if(mood)return {...mood,asOf:mood.date,unit:'점',
  ...(id==='vix'&&mood.observedAt?{note:'종가 표시 시각 '+mood.observedAt}: {})};
 if(id==='nasdaq100_forward_pe'){
  const r=ndxEdition(asOf);
  if(!r)return null;
  return {...r,asOf:r.date,source:'Nasdaq Global Indexes',unit:'배',kind:'보고/선행 추정',note:r.published+' 발표 · NTM P/E · '+dashboardNote(r,'NDX')+' · 동일 산식 장기 원표 미확인'};
 }
 if(id==='btc_etf'){
  const r=FARSIDE_B174;
  if(!verifiedEtfTotals)return;
  return {conflict:r.differentDisplayedTotals>0,source:etfComparisonSource,url:r.sourceUrl,asOf:r.checkedOn,display:'일별 순유입 미확정',kind:'대조 기록 · 수치 제외',
   note:'검토일 기준 · '+r.latestAllBlankNotInCoinBoss+' Farside 전 항목 공란 · 공통 '+r.commonDateRows+'일에서 전 항목 공란 '+r.allBlankCommonRows+'일 제외 · '+r.nonblankRows+'일 중 '+r.differentDisplayedTotals+'일 합계 차이 · 소수 첫째 자리 반올림 후에도 '+r.differentAfterRounding+
    '일 차이 · 공란은 0이 아님'};
 }
 for(const spot of MEMORY_SPOT.groups.filter(g=>g.id===id)){
  const row=spot.rows.find(([name])=>id==='nand_price'?name==='512Gb TLC wafer':name.startsWith('DDR5 16Gb'));
  if(!row)continue;
  const [sku,value,change]=row;
  const wafer=id==='nand_price'&&waferEvidence(spot,sku,value);
  const note=sku+' · '+MEMORY_SPOT.scope;
  return {source:MEMORY_SPOT.source,url:MEMORY_SPOT.url,kind:MEMORY_SPOT.kind,asOf:spot.asOf,value,change,unit:MEMORY_SPOT.unit,note,
   ...(wafer?{wafer,report:wafer.report}: {})};
 }
 if(id==='hbm_price'){
  const r=HBM_GB_REPORTS.at(-1);
  return {...r,asOf:r.date,published:r.date,display:r.low+'~'+r.high+' USD/Gb',kind:'보고/추정',note:'보도일 기준 · HBM3E · 규격 및 계약조건 미확인'};
 }
 if(id==='gpu_price'){
  const r=DEFINITION_NOTES.find(x=>x.key==='gpu_price@value_source'&&x.corroboration);
  return {...gpuOfferPair,source:chipSourceLabels.gpuOffer,url:r.corroboration,asOf:gpuOfferPair.date,
   display:gpuOfferPair.sku+' · '+gpuOfferPair.value.toLocaleString('en-US')+' USD/card',kind:'호가 추정',note:r.verdict};
 }
 const flow={algo_buying:['ctaWeek','CTA 1주 횡보 가정'],retail_buying:['retail','연간 누적 · 종료일 미확인'],pension_buying:['pension','연말 매수 전망']}[id];
 if(flow&&id!=='retail_buying'){
  const report=id==='algo_buying'?CTA_CORROBORATED_REFERENCE:PENSION_MID_REVISION;
  const proof=modelDateReceipt(report,asOf);
  return {source:GS_FLOW.source,url:GS_FLOW.url,published:GS_FLOW.date,asOf:proof?.date??GS_FLOW.date,modelDateProof:proof,
   kind:'추정',value:GS_FLOW[flow[0]],unit:'십억 USD',note:(proof?'모델 기준 · '+GS_FLOW.date+' 보도 · '+proof.published+' 모델 기준일 확인':'보도일 기준')+' · '+flow[1]+' · 일별 실거래 아님'};
 }
 if(flow)return {source:GS_FLOW.source,url:GS_FLOW.url,published:GS_FLOW.date,asOf:GS_FLOW.date,kind:'추정',value:GS_FLOW[flow[0]],unit:'십억 USD',note:'보도일 기준 · '+flow[1]+' · 일별 실거래 아님'};
 if(id==='institutional_buying'){
  const r=ICI_DOMESTIC.points.at(-1);
  return {source:ICI_DOMESTIC.source,published:ICI_DOMESTIC.published,url:ICI_DOMESTIC.url,asOf:r.date,value:r.value,unit:'십억 USD',kind:'추정',note:ICI_DOMESTIC.published+' 발표 · 주간 ETF 순발행 · 기관 순매수와 별도 · 같은 발표판 이전 주간 추정 (십억 USD) · '+
    ICI_DOMESTIC.points.slice(0,-1).map(p=>p.date+' '+p.value).join(' / ')};
 }
 const base=dashboardReference({id},'1Y');
 if(!base)return null;
 // Use both closes from a single 1.5 publication, never splice different series.
 if(validDay(asOf)&&['dow','nasdaq','sox'].includes(id)){
  const latest=publicIndexReference(id,'1d');
  if(latest?.asOf>base.asOf&&latest.asOf<=asOf&&closeComparison(id,latest))return latest;
 }
 // The 1.5 Treasury publication is the next observation of the same CMT
 // series. Require the overlapping H.15 observation to match before rolling.
 if(id==='us2y'&&validDay(asOf)&&asOf>base.asOf){
  const treasury=publicIndexReference(id,'1d');
  const [prior,current]=treasury.points;
  if(treasury.asOf<=asOf&&prior?.date===base.asOf&&prior.value===base.value&&
     current?.date===treasury.asOf&&current.value===treasury.value&&treasury.unit===base.unit&&
     treasury.changeUnit==='bp'&&Math.round((current.value-prior.value)*100)===treasury.change)
   return {...treasury,published:treasury.asOf,changeBasis:'직전 확인 관측 대비'};
 }
 if(id==='sp500_forward_pe'&&base.asOf===FED_PE_REPORT_RECEIPT.dataClose&&base.url===FED_PE_REPORT_URL.split('#')[0])
  return {...base,published:fsrPublished,note:base.note.replace('11/13 공개',fsrPublished+' 공개')};
 if(id==='sox_forward_pe'&&base.url===WTS_SOX_REPORT.url)
  return {...base,published:WTS_SOX_REPORT.publishedOn};
 if(id==='margin_debt'&&base.url===FINRA_REFERENCE.url&&!FINRA_REFERENCE.publishedOn){
  const {source,unit,rows,checkedOn}=FINRA_REFERENCE;
  const matched=base.source===source&&base.unit===unit&&rows.some(([month,value])=>
   month===base.asOf&&value===base.value);
  return {...base,finraReview:matched?checkedOn:undefined,
   note:base.note+' · 발표일 미확인'+(matched?reviewNote(checkedOn,asOf):'')};
 }
 return base;
}

// A later snapshot can quote an earlier close. Keep its provenance separate
// from reports known before the cutoff and never promote either to a v3 input.
function sentimentCutoff(id,r,asOf){
 if(!validDay(asOf)||!validDay(r.asOf)||r.asOf<=asOf)return;
 let point,timing,prior,hold,alternate,edition;
 if(id==='vix'){
  // Only use dated public Yahoo closes. No carry-forward across a missing session.
  if(r.url!==yahooHistory+'?frequency=1d'||r.source!=='Yahoo Finance · ^VIX 종가')return;
  const saved=yahooBase.map(([date,value])=>({date,value,url:yahooHistory,source:r.source}));
  const fromCard=validDay(r.priorDate)&&r.priorDate<=asOf;
  point=fromCard?{date:r.priorDate,value:r.prior,url:r.url,source:r.source}:saved.find(p=>p.date===asOf);
  if(!point||!(point.value>0))return;
  const before=saved.findLast(p=>p.date<point.date);
  if(before&&before.value>0&&!indexGap(before.date,point.date))
   prior={date:before.date,value:before.value,url:before.url};
  edition=fromCard?r.asOf+' 후속 자료의 직전 종가':'1.5 보관 종가';
  timing=edition+' · 최초 공개 시각 미확인';
 }else if(id==='cnn_fear_greed'){
  const p=CNN_BENZINGA_HISTORY.points.findLast(p=>p.date<=asOf&&validDay(p.published)&&p.published<asOf);
  if(!p)return;
  point={...p,source:CNN_BENZINGA_HISTORY.source};
  const other=closeByDate.get(p.date)?.second;
  if(other&&other.value!==p.value){
   alternate={checked:CNN_CLOSE_REFERENCE.checked,source:CNN_CLOSE_REFERENCE.source,url:CNN_CLOSE_REFERENCE.url,value:other.value};
   hold='같은 날 The Stock Check '+other.value+'점과 불일치 · '+CNN_CLOSE_REFERENCE.checked+' 확인'+
    reviewNote(CNN_CLOSE_REFERENCE.checked,asOf)+' · 변화량 보류';
  }
  timing=p.published+' 보도 · 기준일 전 마지막 2차 보도 · 공식 종가 미확인';
 }else if(id==='fear_greed'){
  const p=r.points?.findLast(p=>p.date<=asOf);
  if(!p)return;
  point={...p,url:p.sourceUrl,source:r.source};
  const previous=r.points[r.points.indexOf(p)-1];
  if(previous&&previous.sourceUrl===p.sourceUrl&&Number.isFinite(previous.value)&&
     Date.parse(p.date)-Date.parse(previous.date)===86400000)
   prior={date:previous.date,value:previous.value,url:previous.sourceUrl};
  edition=moodEvidence(point,asOf)?.label;
  if(!edition)return;
  timing='UTC 관측 · '+edition+' · 최초 공개 시각 미확인';
 }else return;
 const {date,value,url,source}=point;
 if(!validDay(date)||date>asOf||!Number.isFinite(value)||!url?.startsWith('https://')||!source)return;
 const delta=prior?Number((value-prior.value).toFixed(2)):undefined;
 const change=prior&&prior.date+' '+prior.value+'점 대비 '+(delta>0?'+':'')+delta+'점 (계산)';
 return {date,value,url,source,prior,delta,hold,alternate,edition,...(id==='cnn_fear_greed'?{published:point.published}:{}),detail:[date+' 관측 '+value+'점 보고',change,hold,timing,'모델 제외']
  .filter(Boolean).join(' · ')};
}

export function trackerReference(id,input,fx,asOf){
 if(id==='usdkrw'&&(!input||input.source==='Federal Reserve H.10 DEXKOUS')){
  // 1.5 retains same-day Yahoo quotes separately, even when H.10 takes precedence.
  const source='Yahoo Finance KRW=X';
  const byDate=yahooFxEvidence(fx,asOf);
  const latest=[...byDate.keys()].filter(date=>!input||date>=input.date).sort().at(-1);
  const row=byDate.get(latest);
  if(row&&validDay(asOf)&&!fx.fallbackFailed){
   const same=byDate.get(input?.date);
   const note=['보조 환율 · 연준 H.10 비교 이력에 합산하지 않음'];
   if(same&&!input.private&&input.estimated!==true&&Number.isFinite(input.fields?.[0])){
    const current=input.fields[0];
    const compare=(q,h10)=>q.date+' 같은 날짜 보고값 · 연준 H.10 '+h10.toFixed(2)+' / Yahoo Finance KRW=X '+q.value.toFixed(2)+' KRW/USD';
    const prior=byDate.get(input.previousDate);
    const paired=prior&&prior.date<same.date&&input.publicSourceUrl&&Number.isFinite(input.previousValue)&&
     Date.parse(same.date)-Date.parse(prior.date)<=7*86400000&&
     ![...byDate].some(([date,q])=>date>prior.date&&date<=same.date&&(!q||q.breakBefore||date<same.date));
    if(paired)note.push(compare(prior,input.previousValue));
    note.push(compare(same,current)+' · 관측 시각·기준 별도');
    if(paired){
     const direction=delta=>['하락','보합','상승'][Math.sign(delta)+1];
     note.push(prior.date+' → '+same.date+' · 반올림 전 기준 · H.10 '+direction(current-input.previousValue)+
      ' / KRW=X '+direction(same.value-prior.value));
    }
   }
   if(input&&row.date>input.date)note.push(row.date+' 보조 보고값은 모델 입력일 이후 · 방향 계산 제외');
   return {date:row.date,display:row.value.toFixed(2)+' KRW/USD',kind:'보고',source,
    url:'https://whsmac.github.io/investlab-test-pages/data/recent-usdkrw-history.json',note:note.join(' · ')};
  }
 }
 const r=publicSnapshot(id,asOf);
 if(!r)return null;
 const monthly=/^(m2|cpi_.+|ppi_.+|pce_.+)$/.test(id);
 // A dated press item can have no underlying observation date. Preserve
 // the explicit date label and never infer publication from a quote date.
 const datedReport=r.asOf==null?r.note?.match(/^(\d{4}-\d{2}-\d{2}) (발표|보도)/):null;
 const date=monthly?r.asOf.slice(0,7):r.asOf??datedReport?.[0]??'관측일 미확인';
 const published=r.published??datedReport?.[1];
 const publicationKind=datedReport?.[2]??(['retail_buying','algo_buying','pension_buying','hbm_price','gpu_price','sox_forward_pe'].includes(id)?'보도':'발표');
 const value=inflation.test(id)?r.value.toFixed(1):id==='sox'?r.value.toFixed(2):r.value;
 const display=r.display??[value,r.unit].join(' ');
 const indexMismatch=id==='nasdaq100'&&input?.date===date&&Number.isFinite(input.fields?.[0])&&
  input.fields[0].toFixed(2)!==r.value.toFixed(2);
 const indexMatch=id==='nasdaq100'&&input?.date===date&&Number.isFinite(input.fields?.[0])&&!indexMismatch;
 const afterClose=asOf&&/^\d{4}-\d{2}-\d{2}/.test(date)&&date.slice(0,10)>asOf;
 const conflictingMood=id==='cnn_fear_greed'&&date===cnnTracker.date;
 const nq=id==='nasdaq100_futures'?NQ_RTH_REFERENCE:null;
 const other=nq?.points.find(p=>p.date===date);
 const conflict=!!(indexMismatch||conflictingMood||r.conflict||(other&&other.value!==r.value));
 const closePair=closeComparison(id,r),periodChange=publicChange(id,r,asOf);
 const release=releaseNote(id,r,asOf);
 const comparisonHold=periodChange?.gap?periodChange.label:
  !periodChange&&!closePair&&comparisonLimits[id]?'비교 보류 · '+comparisonLimits[id]:undefined;
 const session=comparisonHold&&sessionEvidence(id,asOf);
 const supplement=(comparisonHold||['gpu_price','algo_buying','sp500_forward_pe'].includes(id))&&(session?.note??supplementalBasis(id,r,asOf,periodChange?.gap));
 const note=[closePair?.note,conflictingMood&&'트래커 화면 확인 · 2차 자료 조회별 불일치',afterClose&&'참고 표기일이 전망 기준일보다 늦음',release.note,periodChange?.note,!periodChange&&comparisonHold,supplement&&'별도 참고 · '+supplement,comparison(id,r,asOf),publicationNote(r.published,asOf,''),indexMatch&&'같은 날짜 모델 입력과 소수 둘째 자리 일치',indexMismatch&&'같은 날짜의 모델 입력 '+input.fields[0].toFixed(2)+'pt와 다름 · 원표 대조 전 · 입력값 유지'].filter(Boolean).join(' · ');
 const comparisonUrl=id==='nasdaq100_growth_margin'?NDX_Q3_REFERENCE.url:
  id==='nasdaq100_forward_pe'?NDX_XTB_REPORT.source:
  ['cdx_ig','cdx_hy'].includes(id)?CDX_NEW_REPORT.url:null;
 const comparisons=referenceComparisons(id,asOf);
 if(id==='hbm_price')comparisons.push(...stackReferences(asOf));
 comparisons.push(...flowContext(id,asOf),...ntmReference(id,asOf));
 if(!conflict&&['sofr','us2y','fed_target_range'].includes(id)){
  const snapshot=key=>key===id?r:publicSnapshot(key,asOf);
  const context=rateContext(asOf,snapshot('sofr'),snapshot('us2y'),snapshot('fed_target_range'));
  if(context)comparisons.push(...context);
 }
 comparisons.push(...historyReferences(id,asOf),...indexReferences(id,asOf),...scalarReferences(id,asOf));
 if(r.report)comparisons.push({source:r.report.source,url:r.report.url,
  detail:r.report.published+' 보도 · '+date.slice(0,10)+' 관측 재확인 · 최초 게시일 미확인 · 추가 관측 제외'+publicationNote(r.report.published,asOf)});
 if(session)comparisons.push(...session.rows);
 const close=CLOSE_CROSSCHECK.rows.find(p=>p.id===id);
 if(closePair&&r.points[0].sourceUrl&&r.points[0].sourceUrl!==close?.fredUrl){
  const prev=r.points[0];
  comparisons.push({source:r.source,url:prev.sourceUrl,detail:prev.date+' 보고 종가 '+prev.value.toFixed(2)+' pt · '+r.changeBasis+' 비교 기준'+observationTiming(prev.date,asOf)});
 }
 if(nq&&other){
  // Keep the next day's report visible as a later citation, but do not
  // include it in the count or maximum for the selected forecast date.
  const through=validDay(asOf)&&asOf<date?asOf:date;
  const history=publicIndexReference(id,'3y');
  const shared=pairedReports(history.points,nq.points,through);
  const peak=shared.reduce((best,p)=>!best||p.difference>best.difference?p:best,null);
  const timing=' · '+reviewDay+' 대조 · 모델 입력 제외'+reviewNote(reviewDay,asOf);
  for(const {date:day,first,second,difference} of shared.slice().reverse()){
   const row=session?.rows.find(p=>p.url===first.sourceUrl&&p.detail.startsWith(day+' '));
   const detail=day+' 정규장 마감 '+first.value.toFixed(2)+' pt 보고 · Little Bird Trading '+
    second.value.toFixed(2)+' pt · 출처 간 절대 차이 '+difference.toFixed(2)+' pt · 등락폭 아님'+timing;
   const entry={detail,comparisonSource:nq.source,comparisonUrl:second.sourceUrl??nq.url};
   if(row)Object.assign(row,entry);
   else comparisons.push({source:history.source,url:first.sourceUrl,...entry});
  }
  const later=nq.points.filter(p=>p.date>through&&(p.date===date||p.date===nq.asOf))
   .map(p=>p.date+' 정규장 마감 보고 '+p.value.toFixed(2)+' pt'+observationTiming(p.date,asOf));
  comparisons.push({source:nq.source,url:nq.url,detail:[through+'까지 '+pairSummary(shared),
   nqCoverage(history,nq,through),
   peak&&'최대 절대 차이 '+peak.date+' '+peak.difference.toFixed(2)+' pt',
   '월물·롤 기준 및 CME 정산가 미확인 · 수익률과 모델 입력 제외 · '+reviewEdition+reviewNote(reviewDay,asOf),
   ...later].filter(Boolean).join(' · ')});
 }
 const later=laterClose(id,asOf);
 if(later)comparisons.push(later);
 // 1.5 only supplies this change for a verified market week. Keep the
 // weekly return out of the daily change field and out of v3.
 if(closePair&&validDay(asOf)){
  const week=publicIndexReference(id,'1w'),start=week.points[0];
  if(start?.sourceUrl&&start.value>0&&Number.isFinite(week.change)&&week.asOf<=asOf&&
     week.asOf===r.asOf&&week.value===r.value&&week.url===r.url&&
     Date.parse(week.asOf)-Date.parse(start.date)===7*86400000){
   comparisons.push({source:week.source,url:start.sourceUrl,
    detail:start.date+' 보고 종가 '+start.value.toFixed(2)+' pt → '+week.asOf+' '+week.value.toFixed(2)+
     ' pt · 1주 '+(week.change>0?'+':'')+week.change.toFixed(2)+'% · '+week.points.length+'개 확인 종가 · 모델 입력 제외'});
  }
 }
 if(id==='dow'&&(later||r.changeBasis==='직전 확인 종가 대비')){
  const month=publicIndexReference(id,'1m'),start=month.points[0];
  if(Number.isFinite(month.change)&&start?.sourceUrl&&month.url===(later?.url??r.url)){
   comparisons.push({source:month.source,url:start.sourceUrl,
    detail:start.date+' 보고 종가 '+start.value.toFixed(2)+' pt → '+month.asOf+' '+month.value.toFixed(2)+
     ' pt · 1개월 '+(month.change>0?'+':'')+month.change.toFixed(2)+'% · 중간 거래일 보간 없음'+(later?' · 전망 기준일 이후':'')+' · 모델 입력 제외'});
  }
 }
 const priorMatch=close&&input?.previousDate===CLOSE_CROSSCHECK.date&&Number.isFinite(input.previousValue)&&input.publicSourceUrl;
 const priorMismatch=priorMatch&&input.previousValue.toFixed(2)!==close.fredClose.toFixed(2);
 if(close){
  // Only cite the public FRED observation. The local worksheet stays private.
  comparisons.push({source:'FRED · '+close.symbol,url:close.fredUrl,
   detail:CLOSE_CROSSCHECK.date+' 종가 '+close.fredClose.toFixed(2)+'pt 보고 · '+close.fredUpdated+' 갱신'+
    (priorMatch?(priorMismatch?' · 모델 직전 보고값과 불일치 · 원표 대조 필요':' · 모델 직전 보고값과 소수 둘째 자리 일치'):'')+
    (asOf&&CLOSE_CROSSCHECK.checkedOn>asOf?' · 전망 기준일 이후 대조':'')});
 }
 comparisons.push(...indexSourceReviews(id,asOf));
 const priorLabel=closePair?.priorLabel??periodChange?.priorLabel;
 const priorEvidence=closePair?.priorEvidence??periodChange?.priorEvidence;
 return {...(priorLabel?{priorLabel}:{}),...(priorEvidence?{priorEvidence}:{}),cutoff:!input?sentimentCutoff(id,r,asOf):undefined,...(validDay(published)?{published,publicationKind}:{}),
  ...(r.finraReview?{finraReview:r.finraReview}:{}),
  ...(r.modelDateProof?{modelDateProof:r.modelDateProof}:{}),
  ...(r.report?{report:r.report}:{}),comparisonHold,lateRelease:release.late,changeLabel:closePair?.label??periodChange?.label,closeChange:closePair?.label,comparisons,comparisonUrl,date,display,kind:id==='sp500_forward_pe'?'보고/선행 추정':r.kind,source:r.source,url:r.url,note,conflict:conflict||!!priorMismatch};
}
