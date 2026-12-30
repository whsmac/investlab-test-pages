// Public reported facts, separate from private account data and from the 47 canonical series.
import {preview2027} from './phase15-annual-preview.mjs';
import {NDX_XTB_REPORT,NDX_XTB_PRIOR_PE} from './phase15-ndx-valuation-report.mjs';
import {NASDAQ_DEC17_PE_REPORTS} from './phase15-nasdaq-dec17-pe-report.mjs';
import {PUBLIC_FACTS} from './phase15-public-evidence.mjs';
import {validDay} from './phase15-model.mjs';
import {gpuUrl} from './phase15-account-gpu.mjs';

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
// Separate reported vintage, not a canonical estimate or realized flow.
export const PENSION_REVISION_REFERENCE={date:'2026-12-28',published:'2026-12-30',value:12,priorDate:'2026-12-15',prior:63,kind:'추정/2차 보도',source:'HKWDB · Goldman Sachs Shayna Peart 12/28 전망 인용',url:'https://www.hkwdb.com/en/news/1308664'};
 // Nasdaq published the valuation date separately from report edition.
// Do not merge these points with the Dollar Liquidity or XTB estimate series.
export const NASDAQ_NTM=[
 {date:'2026-01-20',published:null,value:24.65,average:22.72,url:'https://www.nasdaq.com/docs/global-markets-dashboard.pdf'},
 {date:'2026-02-04',published:null,value:24.16,average:22.75,url:'https://www.nasdaq.com/docs/global-markets-dashboard'},
 {date:'2026-03-05',published:null,value:24.46,average:22.82,url:'https://www.nasdaq.com/docs/global-markets-dashboard-march-2026'},
 {date:'2026-05-20',published:'2026-05-21',value:24.35,average:22.92,url:'https://www.nasdaq.com/docs/index/global-markets-dashboard-april-2026'},
 {date:'2026-06-02',published:null,value:24.96,average:22.94,url:'https://www.nasdaq.com/docs/global-markets-dashboard-june-2026'},
 {date:'2026-07-10',published:null,value:24.7,average:null,url:'https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/earnings-driving-equity-returns'},
 {date:'2026-10-28',published:'2026-10-30',value:20.30,average:23.10,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-oct-30-2026'},
 {date:'2026-11-10',published:'2026-11-13',value:18.69,average:23.11,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-nov-13-2026'},
 {date:'2026-12-02',published:'2026-12-04',value:18.12,average:23.11,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-dec-04-2026'},
 {date:'2026-12-15',published:'2026-12-18',value:16.86,average:23.12,url:'https://www.nasdaq.com/docs/global-indexes/global-markets-dashboard-dec-18-2026'}
];
// SOX is in the Thematic Equity table: its stated comparator is FIVE years, not ten.
// Source edition values, not a daily series; the SOX row repeats 21.89 in four editions.
export const SOX_NTM=[
 {date:'2026-01-20',published:null,value:25.53,average:21.82,url:'https://www.nasdaq.com/docs/global-markets-dashboard.pdf'},
 {date:'2026-02-04',published:null,value:24.18,average:21.85,url:'https://www.nasdaq.com/docs/global-markets-dashboard'},
 {date:'2026-03-05',published:null,value:24.19,average:21.90,url:'https://www.nasdaq.com/docs/global-markets-dashboard-march-2026'},
 {date:'2026-05-20',published:'2026-05-21',value:25.22,average:21.93,url:'https://www.nasdaq.com/docs/index/global-markets-dashboard-april-2026'},
 {date:'2026-06-02',published:null,value:28.13,average:21.97,url:'https://www.nasdaq.com/docs/global-markets-dashboard-june-2026'},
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
export const FACTSET_2026={published:'2026-12-14',url:'https://insight.factset.com/sp-500-cy-2026-earnings-preview-analysts-expect-earnings-growth-of-34.4',earningsGrowth:34.4,revenueGrowth:13.7,netMargin:15.5};
export const SENTIMENT_PUBLIC={
 vix:{date:'2026-12-29',value:15.55,prior:15.43,priorDate:'2026-12-28',source:'Yahoo Finance · ^VIX 종가',url:'https://finance.yahoo.com/quote/%5EVIX/history/?frequency=1d',kind:'보고'},
 fear_greed:{date:'2026-12-30',value:10,prior:12,priorDate:'2026-12-29',source:'Alternative.me',url:'https://alternative.me/crypto/fear-and-greed-index/',kind:'보고'},
 cnn_fear_greed:{date:'2026-12-30',value:49,prior:49,source:'The Papermates · CNN 2차 표시',url:'https://mypapermates.com/fear-and-greed',kind:'보고/2차 · 12/29 20:00 EST 갱신',week:52,month:30,year:46}
};

// Secondary nightly CNN readings, rounded as published. Not the official series.
export const CNN_CLOSE_REFERENCE={source:'The Stock Check · CNN 마감 2차 집계',url:'https://www.thestockcheck.com/pulse',checked:'2026-12-31',asOf:'2026-12-29',points:[['12-16',28],['12-17',37],['12-18',45],['12-21',43],['12-22',49],['12-23',52],['12-24',52],['12-28',51],['12-29',49]].map(([date,value])=>({date:'2026-'+date,value}))};
export const CNN_CLOSE_CORROBORATION=Object.freeze({asOf:'2026-12-29',published:'2026-12-30',value:49,prior:51,source:'Benzinga · CNN 마감 보도',url:'https://www.benzinga.com/markets/market-summary/26/12/64496843/nasdaq-down-150-points-amid-decline-in-alphabet-shares-investor-sentiment-weakens-fear-greed-index-remains-in-neutral-zone'});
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
