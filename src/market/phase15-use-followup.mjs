// Public reported facts, separate from private account data and from the 47 canonical series.
import {preview2027} from './phase15-annual-preview.mjs';
import {NDX_XTB_REPORT,NDX_XTB_PRIOR_PE} from './phase15-ndx-valuation-report.mjs';
import {NASDAQ_DEC17_PE_REPORTS} from './phase15-nasdaq-dec17-pe-report.mjs';
import {PUBLIC_FACTS} from './phase15-public-evidence.mjs';
import {validDay} from './phase15-model.mjs';
import {gpuUrl} from './phase15-account-gpu.mjs';
import {GS_FLOW} from './phase15-public-gap-followup.mjs';
import {FNG_DISPLAY_PUBLIC} from './phase15-fng-public-reference.mjs';

export function annualForecasts(releases=[]){
 const valid=r=>r?.format==='P15_ANNUAL_PREVIEW_1'&&r.id==='sp500_growth_margin'&&/^CY20\d\d$/.test(r.target)&&validDay(r.published)&&r.source==='FactSet'&&/^https:\/\/insight\.factset\.com\/sp-500-cy-/.test(r.url)&&[r.earningsGrowth,r.revenueGrowth,r.netMargin].every(Number.isFinite);
 const groups=new Map();
 for(const r of [preview2027,...releases.filter(valid)]){
  const prior=groups.get(r.target);
  const signature=x=>JSON.stringify([x.earningsGrowth,x.revenueGrowth,x.netMargin]);
  if(!prior||r.published>prior.published)groups.set(r.target,{published:r.published,record:r,conflict:false});
  else if(r.published===prior.published&&signature(prior.record)!==signature(r))prior.conflict=true;
 }
 return [...groups].sort(([a],[b])=>a.localeCompare(b)).map(([target,g])=>({target,...g}));
}
export const NDX_REPORT_POINTS=[
 {date:NDX_XTB_PRIOR_PE.publishedOn,value:NDX_XTB_PRIOR_PE.value,source:NDX_XTB_PRIOR_PE.source,url:NDX_XTB_PRIOR_PE.url},
 ...NASDAQ_DEC17_PE_REPORTS.filter(r=>r.id==='nasdaq100_forward_pe').map(r=>({date:r.publishedOn,value:r.value,source:r.source,url:r.url})),
 {date:NDX_XTB_REPORT.publishedOn,value:NDX_XTB_REPORT.points.find(r=>r.asOf===null).value,source:NDX_XTB_REPORT.publisher,url:NDX_XTB_REPORT.source}
];
export const HBM_GB_REPORTS=[
 {date:'2026-07-12',low:1.5,high:1.6,source:'서울경제 영문판 / DigiTimes',url:'https://en.sedaily.com/market/2026/07/12/hbm4-prices-to-double-next-year-as-samsung-sk-hynix-keep'},
 {date:'2026-10-26',low:1.5,high:2.5,source:'VLSI Korea Market / BusinessKorea (2차 보도, 원문 미대조)',url:'https://market.vlsi.kr/markets/memory/hbm/'}
];
export const RETAIL_REPORT={published:'2026-12-29',source:'HKWDB · Vanda Research 보도 인용',url:'https://www.hkwdb.com/en/news/1308506',points:[{date:'2025-11-30',value:175},{date:'2026-11-30',value:55}]};
export const PENSION_REPORTS=PUBLIC_FACTS.filter(r=>r.id==='pension_buying').sort((a,b)=>a.publishedOn.localeCompare(b.publishedOn));
// Reuse previously recorded public Tickmill figures, US equities, flat scenario only.
export const CTA_PUBLIC_REFERENCE=Object.freeze({
 source:'Tickmill · Goldman Sachs 모델 인용',kind:'추정/2차 보도',unit:'십억 USD',
 points:[
 ['2026-09-29',5.68,3.90,'institutional-insights-goldman-sachs-sp500-positioning-key-levles-29926',null],
 ['2026-10-13',5.27,8.39,'institutional-insights-goldman-sachs-sp500-flows-positioning-update-131026',null],
 ['2026-11-03',-4.41,-16,'institutional-insights-goldman-sachs-sp500-flows-positioning-update-31126',null],
 ['2026-11-17',9.86,8.01,'institutional-insights-goldman-sachs-us-equity-positioning-levels-171126',null],
 ['2026-12-01',-3.54,4.63,'institutional-insights-goldman-sachs-sp500-positioning-key-levels-11226/','2026-11-30']
 ].map(([date,weekly,monthly,path,referenceDate])=>({date,weekly,monthly,referenceDate,modelAsOf:null,url:'https://www.tickmill.com/blog/'+path})),
 separate:{published:'2026-12-09',referenceDate:'2026-12-04',value:3.4,source:'BTCC / Wall Street CN · Goldman 모델 보도',url:'https://www.btcc.com/en-CA/news/deep-article/15983'},
 latestRange:{published:'2026-12-30',reportDate:null,target:'2027-01-04',low:13,high:21,kind:'추정/2차 보도',basis:'단기 조건부 매수 범위 · 세부 시나리오 및 지역 합계 미확인 · 1주 횡보 미국 주식 전망과 별도',source:'HKWDB · Goldman Sachs 모델 보도',url:'https://www.hkwdb.com/en/news/1308664'}
});
// US pension equity rebalancing projections, not observed transactions.
export const PENSION_PRIOR_REPORTS=Object.freeze({
 quarter:{publishedOn:'2026-09-30',memoDate:'2026-09-28',target:'2026-09-30',value:-33,kind:'추정/2차 보도',source:'Investing.com · Goldman Sachs',url:'https://www.investing.com/news/stock-market-news/us-pension-funds-seen-selling-33-billion-in-stocks-in-nearterm-goldman-4924611',corroborated:'2026-10-01',corroborationUrl:'https://www.reuters.com/markets/wealth/bond-selloff-could-mean-outsized-portfolio-changes-quarters-end-2026-10-01/'},
 month:{publishedOn:'2026-05-29',target:'2026-05-31',value:-14,kind:'추정/2차 보도',source:'Tickmill · Goldman Sachs',url:'https://www.tickmill.com/blog/institutional-insights-goldman-sachs-month-end-rebalancing-flows-to-know'}
});
// Separate reported vintage, not a canonical estimate or realized flow.
export const PENSION_NOVEMBER_REPORT=Object.freeze({publishedOn:'2026-11-26',target:'2026-11-30',value:15.5,kind:'추정/2차 보도',source:'Tickmill · Goldman Sachs 모델 인용',url:'https://www.tickmill.com/blog/sp500-daily-action-areas-price-targets-261126',modelAsOf:null,percentile3Y:67,percentileSince2000:84});
// Reuse existing 12/22 public CTA values; two later reports identify the 12/18 model vintage.
export const CTA_CORROBORATED_REFERENCE=Object.freeze({
 date:GS_FLOW.date,weekly:GS_FLOW.ctaWeek,monthly:GS_FLOW.ctaMonth,modelAsOf:'2026-12-18',source:GS_FLOW.source,url:GS_FLOW.url,
 corroboration:{published:'2026-12-23',source:'Financial Advisor · Bloomberg / Goldman Sachs',url:'https://www.fa-mag.com/news/goldman-traders-see-pension-funds--ctas-supporting-s-p-rebound-89688.html'},
 modelDateSource:{published:'2026-12-27',source:'TheStreet · Goldman Sachs 12/18 전망 인용',url:'https://pro.thestreet.com/market-commentary/the-week-ahead-santas-window-is-open-will-the-next-buyers-please-step-up'}
});
// Earlier published US-only Goldman CTA flat-scenario forecasts. Null = unreported; never zero-fill.
export const CTA_EARLIER_REPORTS=Object.freeze([
 {date:'2026-04-14',weekly:43.5,monthly:61,modelAsOf:'2026-04-13',approximate:false,basis:'미국 주식 횡보 조건부 전망 · 4/13 GS 모델 기준',path:'institutional-insights-goldman-sachs-positiong-key-levels-update-14426'},
 {date:'2026-04-21',weekly:20,monthly:null,approximate:true,basis:'미국 주식 1주 모든 시나리오 약 +20; 글로벌 월간 전망 제외',path:'institutional-insights-goldman-sachs-sp500-positioning-key-levels-21426'},
 {date:'2026-05-27',weekly:0.9,monthly:2.4,approximate:false,basis:'게시일 5/27 기준; 제목 27/6과 불일치(본문은 6/12 이후 전망), 모델 기준일 미확인',path:'institutional-insights-goldman-sachs-sp500-key-levels-positioning-update-27626'},
 {date:'2026-06-30',weekly:-5.19,monthly:null,approximate:false,basis:'미국 주식 1주 횡보 조건부 전망',path:'institutional-insights-goldman-sachs-sp500-positioning-key-levels-30626'}
].map(({path,...r})=>({modelAsOf:null,...r,source:CTA_PUBLIC_REFERENCE.source,kind:CTA_PUBLIC_REFERENCE.kind,url:'https://www.tickmill.com/blog/'+path})));
export const ctaComparablePoints=()=>[...CTA_EARLIER_REPORTS,...CTA_PUBLIC_REFERENCE.points.map(r=>({...r,source:CTA_PUBLIC_REFERENCE.source})),CTA_CORROBORATED_REFERENCE].sort((a,b)=>a.date.localeCompare(b.date));
export const ctaForecastSeries=(points,horizon)=>points.filter(x=>Number.isFinite(x[horizon])).map(x=>({date:x.date,value:x[horizon]}));
// Same Goldman US month-end model, already recorded value; now exact vintage corroborated.
const pension32=PENSION_REPORTS.find(r=>r.publishedOn==='2026-12-23'&&r.value===32);
export const PENSION_MID_REVISION=Object.freeze({
 date:'2026-12-18',published:pension32.publishedOn,value:pension32.value,target:'2026-12-31',kind:'추정/2차 보도',
 source:pension32.source,url:pension32.url,
 modelDateSource:CTA_CORROBORATED_REFERENCE.modelDateSource,
 corroboration:{published:'2026-12-19',source:'BlockBeats · Goldman Sachs 전망 인용',url:'https://en.theblockbeats.news/flash/383729'},
 alternate:{date:'2026-12-17',published:'2026-12-20',value:83,target:'2026-12-31',kind:'추정/2차 보도',source:'TheStreet · BofA 별도 모델',url:'https://pro.thestreet.com/market-commentary/the-week-ahead-can-a-virtuous-circle-save-december'}
});
export const PENSION_REVISION_REFERENCE={date:'2026-12-28',published:'2026-12-30',value:12,priorDate:'2026-12-15',prior:63,kind:'추정/2차 보도',source:'HKWDB · Goldman Sachs Shayna Peart 12/28 전망 인용',url:'https://www.hkwdb.com/en/news/1308664',target:'2026-12-31',priorBreakdown:{monthly:21,quarterly:42,published:'2026-12-18',source:'TokenPost · Goldman Sachs 2차 보도',url:'https://www.tokenpost.com/news/investing/78680'},latestDirection:{monthly:'매도',quarterly:'매수',amounts:null}};
// Lipper public weekly flow reports: total US equity funds, not institutional direct cash trades.
const lipperLatest=PUBLIC_FACTS.find(r=>r.id==='institutional_buying'&&r.asOf==='2026-12-23'&&r.source==='LSEG Lipper / Reuters');
export const LIPPER_US_EQUITY=Object.freeze({
 source:'LSEG Lipper · Reuters 보도',kind:'보고/펀드 참고',points:[
 {date:'2026-01-07',published:'2026-01-09',value:-26,basis:'최초 확인 보도 정밀도 260억 USD',url:'https://www.reuters.com/business/us-equity-funds-see-weekly-outflows-geopolitical-rate-worries-2026-01-09/'},
 {date:'2026-01-14',published:'2026-01-16',value:28.18,url:'https://www.reuters.com/business/us-equity-funds-see-largest-weekly-inflow-3-12-months-2026-01-16/'},
 {date:'2026-01-21',published:'2026-01-23',value:-5.26,url:'https://www.reuters.com/business/us-equity-funds-see-outflows-geopolitical-worries-2026-01-23/'},
 {date:'2026-01-28',published:'2026-01-30',value:10.73,url:'https://www.reuters.com/business/us-equity-funds-attract-inflows-ahead-mega-cap-earnings-2026-01-30/'},
 {date:'2026-02-04',published:'2026-02-06',value:5.58,url:'https://www.reuters.com/markets/wealth/us-equity-fund-inflows-ease-tech-selloff-weighs-2026-02-06/'},
 {date:'2026-02-11',published:'2026-02-13',value:-1.42,url:'https://www.reuters.com/business/us-equity-funds-see-outflows-rate-cut-uncertainty-ai-worries-2026-02-13/'},
 {date:'2026-02-18',published:'2026-02-20',value:11.77,url:'https://www.reuters.com/business/us-equity-funds-see-largest-weekly-inflow-five-weeks-2026-02-20/'},
 {date:'2026-02-25',published:'2026-02-27',value:2.01,basis:'글로벌 보고의 미국 주식형 펀드 지역별 값',url:'https://www.reuters.com/world/china/global-markets-flows-graphic-2026-02-27/'},
 {date:'2026-03-04',published:'2026-03-06',value:-21.92,url:'https://www.reuters.com/business/us-equity-funds-see-biggest-outflows-eight-weeks-geopolitical-worries-2026-03-06/'},
 {date:'2026-03-11',published:'2026-03-13',value:-7.77,url:'https://www.reuters.com/business/us-equity-fund-outflows-extend-second-week-iran-war-sours-sentiment-2026-03-13/'},
 {date:'2026-03-18',published:'2026-03-20',value:-24.78,url:'https://www.investing.com/news/economy-news/us-equity-fund-outflows-surge-as-investors-dial-down-rate-cut-expectations-4573070'},
 {date:'2026-03-25',published:'2026-03-27',value:37.24,url:'https://www.reuters.com/business/us-equity-funds-rebound-with-strongest-inflows-four-months-2026-03-27/'},
 {date:'2026-04-01',published:'2026-04-06',value:7.05,url:'https://www.reuters.com/business/us-equity-funds-see-second-successive-weekly-inflow-2026-04-06/'},
 {date:'2026-04-08',published:'2026-04-10',value:9.76,url:'https://www.investing.com/news/stock-market-news/us-equity-fund-inflows-surge-on-optimism-over-mideast-ceasefire-4607615'},
 {date:'2026-04-15',published:'2026-04-17',value:21.25,url:'https://finance.yahoo.com/markets/stocks/articles/us-equity-funds-extend-inflows-112748703.html'},
 {date:'2026-04-22',published:'2026-04-24',value:27.98,url:'https://www.reuters.com/business/us-equity-fund-inflows-rise-earnings-optimism-ai-boost-2026-04-24/'},
 {date:'2026-04-29',published:'2026-05-04',value:.911,url:'https://www.reuters.com/business/us-equity-fund-inflows-ease-six-week-low-2026-05-04/'},
 {date:'2026-05-06',published:'2026-05-08',value:-2.26,basis:'Reuters 보도 재인용 · Economic Times 당일 라이브 기사',url:'https://m.economictimes.com/markets/us-stocks/news/us-stock-market-live-dow-jones-sp-500-nasdaq-trump-us-iran-israel-war-peace-talks-crude-brent-oil-cloudflare-trade-desk-coreweave-expedia-stock-price-news/amp_liveblog/130959823.cms'},
 {date:'2026-05-13',published:'2026-05-15',value:22.37,url:'https://finance.yahoo.com/news/u-equity-fund-inflows-three-140515452.html/'},
 {date:'2026-05-20',published:'2026-05-22',value:-12.05,url:'https://www.reuters.com/business/us-equity-funds-record-outflows-caution-over-higher-yields-2026-05-22/'},
 {date:'2026-05-27',published:'2026-05-29',value:1.97,url:'https://www.investing.com/news/stock-market-news/us-equity-funds-draw-weekly-inflows-as-tech-rally-lifts-sentiment-4716822'},
 {date:'2026-06-03',published:'2026-06-05',value:7.43,url:'https://www.marketscreener.com/news/u-s-equity-fund-inflows-surge-as-tech-rally-boosts-sentiment-ce7f5dddde89f527'},
 {date:'2026-06-10',published:'2026-06-12',value:-12.57,url:'https://www.investing.com/news/economy-news/us-equity-funds-record-first-weekly-outflow-in-three-weeks-4739454?ampMode=1'},
 {date:'2026-06-17',published:'2026-06-19',value:38.37,url:'https://www.reuters.com/business/us-equity-fund-inflows-surge-iran-deal-tech-draws-record-weekly-investments-2026-06-19/'},
 {date:'2026-06-24',published:'2026-06-26',value:-3.53,url:'https://www.reuters.com/business/media-telecom/us-equity-funds-record-weekly-outflows-tech-weakness-weighs-2026-06-26/'},
 {date:'2026-07-01',published:'2026-07-03',value:1.03,url:'https://www.reuters.com/business/us-equity-funds-draw-inflows-tech-buying-resumes-2026-07-03/'},
 {date:'2026-07-08',published:'2026-07-10',value:24.97,url:'https://www.investing.com/news/stock-market-news/us-equity-funds-draw-biggest-weekly-inflow-in-three-weeks-on-tech-earnings-hopes-4786255'},
 {date:'2026-07-15',published:'2026-07-17',value:-4.8,url:'https://www.reuters.com/business/us-equity-funds-suffer-outflows-chip-stocks-slide-2026-07-17/'},
 {date:'2026-07-22',published:'2026-07-24',value:-7.34,url:'https://www.reuters.com/business/retail-consumer/us-equity-funds-log-outflows-second-straight-week-tech-earnings-eyed-2026-07-24/'},
 {date:'2026-07-29',published:'2026-07-31',value:11.83,url:'https://www.reuters.com/business/us-equity-funds-attract-first-weekly-inflow-three-weeks-2026-07-31/'},
 {date:'2026-08-05',published:'2026-08-07',value:-1.58,url:'https://www.investing.com/news/stock-market-news/us-equity-funds-see-outflows-as-investors-take-profits-ahead-of-jobs-data-4845722'},
 {date:'2026-08-12',published:'2026-08-14',value:2.58,url:'https://www.marketscreener.com/news/u-s-equity-funds-draw-inflows-as-rate-hike-concerns-ease-ce7859ded18cfe23'},
 {date:'2026-08-19',published:'2026-08-21',value:11.72,url:'https://www.reuters.com/business/us-equity-funds-draw-inflows-despite-market-pressures-2026-08-21/'},
 {date:'2026-08-26',published:'2026-08-28',value:-22.33,url:'https://www.reuters.com/business/us-equity-funds-post-biggest-weekly-outflow-since-march-ahead-nvidia-earnings-2026-08-28/'},
 {date:'2026-09-02',published:'2026-09-04',value:-11.12,url:'https://www.reuters.com/business/us-equity-funds-record-second-weekly-outflow-iran-tensions-high-yields-2026-09-04/'},
 {date:'2026-09-09',published:'2026-09-11',value:-32.27,url:'https://www.reuters.com/business/us-equity-funds-record-nine-month-high-outflows-oil-stokes-inflation-fears-2026-09-11/'},
 {date:'2026-09-16',published:'2026-09-18',value:-31.44,url:'https://www.reuters.com/world/china/global-markets-flows-graphic-pix-2026-09-18/'},
 {date:'2026-09-23',published:'2026-10-02',value:37.49,basis:'9/30 종료 주간 보도의 직전 주 값 · 9/25 보도는 종료일 표기 불일치로 별도 보류',url:'https://www.investing.com/news/stock-market-news/us-equity-funds-post-second-weekly-inflow-as-ai-optimism-tempers-yield-concerns-4929516'},
 {date:'2026-09-30',published:'2026-10-02',value:20.6,url:'https://www.investing.com/news/stock-market-news/us-equity-funds-post-second-weekly-inflow-as-ai-optimism-tempers-yield-concerns-4929516'},
 {date:'2026-10-07',published:'2026-10-09',value:-5.11,url:'https://www.reuters.com/business/us-equity-funds-witness-first-weekly-outflow-three-weeks-2026-10-09/'},
 {date:'2026-10-14',published:'2026-10-16',value:13.01,url:'https://www.reuters.com/business/us-equity-funds-draw-renewed-inflows-treasury-yields-ease-2026-10-16/'},
 {date:'2026-10-21',published:'2026-10-23',value:5.07,url:'https://www.reuters.com/legal/transactional/us-equity-funds-post-inflows-second-straight-week-2026-10-23/'},
 {date:'2026-10-28',published:'2026-10-30',value:-6.65,url:'https://www.reuters.com/business/investors-pull-money-us-equity-funds-ahead-earnings-reports-ai-hyperscalers-2026-10-30/'},
 {date:'2026-11-04',published:'2026-11-06',value:14.81,url:'https://www.reuters.com/business/caution-over-midterms-ai-cash-burn-drives-surge-us-money-market-fund-inflows-2026-11-06/'},
 {date:'2026-11-11',published:'2026-11-13',value:6.6,url:'https://www.reuters.com/business/finance/global-markets-flows-graphic-2026-11-13/'},
 {date:'2026-11-18',published:'2026-11-20',value:45.71,url:'https://www.reuters.com/legal/transactional/us-equity-funds-draw-inflows-third-straight-week-2026-11-20/'},
 {date:'2026-11-25',published:'2026-11-27',value:-30.57,url:'https://www.reuters.com/business/us-equity-funds-post-biggest-outflows-11-weeks-tech-rout-weighs-2026-11-27/'},
 {date:'2026-12-02',published:'2026-12-04',value:.68973,url:'https://new.streetinsider.com/Reuters/Weekly%2Binflows%2Breturn%2Bto%2Bglobal%2Bequity%2Bfunds%2C%2Bled%2Bby%2Bpurchases%2Bin%2BEurope/27436739.html'},
 {date:'2026-12-09',published:'2026-12-11',value:-20.92,url:'https://www.reuters.com/legal/transactional/us-equity-funds-post-weekly-outflows-ai-rate-concerns-2026-12-11/'},
 {date:'2026-12-16',published:'2026-12-18',value:-8.1,url:'https://www.reuters.com/business/finance/bargain-hunting-beaten-down-technology-funds-eases-us-equity-fund-outflows-week-2026-12-18/'},
 ...(lipperLatest?[{date:lipperLatest.asOf,published:lipperLatest.publishedOn,value:lipperLatest.value,url:lipperLatest.url}]:[])
 ],otherVintages:[
 {date:'2026-01-07',published:'2026-01-16',value:-26.02,url:'https://www.reuters.com/business/us-equity-funds-see-largest-weekly-inflow-3-12-months-2026-01-16/'},
 {date:'2026-01-07',published:'2026-03-20',value:-25.89,url:'https://www.investing.com/news/economy-news/us-equity-fund-outflows-surge-as-investors-dial-down-rate-cut-expectations-4573070'},
 {date:'2026-01-14',published:'2026-01-23',value:28.17,url:'https://www.reuters.com/business/us-equity-funds-see-outflows-geopolitical-worries-2026-01-23/'},
 {date:'2026-01-21',published:'2026-01-30',value:-5.25,url:'https://www.reuters.com/business/us-equity-funds-attract-inflows-ahead-mega-cap-earnings-2026-01-30/'},
 {date:'2026-01-28',published:'2026-02-06',value:10.82,url:'https://www.reuters.com/markets/wealth/us-equity-fund-inflows-ease-tech-selloff-weighs-2026-02-06/'},
 {date:'2026-03-04',published:'2026-03-13',value:-21.91,url:'https://www.reuters.com/business/us-equity-fund-outflows-extend-second-week-iran-war-sours-sentiment-2026-03-13/'},
 {date:'2026-03-18',published:'2026-05-08',value:-24.52,url:'https://m.economictimes.com/markets/us-stocks/news/us-stock-market-live-dow-jones-sp-500-nasdaq-trump-us-iran-israel-war-peace-talks-crude-brent-oil-cloudflare-trade-desk-coreweave-expedia-stock-price-news/amp_liveblog/130959823.cms'},
 {date:'2026-03-25',published:'2026-04-06',value:36.95,url:'https://www.reuters.com/business/us-equity-funds-see-second-successive-weekly-inflow-2026-04-06/'},
 {date:'2026-03-25',published:'2026-04-24',value:36.94,url:'https://www.reuters.com/business/us-equity-fund-inflows-rise-earnings-optimism-ai-boost-2026-04-24/'},
 {date:'2026-04-01',published:'2026-04-10',value:5.42,url:'https://www.investing.com/news/stock-market-news/us-equity-fund-inflows-surge-on-optimism-over-mideast-ceasefire-4607615'},
 {date:'2026-04-22',published:'2026-05-15',value:27.97,url:'https://www.reuters.com/business/us-equity-fund-inflows-three-week-high-chipmaker-demand-2026-05-15/'},
 {date:'2026-05-20',published:'2026-05-29',value:-12,url:'https://www.investing.com/news/stock-market-news/us-equity-funds-draw-weekly-inflows-as-tech-rally-lifts-sentiment-4716822'},
 {date:'2026-06-17',published:'2026-06-26',value:37.63,url:'https://www.reuters.com/business/media-telecom/us-equity-funds-record-weekly-outflows-tech-weakness-weighs-2026-06-26/'},
 {date:'2026-06-24',published:'2026-07-03',value:-3.47,url:'https://www.reuters.com/business/us-equity-funds-draw-inflows-tech-buying-resumes-2026-07-03/'},
 {date:'2026-07-15',published:'2026-07-24',value:-4.18,url:'https://www.reuters.com/business/retail-consumer/us-equity-funds-log-outflows-second-straight-week-tech-earnings-eyed-2026-07-24/'},
 {date:'2026-07-29',published:'2026-08-07',value:11.77,url:'https://www.investing.com/news/stock-market-news/us-equity-funds-see-outflows-as-investors-take-profits-ahead-of-jobs-data-4845722'},
 {date:'2026-08-05',published:'2026-08-14',value:-1.36,url:'https://www.marketscreener.com/news/u-s-equity-funds-draw-inflows-as-rate-hike-concerns-ease-ce7859ded18cfe23'},
 {date:'2026-08-26',published:'2026-09-04',value:-22.72,url:'https://www.reuters.com/business/us-equity-funds-record-second-weekly-outflow-iran-tensions-high-yields-2026-09-04/'},
 {date:'2026-09-09',published:'2026-09-18',value:-32,url:'https://www.reuters.com/business/us-equity-funds-post-fourth-weekly-outflow-inflation-worries-rate-concerns-2026-09-18/'},
 {date:'2026-10-14',published:'2026-10-23',value:13.37,url:'https://www.reuters.com/legal/transactional/us-equity-funds-post-inflows-second-straight-week-2026-10-23/'},
 {date:'2026-10-28',published:'2026-11-06',value:-6.54,url:'https://www.reuters.com/business/caution-over-midterms-ai-cash-burn-drives-surge-us-money-market-fund-inflows-2026-11-06/'}
 ],priorVintage:{date:'2026-12-09',published:'2026-12-18',value:-20.37,url:'https://www.reuters.com/business/finance/bargain-hunting-beaten-down-technology-funds-eases-us-equity-fund-outflows-week-2026-12-18/'}
});
// Public illustrative DTCC transaction medians by maturity, not official closing index levels.
const cdxPairs=rows=>rows.map(([date,value])=>({date,value}));
export const CDX_MATTERFACT_HISTORY=Object.freeze({
 published:'2026-11-20',asOf:'2026-11-20',kind:'보고/공개 거래중앙값',source:'Matterfact · DTCC/CFTC 공개 스왑 거래 분석',url:'https://www.matterfact.com/blog/cds-trades-priced-the-isda-way',
 basis:'공개 예시 표·본문에서 수치와 날짜가 함께 확인된 관측만 사용. 주간 표는 20건 이상 거래된 주간 마지막 거래일, 본문 시작점은 별도 일별 관측. 패키지 거래·이상치 제외. 만기별 분리, 공식 종가 아님.',
 ig:{unit:'bp',series:[
  {maturity:'2030-12',points:cdxPairs([['2025-11-28',51.4],['2025-12-05',50.6],['2025-12-12',50.7],['2025-12-19',50.8],['2025-12-26',50],['2026-01-02',50.1],['2026-01-09',49],['2026-01-16',48.9],['2026-01-23',48.8],['2026-01-30',49.4],['2026-02-06',50.9],['2026-02-13',51.7],['2026-02-20',51.7],['2026-02-27',55.4],['2026-03-06',58],['2026-03-13',59.8],['2026-03-20',60.8],['2026-03-27',62.3],['2026-04-02',56],['2026-04-09',51.1],['2026-04-15',49.8],['2026-04-30',51],['2026-05-20',49.8]])},
  {maturity:'2031-06',points:cdxPairs([['2026-03-20',65.5],['2026-11-05',53.5]]),reportedCount:33},
  {maturity:'2031-12',points:cdxPairs([['2026-09-21',56.3],['2026-09-25',58.3],['2026-11-20',64.2]]),reportedWeeklyCount:9,latestSample:656,narrativeDate:'2026-09-21'}
 ]},
 hy:{unit:'가격 포인트',series:[
  {maturity:'2030-12',points:cdxPairs([['2025-11-28',107.42],['2025-12-05',107.65],['2025-12-12',107.54],['2025-12-19',107.55],['2025-12-26',107.73],['2026-01-02',107.58],['2026-01-09',107.78],['2026-01-16',108.67],['2026-01-23',108.67],['2026-01-30',108.39],['2026-02-06',108.04],['2026-02-13',107.85],['2026-02-20',107.76],['2026-02-27',106.87],['2026-03-06',106.1],['2026-03-13',105.34],['2026-03-20',105.06],['2026-03-27',104.52],['2026-04-02',105.69],['2026-04-10',106.93],['2026-04-17',107.66],['2026-04-21',107.47]])},
  {maturity:'2031-06',points:cdxPairs([['2026-03-27',103.95],['2026-11-04',106.22]]),reportedCount:33},
  {maturity:'2031-12',points:cdxPairs([['2026-09-28',106.8],['2026-10-02',106.53],['2026-11-20',104.72]]),reportedWeeklyCount:8,narrativeDate:'2026-09-28'}
 ]}
});
// A separate public transaction aggregation: not the official closing spread.
export const CDX_TERMINALFIN=Object.freeze({asOf:'2026-12-29',value:55.9,trades:151,dayChange:-.2,weekChange:-1.7,rangeLow:49.4,rangeHigh:64.2,rangeSessions:120,kind:'보고/거래 집계 · 5Y 명목금액 가중',methodUrl:'https://terminalfin.com/derivatives/credit/indices?hl=id',source:'TerminalFin · 미국 스왑 거래 공개 자료',url:'https://terminalfin.com/derivatives/credit/indices?hl=ja'});
export const NDX_Q2_OFFICIAL=Object.freeze({publishedMonth:'2026-07',quarter:'2026-Q1',salesPerShareGrowth:18.6,epsGrowth:45.6,asOf:'2026-06-30',salesPerShareYoY:25,epsYoY:22,profitMargin:19.93,priorMarginApprox:19,priorQuarterEnd:'2026-03-31',forwardPE:24.46,source:'Nasdaq Global Indexes · FactSet/Bloomberg',url:'https://nd.nasdaq.com/rs/303-QKM-463/images/NDX%20Weekly_2Q2026%20Quarterly%20Update_Fundamentals_FINAL.pdf?kmlId=ba6c2fe2-cd00-4f8a-b002-73703e0a0567&version=0'});
// Same target quarter, separate release vintages; partial results and blended estimates are not interchangeable.
// Nasdaq / FactSet published quarterly net income YoY, distinct from annual EPS and net margin.
// Values are the explicitly labeled integer bars on p.2. The last two are as-issued estimates.
export const NDX_NET_INCOME_Q_REPORT=Object.freeze({
 asOf:'2026-02-11',publishedMonth:'2026-02',source:'Nasdaq Global Indexes · FactSet',
 url:'https://www.nasdaq.com/docs/nasdaq-100-preliminary-q4-2025-earnings-update#page=2',
 kind:'보고/당시 추정 구분',points:[
 ['2023-06-30',17],['2023-09-30',25],['2023-12-31',34],['2024-03-31',27],
 ['2024-06-30',15],['2024-09-30',21],['2024-12-31',24],['2025-03-31',22],
 ['2025-06-30',36],['2025-09-30',17],['2025-12-31',16,true],['2026-03-31',20,true]
 ].map(([date,value,forecast=false])=>({date,value,forecast})),
 reportingCompanies:63,reportedWeight:72
});
// Q2 earnings-growth reporting snapshots; no exact observation date inferred from publication.
export const NDX_Q2_EARNINGS_RELEASES=Object.freeze([
 {quarter:'2026-Q2',asOf:null,published:'2026-08-12',growth:75.1,consensus:28.9,kind:'추정 · 실적+추정 혼합',source:'Nasdaq Index Research · Betashares',url:'https://www.betashares.com.au/insights/nasdaq-100s-growth-streak/',basis:'보고 당시 전년비 이익 성장률 추정 · 정확한 집계 기준일 미확인'},
 {quarter:'2026-Q2',asOf:'2026-08-31',published:'2026-09-10',growth:78,consensus:null,kind:'보고 · 발표 진행 중',source:'Nasdaq Index Insights',url:'https://www.nasdaq.com/articles/global-indexes/monthly-scorecard-august-2026',basis:'지수 수준 이익 성장률 · EPS 전망 상회 85/102개(지수 비중 85%), 최종 확정 실적 또는 순이익률 아님'}
]);
export const NDX_Q3_BREADTH=Object.freeze({quarter:'2026-Q3',asOf:null,published:'2026-12-03',earningsGrowth:53,lossMakingShare:4,consecutiveQuarters15Plus:14,kind:'보고 · 지수 집계',source:'Nasdaq Economic Institute',url:'https://www.nasdaq.com/economic-institute/the-print/third-quarter-earnings-defies-index-concentration-story'});
// Before earnings season: report publication is known; underlying consensus snapshot date is not.
export const NDX_Q3_PRESEASON=Object.freeze({quarter:'2026-Q3',asOf:null,published:'2026-10-16',epsGrowthApprox:41,kind:'추정 · 발표 전 EPS 성장률 전망',source:'Nasdaq Capital Access Platforms',url:'https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/earnings-show-me-moment'});
export const NDX_Q3_OFFICIAL_REPORTS=Object.freeze([
 {quarter:'2026-Q3',asOf:'2026-10-23',published:'2026-11-05',epsGrowth:44.5,epsConsensus:43.2,revenueGrowth:21.1,revenueConsensus:19.4,kind:'보고 · 발표 진행 중',source:'Nasdaq Global Indexes · FactSet',url:'https://www.nasdaq.com/articles/global-indexes/monthly-scorecard-october-2026'},
 {quarter:'2026-Q3',asOf:'2026-11-30',published:'2026-12-17',epsGrowth:53.1,epsConsensus:43,revenueGrowth:null,revenueConsensus:null,reportingCompanies:96,reportedWeightApprox:96,kind:'보고 · 실적+추정 혼합',source:'Nasdaq Global Indexes · FactSet',url:'https://www.nasdaq.com/articles/global-indexes/monthly-scorecard-november-2026'}
]);
// Nasdaq published the valuation date separately from report edition.
// Do not merge these points with the Dollar Liquidity or XTB estimate series.
export const NASDAQ_NTM=[
 {date:'2026-01-01',published:'2026-08-28',value:25.6,average:null,basis:'연초 기준 · 기사 명시 날짜, 거래일 종가 아님',url:'https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/earnings-driving-equity-returns'},
 {date:'2026-01-20',published:null,value:24.65,average:22.72,url:'https://www.nasdaq.com/docs/global-markets-dashboard.pdf'},
 {date:'2026-02-04',published:null,value:24.16,average:22.75,url:'https://www.nasdaq.com/docs/global-markets-dashboard'},
 {date:'2026-03-05',published:null,value:24.46,average:22.82,url:'https://www.nasdaq.com/docs/global-markets-dashboard-march-2026'},
 {date:'2026-04-08',published:'2026-04-10',value:22.09,average:22.86,url:'https://www.nasdaq.com/docs/index/global-markets-dashboard'},
 {date:'2026-05-20',published:'2026-05-21',value:24.35,average:22.92,url:'https://www.nasdaq.com/docs/index/global-markets-dashboard-april-2026'},
 {date:'2026-06-02',published:null,value:24.96,average:22.94,url:'https://www.nasdaq.com/docs/global-markets-dashboard-june-2026'},
 {date:NDX_Q2_OFFICIAL.asOf,published:null,publishedMonth:NDX_Q2_OFFICIAL.publishedMonth,value:NDX_Q2_OFFICIAL.forwardPE,average:null,url:NDX_Q2_OFFICIAL.url},
 {date:'2026-07-10',published:null,value:24.7,average:null,url:'https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/earnings-driving-equity-returns'},
 {date:'2026-08-05',published:'2026-08-07',value:22.11,average:23.04,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-august-7-2026'},
 {date:'2026-08-17',published:'2026-08-20',value:22.21,average:23.08,basis:'8/20 연결 기사 공개 · PDF 파일명 8/21', url:'https://www.nasdaq.com/docs/global-indexes/Global-Markets-Dashboard-8-21-26'},
 {date:'2026-09-28',published:'2026-10-02',value:21.74,average:23.08,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-october-2-2026'},
 {date:'2026-10-28',published:'2026-10-30',value:20.30,average:23.10,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-oct-30-2026'},
 {date:'2026-11-10',published:'2026-11-13',value:18.69,average:23.11,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-nov-13-2026'},
 {date:'2026-11-20',published:'2026-11-26',value:16.75,average:null,basis:'Nasdaq 시장 분석 보고 · 지수 종가 기준 선행 P/E · Dashboard와 산식 일치 미대조',url:'https://www.nasdaq.com/articles/global-indexes/beyond-the-headlines-of-20-percent-drawdown'},
 {date:'2026-12-02',published:'2026-12-04',value:18.12,average:23.11,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-dec-04-2026'},
 {date:'2026-12-15',published:'2026-12-18',value:16.86,average:23.12,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-dec-18-2026'}
];
// SOX is in the Thematic Equity table: its stated comparator is FIVE years, not ten.
// Source edition values, not a daily series; the SOX row repeats 21.89 from August 17 in six editions.
export const SOX_NTM=[
 {date:'2026-01-20',published:null,value:25.53,average:21.82,url:'https://www.nasdaq.com/docs/global-markets-dashboard.pdf'},
 {date:'2026-02-04',published:null,value:24.18,average:21.85,url:'https://www.nasdaq.com/docs/global-markets-dashboard'},
 {date:'2026-03-05',published:null,value:24.19,average:21.90,url:'https://www.nasdaq.com/docs/global-markets-dashboard-march-2026'},
 {date:'2026-04-08',published:'2026-04-10',value:19.87,average:21.87,url:'https://www.nasdaq.com/docs/index/global-markets-dashboard'},
 {date:'2026-05-20',published:'2026-05-21',value:25.22,average:21.93,url:'https://www.nasdaq.com/docs/index/global-markets-dashboard-april-2026'},
 {date:'2026-06-02',published:null,value:28.13,average:21.97,url:'https://www.nasdaq.com/docs/global-markets-dashboard-june-2026'},
 {date:'2026-08-05',published:'2026-08-07',value:21.28,average:22.11,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-august-7-2026'},
 {date:'2026-08-17',published:'2026-08-20',value:21.89,average:22.12,basis:'8/20 연결 기사 공개 · PDF 파일명 8/21', url:'https://www.nasdaq.com/docs/global-indexes/Global-Markets-Dashboard-8-21-26'},
 {date:'2026-09-28',published:'2026-10-02',value:21.89,average:22.12,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-october-2-2026'},
 {date:'2026-10-28',published:'2026-10-30',value:21.89,average:22.12,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-oct-30-2026'},
 {date:'2026-11-10',published:'2026-11-13',value:21.89,average:22.12,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-nov-13-2026'},
 {date:'2026-12-02',published:'2026-12-04',value:21.89,average:22.12,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-dec-04-2026'},
 {date:'2026-12-15',published:'2026-12-18',value:21.89,average:22.12,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-dec-18-2026'}
];
export const NDX_GROWTH={
 source:'ChartRow · 현재 구성사 SEC 공시 합산',url:'https://chartrow.com/nasdaq-100/earnings',checked:'2026-12-30',asOf:'2026-12-29',
 years:[[2016,-1.3],[2017,12],[2018,27.2],[2019,7.6],[2020,2.3],[2021,57.8],[2022,-7.7],[2023,14.4],[2024,18.3],[2025,26.7]]
};
// Quarterly actuals and per-share LTM figures must not be joined to annual estimates.
export const NDX_QUARTER_REPORT=Object.freeze({publishedMonth:'2026-04',quarter:'2025-Q4',salesGrowth:13.7,epsGrowth:17.4,ltmAsOf:'2026-03-31',ltmSalesPerShareGrowth:11,ltmEpsGrowth:19,profitMarginReported:19,marginObservationDate:null,source:'Nasdaq Global Indexes · FactSet/Bloomberg',url:'https://nd.nasdaq.com/rs/303-QKM-463/images/NDX%20Weekly_1Q2026%20Quarterly%20Update_Fundamentals.pdf?kmlId=745c038e-97f0-4f5c-b41e-54f762c465b1&version=2'});
export const NDX_CY_ESTIMATE={source:'Chart in Motion · 자체 산출',url:'https://chartinmotion.com/markets/nasdaq-100-pe/',asOf:'2026-12-29',earnings:[[2026,46.5],[2027,24.1]],revenue:[[2026,20.6],[2027,21.3]]};
// Separate already identified public consensus report, not Chart in Motion or its methodology.
export const NDX_SIBLIS_SEPT=Object.freeze({date:'2026-09-30',value:23.26,kind:'보고/제공처 자체 추정 배수',source:'Siblis Research · 무료 공개 예시',url:'https://siblisresearch.com/excel-stock-market-data/',published:null});
// The original adviser report does not identify the exact November measurement day.
// A separate public comparison with a dated observation and an undated January peak, not a 10-year average.
export const NDX_SIGNAL_FRESCO_PE=Object.freeze({asOf:'2026-11-03',published:'2026-11-23',value:19,peakMonth:'2026-01',peakDate:null,peak:25.3,average:24.2,averageYears:5,percentile:1,kind:'보고/2차 · 원자료 미대조',source:'Signal Fresco · S&P Global/Citadel Securities/GMI 인용',url:'https://signalfresco.com/charts/nasdaq-100-forward-p-e-falls-to-19-0x/',basis:'5년 평균 비교 · AI 보조 공개 분석, 원자료·전망 산식 미확인 · 1월 고점 정확 일자 미확인'});
export const NDX_BOYCE_PE=Object.freeze({source:'Boyce & Associates · 공개 분석 보고',published:'2026-12-02',reportDate:'2026-11-29',firstDate:'2026-10-06',firstValue:21.9,lastMonth:'2026-11',lastDate:null,lastValue:17.3,url:'https://www.boycewealth.com/thought-leadership/the-nasdaq-100-s-p-e-fell-to-17-3x-charts-and-chat-nov-29-2026'});
export const NDX_NTM_EARNINGS_FORECAST=Object.freeze({source:'Nasdaq 분석 · Bloomberg 컨센서스',published:'2026-11-26',asOf:null,value:43,priorTenYearAverage:18,kind:'추정 · 향후 12개월 이익 성장률',url:'https://www.nasdaq.com/articles/global-indexes/beyond-the-headlines-of-20-percent-drawdown'});
// Historical published consensus comparison; not the current annual forecast or realized EPS.
export const NDX_KRUNGSRI_EPS=Object.freeze({source:'Krungsri Investment Intelligence · Bloomberg 컨센서스 인용',url:'https://www.krungsri.com/getmedia/320d5f16-1696-4255-bd0e-9c55656b2593/investment-handbook-june2026#page=17',asOf:'2026-05-31',publishedMonth:'2026-06',kind:'추정/공개 보고 인용',points:[{year:2026,value:23.18,estimate:true},{year:2027,value:13.50,estimate:true}],basis:'17쪽 EPS 성장률 그래프 표기; 별도 평가표 수치와 혼합하지 않음'});
export const NDX_STERLING_EPS=Object.freeze({source:'Sterling Capital · FactSet/Goldman Sachs/The Daily Shot',url:'https://sterlingcapital.com/cdn/Weekly-Market-Recap-12-07-26.pdf#page=2',asOf:'2026-12-04',published:'2026-12-07',points:[{year:2025,value:20,estimate:false},{year:2026,value:46,estimate:true},{year:2027,value:27,estimate:true}]});
export const FACTSET_2026={published:'2026-12-14',url:'https://insight.factset.com/sp-500-cy-2026-earnings-preview-analysts-expect-earnings-growth-of-34.4',earningsGrowth:34.4,revenueGrowth:13.7,netMargin:15.5};
export const SENTIMENT_PUBLIC={
 vix:{date:'2026-12-30',value:16.82,prior:15.55,priorDate:'2026-12-29',source:'Yahoo Finance · ^VIX 종가',url:'https://finance.yahoo.com/quote/%5EVIX/history/?frequency=1d',kind:'보고',observedAt:'2026-12-30T15:15:01-06:00'},
 fear_greed:FNG_DISPLAY_PUBLIC,
 cnn_fear_greed:{date:'2026-12-30',value:44,prior:49,source:'The Papermates · CNN 2차 표시',url:'https://mypapermates.com/fear-and-greed',kind:'보고/2차 · 12/30 18:59 EST 장후 · 마감 미확정',observedAt:'2026-12-30T18:59:00-05:00',week:52,month:30,year:46}
};

// Secondary nightly CNN readings, rounded as published. Not the official series.
export const CNN_CLOSE_REFERENCE={source:'The Stock Check · CNN 마감 2차 집계',url:'https://www.thestockcheck.com/pulse',checked:'2026-12-31',asOf:'2026-12-29',points:[['12-16',28],['12-17',37],['12-18',45],['12-21',43],['12-22',49],['12-23',52],['12-24',52],['12-28',51],['12-29',49]].map(([date,value])=>({date:'2026-'+date,value}))};
export const CNN_CLOSE_CORROBORATION=Object.freeze({asOf:'2026-12-29',published:'2026-12-30',value:49,prior:51,source:'Benzinga · CNN 마감 보도',url:'https://www.benzinga.com/markets/market-summary/26/12/64496843/nasdaq-down-150-points-amid-decline-in-alphabet-shares-investor-sentiment-weakens-fear-greed-index-remains-in-neutral-zone'});
// Dated secondary close reports: as-published precision, not the official CNN archive; no previous-reading values imputed.
export const CNN_BENZINGA_HISTORY=Object.freeze({
 source:'Benzinga · CNN 장 마감 2차 보도',kind:'보고/2차',points:[...[
 ['2026-06-03','2026-06-04',54,'26/06/52992231/dow-falls-below-50700-investor-sentiment-declines-fear-greed-index-enters-neutral-zone','markets/equities'],
 ['2026-06-05','2026-06-08',42.1,'26/06/53051211/nasdaq-records-worst-session-since-april-2025-investor-sentiment-plunges-greed-index-moves-to-fear-zone'],
 ['2026-06-08','2026-06-09',40.1,'26/06/53078735/nasdaq-surges-over-200-points-on-iran-israel-ceasefire-greed-index-remains-in-fear-zone'],
 ['2026-06-09','2026-06-10',33.5,'26/06/53107246/nasdaq-tumbles-250-points-investor-sentiment-falls-further-greed-index-remains-in-fear-zone'],
 ['2026-06-10','2026-06-11',27.6,'26/06/53133688/dow-tumbles-over-900-points-on-iran-strikes-investor-sentiment-weakens-further-greed-index-remains-in-fear-zone'],
 ['2026-06-11','2026-06-12',29.7,'26/06/53160297/dow-jumps-over-900-points-on-us-iran-deal-optimism-investor-sentiment-improves-greed-index'],
 ['2026-06-12','2026-06-15',34,'26/06/53187354/dow-gains-350-points-as-spacex-jumps-in-debut-investor-sentiment-improves-greed-index-rema'],
 ['2026-06-15','2026-06-16',40.9,'26/06/53215430/nasdaq-jumps-3-as-us-iran-deal-reopens-hormuz-investor-sentiment-improves-further-fear-gre'],
 ['2026-06-16','2026-06-17',39.3,'26/06/53241987/dow-surges-to-record-high-as-oil-prices-fall-investor-sentiment-declines-greed-index-remains-in-fear-zone'],
 ['2026-06-17','2026-06-18',32.7,'26/06/53268634/dow-dips-over-500-points-as-fed-signals-future-tightening-investor-sentiment-declines-gree'],
 ['2026-06-18','2026-06-22',37.3,'26/06/60007369/nasdaq-jumps-nearly-500-points-on-iran-peace-deal-hopes-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-06-22','2026-06-23',34.7,'26/06/60034272/nasdaq-dips-over-1-as-tech-stocks-fall-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-06-23','2026-06-24',27.5,'26/06/60062001/nasdaq-tumbles-over-2-amid-plunge-in-semiconductor-shares-investor-sentiment-declines-greed-index-remains-in-fear-zone','markets/equities'],
 ['2026-06-24','2026-06-25',25.9,'26/06/60088845/nasdaq-falls-over-100-points-amid-decline-in-chip-stocks-investor-sentiment-declines-greed-index-remains-in-fear-zone'],
 ['2026-06-25','2026-06-26',25.5,'26/06/60119325/nasdaq-falls-for-fourth-day-amid-decline-in-apple-shares-investor-sentiment-declines-greed-index-remains-in-fear-zone'],
 ['2026-06-26','2026-06-29',24.8,'26/06/60148636/nasdaq-falls-for-fifth-session-amid-decline-in-chip-shares-fear-greed-index-in-extreme-fear-zone'],
 ['2026-06-29','2026-06-30',26.5,'26/06/60177378/nasdaq-jumps-over-500-points-dow-settles-above-52000-investor-sentiment-improves-greed-index-in-fear-zone'],
 ['2026-06-30','2026-07-01',31.3,'26/07/60208401/nasdaq-jumps-1-5-records-sharp-quarterly-gains-investor-sentiment-improves-greed-index-in-fear-zone'],
 ['2026-07-01','2026-07-02',32,'26/07/60237500/nasdaq-falls-over-150-points-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-07-02','2026-07-06',31.9,'26/07/60271204/dow-hits-record-close-but-nasdaq-settles-lower-investor-sentiment-edges-lower-fear-greed-index-remains-in-fear-zone'],
 ['2026-07-06','2026-07-07',45,'26/07/60296784/dow-settles-above-53000-investor-sentiment-improves-fear-greed-index-moves-to-neutral-zone'],
 ['2026-07-07','2026-07-08',43.5,'26/07/60323845/nasdaq-dips-over-300-points-as-chip-stocks-fall-investor-sentiment-weakens-greed-index-in-fear-zone'],
 ['2026-07-08','2026-07-09',42.3,'26/07/60349569/dow-dips-over-1-as-iran-ceasefire-sinks-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-07-09','2026-07-10',47.3,'26/07/60376565/nasdaq-jumps-over-300-points-as-semiconductor-stocks-gain-investor-sentiment-improves-fear-greed-index-moves-to-neutral-zone'],
 ['2026-07-10','2026-07-13',49.5,'26/07/60406946/dow-gains-150-points-but-records-weekly-loss-investor-sentiment-improves-fear-greed-index-remains-in-neutral-zone'],
 ['2026-07-13','2026-07-14',44,'26/07/60433144/nasdaq-dips-over-400-points-amid-renewed-us-iran-tensions-greed-index-remains-in-fear-zone'],
 ['2026-07-14','2026-07-15',43.3,'26/07/60460896/nasdaq-gains-over-200-points-following-inflation-report-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-07-15','2026-07-16',46.3,'26/07/60488754/dow-jumps-150-points-following-producer-inflation-data-investor-sentiment-improves-fear-greed-index-remains-in-neutral-zone'],
 ['2026-07-16','2026-07-17',41.8,'26/07/60516921/nasdaq-tumbles-1-5-amid-selloff-in-chip-stocks-investor-sentiment-weakens-greed-index-moves-to-fear-zone'],
 ['2026-07-17','2026-07-20',37.1,'26/07/60544009/dow-tumbles-over-400-points-records-weekly-loss-investor-sentiment-declines-greed-index-in-fear-zone'],
 ['2026-07-20','2026-07-21',37.6,'26/07/60569657/dow-dips-over-300-points-as-oil-prices-rise-greed-index-remains-in-fear-zone'],
 ['2026-07-21','2026-07-22',41.1,'26/07/60599496/nasdaq-jumps-over-1-amid-gain-in-chip-stocks-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-07-22','2026-07-23',43,'26/07/60629250/nasdaq-falls-over-100-points-as-oil-prices-surge-investor-sentiment-edges-lower-greed-index-remains-in-fear-zone'],
 ['2026-07-23','2026-07-24',39.7,'26/07/60660103/nasdaq-tumbles-over-2-amid-higher-oil-prices-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-07-24','2026-07-27',39.4,'26/07/60687939/dow-gains-over-200-points-but-records-weekly-loss-investor-sentiment-edges-higher-but-greed-index-remains-in-fear-zone'],
 ['2026-07-27','2026-07-28',40.1,'26/07/60715901/dow-gains-over-250-points-amid-lower-oil-prices-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-07-28','2026-07-29',38.6,'26/07/60750007/dow-jumps-over-500-points-as-oil-prices-fall-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-07-29','2026-07-30',32.3,'26/07/60787300/dow-records-worst-session-since-april-2025-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-07-30','2026-07-31',39,'26/07/60828427/nasdaq-jumps-over-600-points-as-msft-shares-surge-investor-sentiment-improves-but-greed-index-remains-in-fear-zone'],
 ['2026-07-31','2026-08-03',42.5,'26/08/60863538/nasdaq-jumps-1-as-amazon-shares-surge-investor-sentiment-improves-but-greed-index-remains-in-fear-zone'],
 ['2026-08-03','2026-08-04',46,'26/08/60899027/dow-closes-at-record-high-nasdaq-surges-2-but-fear-greed-index-signals-investors-are-still-playing-it-safe?mod=mw_quote_news'],
 ['2026-08-04','2026-08-05',58.2,'26/08/60938156/dow-jumps-over-900-points-as-crude-oil-falls-investor-sentiment-improves-further-fear-index-moves-to-greed-zone'],
 ['2026-08-05','2026-08-06',60,'26/08/60982144/dow-hits-new-all-time-high-investor-sentiment-improves-fear-index-in-greed-zone'],
 ['2026-08-06','2026-08-07',60,'26/08/61030055/dow-tumbles-more-than-450-points-as-oil-prices-rise-fear-index-remains-in-greed-zone'],
 ['2026-08-07','2026-08-10',63.7,'26/08/61066041/sp-500-surges-to-record-close-following-jobs-data-investor-sentiment-improves-fear-index-remains-in-greed-zone?nid=61235625'],
 ['2026-08-10','2026-08-11',64.43,'26/08/61099929/dow-falls-over-50-points-ahead-of-inflation-data-fear-index-remains-in-greed-zone'],
 ['2026-08-11','2026-08-12',60.7,'26/08/61133100/sp-500-falls-for-second-session-ahead-of-inflation-report-investor-sentiment-weakens-fear-greed-index-remains-in-greed-zone'],
 ['2026-08-12','2026-08-13',62,'26/08/61165920/nasdaq-gains-over-100-points-following-inflation-data-investor-sentiment-edges-higher-fear-index-remains-in-greed-zone'],
 ['2026-08-13','2026-08-14',66,'26/08/61201145/sp-500-hits-new-record-high-following-ppi-data-investor-sentiment-improves-fear-index-remains-in-greed-zone'],
 ['2026-08-17','2026-08-18',59.9,'26/08/61265422/dow-tumbles-over-250-points-amid-rising-iran-concerns-investor-sentiment-weakens-but-fear-index-remains-in-greed-zone'],
 ['2026-08-18','2026-08-19',54.3,'26/08/61293031/nasdaq-tumbles-over-350-points-amid-elevated-bond-yields-investor-sentiment-weakens-fear-greed-index-moves-to-neutral-zone'],
 ['2026-08-19','2026-08-20',56,'26/08/61321501/dow-gains-over-100-points-investor-sentiment-improves-fear-index-in-greed-zone'],
 ['2026-08-20','2026-08-21',52.5,'26/08/61349522/dow-tumbles-over-700-points-as-yields-rise-again-investor-sentiment-weakens-fear-greed-index-moves-to-neutral-zone'],
 ['2026-08-21','2026-08-24',55,'26/08/61374663/dow-jumps-over-500-points-but-records-weekly-loss-investor-sentiment-improves-fear-greed-index-in-neutral-zone'],
 ['2026-08-24','2026-08-25',55,'26/08/61401099/nasdaq-tumbles-200-points-as-chip-stocks-slide-fear-greed-index-remains-in-neutral-zone'],
 ['2026-08-25','2026-08-26',58.6,'26/08/61426697/dow-gains-for-third-session-as-treasury-yields-fall-investor-sentiment-improves-fear-index-remains-in-greed-zone'],
 ['2026-08-26','2026-08-27',55,'26/08/61452979/dow-falls-over-100-points-following-pce-inflation-data-investor-sentiment-weakens-fear-greed-index-moves-to-neutral-zone'],
 ['2026-08-27','2026-08-28',58,'26/08/61486045/nasdaq-jumps-over-400-points-as-nvidia-shares-surge-investor-sentiment-improves-fear-greed-index-moves-to-greed-zone'],
 ['2026-08-28','2026-08-31',54.4,'26/08/61514195/nasdaq-falls-over-100-points-following-warshs-remarks-investor-sentiment-weakens-fear-greed-index-moves-to-neutral-zone'],
 ['2026-08-31','2026-09-01',49.6,'26/09/61539539/dow-falls-over-350-points-but-records-monthly-gain-investor-sentiment-weakens-fear-greed-index-remains-in-neutral-zone'],
 ['2026-09-01','2026-09-02',44.2,'26/09/61567090/dow-dips-over-400-points-as-crude-oil-surges-investor-sentiment-weakens-further-fear-greed-index-moves-to-fear-zone'],
 ['2026-09-02','2026-09-03',33,'26/09/61594490/dow-jumps-around-300-points-ahead-of-jobs-report-investor-sentiment-improves-but-fear-greed-index-remains-in-fear-zone'],
 ['2026-09-03','2026-09-04',35,'26/09/61621219/dow-jumps-over-600-points-as-feds-waller-hints-at-rate-hold-investor-sentiment-improves-but-fear-greed-index-remains-in-fear-zone'],
 ['2026-09-04','2026-09-08',41.9,'26/09/61650354/dow-dips-over-250-points-following-jobs-data-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-09-08','2026-09-09',40.5,'26/09/61677277/dow-tumbles-over-600-points-ahead-of-inflation-data-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-09-09','2026-09-10',38.9,'26/09/61705126/dow-dips-over-400-points-as-oil-prices-surge-fear-greed-index-remains-in-fear-zone'],
 ['2026-09-10','2026-09-11',31,'26/09/61732467/dow-tumbles-over-300-points-amid-surge-in-oil-prices-fear-greed-index-remains-in-fear-zone'],
 ['2026-09-11','2026-09-14',33,'26/09/61756550/dow-surges-over-500-points-as-crude-oil-prices-cool-investor-sentiment-imrpoves-but-greed-index-remains-in-fear-zone','markets/market-summary','9/15 수정된 기사 확인 · 최초 게시판과 동일 값인지 미대조'],
 ['2026-09-14','2026-09-15',31,'26/09/61782760/dow-dips-150-points-as-10-year-yield-tops-5-investor-sentiment-weakens-fear-greed-index-remains-in-fear-zone'],
 ['2026-09-15','2026-09-16',28,'26/09/61808531/dow-tumbles-over-300-points-ahead-of-fed-decision-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-09-16','2026-09-17',26,'26/09/61833256/dow-tumbles-over-600-points-as-fed-raises-rates-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-09-17','2026-09-18',29,'26/09/61860581/nasdaq-jumps-over-400-points-as-crude-oil-falls-investor-sentiment-improves-greed-index-remains-in-fear-zone%22'],
 ['2026-09-18','2026-09-21',29,'26/09/61887280/nasdaq-gains-over-100-points-posts-weekly-gain-investor-sentiment-improves-slightly-but-greed-index-remains-in-fear-zone'],
 ['2026-09-21','2026-09-22',34,'26/09/61913229/nasdaq-surges-to-record-amid-easing-oil-and-yields-investor-sentiment-improves-but-fear-greed-index-remains-in-fear-zone'],
 ['2026-09-22','2026-09-23',35,'26/09/61938455/nasdaq-hits-new-record-as-crude-oil-slides-further-investor-sentiment-improves-slightly-but-fear-greed-index-remains-in-fear-zone?mod=mw_quote_news'],
 ['2026-09-23','2026-09-24',35,'26/09/61964111/nasdaq-tumbles-over-1-as-treasury-yields-rise-fear-greed-index-remains-in-fear-zone'],
 ['2026-09-24','2026-09-25',36,'26/09/61989154/dow-drops-for-third-session-investor-sentiment-improves-but-greed-index-remains-in-fear-zone'],
 ['2026-09-25','2026-09-28',37,'26/09/62013727/dow-rises-sharply-as-oil-retreats-investor-sentiment-improves-but-greed-index-remains-in-fear-zone'],
 ['2026-09-28','2026-09-29',34,'26/09/62041186/dow-tumbles-over-300-points-as-trump-rejects-irans-hormuz-plan-investor-sentiment-weakens-fear-greed-index-remains-in-fear-zone'],
 ['2026-09-29','2026-09-30',32,'26/09/62070172/dow-falls-over-100-points-as-treasury-yields-rise-investor-sentiment-weakens-fear-greed-index-stays-in-fear-zone'],
 ['2026-09-30','2026-10-01',31,'26/10/62097560/dow-dips-over-400-points-following-pce-data-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-10-01','2026-10-02',27,'26/10/62127158/sp-500-edges-higher-as-treasury-yields-retreat-investor-sentiment-declines-fear-greed-index-remains-in-fear-zone'],
 ['2026-10-02','2026-10-05',31,'26/10/62154364/nasdaq-jumps-300-points-following-jobs-data-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-10-05','2026-10-06',43,'26/10/62182263/nasdaq-surges-over-1-as-market-sentiment-improves-cnn-fear-greed-index-climbs-to-43-but-fear-still-dominates'],
 ['2026-10-06','2026-10-07',47,'26/10/62209042/sp-500-hits-record-high-investor-sentiment-improves-fear-greed-index-moves-to-neutral-zone'],
 ['2026-10-07','2026-10-08',45,'26/10/62237802/dow-falls-over-300-points-as-treasury-yields-surge-investor-sentiment-weakens-fear-greed-index-remains-in-neutral-zone'],
 ['2026-10-08','2026-10-09',38,'26/10/62265206/nasdaq-falls-over-300-points-as-oil-prices-surge-investor-sentiment-weakens-fear-greed-index-remains-in-fear-zone'],
 ['2026-10-09','2026-10-12',45,'26/10/62291207/dow-jumps-over-400-points-records-weekly-gain-investor-sentiment-improves-fear-greed-index-moves-yo-neutral-zone','markets/equities'],
 ['2026-10-12','2026-10-13',46,'26/10/62315795/nasdaq-down-over-100-points-as-memory-stocks-decline-fear-greed-index-remains-in-neutral-zone'],
 ['2026-10-13','2026-10-14',45,'26/10/62344536/nasdaq-settles-lower-as-chip-stocks-slide-investor-sentiment-weakens-fear-greed-index-remains-in-neutral-zone','markets/equities'],
 ['2026-10-14','2026-10-15',32,'26/10/62373026/nasdaq-tumbles-over-500-points-after-inflation-data-investor-sentiment-weakens-further-greed-index-remains-in-fear-zone'],
 ['2026-10-15','2026-10-16',31,'26/10/62403453/dow-jumps-over-550-points-following-economic-data-investor-sentiment-improves-but-fear-greed-index-remains-in-fear-zone'],
 ['2026-10-16','2026-10-19',18,'26/10/62431244/nasdaq-tumbles-over-2-records-weekly-loss-investor-sentiment-weakens-fear-greed-index-moves-to-extreme-fear-zone'],
 ['2026-10-19','2026-10-20',23,'26/10/62458648/nasdaq-jumps-over-1-as-tech-stocks-gain-investor-sentiment-improves-greed-index-remains-in-extreme-fear-zone'],
 ['2026-10-20','2026-10-21',27,'26/10/62486787/dow-surges-over-500-points-as-oil-prices-fall-investor-sentiment-improves-greed-index-moves-to-fear-zone'],
 ['2026-10-21','2026-10-22',32,'26/10/62517652/nasdaq-surges-over-1-as-spacex-shares-gain-investor-sentiment-improves-but-greed-index-remains-in-fear-zone'],
 ['2026-10-22','2026-10-23',20,'26/10/62550969/nasdaq-records-worst-session-since-june-investor-sentiment-weakens-greed-index-moves-to-extreme-fear-zone'],
 ['2026-10-23','2026-10-26',21,'26/10/62581994/dow-tumbles-over-1-as-oil-prices-rise-greed-index-remains-in-extreme-fear-zone'],
 ['2026-10-26','2026-10-27',27,'26/10/62609312/nasdaq-gains-over-200-points-as-chip-stocks-rise-investor-sentiment-improves-fear-greed-index-moves-to-fear-zone'],
 ['2026-10-27','2026-10-28',34,'26/10/62643930/nasdaq-jumps-over-300-points-amid-surge-in-chip-stocks-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-10-28','2026-10-29',36,'26/10/62682622/dow-gains-for-third-session-following-fed-decision-investor-sentiment-improves-greed-index-remains-in-fear-zone'],
 ['2026-10-29','2026-10-30',35,'26/10/62728869/sp-500-ends-three-day-surge-as-alphabet-shares-plunge-greed-index-remains-in-fear-zone'],
 ['2026-10-30','2026-11-02',26,'26/11/62769481/nasdaq-tumbles-over-700-points-as-chip-stocks-fall-investor-sentiment-weakens-greed-index-remains-in-fear-zone'],
 ['2026-11-02','2026-11-03',23,'26/11/62806764/nasdaq-dips-over-1-as-tech-stocks-fall-investor-sentiment-weakens-fear-greed-index-moves-to-extreme-fear-zone'],
 ['2026-11-03','2026-11-04',19,'26/11/62852873/nasdaq-jumps-over-200-points-as-chip-stocks-gain-fear-greed-index-remains-in-extreme-fear-zone'],
 ['2026-11-04','2026-11-05',27,'26/11/62903627/dow-jumps-over-1500-points-after-midterms-investor-sentiment-improves-greed-index-moves-to-fear-zone'],
 ['2026-11-05','2026-11-06',20,'26/11/62967148/nasdaq-tumbles-5-5-as-ai-stocks-crater-investor-sentiment-weakens-fear-greed-index-moves-to-extreme-fear-zone'],
 ['2026-11-06','2026-11-09',22,'26/11/63022699/nasdaq-gains-over-1-as-chipmakers-recover-investor-sentiment-improves-but-fear-greed-index-remains-in-extreme-fear-zone'],
 ['2026-11-09','2026-11-10',32,'26/11/63078351/dow-surges-1100-points-as-oil-prices-fall-investor-sentiment-improves-greed-index-moves-to-fear-zone'],
 ['2026-11-10','2026-11-10',33,'26/11/63130061/dow-falls-over-150-points-following-inflation-report-greed-index-remains-in-fear-zone'],
 ['2026-11-11','2026-11-12',37,'26/11/63172450/nasdaq-jumps-400-points-as-coreweave-shares-jump-greed-index-remains-in-fear-zone'],
 ['2026-11-12','2026-11-13',40,'26/11/63229932/nasdaq-down-100-points-as-nvidia-shares-fall-investor-sentiment-improves-but-greed-index-remains-in-fear-zone'],
 ['2026-11-13','2026-11-16',39,'26/11/63278805/nasdaq-falls-over-200-points-but-still-posts-weekly-gain-investor-sentiment-weakens-as-fear-greed-index-remains-in-fear-zone'],
 ['2026-11-16','2026-11-17',31,'26/11/63331763/nasdaq-tumbles-2-5-as-nvidia-falls-further-investor-sentiment-weakens-fear-greed-index-remains-in-fear-zone'],
 ['2026-11-17','2026-11-18',25,'26/11/63384433/dow-tumbles-over-800-points-ahead-of-anthropic-ipo-investor-sentiment-weakens-further-fear-greed-index-moves-to-extreme-fear-zone'],
 ['2026-11-18','2026-11-19',25,'26/11/63419422/dow-tumbles-over-500-points-as-nvidia-falls-after-earnings-investor-sentiment-weakens-further-greed-index-in-extreme-fear-zone'],
 ['2026-11-19','2026-11-20',19,'26/11/63464650/dow-crashes-1100-points-as-investor-sentiment-sours-fear-and-greed-index-falls-into-extreme-fear'],
 ['2026-11-20','2026-11-23',10,'26/11/63518799/nasdaq-tumbles-over-5-as-tech-stocks-plunge-investor-sentiment-weakens-further-fear-greed-index-in-extreme-fear-zone'],
 ['2026-11-23','2026-11-24',17,'26/11/63568622/nasdaq-records-best-session-since-april-2025-amid-surge-in-nvidia-shares-greed-index-remains-in-extreme-fear-zone'],
 ['2026-11-24','2026-11-25',17,'26/11/63614490/dow-surges-over-400-points-investor-sentiment-improves-but-fear-greed-index-remains-in-extreme-fear-zone'],
 ['2026-11-25','2026-11-27',16,'26/11/63665601/dow-gains-over-150-points-but-nasdaq-settles-lower-investor-sentiment-improves-fear-greed-index-remains-in-extreme-fear-zone'],
 ['2026-11-27','2026-11-30',25,'26/11/63692283/nasdaq-jumps-over-2-also-records-weekly-gain-investor-sentiment-improves-greed-index-remains-in-extreme-fear-zone'],
 ['2026-11-30','2026-12-01',29,'26/12/63733697/nasdaq-gains-over-1-but-records-monthly-loss-greed-index-in-fear-zone'],
 ['2026-12-01','2026-12-02',35,'26/12/63779658/nasdaq-surges-over-300-points-amid-ai-strength-investor-sentiment-improves-but-greed-index-remains-in-fear-zone'],
 ['2026-12-02','2026-12-03',32,'26/12/63819721/dow-surges-over-300-points-records-gains-for-seventh-session-fear-greed-index-remains-in-fear-zone'],
 ['2026-12-03','2026-12-04',47,'26/12/63862099/nasdaq-records-gains-but-dow-falls-100-points-investor-sentiment-improves-fear-greed-index-moves-to-neutral-zone','trading-ideas/long-ideas'],
 ['2026-12-04','2026-12-07',40,'26/12/63903799/nasdaq-dips-over-2-as-nvidia-shares-plunge-investor-sentiment-weakens-fear-greed-index-in-fear-zone'],
 ['2026-12-07','2026-12-08',32,'26/12/63943721/sp-500-ends-lower-as-tesla-nvidia-shares-plunge-investor-sentiment-weakens-further-fear-greed-index-in-fear-zone'],
 ['2026-12-08','2026-12-09',31,'26/12/63982482/dow-ends-three-session-slide-ahead-of-fed-decision-greed-index-remains-in-fear-zone'],
 ['2026-12-09','2026-12-10',29,'26/12/64022870/sp-500-settles-mostly-flat-as-fed-increases-interest-rates-fear-greed-index-remains-in-fear-zone'],
 ['2026-12-10','2026-12-11',24,'26/12/64065253/dow-tumbles-over-1500-points-following-inflation-data-investor-sentiment-weakens-further-fear-greed-index-moves-to-extreme-fear-zone'],
 ['2026-12-11','2026-12-14',24,'26/12/64107674/nasdaq-gains-over-1-but-records-weekly-loss-greed-index-remains-in-extreme-fear-zone'],
 ['2026-12-14','2026-12-15',24,'26/12/64149773/dow-tumbles-almost-500-points-investor-sentiment-weakens-greed-index-in-extreme-fear-zone'],
 ['2026-12-15','2026-12-16',22,'26/12/64193473/dow-dips-almost-800-points-turns-negative-for-2026-investor-sentiment-weakens-greed-index-in-extreme-fear-zone'],
 ['2026-12-16','2026-12-17',23,'26/12/64236173/nasdaq-surges-over-300-points-as-chip-stocks-gain-greed-index-remains-in-extreme-fear-zone'],
 ['2026-12-17','2026-12-18',32,'26/12/64282062/dow-jumps-over-1000-points-nasdaq-jumps-4-investor-sentiment-improves-but-greed-index-remains-in-fear-zone'],
 ['2026-12-18','2026-12-21',40,'26/12/64329150/dow-jumps-600-points-investor-sentiment-improves-further-but-greed-index-remains-in-fear-zone'],
 ['2026-12-21','2026-12-22',40,'26/12/64365740/dow-rises-over-200-points-records-gains-for-fourth-session-greed-index-remains-in-fear-zone'],
 ['2026-12-22','2026-12-23',44,'26/12/64396859/nasdaq-snaps-four-session-rally-as-chip-stocks-fall-greed-index-remains-in-fear-zone'],
 ['2026-12-23','2026-12-24',49,'26/12/64425944/dow-settles-above-50000-following-inflation-data-fear-greed-index-in-neutral-zone'],
 ['2026-12-24','2026-12-28',54,'26/12/64443793/dow-jumps-over-400-points-investor-sentiment-improves-fear-greed-index-remains-in-neutral-zone'],
 ['2026-12-28','2026-12-29',52,'26/12/64470276/nasdaq-falls-amid-china-curbs-cuba-strike-fear-greed-index-remains-in-neutral-zone']
 ].map(([date,published,value,path,category='markets/market-summary',basis])=>({date,published,value,url:'https://www.benzinga.com/'+category+'/'+path,...(basis?{basis}:{}),...(['2026-06-05','2026-08-17'].includes(date)?{breakBefore:true}:{})})),{date:CNN_CLOSE_CORROBORATION.asOf,published:CNN_CLOSE_CORROBORATION.published,value:CNN_CLOSE_CORROBORATION.value,url:CNN_CLOSE_CORROBORATION.url}],
 // 11/10 published 23:37 ET after close on the same date.
 // Compare only the stored historical portion (12/28 is flagged not final).
 excluded:{date:'2026-08-14',published:'2026-08-17',value:65,basis:'금요일 증시 기사에 지수값은 목요일이라고 명시, 날짜 충돌로 그래프 제외',url:'https://www.benzinga.com/markets/market-summary/26/08/61238820/dow-falls-over-100-points-records-weekly-loss-investor-sentiment-weakens-but-fear-index-remains-in-greed-zone'},
 comparison:{count:141,sameRounded:38,otherEdition:'FearGreedFlow 12/29 보관판'}
});
// Existing reported LTA range preserved as a range, not a second daily point or inferred mean.
export const HBM_LTA_RANGE_REFERENCE=Object.freeze({asOf:null,published:'2026-08-31',low:370,high:510,originalKRW:[500000,700000],unit:'USD/36GB 스택',sku:'HBM3E 36GB (288Gb) 스택',kind:'보고/추정 · 달러 환산 범위',source:'VLSI Korea Market · 일일 보드 8/31 원화 환산 범위',url:'https://market.vlsi.kr/ko/markets/memory/daily/',originalSource:'서울경제 · 네이트 전재',originalURL:'https://news.nate.com/view/20260831n28333',basis:'원 보도 LTA 약 50만~70만원 · VLSI 일일 보드 8/31 표기 기준(개별 범위 페이지는 10/2로 상충) · 새로운 10/2 관측으로 세지 않음 · 환산 기준과 계약 체결일 미확인 · 단일 가격으로 산출하지 않음'});
export const HBM_SPOT_REPORT=Object.freeze({asOf:null,published:'2026-08-31',value:2100,sku:'HBM3E 36GB',unit:'USD/스택',kind:'보고/2차 · 현물 참고',source:'서울경제 · MegaGrid Supply 인용',url:'https://news.nate.com/view/20260831n28333',corroboration:{published:'2026-09-01',source:'TrendForce · 서울경제 재인용',url:'https://www.trendforce.com/news/2026/09/01/news-hbm3e-spot-prices-said-to-be-4-5x-lta-levels-with-samsung-reportedly-locking-70-of-memory-capacity-through-2031/'},basis:'보도된 현물 가격 수준 · 실제 거래일/표본/조건 미확인 · 장기계약가격 시계열과 분리'});
// Supplier WIP accounting values distinct from the existing consolidated inventory series.
export const MEMORY_WIP_REPORT=Object.freeze({asOf:'2026-06-30',published:'2026-09-01',unit:'KRW 조',kind:'보고/2차 · 재고 장부가액',source:'TrendForce · 딜사이트 8/31 보도 인용',url:HBM_SPOT_REPORT.corroboration.url,rows:[{name:'삼성전자 반도체 부문',total:38.06,totalChange:32,wip:29.71,wipChange:35},{name:'SK하이닉스 연결',wip:11.08,wipChange:20}],basis:'전년말 대비 보도 증가율 · 삼성 반도체 부문과 SK 연결 범위 상이 · SK 연결 총재고는 기존 공시 자료 재사용 · 판매 가능한 완제품 물량이나 재고일수 아님'});
export const HBM_PUBLIC_METHOD=Object.freeze({published:'2026-12-26',source:'VLSI Korea Market · HBM Intelligence Memo',url:'https://market.vlsi.kr/reports/hbm-intelligence-memo-2026-12/',note:'공개 월별 계약가격 시계열 부재 설명 · 개별 보도 관측만 사용',excludedURL:'https://memoryindex.io/chart/hbm3e-36',excludedNote:'별도 공개 차트는 과거 수치를 결정론적으로 역산하며 희소 현물과 LTA 기준도 달라 실제 계약 이력으로 미사용'});
// Customer-specific HBM4 price reports, not same-SKU HBM3E history or executed contracts.
export const HBM4_CUSTOMER_PRICE_REFERENCE=Object.freeze({
 asOf:null,published:'2026-08-13',reportDate:'2026-08-10',vendor:'SK하이닉스',sku:'HBM4',kind:'보고/추정 · 업계 전언',unit:'USD/GB',
 source:'아이뉴스24 · Cantor FMS 보고 인용',url:'https://www.inews24.com/view/1994507',
 rows:[{buyer:'NVIDIA',perGB:32,perGb:4},{buyer:'Broadcom',perGB:36,perGb:4.5},{buyer:'AMD',perGB:40,perGb:5}],
 basis:'계약 체결일·스택 용량·공급 시점 미확인 · HBM3E LTA와 별도 · 동일 계약 단가 이력 아님',
 independent:{published:'2026-08-13',source:'TrendForce · Fubon Research 인용',url:'https://www.trendforce.com/news/2026/08/13/news-samsung-sk-hynixs-hbm4-push-puts-hbm-general-memory-pricing-in-the-spotlight-for-2h-earnings/',kind:'전망/추정',nvidia:[31,32],others:[35,36]}
});
export const HBM4_PRIOR_CONTRACT_REPORT=Object.freeze({asOf:null,published:'2025-11-05',supplyYear:2026,sku:'HBM4 36GB 12-Hi',value:560,unit:'USD/스택',kind:'보고/2차',source:'VLSI Korea Market · 서울경제 인용',url:'https://market.vlsi.kr/markets/memory/hbm/',basis:'SK하이닉스 NVIDIA 공급계약 체결 보도 · 계약서 및 원보도 직접 확인 미완료 · 기존 VLSI 참고 자료 재사용 · 36GB/12-Hi는 VLSI 분류',
 corroboration:Object.freeze({published:'2025-11-06',source:'서울경제 AI 프리즘 · 네이트 전재',url:'https://m.news.nate.com/view/20251106n03417',value:560,unit:'USD/제품',priorHBM3E:370,kind:'동일 언론사 후속 요약/보고',originalURL:'https://www.sedaily.com/NewsView/2H0C65C1I4',note:'같은 보도 재확인 · 원 기사 직접 열람 불가 · 세부 스택 규격 재확인되지 않음 · 새 계약 관측 아님'})});
export const HBM4_INITIAL_LOT_REPORT=Object.freeze({asOf:null,published:'2025-11-11',value:580,unit:'USD (보도 가격)',vendor:'SK하이닉스',buyer:'NVIDIA',sku:'HBM4 (세부 규격 미확인)',kind:'보고/공개 검색표 참고',source:'EBN · 업계 전언',url:'https://www.ebn.co.kr/externalArticle/posco/view.html?idxno=1686207',note:'초도 물량 계약가격 보도 · 원문 직접 열람 및 계약서 미대조 · 세부 규격·가격 단위·체결일·기존 $560과 동일 계약 여부 미확인 · 기간별 변동률/가격 시계열에 사용하지 않음'});
// Annual price outlooks and confirmed contract direction are separate from dated HBM3E LTA reports.
export const HBM4_ANNUAL_PRICE_REFERENCE=Object.freeze({
 asOf:null,published:'2026-10-01',sku:'HBM4 36GB 12-Hi',unit:'USD/스택',kind:'업계 추정/전망',
 source:'서울경제 영문판 · 업계 추정 인용',url:'https://en.sedaily.com/business/2026/10/01/hbm-prices-to-more-than-double-next-year-as-shortage',
 current:Object.freeze({year:2026,value:600,kind:'추정'}),forecast:Object.freeze({year:2027,value:1300,kind:'전망'}),
 note:'약값 · 고객·규격·계약 조건별 차이 · 2026 가격은 보도 추정, 계약 체결일/원계약 미확인 · 기존 VLSI 600달러 보도 참고의 원문 대조이며 새 체결 관측 아님'
});
export const HBM_TF_ROADSHOW_REFERENCE=Object.freeze({
 asOf:null,published:'2026-11-18',eventDate:'2026-11-18',kind:'전망/2차 인용',unit:'USD/Gb',
 source:'조선비즈 · TrendForce 로드쇼 인용',url:'https://biz.chosun.com/it-science/ict/2026/11/18/62CPYNPGWNG4BIG5N2WUWKGKJE/',
 eventUrl:'https://seminar.trendforce.com/Roadshow/Korea2026-11/US/index/',
 corroboration:Object.freeze({source:'토큰포스트 · 차이롄서 인용',published:'2026-11-18',url:'https://www.tokenpost.kr/news/tech/440293'}),
 blended:Object.freeze({estimate2026:1.67,forecast2027:3.70,reportedGrowthPct:122,kind:'혼합 ASP 전망'}),
 hbm4:Object.freeze({estimate2026Lower:2.05,forecast2027Low:3,forecast2027High:5.5}),
 hbm4e:Object.freeze({initialQuoteLower:5,kind:'초기 제시 가격'}),
 prior:Object.freeze({published:'2026-09-29',reportedGrowthPct:121,source:'TrendForce · 기존 B142 공식 혼합 ASP 전망',url:'https://www.trendforce.com/presscenter/news/20260929-13255.html'}),
 note:'연간 제품 혼합·세대별 전망 · 2026 HBM4는 하한 · 2027 HBM4E 제시가 별도 · 혼합 ASP 전망은 B142 재사용 및 11/18 보도 비교, 신규 관측 또는 1%p 수정으로 단정하지 않음 · 실제 계약가격·HBM3E 이력과 별도'
});
export const MICRON_HBM_CONTRACT_DIRECTION=Object.freeze({
 asOf:null,published:'2026-12-17',target:'CY2027',priceReset:'2027-01-01',unit:null,value:null,kind:'보고/기업 발표·정성',
 source:'Micron · FY27 Q1 실적발표',url:'https://s25.q4cdn.com/621799436/files/doc_financials/2027/q1/Q1FY27-Prepared-Remarks.pdf#page=3',
 callUrl:'https://www.roic.ai/quote/MU/transcripts/2027-year/1-quarter',
 premiumUrl:'https://www.marketbeat.com/earnings/reports/2026-12-17-micron-technology-inc-stock/',
 direction:'2027년 계약가격·공급량 확정, 전년보다 크게 인상 · 추가 공급 시 계약가보다 높은 가격',
 note:'CEO Q&A 가격 리셋은 2027-01-01 · 추가 물량은 조건부 · 공급사 공식 단가·계약일은 미공개 · 숫자 추정하지 않음'
});
// Retailer-specific quote observations: not an executed trade or comparable average.
// Dated retailer offer for matching H100 PCIe 80GB; not an execution or multi-listing average.
export const GPU_DIRECT_OFFER=Object.freeze({asOf:'2026-12-30',checked:'2026-12-31',value:20117.67,sku:'PNY NVIDIA H100 PCIe 80GB',mpn:'NVH100TCGPU-KIT',kind:'보고/판매처 제시 호가',condition:null,source:'GPU Hardware Supply · 직접 판매처',url:'https://gpuhardwaresupply.com/product/nvidia-h100-80gb-pcie-tensor-core-gpu-pny/',datedSource:'https://gpuhardwaresupply.com/nvidia-h100-price-pcie-nvl-sxm5/'});
export const GPU_RETAIL_OFFER_REFERENCE=Object.freeze({asOf:'2026-12-30',updatedAt:'2026-12-30T04:11:00Z',source:'GPUDojo · 미국 매물 최저 호가 집계',url:'https://gpudojo.com/h100-pcie',kind:'보고/호가 참고',ebayUsed:52000,amazonNew:38744.92,priorDate:'2026-12-25',priorEbay:52000});
// CCIR rolling executed-price medians, not daily trades or GPU Poet asking prices.
export const GPU_EXECUTED_ROLLING=Object.freeze({
 sku:'NVIDIA H100 PCIe 80GB',unit:'USD/카드',kind:'보고 · 중고 표본 체결 중앙값',
 method:'최근 90일 또는 8건 미만 시 180일 이동 집계 · 기준일별 표본 중복 가능 · 같은 수치가 새로운 체결을 의미하지 않음 · 개별 체결일 미확인',
 points:[
  {date:'2026-11-07',published:'2026-11-09',value:27682,sample:6,source:'Taiwu Insights · CCIR 인용 (2차)',basis:'11/7 원표 날짜 · 11/2까지 체결 집계',url:'https://taiwu.ltd/insights/2026-11-09-apac-ai-infrastructure/'},
  {date:'2026-11-09',published:'2026-11-16',value:27682,sample:6,source:'Taiwu Insights · CCIR 인용 (2차)',basis:'별도 기준일 · 동일 표본 수/중앙값, 신규 체결 아님',url:'https://taiwu.ltd/insights/2026-11-16-apac-ai-infrastructure-weekly/'},
  {date:'2026-11-16',published:'2026-11-23',value:27682,sample:6,source:'Taiwu Insights · CCIR 인용 (2차)',basis:'같은 CCIR H100 PCIe 계열 집계 · 기사에서 80GB 표기 생략',url:'https://taiwu.ltd/insights/2026-11-23-apac-ai-infrastructure-weekly/'},
  {date:'2026-11-29',published:'2026-11-30',value:28500,sample:8,source:'Taiwu Insights · CCIR 인용 (2차)',corroboration:{published:'2026-12-07',through:'2026-11-28',url:'https://taiwu.ltd/insights/2026-12-07-apac-ai-infrastructure-weekly/',basis:'11/29 기존 산출값 재인용 · 신규 집계/체결 관측 아님'},url:'https://taiwu.ltd/insights/2026-11-30-apac-ai-infrastructure-weekly/'},
  {date:'2026-12-13',published:'2026-12-14',value:27999,sample:9,source:'Taiwu Insights · CCIR 인용 (2차)',url:'https://taiwu.ltd/insights/2026-12-14-apac-ai-infrastructure-weekly/'},
  {date:'2026-12-20',published:'2026-12-21',value:28500,sample:8,source:'Taiwu Insights · CCIR 인용 (2차)',basis:'20일 기준 · 30일 중앙값 미제공',url:'https://taiwu.ltd/insights/2026-12-21-apac-ai-infrastructure-weekly/'},
  {date:'2026-12-27',published:null,value:28500,sample:8,source:'CCIR · 기존 보관 원표',url:'https://ccir.io/hardware'}
 ],
 askComparison:{asOf:'2026-12-23',published:'2026-12-25',value:53500,executedMedian:28500,sample:null,source:'Taiwu Insights · CCIR 2차 인용',url:'https://taiwu.ltd/insights/global-gpu-compute-token-market-weekly-2026-12-25/',basis:'H100 PCIe · 80GB 원표 재대조 미완료 · 이동 집계 중앙값 재인용 · 개별 신규 체결 아님',later:{asOf:'2026-12-27',value:52000,sample:10,source:'CCIR · 원표',url:'https://ccir.io/hardware'}}
});
// Independently calculated monthly summaries of the ten visible reported GPU Sold trades.
// Keep derived summaries only; not a raw sale feed, full monthly census, or a daily close.
export const GPU_SOLD_SAMPLE_MONTHS=Object.freeze({
 sku:'NVIDIA H100 PCIe 80GB',unit:'USD/카드',kind:'보고 표본 기반 계산',checked:'2026-12-31',
 first:'2026-08-03',last:'2026-12-01',sample:10,source:'GPU Sold · 미국 eBay 완료 거래 집계',url:'https://gpusold.com/gpu/h100-80',
 methodUrl:'https://gpusold.com/how',termsUrl:'https://gpusold.com/legal/terms',crosscheckUrl:'https://compute-rfq.ai/secondary-market',
 note:'배송비 포함 중고 단일 카드 · 미국 태평양시간 거래일 · 공개 최근 10개 표본만 월별 중앙값 계산 · 개별 eBay 원거래 미대조 · 표본 중복 가능하여 CCIR 이동 집계와 합산 금지 · 월 전체 및 일별 시장 시세 아님',
 points:Object.freeze([
  {month:'2026-08',date:'2026-08-07',value:25445,sample:2},
  {month:'2026-09',date:'2026-09-20',value:28500,sample:2},
  {month:'2026-10',date:'2026-10-26',value:29280,sample:2},
  {month:'2026-11',date:'2026-11-20',value:30000,sample:3},
  {month:'2026-12',date:'2026-12-01',value:25880,sample:1},
 ].map(Object.freeze)),
 latest:Object.freeze({date:'2026-12-01',value:25880,sample:1,condition:'중고 · 외관 흠집 표시'})
});
// Public report aggregate, not six additional unique trades or an 80GB-only price series.
export const GPU_BUYSELLRAM_SAMPLE=Object.freeze({
 sku:'NVIDIA H100 PCIe (원표 용량 명시 없음)',unit:'USD/카드',kind:'보고/완료 거래 표본 중앙값',
 first:'2026-08-27',last:'2026-11-25',asOf:'2026-11-26',published:null,checked:'2026-12-31',
 value:29275,sample:6,source:'BuySellRam · eBay 완료 거래 조사',url:'https://www.buysellram.com/blog/ai-gpu-market-update/',
 note:'신품·사기 의심·최종가 비공개 Best Offer 제외, 개봉품 포함 · 용량·배송비·PCIe 개별 거래일/영수증 미대조 · GPU Sold 및 CCIR과 표본 중복 가능, 합산 금지 · 일별 체결·월별 시계열에 사용하지 않음'
});
export const GPU_PUBLIC_MTD={month:'2026-12',checked:'2026-12-31',value:42324,low:39175,high:47812,url:gpuUrl('2026-12')};

// Public month summaries previously collected; no private receipt or account metadata.
// Signed account-restored monthly observations take precedence when present.
export const GPU_PUBLIC_MONTHS=[28765,33337,38152,38095,32908,37767,32242,29194,35505,38798,38933].map((value,i)=>{
 const month='2026-'+String(i+1).padStart(2,'0');
 return {date:new Date(Date.UTC(2026,i+1,0)).toISOString().slice(0,10),value,sourceUrl:gpuUrl(month),estimated:true};
});
export function gpuDisplayMonths(restored=[]){
 const months=new Map(GPU_PUBLIC_MONTHS.map(r=>[r.date,r]));
 for(const r of restored)if(validDay(r.date)&&Number.isFinite(r.value))months.set(r.date,r);
 return [...months.values()].sort((a,b)=>a.date.localeCompare(b.date));
}

// Separate BofA client sample, not all-market investor flows and not the Vanda series.
export const BOFA_CLIENT_FLOW=Object.freeze({
 published:'2026-11-11',weekEnding:'2026-11-06',periodInferred:true,kind:'보고/2차 · 고객 표본',unit:'십억 USD',institutional:6.1,retail:-2.1,source:'TheStreet · BofA 고객 수급 보도',url:'https://pro.thestreet.com/stock-market-today/2026-11-11',
 weekly:{weekEnding:'2026-12-11',published:'2026-12-17',periodInferred:true,retail:-5,institutional:-2.1,total:-9.5,source:'Neil Sethi · BofA 고객 수급 공개 2차 보도',url:'https://teapawt.net/neilsethinew/status/2133620179246469387'},
 ytd:{reportDate:'2026-12-22',published:'2026-12-25',retail:-34.06,institutional:-28.12,source:'Unhidea · BofA 12/22 보고서 2차 요약',url:'https://unhidea.com/en/articles/bank-of-america-two-week-outflows-from-u-s-equities-ae890562',basis:'2026년 초~보고서 기준 누적 · 연간 확정값 아님 · 미국 주식 및 주식 ETF 고객 표본',breakdown:{retail:{stock:-78.11,etf:44.06},institutional:{stock:-65.24,etf:37.12}},weeklyTotal:{weekEnding:'2026-12-18',stock:-6.5,etf:-4.5}},
 direction:{published:'2026-12-08',weekEnding:'2026-12-04',periodInferred:true,institutional:'sell',retail:'sell',source:'Investing.com · BofA 고객 수급 보도',url:'https://au.investing.com/news/stock-market-news/bofa-says-hedge-funds-had-biggest-buying-week-since-2008-last-week-93CH-4592113'}
});

// Downstream PC OEM consolidated book-value inventory, not memory supplier quantities.
export const PC_OEM_INVENTORY=Object.freeze({
 quarter:'2026-Q3',asOf:'2026-09-30',published:'2026-12-28',source:'TrendForce · TechNews 및 연결재무제표 인용',url:'https://www.trendforce.com/news/2026/12/28/news-asus-acer-and-msis-combined-inventories-surge-nearly-140-yoy-amid-weakening-pc-demand/',
 kind:'보고/2차',unit:'십억 TWD',total:645.4,totalYoYApprox:140,
 rows:[{name:'ASUS',value:482.98,yoy:189.3,days:196,priorDays:null,basis:'브랜드 사업 평균 재고일수'},{name:'Acer',value:97.27,yoy:81,days:109,priorDays:66,basis:'재고회전일수'},{name:'MSI',value:65.17,yoy:34.3,days:118,approxDays:true,priorDays:82,basis:'재고회전일수'}]
});
// Same-date secondary displays; final close not accepted until exact source timestamp corroborates.
export const CNN_PENDING_CLOSE=Object.freeze({asOf:'2026-12-30',kind:'보고/2차 · 최종 값 미대조',sources:[
 {source:'The Stock Check',value:49,basis:'마감 표기 · 야간 갱신 시각 미대조',url:'https://www.thestockcheck.com/pulse'},
 {source:'MacroMicro',value:49.14,basis:'일별 최신 표시 · 정확 시각 미확인',url:'https://en.macromicro.me/series/22748/cnn-fear-and-greed'},
 {source:'Finhacker',value:46,observedAt:'2026-12-30T11:24:00-05:00',basis:'12/30 11:24 ET 장중 관측 · 마감값 아님',url:'https://www.finhacker.cz/en/fear-and-greed-index-historical-data-and-chart/'},
 {source:'FearGreedFlow',value:44.4,basis:'12/30 일별 표 재조회값 · 검색 표시 45.9와 불일치 · 정확 최종 시각 미확인',url:'https://feargreedflow.com/fear-and-greed-index-today'},
 {source:'The Papermates',value:44,observedAt:'2026-12-30T18:59:00-05:00',basis:'12/30 18:59 ET 공개 장후 표시 · 직전 마감 49 · 최종 공식 마감값 아님',url:'https://mypapermates.com/fear-and-greed'},
 {source:'The Stock Check 마감 해설',value:44,basis:'12/30 마감 해설의 Fieldnotes/FearGreedFlow 인용 · 같은 사이트 마감 표 49와 불일치',url:'https://www.thestockcheck.com/pulse'},
 {source:'FGScore',value:44,marketTimestamp:'2026-12-30T16:56:00-05:00',basis:'12/30 16:56 ET 세부 지표 갱신 표시 · 종합값 정확 확정 시각 미확인 · 공식 마감값 아님',url:'https://fgscore.com/en/markets/sp500'}
]});
