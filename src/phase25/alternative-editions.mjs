import {sxmArchive,novemberSxm} from './gpu-months.mjs';
import {stackSource,stackUrls} from './hbm-stack.mjs';
import {ntmUrls} from './ntm-reference.mjs';
import {flowContextUrls} from './flow-context.mjs';
import {riskContext} from './risk-context.mjs';
import {extendedCalendar} from './release-calendar.mjs';
import {PUBLIC_HOSTED_RISK,hostedRiskChart} from '../market/phase15-public-scalar-history.mjs';
import {reviewReceipts} from './review-receipts.mjs';
import {indexSourceReviews} from './index-source-reviews.mjs';
import {INDICATORS} from '../market/phase15-registry.mjs';
import {nqTimingUrl,esUpdatesUrl,tffSampleUrl,cftcWeeklyUrl,cftcArchive,cftcCurrentUrl} from './archived-reports.mjs';
import {NDX_XTB_REPORT} from '../market/phase15-ndx-valuation-report.mjs';
import {indexCalendar} from './index-sessions.mjs';
import {BTC_ETF_HISTORY_DOC} from '../market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174} from '../market/phase15-btc-farside-audit.mjs';
import {scalarSources} from './scalar-reference.mjs';
import {historySeries} from './public-history-reference.mjs';
import {cnnTracker} from './cnn-tracker.mjs';
import {TRACKER_FACT_SPECS} from '../market/phase15-tracker-fact-policy.mjs';
import {CURATED_REPORTS,curatedEditions} from '../market/phase15-curated-report-policy.mjs';
import {ndxEstimateOrigin} from './ndx-estimate.mjs';
import {HY_BOUNDARY_SOURCES} from '../market/phase15-hy-boundary-local-report.mjs';
import {SOX_PE_REPORT_SOURCES} from '../market/phase15-sox-public-pe-reference.mjs';
import {spxBoyce} from './valuation-history.mjs';
import {annual} from './earnings.mjs';
import {hostedIndexReference,publicIndexReference,BTC_UTC_CLOSE_REFERENCE,NQ_RTH_REFERENCE,NQ_YAHOO_PUBLIC_ACCESS} from '../market/phase15-index-public-history.mjs';
import {chipReferences,waferReport} from './chip-references.mjs';
import {Z1_MARGIN_ALTERNATIVE,Z1_MARGIN_SOURCE,Z1_MARGIN_SERIES,quarterOrdinal} from '../market/phase15-z1-margin-policy.mjs';
import {Z1_FLOWS,Z1_FLOW_DISPLAY_UNIT,Z1_FLOW_UNIT} from '../market/phase15-z1-flow-policy.mjs';
import {BOK_MEMORY_ALTERNATIVE,BOK_MEMORY_SERIES,BOK_MEMORY_SOURCE,BOK_MEMORY_PROVIDER} from '../market/phase15-bok-memory-policy.mjs';
import {CDX_LATEST_PUBLIC} from '../market/phase15-cdx-public-daily.mjs';
import {NDX_Q3_REFERENCE,PUBLIC_GAP_REFS,TF_SERVER_CONTRACT_SECONDARY as tf,CFM_SERVER_CONTRACT_FORECAST,NDX_SIBLIS_REFERENCE,GS_FLOW,CDX_LCH_REFERENCE,CDX_NEW_REPORT,ICI_DOMESTIC,ICI_COMBINED_DOMESTIC,BNP_FORWARD_PE_REFERENCE as bnp,CDX_LCH_IG_FOLLOWUP,CDX_LCH_HY_FOLLOWUP} from '../market/phase15-public-gap-followup.mjs';
import {IRATES_CDX_SOURCE,IRATES_CDX_PROVIDER} from '../market/phase15-irates-cdx-policy.mjs';
import {NDX_Q3_PRESEASON,HBM_SPOT_REPORT,CTA_EARLIER_REPORTS,RETAIL_REPORT,NDX_KRUNGSRI_EPS,GPU_DIRECT_OFFER,CTA_CORROBORATED_REFERENCE,PENSION_MID_REVISION,CTA_PUBLIC_REFERENCE,PENSION_NOVEMBER_REPORT,PENSION_PRIOR_REPORTS,PENSION_REPORTS,PENSION_REVISION_REFERENCE} from '../market/phase15-use-followup.mjs';
import {HBM4_PRIOR_CONTRACT_REPORT,SENTIMENT_PUBLIC,HBM_GB_REPORTS,HBM_LTA_RANGE_REFERENCE,NDX_SIGNAL_FRESCO_PE,CDX_MATTERFACT_HISTORY,NDX_BOYCE_PE,NDX_NTM_EARNINGS_FORECAST,CNN_PENDING_CLOSE,GPU_BUYSELLRAM_SAMPLE,GPU_SOLD_SAMPLE_MONTHS,GPU_EXECUTED_ROLLING,BOFA_CLIENT_FLOW,GPU_RETAIL_OFFER_REFERENCE,GPU_PUBLIC_MONTHS,GPU_PUBLIC_MTD,NDX_SIBLIS_SEPT,NDX_STERLING_EPS,NDX_CY_ESTIMATE,NDX_QUARTER_REPORT,NDX_Q2_OFFICIAL,NDX_Q2_EARNINGS_RELEASES,NDX_Q3_BREADTH,NDX_Q3_OFFICIAL_REPORTS,NDX_NET_INCOME_Q_REPORT,NASDAQ_NTM,SOX_NTM,CDX_TERMINALFIN,LIPPER_US_EQUITY,CNN_BENZINGA_HISTORY,CNN_CLOSE_CORROBORATION,CNN_CLOSE_REFERENCE,HBM_PUBLIC_METHOD} from '../market/phase15-use-followup.mjs';
import {CLOSE_CROSSCHECK} from '../market/phase15-close-crosscheck.mjs';
import {dashboardReference} from '../market/phase15-dashboard-reference.mjs';
import {WTS_SOX_REPORT} from '../market/phase15-sox-wts-public-reference.mjs';
import {DEFINITION_NOTES,PUBLIC_FACTS} from '../market/phase15-public-evidence.mjs';
import {validDay} from '../market/phase15-model.mjs';
import {adjacentPeriods,pendingReason,publicationDay} from './observation-status.mjs';

