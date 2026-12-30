import {CDX_REVIEW} from './phase15-cdx-source-review.mjs';
import {NASDAQ_DEC17_PE_REPORTS} from './phase15-nasdaq-dec17-pe-report.mjs';
import {WTS_SOX_REPORT} from './phase15-sox-wts-public-reference.mjs';
import {DRAM_SPOT_PRIOR_REPORT} from './phase15-memory-spot-prior-report.mjs';
import {HEDGE_FUND_REPORT} from './phase15-hedge-fund-public-reference.mjs';
import {NDX_XTB_REPORT,NDX_XTB_PRIOR_PE} from './phase15-ndx-valuation-report.mjs';
import {inventoryReferences,pcCorroboration,leadTimeSource,ndxReferences} from './phase15-muse-b224-evidence.mjs';
import {MEMORY_PRIOR_SOURCES} from './phase15-memory-prior-local-report.mjs';
import {MEMORY_NEW_COORDS} from './phase15-memory-same-product-local-report.mjs';
import {DDR5_SOURCE} from './phase15-server-ddr5-contract-local-report.mjs';
import {SSD_POSTQUARTER_SOURCES} from './phase15-ssd-postquarter-local-report.mjs';
import {CTA_ADDITIONAL_SOURCES} from './phase15-cta-additional-local-report.mjs';
import {HBM_RANGE_SOURCES} from './phase15-hbm-range-local-report.mjs';
import {HBM_VENDOR_COORDS} from './phase15-hbm-vendor-per-gb-local-report.mjs';
import {CITI_MEMORY_BASIS} from './phase15-citi-memory-local-report.mjs';
import {CTA_PRIOR_SOURCES} from './phase15-cta-prior-editions-local-report.mjs';
import {SOX_PE_REPORT_SOURCES} from './phase15-sox-public-pe-reference.mjs';
import {HBM_SKU_PAGE} from './phase15-hbm-sku-local-report.mjs';
// Read-only notes from a separately performed free public-source review.
// Exact linked references do not expand the collector's network allowlist.
import {trackerDefinitionFollowups} from './phase15-tracker-followup.mjs';
import {TRACKER_SOURCE_ROUTES} from './phase15-tracker-source-routes.mjs';
import {isoDay} from './phase15-account-daily.mjs';
const CROSSD_NDX='https://www.crossd.io/earnings/nasdaq100/';
const SCHWAB_NDX_DEC21='https://cms.schwabnetwork.com/articles/year-ahead-can-stocks-rise-if-tech-and-earnings-growth-slow';
const SAMSUNG_NDX_DEC14='https://www.openreport.kr/openReportDisk/issue/2026/12/14/6733c6ca6c6f60fe966ebaf6ab6d44409fe06a73.pdf#page=12';
export const HBM_SK_Q2_CALL='https://stockanalysis.com/quote/krx/000660/transcripts/653208-q2-2026/';
const HBM_SK_Q3_CALL='https://stockanalysis.com/quote/krx/000660/transcripts/717350-q3-2026/';
const CDX_WEEKLY_DEC14='https://docs.columbiathreadneedle.com/documents/In%20Credit%20_14_12_26.pdf?inline=true#page=3';
const MEMORY_CONTRACT_REPORT='https://biz.chosun.com/en/en-it/2026/12/01/VIDL5QWOSRBLJI2ZURELB5DEDU/';
const NAND_DEC16_INVENTORY='https://www.trendforce.com/research/download/RP261216BP';
const MICRON_INVENTORY_FILING='https://www.sec.gov/Archives/edgar/data/723125/000072312526000044/mu-20261203.htm';
const SAMSUNG_DS_INVENTORY='https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2026_3Q_Interim_Report.pdf';
const SK_INVENTORY_FILING='https://www.sec.gov/Archives/edgar/data/2120882/000119312526461909/d166755d6k.htm';
const HISTORICAL_INVENTORY_REPORT='https://iandeeptech.com/en/memory-inventory-price-indicators/';
const NDX_NOV_NASDAQ='https://www.nasdaq.com/articles/global-indexes/beyond-the-headlines-of-20-percent-drawdown';
const NDX_NOV_SIBLIS='https://siblisresearch.com/data/nasdaq-100-pe-ratio/';
const NDX_NOV_BOYCE='https://www.boycewealth.com/thought-leadership/the-nasdaq-100-s-p-e-fell-to-17-3x-charts-and-chat-nov-29-2026';
const SOX_BERNSTEIN_SUMMARY='https://www.xxquant.com/en/institution/institutional-research/0d21a6ebf65baa9cdc65d028b0ca1141';
const SPX_FACTSET_DEC18='https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826.pdf';
const SPX_PNC_DEC='https://www.pnc.com/insights/corporate-institutional/gain-market-insight/markets-in-focus-december-2026.html';
const SPX_CHART_MOTION='https://chartinmotion.com/markets/sp-500-pe/';
const links={
 retail_buying:['https://docs.vanda-analytics.com/snowflake/us-equities-daily'],
 institutional_buying:[HEDGE_FUND_REPORT.url],
 algo_buying:[
  ...CTA_PRIOR_SOURCES.map(r=>r.url),
  ...CTA_ADDITIONAL_SOURCES.map(r=>r.url),
  'https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16',
  'https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-31126',
  'https://www.tickmill.com/blog/institutional-insights-goldman-sachs-sp500-flows-positioning-update-131026',
  'https://hedgeweek.com/news/hedge-funds-and-ctas-support-s-p-500-rebound-goldman-sachs-says'
 ],
 nasdaq100_forward_pe:[SAMSUNG_NDX_DEC14,NDX_NOV_NASDAQ,NDX_NOV_SIBLIS,NDX_NOV_BOYCE,NDX_XTB_REPORT.source,NDX_XTB_PRIOR_PE.url,...NASDAQ_DEC17_PE_REPORTS.filter(r=>r.id==='nasdaq100_forward_pe').map(r=>r.url)],
 sp500_forward_pe:[SPX_FACTSET_DEC18,SPX_PNC_DEC,SPX_CHART_MOTION,NDX_NOV_BOYCE,...NASDAQ_DEC17_PE_REPORTS.filter(r=>r.id==='sp500_forward_pe').map(r=>r.url)],
 nasdaq100_growth_margin:[CROSSD_NDX,SCHWAB_NDX_DEC21,SAMSUNG_NDX_DEC14,NDX_XTB_REPORT.source,'https://www.nasdaq.com/docs/global-indexes/biweekly-investment-insights/a-market-in-transition','https://www.markets.com/ae/analysis/nasdaq-100-forecast-2027',...ndxReferences.map(r=>r.url)],
 cdx_ig:[CDX_WEEKLY_DEC14,'https://www.spglobal.com/spdji/en/index-family/fixed-income/tradables/cdx-north-america/','https://resources.nbinvestments.ca/cio-office/asset-allocation-strategy-december-2026','https://www.ice.com/cds-settlement-prices/icc/index-instruments'],
 cdx_hy:[CDX_WEEKLY_DEC14,'https://www.spglobal.com/spdji/en/index-family/fixed-income/tradables/cdx-north-america/','https://resources.nbinvestments.ca/cio-office/asset-allocation-strategy-december-2026','https://www.ice.com/cds-settlement-prices/icc/index-instruments'],
 sox_forward_pe:[SOX_BERNSTEIN_SUMMARY,WTS_SOX_REPORT.url,...Object.values(SOX_PE_REPORT_SOURCES).map(r=>r.url),'https://www.getstockcheck.com/en/index/SOX.GI/'],
 hbm_price:[HBM_SK_Q2_CALL,HBM_SK_Q3_CALL,'https://memoryindex.io/hbm-price','https://memoryindex.io/hbm3e-price',HBM_SKU_PAGE,'https://market.vlsi.kr/reports/hbm-intelligence-memo-2026-12/',...HBM_RANGE_SOURCES.map(r=>r.url),...HBM_VENDOR_COORDS.map(r=>r.source)],
 dram_price:[CITI_MEMORY_BASIS.source,DRAM_SPOT_PRIOR_REPORT.url,MEMORY_CONTRACT_REPORT],
 nand_price:[CITI_MEMORY_BASIS.source,MEMORY_CONTRACT_REPORT],
 inventory:[NAND_DEC16_INVENTORY,MICRON_INVENTORY_FILING,SAMSUNG_DS_INVENTORY,SK_INVENTORY_FILING,HISTORICAL_INVENTORY_REPORT,'https://en.infomaxai.com/news/articleView.html?idxno=153590',...inventoryReferences.map(r=>r.url),pcCorroboration.url,leadTimeSource]
};
export const RESEARCH_OUTCOMES=Object.freeze({
 'existing-reference':'기존 확보판 재사용','different-definition':'대상/정의 불일치',
 'no-public-value':'동일 정의 공개 수치 미확인','payment-required':'상세 유료 자료 확인 · 구매 안 함',
 'public-reference':'공개 참고판 확인 · 별도 후보 검토','access-failed':'공개 원문 접근 실패'
});
export const RESEARCH_REASONS=Object.freeze({
 'prior-edition':'기존 판본','wrong-period':'기준 기간 불일치','wrong-metric':'지표 정의 불일치',
 'wrong-unit':'단위 불일치','missing-time':'원천 시각 미확인','same-series-missing':'동일 시리즈/제품 원표 미확인',
 'contract-nondisclosure':'공급사 개별 고객 계약가격 비공개 명시', 'detail-paywall':'상세자료 결제 요구 확인','summary-only':'공개 요약만 확인','source-error':'원천 접근 오류',
 'candidate-reference':'개인 참고 근거 · 저장 아님'
});
const kinds=new Set(['보고','추정','전망','보고/추정','전망 추정','보고/환산 추정']);
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const kst=x=>new Date(Date.parse(x)+9*3600000).toISOString().slice(0,10);
const check=x=>{if(!x)throw Error('invalid-public-research-notes');};
const exact=(o,fields)=>o&&typeof o==='object'&&Object.keys(o).length===fields.length&&fields.every(k=>Object.hasOwn(o,k));
// Metadata-only article routes on established publishers. These are not
// collection authorization or proof the article contains the requested metric.
function publicArticle(id,u){
 if(u.search||u.hash)return false;
 const h=u.hostname,p=u.pathname;
 if(h==='www.trendforce.com'&&['dram_price','nand_price','hbm_price','inventory'].includes(id)){
  const m=/^\/presscenter\/news\/(20\d{6})-\d{1,8}\.html$/.exec(p);
  return !!m&&isoDay(m[1].slice(0,4)+'-'+m[1].slice(4,6)+'-'+m[1].slice(6,8));
 }
 if(id==='hbm_price'&&h==='semixclub.com'){
  const m=/^\/report\/(20\d\d-\d\d-\d\d)$/.exec(p);return !!m&&isoDay(m[1]);
 }
 if(id==='hbm_price'&&h==='www.vlsi.kr'){
  const m=/^\/ko\/daily-silicon-(20\d\d-\d\d-\d\d)-ko\/$/.exec(p);return !!m&&isoDay(m[1]);
 }
 if(id==='algo_buying'&&h==='www.tickmill.com')return /^\/blog\/institutional-insights-goldman-sachs-[a-z0-9]+(?:-[a-z0-9]+)*\/?$/.test(p);
 return false;
}
export function publicResearchUrl(id,url){
 if(typeof url!=='string'||url.length>800)return null;
 try{
  const u=new URL(url);
  if(u.protocol!=='https:'||u.username||u.password||u.port||u.href!==url)return null;
  return (TRACKER_SOURCE_ROUTES[id]?.routes.some(r=>r.url===url)||links[id]?.includes(url)||trackerDefinitionFollowups([{id}]).some(r=>r.source===url)||publicArticle(id,u))?url:null;
 }catch{return null;}
}
export function preparePublicResearchNotes({completedAt,items}={}){
 check(utc(completedAt)&&Array.isArray(items)&&items.length<=100);
 const seen=new Set(),checkedOn=kst(completedAt);
 const notes=items.map(r=>{
  check(exact(r,['id','sourceUrl','checkedAt','asOf','kind','outcome','reason','origin'])&&
   ['archive-review','public-check'].includes(r.origin)&&publicResearchUrl(r.id,r.sourceUrl)&&utc(r.checkedAt)&&r.checkedAt<=completedAt&&kst(r.checkedAt)===checkedOn&&kinds.has(r.kind)&&
   (r.asOf===null||typeof r.asOf==='string'&&(isoDay(r.asOf)||/^20\d\d-(0[1-9]|1[0-2])$/.test(r.asOf))&&r.asOf<=checkedOn.slice(0,r.asOf.length))&&
   Object.hasOwn(RESEARCH_OUTCOMES,r.outcome)&&Object.hasOwn(RESEARCH_REASONS,r.reason)&&
   (r.outcome==='payment-required')===(r.reason==='detail-paywall')&&
   (r.reason!=='contract-nondisclosure'||r.id==='hbm_price'&&r.sourceUrl===HBM_SK_Q2_CALL&&r.outcome==='no-public-value'&&r.kind==='보고'&&r.asOf===null));
  const key=JSON.stringify([r.id,r.sourceUrl,r.asOf,r.kind,r.outcome,r.reason]);
  check(!seen.has(key));seen.add(key);
  return {...r};
 });
 return {format:'P15_PUBLIC_REVIEW_NOTES_1',completedAt,checkedOn,stored:false,formalOutcome:null,items:notes};
}
export function parsePublicResearchNotes(raw,now=Date.now()){
 check(raw?.format==='P15_PUBLIC_REVIEW_NOTES_1'&&raw.stored===false&&raw.formalOutcome===null);
 const result=preparePublicResearchNotes(raw);
 check(result.checkedOn===raw.checkedOn&&Date.parse(result.completedAt)<=now);
 return result;
}
// Publication dates only from previously identified editions. Shared live
// landing pages and URL-encoded dates alone do not establish publication.
const reportDateRows=[
 ['nasdaq100_growth_margin','https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/a-market-in-transition','2026-12-04'],
 ['hbm_price','https://en.sedaily.com/business/2026/12/02/memory-inventories-fall-below-10-days-samsung-hbm-prices','2026-12-02'],
 ['hbm_price','https://www.vlsi.kr/en/samsung-hbm-asp-150-forecast-en/','2026-12-03'],
 ['retail_buying','https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html','2026-12-23'],
 ['pension_buying','https://www.tokenpost.com/news/investing/78680','2026-12-18'],
 ['institutional_buying','https://www.moneycontrol.com/news/business/markets/jpmorgan-strategists-see-140-billion-stock-buying-into-year-end-14106200.html','2026-12-17'],
 ['nasdaq100_growth_margin',SCHWAB_NDX_DEC21,'2026-12-21'],
 ['nasdaq100_forward_pe',SAMSUNG_NDX_DEC14,'2026-12-14'],
 ['nasdaq100_growth_margin',SAMSUNG_NDX_DEC14,'2026-12-14'],
 ['hbm_price',HBM_SK_Q2_CALL,'2026-07-29'],
 ['hbm_price',HBM_SK_Q3_CALL,'2026-10-28'],
 ['cdx_ig',CDX_WEEKLY_DEC14,'2026-12-14'],
 ['cdx_hy',CDX_WEEKLY_DEC14,'2026-12-14'],
 ['inventory',NAND_DEC16_INVENTORY,'2026-12-16'],
 ['inventory',MICRON_INVENTORY_FILING,'2026-12-18'],
 ['inventory',SAMSUNG_DS_INVENTORY,'2026-11-30'],
 ['inventory',SK_INVENTORY_FILING,'2026-11-16'],
 ['sox_forward_pe',SOX_BERNSTEIN_SUMMARY,'2026-11-30'],
 ['sp500_forward_pe',SPX_FACTSET_DEC18,'2026-12-18'],
 ['nasdaq100_forward_pe',NDX_NOV_NASDAQ,'2026-11-26'],
 ['nasdaq100_forward_pe',NDX_NOV_BOYCE,'2026-12-02'],
 ['sp500_forward_pe',NDX_NOV_BOYCE,'2026-12-02'],
 ['dram_price',MEMORY_CONTRACT_REPORT,'2026-12-01'],
 ['nand_price',MEMORY_CONTRACT_REPORT,'2026-12-01'],
 ['inventory',HISTORICAL_INVENTORY_REPORT,'2026-12-16'],
 ...NASDAQ_DEC17_PE_REPORTS.map(r=>[r.id,r.url,r.publishedOn]),
 [NDX_XTB_PRIOR_PE.id,NDX_XTB_PRIOR_PE.url,NDX_XTB_PRIOR_PE.publishedOn],
 ['sox_forward_pe',WTS_SOX_REPORT.url,WTS_SOX_REPORT.publishedOn],
 ['institutional_buying',HEDGE_FUND_REPORT.url,HEDGE_FUND_REPORT.publishedOn],
 ...['nasdaq100_forward_pe','nasdaq100_growth_margin'].map(id=>[id,NDX_XTB_REPORT.source,NDX_XTB_REPORT.publishedOn]),
 ['inventory',inventoryReferences.find(r=>r.id==='micron-accounting').url,'2026-12-17'],
 ['inventory',inventoryReferences.find(r=>r.id==='pc-components').url,'2026-12-18'],
 ['inventory',pcCorroboration.url,pcCorroboration.publication],
 ['nasdaq100_growth_margin',ndxReferences[0].url,'2026-12-04'],
 ['nasdaq100_growth_margin',ndxReferences[1].url,'2026-12-07'],
 ['nasdaq100_growth_margin',ndxReferences[2].url,'2026-10'],
 ['nasdaq100_growth_margin','https://www.markets.com/ae/analysis/nasdaq-100-forecast-2027','2026-12-08'],
 ...Object.values(SOX_PE_REPORT_SOURCES).map(r=>['sox_forward_pe',r.url,r.published]),
 ...[...CTA_PRIOR_SOURCES,...CTA_ADDITIONAL_SOURCES].map(r=>['algo_buying',r.url,r.publishedOn]),
 ...HBM_RANGE_SOURCES.map(r=>['hbm_price',r.url,r.publishedOn]),
 ...HBM_VENDOR_COORDS.filter(r=>r.publisherRangeDirect).map(r=>['hbm_price',r.source,r.reportedOn]),
 ...MEMORY_PRIOR_SOURCES.flatMap(r=>['dram_price','nand_price'].map(id=>[id,r.url,r.date])),
 ...MEMORY_NEW_COORDS.map(r=>[r.product==='conventional_dram'?'dram_price':'nand_price',r.articleUrl,r.sourceDate]),
 ['dram_price',DDR5_SOURCE.articleUrl,DDR5_SOURCE.articlePublishedOn],
 ...['dram_price','nand_price'].map(id=>[id,CITI_MEMORY_BASIS.source,CITI_MEMORY_BASIS.reportedOn]),
 ...SSD_POSTQUARTER_SOURCES.map(r=>['inventory',r.url,r.publishedOn]),
 ['algo_buying','https://news.platform.elebank.com/en/post/1007982693/s-p-narrowly-holds-above-key-trigger-price-by-16','2026-12-22']
];
export function publicResearchReportDate(r){
 const priorSettlement=CDX_REVIEW.notes.find(n=>n.status==='separate-settlement-reference'&&n.key===r.id+'@value_source'&&n.url===r.sourceUrl&&n.asOf===r.asOf);
 const dates=priorSettlement?[priorSettlement.publishedAt.slice(0,10)]:r.id==='dram_price'&&r.sourceUrl===DRAM_SPOT_PRIOR_REPORT.url?[...new Set(DRAM_SPOT_PRIOR_REPORT.rows.filter(x=>x.asOf===r.asOf).map(x=>x.reportDate))]:[...new Set(reportDateRows.filter(([id,url])=>r.id===id&&r.sourceUrl===url).map(([, ,date])=>date))];
 const checkedAt=r.checkedAt??[r.lastArchiveAt??'',r.lastPublicAt??''].sort().at(-1);
 const date=dates.length===1?dates[0]:null;
 return date&&utc(checkedAt)&&(isoDay(date)||/^20\d\d-(0[1-9]|1[0-2])$/.test(date))&&date<=kst(checkedAt).slice(0,date.length)?date:null;
}
export const publicResearchSummary=r=>[r.origin==='archive-review'?'기존 자료 기록 대조':'공개 원문 점검',RESEARCH_OUTCOMES[r.outcome],r.kind,r.asOf?'기준 '+r.asOf:'원천 기준일 미확인',...(publicResearchReportDate(r)?['보도/발표 '+publicResearchReportDate(r)]:[]),'출처 '+r.sourceUrl,'점검 '+r.checkedAt,RESEARCH_REASONS[r.reason]].join(' · ');