const indexUnit='지수 (2020=100)';
function definition(id){
 if(Object.hasOwn(BOK_MEMORY_SERIES,id))return {series:BOK_MEMORY_SERIES[id],monthly:true,description:BOK_MEMORY_ALTERNATIVE[id],
  source:BOK_MEMORY_PROVIDER,url:BOK_MEMORY_SOURCE,unit:indexUnit,note:'국내 생산자물가지수 · 달러 거래가격과 구분'};
 const flow=Object.hasOwn(Z1_FLOWS,id);
 if(!flow&&id!=='margin_debt')return null;
 return {series:flow?Z1_FLOWS[id].series:Z1_MARGIN_SERIES,flow,source:'Federal Reserve Board',
  description:flow?Z1_FLOWS[id].alternative:Z1_MARGIN_ALTERNATIVE,
  url:Z1_MARGIN_SOURCE,unit:flow?Z1_FLOW_DISPLAY_UNIT:'USD 백만',
  note:flow?'계절조정 연율 ÷ 4 · 일별 매매와 구분 · 기관·연기금 합산 제외':'가계·비영리 분기말 부채 · FINRA 월말 잔고와 구분'};
}

const alternativeSeries=[...Object.values(BOK_MEMORY_SERIES),Z1_MARGIN_SERIES,
 ...Object.values(Z1_FLOWS).map(r=>r.series)];

// Several series share the same file and unit. Check optional identifiers
// before attributing a restored row to a particular sector or memory type.
function matchesDefinition(row,id,spec){
 return [row.series,row.seriesId].every(v=>v==null||v===spec.series)&&
  (typeof row.alternativeDefinition!=='string'||row.alternativeDefinition===spec.description)&&
  (!spec.flow||row.basis==null||row.basis===Z1_FLOWS[id].basis);
}

// Imports may lose the alternativeDefinition flag. Never promote a known
// proxy by changing just its eligibility flag or its display name.
// Match public articles even when exported with tracking links or PDF page anchors.
function referenceSet(values){
 return new Set(values.filter(Boolean).map(referenceKey));
}
function referenceKey(value){
 if(typeof value!=='string')return value;
 value=value.trim();
 if(!/^https?:/i.test(value))return value;
 try{
  const url=new URL(value);
  url.hash='';
  for(const key of [...url.searchParams.keys()])if(/^(utm_.*|fbclid|gclid|ampMode)$/i.test(key))url.searchParams.delete(key);
  url.pathname=url.pathname.replace(/\/$/,'');
  url.searchParams.sort();
  return url.href;
 }catch{return value;}
}
const creditReferences=referenceSet([IRATES_CDX_SOURCE,IRATES_CDX_PROVIDER,CDX_LATEST_PUBLIC.source,CDX_LATEST_PUBLIC.url,CDX_LATEST_PUBLIC.crosscheck,
 CDX_TERMINALFIN.methodUrl,...[CDX_MATTERFACT_HISTORY,CDX_LCH_REFERENCE,CDX_LCH_IG_FOLLOWUP,CDX_LCH_HY_FOLLOWUP,CDX_NEW_REPORT,CDX_TERMINALFIN].flatMap(r=>[r.source,r.url])]);
const fundReports=[...LIPPER_US_EQUITY.points,...LIPPER_US_EQUITY.otherVintages,LIPPER_US_EQUITY.priorVintage];
const clientReferences=referenceSet([BOFA_CLIENT_FLOW,BOFA_CLIENT_FLOW.direction,BOFA_CLIENT_FLOW.weekly,BOFA_CLIENT_FLOW.ytd].flatMap(r=>[r.source,r.url]));
const fundReferences=referenceSet([nqTimingUrl,esUpdatesUrl,tffSampleUrl,riskContext.NDX.annual.archive,riskContext.NDX.annual.extra,cftcWeeklyUrl,ICI_DOMESTIC.source,ICI_DOMESTIC.url,ICI_COMBINED_DOMESTIC.source,ICI_COMBINED_DOMESTIC.url,...fundReports.map(r=>r.url)]);
export const valuationLinks=Object.freeze({
 nasdaq100_forward_pe:'https://dollarliquidity.com/en/valuation/nasdaq-100-forward-pe',
 sox_forward_pe:'https://dollarliquidity.com/en/valuation/semiconductor-forward-pe',
 trailing:'https://chartrow.com/nasdaq-100/pe-ratio',
 weekly:'https://historyofmarket.com/nasdaq/ndx-forward-pe/'
});
export const gpuRentalUrl='https://gpuledger.dev/gpus/h100-pcie/';
const valuationEditions=[WTS_SOX_REPORT,...NASDAQ_NTM,...SOX_NTM,NDX_SIBLIS_SEPT,NDX_SIBLIS_REFERENCE,
 NDX_CY_ESTIMATE,NDX_BOYCE_PE,NDX_SIGNAL_FRESCO_PE];
const valuationReports=referenceSet([...ntmUrls,NDX_XTB_REPORT.source,SOX_PE_REPORT_SOURCES.corgi.url,bnp.source,bnp.ntm.url,bnp.monthOnly.url,...bnp.tablePoints.map(r=>r.url),
 ...Object.values(valuationLinks),...valuationEditions.flatMap(r=>[r.url,r.source])]);
// The Longbridge headline is EPS growth only, not a growth/margin pair.
const earningsReports=referenceSet([NDX_Q3_REFERENCE.url,NDX_Q3_PRESEASON.url,NDX_KRUNGSRI_EPS.url,dashboardReference({id:'nasdaq100_growth_margin'},'1Y')?.url,NDX_CY_ESTIMATE.url,NDX_QUARTER_REPORT.url,NDX_Q2_OFFICIAL.url,
 NDX_NET_INCOME_Q_REPORT.url,NDX_Q3_BREADTH.url,...NDX_Q2_EARNINGS_RELEASES.map(r=>r.url),...NDX_Q3_OFFICIAL_REPORTS.map(r=>r.url),NDX_STERLING_EPS.url,NDX_STERLING_EPS.source,NDX_NTM_EARNINGS_FORECAST.url,NDX_NTM_EARNINGS_FORECAST.source]);
export const chipSourceLabels=Object.freeze({
 gpuOffer:'Aliteq / GPU Poet',
 gpuRental:'GPU Ledger · H100 PCIe',
 gpuMonth:'GPU Poet · H100 PCIe',
 hbmRange:'VLSI Korea Market · 개별 범위 페이지',
 hbmChart:'MemoryIndex · HBM3E 36GB 과거 차트',
});
const gpuReferences=referenceSet([
 sxmArchive.url,sxmArchive.source,novemberSxm.url,novemberSxm.source,
 ...curatedEditions('gpu_price').flatMap(r=>[r.url,r.original]),
 chipSourceLabels.gpuOffer,chipSourceLabels.gpuRental,chipSourceLabels.gpuMonth,...chipReferences.gpu_price.map(r=>r.source),
 GPU_DIRECT_OFFER.source,GPU_EXECUTED_ROLLING.askComparison.source,GPU_EXECUTED_ROLLING.askComparison.later.source,
 GPU_BUYSELLRAM_SAMPLE.source,GPU_BUYSELLRAM_SAMPLE.url,
 ...GPU_PUBLIC_MONTHS.map(p=>p.sourceUrl),GPU_SOLD_SAMPLE_MONTHS.methodUrl,
 GPU_SOLD_SAMPLE_MONTHS.url,GPU_SOLD_SAMPLE_MONTHS.source,GPU_DIRECT_OFFER.url,GPU_DIRECT_OFFER.datedSource,gpuRentalUrl,GPU_EXECUTED_ROLLING.askComparison.url,GPU_EXECUTED_ROLLING.askComparison.later.url,
 ...DEFINITION_NOTES.filter(r=>r.key==='gpu_price@value_source').map(r=>r.corroboration),
 ...GPU_EXECUTED_ROLLING.points.flatMap(p=>[p.source,p.url,p.corroboration?.url].filter(Boolean)),GPU_RETAIL_OFFER_REFERENCE.source,GPU_RETAIL_OFFER_REFERENCE.url,GPU_PUBLIC_MTD.url]);
export const hbmEstimate=Object.freeze({
  checked:'2026-12-29',source:'MemoryIndex · HBM3E 36GB',url:'https://memoryindex.io/why-are-ram-prices-so-high',
  detail:'2026-12-29 페이지 표시 · 2,103 USD 추정 · 원관측일 미확인 · 장기 계약가와 산정 기준이 달라 시계열 연결 제외'
});
export const hbmRangeSeries='https://market.vlsi.kr/ko/markets/memory/series/hbm3e-36gb-stack-lta/';
const hbmReferences=referenceSet([stackSource,...stackUrls,
 chipSourceLabels.hbmRange,chipSourceLabels.hbmChart,HBM_PUBLIC_METHOD.source,HBM_LTA_RANGE_REFERENCE.originalSource,
 HBM_SPOT_REPORT.source,HBM_SPOT_REPORT.corroboration.source,
 HBM4_PRIOR_CONTRACT_REPORT.corroboration.originalURL,...chipReferences.hbm_price.map(r=>r.source),hbmRangeSeries,HBM_LTA_RANGE_REFERENCE.originalURL,HBM_SPOT_REPORT.url,
 HBM_SPOT_REPORT.corroboration.url,...HBM_GB_REPORTS.flatMap(r=>[r.source,r.url]),HBM_PUBLIC_METHOD.excludedURL,HBM_PUBLIC_METHOD.url,
 HBM_LTA_RANGE_REFERENCE.url,HBM_LTA_RANGE_REFERENCE.source,hbmEstimate.url,hbmEstimate.source]);
// Reject source reports even when a reimport drops its forecast flag.
// Strip link fragments and tracking parameters, keeping the article path.
const articleKey=v=>typeof v==='string'?referenceKey(v).split(/[?#]/,1)[0].replace(/\/$/,''):null;
const forecastArticles=new Set([
 ...flowContextUrls,
 ...PUBLIC_FACTS.filter(f=>['retail_buying','institutional_buying','pension_buying'].includes(f.id)&&f.kind?.includes('추정')).flatMap(f=>[f.url,...(f.corroboration??[])]),
 GS_FLOW.url,CTA_CORROBORATED_REFERENCE.corroboration.url,CTA_CORROBORATED_REFERENCE.modelDateSource.url,
 PENSION_MID_REVISION.corroboration.url,PENSION_MID_REVISION.alternate.url,...[...CTA_EARLIER_REPORTS,...CTA_PUBLIC_REFERENCE.points].map(r=>r.url),CTA_PUBLIC_REFERENCE.separate.url,CTA_PUBLIC_REFERENCE.latestRange.url,RETAIL_REPORT.url,
 PENSION_NOVEMBER_REPORT.url,PENSION_PRIOR_REPORTS.month.url,PENSION_PRIOR_REPORTS.quarter.url,PENSION_PRIOR_REPORTS.quarter.corroborationUrl,
 PENSION_REVISION_REFERENCE.url,PENSION_REVISION_REFERENCE.priorBreakdown.url,...PENSION_REPORTS.map(r=>r.url)
].map(articleKey).filter(Boolean));
// Share the displayed secondary links with the import guard, including
// the old escaped Finhacker URL in previously exported CSV files.
export const cnnSnapshots=Object.freeze([{
  date:'2026-12-29',source:'FGScore · CNN 2차 표시',url:'https://fgscore.com/en',
  detail:'2026-12-29 기준 · 49점 보고 · 동일 날짜 참고용 · 공식 종가 및 연속 이력 미확인'
 },{
  date:'2026-12-30',source:'FearGreedFlow · CNN 2차 표시',url:'https://feargreedflow.com/fear-and-greed-index-today',
  detail:'2026-12-30 조회 · 2026-12-29 보고 49.1점 / 51.3점 · 2026-12-30 장중 49점 / 51.4점 · 조회별 불일치로 종가 미확정'
 },{
  date:'2026-12-30',source:'Finhacker · CNN 2차 표시',url:CNN_PENDING_CLOSE.sources.find(p=>p.source==='Finhacker').url,
  detail:'2026-12-30 03:40 ET · 49점 보고 · 미국 정규장 종가 미확인'
 },...CNN_PENDING_CLOSE.sources.map(p=>({
  date:CNN_PENDING_CLOSE.asOf,source:p.source+' · CNN 2차 표시',url:p.url,
  detail:CNN_PENDING_CLOSE.asOf+' 기준 · '+p.value+'점 '+CNN_PENDING_CLOSE.kind+' · '+p.basis+
   ' · 공식 종가 미확인 · 마감 이력 제외'
 })),{
  date:'2026-12-30',source:'SPXSet · CNN 2차 표시',url:'https://www.spxset.com/',
  detail:'2026-12-30 01:00 UTC · 49.1점 보고 · 동일 관측 구간의 재표시로 추가 집계 제외'
 }]);
const secondaryCloses=referenceSet([cnnTracker.source,cnnTracker.url,SENTIMENT_PUBLIC.cnn_fear_greed.url,SENTIMENT_PUBLIC.cnn_fear_greed.source,
 'https://www.finhacker.cz/en/fear-and-greed-index-historical-%20data-and-chart/',
 ...cnnSnapshots.flatMap(r=>[r.source,r.url]),CNN_BENZINGA_HISTORY.source,CNN_BENZINGA_HISTORY.excluded.url,...CNN_BENZINGA_HISTORY.points.map(p=>p.url),
 CNN_CLOSE_REFERENCE.source,CNN_CLOSE_REFERENCE.url,CNN_CLOSE_CORROBORATION.source,CNN_CLOSE_CORROBORATION.url]);
const chipLinks=new Map(Object.entries(chipReferences).map(([id,rows])=>[id,referenceSet([
 ...(id==='nand_price'?[waferReport.url,waferReport.source]:[]),
 ...(id==='dram_price'?[tf.source,tf.corroboration.source,tf.channelUrl,tf.primaryUrl]:[]),
 ...rows.map(r=>r.url),...(['dram_price','nand_price'].includes(id)?[CFM_SERVER_CONTRACT_FORECAST.source]:[])
])]));
// Only the comparison page exported by the UI, never the original data files.
const closePages=Object.fromEntries(CLOSE_CROSSCHECK.rows.map(r=>{
 const ref=publicIndexReference(r.id,'1d');
 return [r.id,referenceSet(ref?[r.fredUrl,ref.url]:[r.fredUrl])];
}));
// CSV imports can lose the reference-only flag. Preserve both endpoints
// of the dashboard pair and its successor, including the previous article.
function closeLinks(id){
 const pairs=[dashboardReference({id},'1Y'),publicIndexReference(id,'1d'),
  hostedIndexReference(id,'1d'),publicIndexReference(id,'3y')];
 // A comparison URL alone is not proof of a verified local history file.
 return referenceSet([...(closePages[id]??[]),
  ...indexSourceReviews(id).flatMap(r=>[r.url,r.comparisonUrl]),...pairs.flatMap(r=>[r?.url,...(r?.points??[]).map(p=>p.sourceUrl)]),
  publicIndexReference(id,'1w').points[0]?.sourceUrl,
  id==='dow'?publicIndexReference(id,'1m').points[0]?.sourceUrl:null]);
}
function sessionLinks(id){
 // A URL-only import can also point to an older sparse public report.
 const ref=publicIndexReference(id,'3y');
 const alternate=id==='btc'?BTC_UTC_CLOSE_REFERENCE:NQ_RTH_REFERENCE;
 const notices=id==='nasdaq100_futures'?[NQ_YAHOO_PUBLIC_ACCESS.url,NQ_YAHOO_PUBLIC_ACCESS.cmeUrl]:
  [PUBLIC_GAP_REFS.btc.url,PUBLIC_GAP_REFS.btc.source];
 return referenceSet([ref.source,...ref.points.map(p=>p.sourceUrl),alternate.source,alternate.url,...notices]);
}
// Conflicting overview and provider reconciliation records are not observations.
// Keep the daily NDX history and independently verified ETF feeds separate.
export const ndxOverview=Object.freeze({
 source:'Nasdaq Global Indexes · Overview',url:'https://indexes.nasdaq.com/Index/Overview/NDX'
});
export const etfComparisonSource='Farside / CoinBoss';
// The retrospective FRED display files and the dated BTC snapshot carry
// no verified first-availability times. Do not block other provider editions.
const historyLinks=new Map([...historySeries].map(([id,rows])=>{
 const {sourceUrl,upperUrl,source}=rows[0];
 return [id,referenceSet([sourceUrl,upperUrl,source])];
}));
for(const [id,s] of scalarSources)historyLinks.set(id,referenceSet([s.url]));
// The same comparison is shown under three indicators. A CSV may retain
// only a companion link. Keep the original NY Fed API route independent.
const rateDisplays=referenceSet([...historyLinks.get('fed_target_range'),
 ...historyLinks.get('sofr'),'https://fred.stlouisfed.org/data/DGS2']);
const excludedReferences=Object.freeze({
 ...closePages,
 nasdaq100:referenceSet([...(closePages.nasdaq100??[]),ndxOverview.source,ndxOverview.url]),
 btc_etf:referenceSet([BTC_ETF_HISTORY_DOC,etfComparisonSource,FARSIDE_B174.sourceUrl,indexCalendar.source,indexCalendar.url]),
 sofr:rateDisplays,fed_target_range:rateDisplays,
 us2y:referenceSet([...rateDisplays,publicIndexReference('us2y','1d').url]),
 dow:closeLinks('dow'),nasdaq:closeLinks('nasdaq'),sox:closeLinks('sox'),
 hy_spread:referenceSet(HY_BOUNDARY_SOURCES.filter(r=>r.asOf==='2026-12-24').map(r=>r.url)),
 sp500_forward_pe:referenceSet([spxBoyce.sourceUrl,PUBLIC_GAP_REFS.sp500_forward_pe.url]),
 sp500_growth_margin:referenceSet([annual.url,dashboardReference({id:'sp500_growth_margin'},'1Y')?.url]),
 btc:sessionLinks('btc'),nasdaq100_futures:sessionLinks('nasdaq100_futures'),
 cdx_ig:creditReferences,cdx_hy:creditReferences,
 nasdaq100_forward_pe:valuationReports,sox_forward_pe:valuationReports,
 nasdaq100_growth_margin:earningsReports,cnn_fear_greed:secondaryCloses,
 fear_greed:referenceSet([SENTIMENT_PUBLIC.fear_greed.crosscheck,SENTIMENT_PUBLIC.fear_greed.url]),
 hbm_price:hbmReferences,gpu_price:gpuReferences
});
// A restored comparison can carry the destination ticker but lose its
// reference flag. Match only known URLs, never a provider name alone.
const tracker=INDICATORS.filter(d=>d.tracker);
export const directSeries=Object.freeze(['nasdaq100','sp500','us10y','wti','usdkrw']);
const ndxHistory=referenceKey(dashboardReference({id:'nasdaq100'},'1Y')?.url);
const comparisonUrls=referenceSet([cftcArchive.url,cftcCurrentUrl,SENTIMENT_PUBLIC.vix.url,
 ...extendedCalendar.map(entry=>entry[4]),
 ...Object.values(PUBLIC_HOSTED_RISK).map(r=>hostedRiskChart(r).image),
 ...['cpi_headline','cpi_core','ppi_headline','ppi_core','pce_headline','pce_core']
  .flatMap(id=>PUBLIC_GAP_REFS[id].points.map(p=>p.sourceUrl)),
 ...reviewReceipts.filter(r=>!directSeries.includes(r.id)).map(r=>r.url),
 ...tracker.filter(d=>!directSeries.includes(d.id)).map(d=>dashboardReference(d,'1Y')?.url)]);
for(const links of [...Object.values(excludedReferences),...historyLinks.values(),...chipLinks.values(),
 clientReferences,fundReferences,forecastArticles]){
 for(const key of links)if(/^https?:/.test(key))comparisonUrls.add(key);
}
// A bare CSV path no longer identifies the instrument on a search page.
// Reject that path as direct price evidence, but keep distinct queries separate.
const strippedUrls=new Set([...comparisonUrls].filter(key=>key.includes('?')).map(articleKey));
// The filenames of the saved valuation reports also survive CSV export.
const valuationIds=new Set(['nasdaq100_forward_pe','sox_forward_pe','sp500_forward_pe','nasdaq100_growth_margin','sp500_growth_margin']);
const reportPdfs=new Set([...valuationIds].flatMap(id=>[...excludedReferences[id]])
 .map(articleKey).filter(path=>/\.pdf$/i.test(path)));

// The owner CSV removes query strings, including the article identifier.
// Match the shortened path only together with the original provider and day.
const archivedReports=[
 ...Object.keys(CURATED_REPORTS).flatMap(id=>curatedEditions(id)),
 ...Object.values(TRACKER_FACT_SPECS).filter(s=>s.scalar).map(s=>({
  observation:s.asOf,provider:s.source,url:s.sourceUrl
 }))
];
function archivedObservation(row){
 if(row.curatedReport===true||row.trackerFact===true)return true;
 if(!row.date||!row.source)return false;
 return archivedReports.some(report=>row.date===report.observation&&row.source===report.provider&&
  [row.sourceUrl,row.url].some(url=>url===report.url.split('?')[0]||referenceKey(url)===referenceKey(report.url)));
}

export function alternativeInput(item){
 const spec=definition(item.id);
 const excluded=excludedReferences[item.id];
 const direct=directSeries.includes(item.id);
 const flowReport=item.id==='institutional_buying'||item.id==='algo_buying'||item.id==='pension_buying'||item.id==='retail_buying';
 function differs(r){
  if(!r)return false;
  // Identify stored proxies before routing by destination ID. A misplaced
  // ECOS row in the general PPI series must not become a model observation.
  if(archivedObservation(r)||ndxEstimateOrigin(r)||r.source===BOK_MEMORY_PROVIDER||[r.series,r.seriesId,r.source,r.url,r.sourceUrl,r.basis].some(v=>
    typeof v==='string'&&(v.startsWith(Z1_MARGIN_SOURCE)||v.startsWith(BOK_MEMORY_SOURCE)||
     alternativeSeries.some(code=>v.includes(code)))))return true;
  if(direct||valuationIds.has(item.id))for(const value of [r.sourceUrl,r.url,r.source]){
   if(typeof value!=='string'||!/^\s*https?:/i.test(value))continue;
   const key=referenceKey(value);
   if(direct&&(comparisonUrls.has(key)||strippedUrls.has(key)))return true;
   if(direct&&key===ndxHistory&&item.id!=='nasdaq100')return true;
   if(reportPdfs.has(key.split('?',1)[0]))return true;
  }
  const history=historyLinks.get(item.id);
  if(history&&[r.source,r.sourceUrl,r.url].some(v=>history.has(referenceKey(v))))return true;
  if(!spec&&!excluded&&!flowReport)return false;
  const chips=chipLinks.get(item.id);
  if(chips&&[r.source,r.sourceUrl,r.url].some(v=>chips.has(referenceKey(v))))return true;
  if((item.id==='institutional_buying'||item.id==='retail_buying')&&
     [r.source,r.sourceUrl,r.url].some(v=>clientReferences.has(referenceKey(v))))return true;
  if(flowReport&&[r.sourceUrl,r.url,r.source].some(v=>forecastArticles.has(articleKey(v))))return true;
  if(excluded)return [r.source,r.sourceUrl,r.url].some(v=>excluded.has(referenceKey(v)));
  if(!spec)return false;
  if((spec.monthly&&r.unit===indexUnit)||(spec.flow&&[Z1_FLOW_DISPLAY_UNIT,Z1_FLOW_UNIT].includes(r.unit)))return true;
  return item.id==='institutional_buying'&&[r.series,r.seriesId,r.source,r.url,r.sourceUrl,r.basis].some(v=>
   typeof v==='string'&&(fundReferences.has(referenceKey(v))||/\b(?:CFTC|TFF|13874A|209742|Lipper)\b/i.test(v)));
 }
 return differs(item)||differs(item.binding)||!!item.rows?.some(differs);
}

// Count publication days, not reconstructed vintages. Never emit levels.
export function alternativeEditions(item){
 if(item?.private!==true||item.modelEligible!==false||!item.rows?.length)return null;
 const {id,rows}=item,spec=definition(id);
 if(!spec||item.unit!==spec.unit||!matchesDefinition(item,id,spec))return null;
 const {series,source,url,monthly,flow,note}=spec;
 const estimated=!monthly;
 const releases=new Set();
 let pairs=0,undated=0,previous,priorRelease;
 for(const r of rows){
  if(!r||!matchesDefinition(r,id,spec)||r.source!==source||r.sourceUrl!==url||(r.estimated??item.estimated)!==estimated||
     (r.unit??item.unit)!==spec.unit||!Number.isFinite(r.value)||(!flow&&r.value<=0)||
     !validDay(r.date)||(monthly?!r.date.endsWith('-01'):!Number.isFinite(quarterOrdinal(r.date)))||
     (previous&&previous.date>=r.date)||(flow&&r.rawSaar!=null&&(!Number.isSafeInteger(r.rawSaar)||r.rawSaar/4!==r.value)))return null;
  const release=publicationDay(r);
  if(release===null||(release&&release<r.date)||
     (r.releaseDate!=null&&r.sourcePublishedOn!=null&&r.releaseDate!==r.sourcePublishedOn))return null;
  if(!release)undated++;
  else releases.add(release);
  if(previous&&release&&release===priorRelease&&!r.breakBefore&&!pendingReason(r)&&!pendingReason(previous)&&
     adjacentPeriods(monthly?'월간':'분기',previous,r))pairs++;
  previous=r;
  priorRelease=release;
 }
 const period=r=>monthly?r.date.slice(0,7):r.date;
 return {series,source,url,cadence:monthly?'월간':'분기',kind:monthly?'보고':'추정',first:period(rows[0]),last:period(previous),
  observations:rows.length,pairs,editions:releases.size,undated,latestRelease:[...releases].sort().at(-1),note};
}
