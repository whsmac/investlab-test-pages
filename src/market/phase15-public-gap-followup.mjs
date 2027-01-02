// Dated public publication facts, checked 2026-12-30 KST.
// Display references only: never populate authenticated rows or collector receipts.
const pts=rows=>rows.map(([date,value,sourceUrl])=>({date,value,...(sourceUrl?{sourceUrl}:{})}));
const make=(rows,unit,source,url,note,kind='보고',mode='absolute')=>{
 const points=pts(rows),last=points.at(-1),prior=points.at(-2);
 return {value:last.value,asOf:last.date,unit,source,url,note,kind,points,gapDays:unit==='%'&&rows[0][0].endsWith('-01')?45:undefined,periodNote:'공개 확인 관측점 · 선택 기간 변화 아님',...(prior?{change:mode==='bp'?(last.value-prior.value)*100:last.value-prior.value,changeUnit:mode==='bp'?'bp':' '+unit,changeBasis:'직전 확인 관측 대비'}:{})};
};
const H41='https://www.federalreserve.gov/releases/h41/20261228/';
const w=(v,delta,note)=>make([['2026-12-16',v-delta],['2026-12-23',v]],'USD 백만','Federal Reserve H.4.1',H41,note+' · 12/28 발표 · 수요일 시점 잔액');
const bls='https://www.bls.gov/news.release/archives/';
// Monthly calendar coordinates include missing months without synthetic values.
const cpiMonths=values=>values.flatMap((v,i)=>Number.isFinite(v)?[[new Date(Date.UTC(2024,11+i,1)).toISOString().slice(0,10),v]]:[]);
// BEA PCE indexes, same 12/23 edition; Dec 2023–Nov 2026. Compute YoY from exact published indices.
const ppiReportUrls=['05132026','06112026','07152026','08132026','09102026','10152026','11132026','12152026'].map(d=>bls+'ppi_'+d+'.htm');
const ppiMonths=(values,core)=>cpiMonths(values).map(([date,value])=>[date,value,(!core&&date>='2025-11-01')||date>='2026-07-01'?bls+'ppi_12152026.htm':date<'2026-04-01'?'https://www.bls.gov/web/ppi/fdidperch.pdf#page='+(core?116:2):ppiReportUrls[Number(date.slice(5,7))-4]]);
// Last five FD49104 points use the November NSA index / corresponding finalized 2025 index from the March report.
const ppiCoreRevised=[154.748,154.925,156.071,156.449,156.654].map((v,i)=>Math.round((v/[148.282,147.912,148.542,149.356,149.275][i]-1)*1000)/10);
const pceYoY=levels=>cpiMonths(levels.slice(12).map((v,i)=>(v/levels[i]-1)*100));
const pceLevels=[121.760,122.206,122.613,123.093,123.289,123.369,123.504,123.701,123.891,124.146,124.482,124.666,124.984,125.423,125.770,125.869,126.163,126.408,126.730,126.906,127.229,127.601,127.790,128.045,128.455,128.845,129.293,130.105,130.672,131.241,131.106,131.191,131.635,132.327,132.773,132.847];
const pceCoreLevels=[120.694,121.201,121.570,122.016,122.252,122.406,122.667,122.872,123.135,123.462,123.816,123.989,124.198,124.609,125.002,125.144,125.524,125.818,126.133,126.363,126.646,126.940,127.165,127.363,127.765,128.270,128.701,129.030,129.395,129.796,129.969,130.153,130.516,130.977,131.387,131.710];


export const PUBLIC_GAP_REFS=Object.freeze({
 fed_assets:w(6758063,8384,'총자산'),
 fed_treasuries:w(4613782,7147,'국채 보유'),
 bank_reserves:w(3006153,86680,'지급준비금 · 주간 평균과 별도'),
 tga:w(872525,-51874,'재무부 일반계정 · 주간 평균과 별도'),
 on_rrp:make([['2026-12-28',850],['2026-12-29',725]],'USD 백만','뉴욕연준 / FRED RRPONTSYD','https://fred.stlouisfed.org/series/RRPONTSYD','일별 국채 역레포 집계'),
 srf:make([['2026-12-23',1],['2026-12-24',0],['2026-12-28',0],['2026-12-29',0]],'USD 백만','뉴욕연준 / FRED RPONTSYD','https://fred.stlouisfed.org/series/RPONTSYD','국채 담보 overnight repo 참고 · 전체 담보 SRF 원표와 정의 구분'),
 sofr:make([['2026-12-21',4.17],['2026-12-23',4.19],['2026-12-24',4.22],['2026-12-28',4.22]],'%','Federal Reserve Bank of New York','https://www.newyorkfed.org/markets/reference-rates/sofr/','SOFR 실제 공개 관측일','보고','bp'),
 fed_target_range:{display:'4.00~4.25%',asOf:'2026-12-10',kind:'보고',source:'FOMC 12/9 결정',url:'https://www.federalreserve.gov/newsevents/pressreleases/monetary20261209a.htm',note:'12/10 효력 · +25bp 인상 · 다음 결정 전까지 목표 범위'},
 us2y:make([['2026-12-22',4.85],['2026-12-23',4.86],['2026-12-24',4.85],['2026-12-28',4.85],['2026-12-29',4.85]],'%','미 재무부 / FRED DGS2','https://home.treasury.gov/resource-center/data-chart-center/interest-rates','Treasury CMT · 비거래일 생략','보고','bp'),
 btc:{value:48011,unit:'USD/BTC',asOf:'2026-12-29',source:'MarketWatch · 18:02 UTC 보도',url:'https://www.marketwatch.com/livecoverage/stock-market-today-dow-sp500-nasdaq-mixed-cautious-tech-rally-bond-yiields-jump/card/bitcoin-falls-again-and-drags-the-crypto-stocks-down-with-it-IQKaBIhAfxZUlpuqSaSM',note:'장중 보도값 · Coin Metrics UTC 일말 또는 Yahoo 종가와 다른 관측 기준',kind:'보고/참고'},
 nasdaq100_futures:{value:28021.25,unit:'pt',asOf:'2026-12-29',source:'Profitabul · NQ 세션 마감 보도',url:'https://www.profitabul.com/blog/recaps/nq-session-recap-2026-12-29',note:'보도값 · Yahoo NQ=F Close 28,020.75 및 기존 저장판과 차이 · CME 정산 원표 미대조 · 수익률 미산출',kind:'보고/참고'},
 m2:make([['2026-04-01',22728],['2026-05-01',22980.7],['2026-06-01',23077.6],['2026-07-01',23177.3],['2026-08-01',23300.8],['2026-09-01',23414.3],['2026-10-01',23532.1],['2026-11-01',23623.4]],'십억 USD','Federal Reserve H.6','https://www.federalreserve.gov/releases/h6/20261222/','계절조정 M2 · 기준월 · 12/22 발표'),
 cpi_headline:make(cpiMonths([2.9,3,2.8,2.4,2.3,2.4,2.7,2.7,2.9,3,null,2.7,2.7,2.4,2.4,3.3,3.8,4.2,3.5,3.4,3.4,3.7,null,3.7]),'%','BLS CPI-U · 공식 월별 역사표','https://www.bls.gov/regions/mid-atlantic/data/consumerpriceindexhistorical_us_table.htm','2024-12~2026-11 전년 대비 · 공식 소수 1자리 · 2025/2026년 10월 공백 · 12/10 발표'),
 cpi_core:make(cpiMonths([3.2,3.3,3.1,2.8,2.8,2.8,2.9,3.1,3.1,3,null,2.6,2.6,2.5,2.5,2.6,2.8,2.9,2.6,2.5,2.4,2.6,null,2.9]).map(([d,v])=>[d,v,bls+(d<'2025-10-01'?'cpi_10242025.pdf':'cpi_12102026.pdf')+'#page=2']),'%','BLS CPI-U 식품·에너지 제외 · 공식 공개 차트',bls+'cpi_12102026.pdf#page=2','2024-12~2026-11 전년 대비 · 공식 차트 소수 1자리 판독 · 2025-09 발표판 및 2026-11 발표판 · 10월 공백','보고/차트 참고'),
 ppi_headline:make(ppiMonths([3.5,3.8,3.4,3.2,2.4,2.7,2.4,3.2,2.7,3,2.8,3.1,3.1,3.1,3.4,4.3,5.7,5.9,5.6,4.9,5.5,6.3,6.3,5.7],false),'%','BLS PPI 최종수요',bls+'ppi_12152026.htm','24개월 전년 대비 · 2024-12~2025-10 3월판 12M NSA / 2025-11~2026-11 12/15 발표판 · 10월 기존 6.5%에서 6.3%로 수정'),
 ppi_core:make(ppiMonths([3.7,3.9,3.7,3.8,3.1,3.2,2.7,3.5,2.9,3,3,3.2,3.5,3.7,3.8,3.8,5.2,4.9,4.7,...ppiCoreRevised],true),'%','BLS PPI FD49104',bls+'ppi_12152026.htm','24개월 전년 대비 · 식품·에너지 제외(무역서비스 포함) · 2024-12~2026-03 3월판 12M NSA / 4~6월 최초 발표 / 7~11월 12/15판 NSA 및 3월판 전년 지수로 산출 · 수정 가능','보고/계산'),
 pce_headline:make(pceYoY(pceLevels),'%','BEA PCE · FRED PCEPI','https://fred.stlouisfed.org/data/PCEPI','2026-12-23 발표판 · 24개월 전년비 산출 · 10월 최초 3.8% → 최신 발표 3.9%로 수정 · 보고 지수 기반 계산','보고/계산'),
 pce_core:make(pceYoY(pceCoreLevels),'%','BEA PCE 식품·에너지 제외 · FRED PCEPILFE','https://fred.stlouisfed.org/data/PCEPILFE','2026-12-23 발표판 · 24개월 전년비 산출 · 보고 지수 기반 계산','보고/계산'),
 sp500_forward_pe:{value:18.98,unit:'배',asOf:'2026-10-28',source:'Federal Reserve Financial Stability Report · Fig. 1.4 (LSEG)',url:'https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm',note:'11/13 공개 보고서의 마지막 관측값 · 10년 원표는 기존 개인 자료 복원',kind:'보고'},
 // A single reported ICE level, not a redistribution of its licensed time series.
 hy_spread:{value:3.52,unit:'%',asOf:'2026-12-28',source:'ICE BofA US HY OAS · FRED 공개 표시',url:'https://fred.stlouisfed.org/series/BAMLH0A0HYM2',note:'일별 종가 공개 확인 · 원시 시계열은 개인 자료와 별도',kind:'보고'}
});
// Same company-wide carrying-value series; DIO is a separate reported accounting metric.
export const MICRON_INVENTORY=Object.freeze({
 source:'Micron 10-Q · 재고 주석',url:'https://micron.gcs-web.com/node/51321/xbrl-viewer',kind:'보고',unit:'USD 백만',
 note:'연결 재고 장부금액 · DIO는 회사 전체 회전일수 · 제품별 실물 수량/완제품 재고주수 아님',
 rows:[
  {date:'2026-02-26',fiscal:'FY26 Q2',filed:'2026-03-19',url:'https://micron.gcs-web.com/node/50266/xbrl-viewer',total:8267,finished:812,wip:6514,raw:941,dio:123,dramDioUpperExclusive:120,dioPublished:'2026-03-18',dioUrl:'https://micron.gcs-web.com/static-files/e089f8c0-065d-47b8-9d02-bfa863cdb357#page=8'},
  {date:'2026-05-28',fiscal:'FY26 Q3',filed:'2026-06-25',url:'https://www.sec.gov/Archives/edgar/data/723125/000072312526000015/mu-20260528.htm',total:8567,finished:621,wip:6960,raw:986,dio:120,dramDioUpperExclusive:120,dioPublished:'2026-06-24',dioUrl:'https://micron.gcs-web.com/static-files/631b1a32-5537-46ae-8f40-82e42fc79dfe#page=9'},
  {date:'2026-09-03',fiscal:'FY26 Q4',filed:'2026-12-18',url:'https://micron.gcs-web.com/node/51321/xbrl-viewer',total:10372,finished:958,wip:8252,raw:1162,dio:129,dramDioUpperExclusive:null,dioPublished:'2026-09-30',dioUrl:'https://finance-nimbus-production.finance.yahoo.com/quote/MU/earnings/MU-Q4-2026-earnings_call-699706.html'},
  {date:'2026-12-03',fiscal:'FY27 Q1',filed:'2026-12-18',url:'https://micron.gcs-web.com/node/51321/xbrl-viewer',total:10993,finished:1033,wip:8609,raw:1351,dio:115,dramDioUpperExclusive:115,dioPublished:'2026-12-17',dioUrl:'https://s25.q4cdn.com/621799436/files/doc_financials/2027/q1/Q1FY27-Prepared-Remarks.pdf#page=9',productDirection:'DRAM·NAND DIO 모두 전분기 대비 감소 · DRAM 감소폭이 더 큼'}
 ]
});
export const NDX_Q3_REFERENCE={asOf:'2026-09-30',checkedOn:'2026-12-31',membershipAsOf:'2026-12-30',source:'Filings Report · 현재 구성사 SEC 공시 합산',url:'https://www.filings.report/indices/nasdaq-100',margin:22.7,revenue:22.3,marginSample:88,revenueSample:87,total:99};
export const ICI_DOMESTIC={source:'ICI · 미국 주식 ETF 순발행 추정',url:'https://www.ici.org/research/stats/etf_flows',published:'2026-12-29',points:pts([['2026-11-24',15.381],['2026-12-02',19.455],['2026-12-09',40.955],['2026-12-16',28.192],['2026-12-23',50.501]])};
// ICI combined domestic equity fund net flows, one publication vintage.
// Includes mutual fund net new cash and ETF net issuance. Not an additive
// series with the separate ETF issuance series or an investor-type ledger.
export const ICI_COMBINED_DOMESTIC=Object.freeze({
 source:'ICI · 미국 국내 주식형 펀드(뮤추얼펀드+ETF)',url:'https://www.ici.org/research/stats/combined_flows',
 published:'2026-12-30',kind:'추정/공개 발표',unit:'십억 USD',
 note:'종료 주간 · 12/30 발표판 · ETF 순발행 포함 · 기관 실제 순매매 아님 · 기존 ETF 순발행/Lipper와 합산하지 않음',
 points:Object.freeze(pts([['2026-11-24',-.639],['2026-12-02',7.038],['2026-12-09',1.784],['2026-12-16',-4.113],['2026-12-23',21.117]]).map(Object.freeze))
});
export const GS_FLOW={date:'2026-12-22',source:'Hedgeweek · Goldman Sachs 추정 인용',url:'https://hedgeweek.com/news/hedge-funds-and-ctas-support-s-p-500-rebound-goldman-sachs-says',ctaWeek:2.75,ctaMonth:16.5,pension:32,retail:336.4};
export const HBM_PUBLIC_LIMIT={source:'VLSI Korea Market',url:'https://market.vlsi.kr/markets/memory/hbm/',note:'일별·월별 공개 계약 원표 미확보 · 계약조건별 보도값만 표시'};
export const GPU_EXECUTION_LINK={source:'CCIR · 실제 중고 거래 참고',url:'https://ccir.io/hardware',note:'12/27 기준 180일 거래 표본 8건 · 30일 집계 비공개 · 일별 체결가격 원표 없음'};
export const PE_EXTERNAL=[{id:'nasdaq100_forward_pe',source:'DollarLiquidity · 공개 원문 차트(외부 참고)',url:'https://stock.dollarliquidity.com/en/ndx-forward-pe'},{id:'sox_forward_pe',source:'SOX 선행 P/E · 출처별 공개 차트(외부 참고)',url:'https://historyofmarket.com/semi/semi-fwdpe/'}];
// Dated, independently published narrative facts only. Broader product is not a
// server or enterprise-SSD observation; forecasts remain forecasts.
const tf=(page)=>'https://www.trendforce.com/presscenter/news/'+page+'.html';
const cell=(quarter,lo,hi,kind,label,sourceDate,page)=>({quarter,lo,hi,kind,label,source:{sourceDate,url:tf(page)}});
export const CONTRACT_PUBLIC={
 server:[{quarter:'2026-Q1',near:90,kind:'전망',label:'서버 DRAM',source:{sourceDate:'2026-02-02',url:tf('20260202-12911')}},{quarter:'2026-Q2',lo:53,hi:58,kind:'보고',label:'서버 DRAM',source:{sourceDate:'2026-09-09',url:'https://www.trendforce.com/research/download/RP260907MR'}},cell('2026-Q3',13,18,'전망','서버 DRAM','2026-07-09','20260709-13140')],
 enterprise:[cell('2026-Q1',53,58,'전망','기업용 SSD','2026-02-02','20260202-12911'),{quarter:'2026-Q2',direction:'상승',kind:'방향만',label:'기업용 SSD',source:{sourceDate:'2026-09-01',url:tf('20260901-13210')}},{quarter:'2026-Q3',near:20,kind:'보고',label:'기업용 SSD',source:{sourceDate:'2026-12-07',publishedOn:'2026-12-07',url:tf('20261207-13341')}},{quarter:'2026-Q4',direction:'상승폭 확대 전망',kind:'전망',label:'기업용 SSD',source:{sourceDate:'2026-09-30',url:tf('20260930-13258')}}],
 dram:[cell('2026-Q4',10,15,'전망','일반 DRAM','2026-09-30','20260930-13258'),cell('2027-Q1',3,8,'전망','일반 DRAM','2026-12-29','20261229-13376')],
 nand:[cell('2026-Q4',15,20,'전망','NAND 전체','2026-09-30','20260930-13258'),cell('2027-Q1',-8,-3,'전망','NAND 전체','2026-12-29','20261229-13376')]
};
export function contractsWithPublic(actual){
 const has=r=>r&&(Number.isFinite(r.lo)||Number.isFinite(r.near)||r.direction);
 return Object.fromEntries(Object.entries(CONTRACT_PUBLIC).map(([k,fallback])=>{
  const map=new Map((actual[k]||[]).map(r=>[r.quarter,r]));
  for(const r of fallback)if(!has(map.get(r.quarter)))map.set(r.quarter,r);
  // For the legacy chart keep a four-quarter grid when authenticated rows are absent.
  if(['server','enterprise'].includes(k))for(let i=1;i<=4;i++){const q='2026-Q'+i;if(!map.has(q))map.set(q,{quarter:q});}
  return [k,[...map.values()].sort((a,b)=>a.quarter.localeCompare(b.quarter))];
 }));
}

// Reported group-wide net inventory carrying amounts, not physical DRAM/NAND volumes.
export const SUPPLIER_INVENTORY=Object.freeze([
 {name:'삼성전자',kind:'보고',unit:'KRW 백만',rows:[
  {date:'2025-12-31',total:52636828},{date:'2026-03-31',total:58278373},{date:'2026-06-30',total:71389118},{date:'2026-09-30',total:71995171}
 ],sources:[{label:'삼성전자 2026년 1분기 연결재무제표',url:'https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2026_1Q_Interim_Report.pdf#page=30'},{label:'삼성전자 2026년 반기 연결재무제표 (공개 사본)',url:'https://manuals.plus/m/ab9db7ea5a2e964642c37511a283ce16b82d5a2f93f381eaa46e2eeb74b208b2.pdf#page=42'},{label:'삼성전자 2026년 3분기 연결재무제표 주석 5',url:'https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2026_con_quarter03_all.pdf#page=34'}]},
 {name:'SK하이닉스',kind:'보고',unit:'KRW 백만',rows:[
  {date:'2025-12-31',total:14289390,finished:2406965,wip:9207437},{date:'2026-03-31',total:15974133,finished:3070088,wip:9627923},{date:'2026-06-30',total:17985706,finished:3065710,wip:11078802},{date:'2026-09-30',total:19355772,finished:3185138,wip:12223473}
 ],sources:[{label:'SK하이닉스 2026년 1분기 연결재무제표 주석 8 (공개 사본)',url:'https://docs.publicnow.com/viewDoc?filename=41190%5CEXT%5C53A52AFD83F6756C9441578F312B87674B42DE6F_EB7A3F8CA61B7556C21D623B723AF6DB8157952B.PDF#page=32'},{label:'SK하이닉스 2026년 2분기 6-K',url:'https://www.sec.gov/Archives/edgar/data/2120882/000119312526354777/d147827d6k.htm'},{label:'SK하이닉스 2026년 3분기 6-K',url:'https://www.sec.gov/Archives/edgar/data/2120882/000119312526461909/d166755d6k.htm'}]}
]);

// Independently published, not a continuation of the irates same-source series.
export const CDX_NEW_REPORT={date:'2026-12-29',ig:56.45,igTrades:133,hy:105.95,hyTrades:113,maturity:'2031-12-20',source:'Reverse Carry Trade Monitor · DTCC/CFTC 신용 거래 집계',url:'https://reversecarrytrademonitor.com/',kind:'보고/참고',note:'HY는 표시 단위 bp와 기존 가격 포인트가 충돌하여 비교 보류 · 원거래와 공식 지수 호가 미대조'};

// Public clearing settlement references, not market spread observations.
export const CDX_LCH_REFERENCE=Object.freeze({date:'2026-12-28',published:'2026-12-29',maturity:'2031-12-20',series:47,version:1,tenor:'5Y',ig:1.019253,hy:1.059532,kind:'보고/참고',source:'LSEG / LCH CDSClear · Markit LCH Settlement Price',url:'https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data'});
export const NDX_SIBLIS_REFERENCE=Object.freeze({month:'2026-11',value:19.97,kind:'보고/참고',source:'Siblis Research · NASDAQ 100 Forward P/E',url:'https://siblisresearch.com/data/nasdaq-100-pe-ratio/'});

// Public institutional report tables. Keep the valuation date, edition and horizon separate.
const bnpDec='https://privatebanking.bnpparibas.com/content/dam/wmpublicsite/global/pdfs/en/december-2026/Equity%20Focus%20Dec26%20EN%20v3%20ES.pdf';
export const BNP_FORWARD_PE_REFERENCE=Object.freeze({
 source:'BNP Paribas Wealth Management / Bloomberg',kind:'보고/별도 참고',checkedOn:'2026-12-31',
 tablePoints:Object.freeze([
  Object.freeze({date:'2024-10-07',published:'2024-10-09',value:26.70,url:'https://wealthmanagement.bnpparibas.com/content/dam/wmpublicsite/global/pdfs/en/october-2024/Equity%20Focus%20Oct24%20EN.pdf#page=22'}),
  Object.freeze({date:'2026-03-16',publishedMonth:'2026-03',value:23.92,url:'https://wealthmanagement.bnpparibas.com/content/dam/wmpublicsite/global/pdfs/en/march-2026/Equity%20Focus%20Mar26%20EN_v2%20ES.pdf#page=10'}),
  Object.freeze({date:'2026-11-26',publishedMonth:'2026-12',value:19.30,url:bnpDec+'#page=12'})
 ]),
 monthOnly:Object.freeze({month:'2025-06',date:null,value:27.31,url:'https://privatebanking.bnpparibas.com/content/dam/wmpublicsite/global/pdfs/en/june-2025/Equity%20Focus%20Jun25%20EN.pdf#page=10'}),
 ntm:Object.freeze({edition:'2026-12',asOf:null,averageYears:15,ndx:Object.freeze({value:17.5,average:20.8}),sox:Object.freeze({value:13.1,average:17.9}),url:bnpDec+'#page=2'}),
 note:'공개 Forward 표의 상세 산식·전망 기간 미확인. NTM 15년 평균 표와 기존 10년 평균·공식 이력은 별도.'
});

// Public search-indexed LCH settlement-table entry; direct row could not be independently reopened.
export const CDX_LCH_IG_FOLLOWUP=Object.freeze({date:'2026-12-29',published:'2026-12-30',publishedAt:'10:40 UTC',maturity:'2031-12-20',series:47,version:1,tenor:'5Y',value:1.018994,kind:'보고/공개 검색표 참고',source:'LSEG / LCH CDSClear · CDX-NAIGS47V1-5Y',url:CDX_LCH_REFERENCE.url,note:'검색에 노출된 공개표 · 원표 직접 재확인 미완료 · V1 청산가격 표시값, V2 또는 시장 스프레드와 별도'});
export const CDX_LCH_HY_FOLLOWUP=Object.freeze({date:'2026-12-29',published:'2026-12-30',publishedAt:'10:40 UTC',maturity:'2031-12-20',series:47,version:1,tenor:'5Y',value:1.059074,kind:'보고/공개 검색표 참고',source:'LSEG / LCH CDSClear · CDX-NAHYS47V1-5Y',url:CDX_LCH_REFERENCE.url,note:'검색에 노출된 공개표 · 원표 직접 재확인 미완료 · V1 청산가격 표시값, V2 또는 시장 스프레드와 별도'});


// 12/31 publication, new 12/30 valuation; public indexed row could not be reopened
// in the dynamic page. Do not convert to bp or merge with market spread series.
export const CDX_LCH_DEC30=Object.freeze({date:'2026-12-30',published:'2026-12-31',publishedAt:'10:40 UTC',maturity:'2031-12-20',series:47,version:1,tenor:'5Y',ig:1.018630,hy:1.057449,kind:'보고/공개 검색표 참고',source:'LSEG / LCH CDSClear',url:CDX_LCH_REFERENCE.url,note:'공개 검색 노출 표의 평가일·만기·V1 확인. 원표 직접 재열람 불가; 시장 스프레드 및 ICE 정산가격과 별도.'});
export const TF_SERVER_DEC31=Object.freeze({published:'2026-12-31',kind:'전망/정성 공식 공개',source:'TrendForce Server DIMM Price Dec. 2026',url:'https://www.trendforce.com/research/download/RP261231LA',note:'2027년 1분기 서버 DRAM 계약가격 상승률 전망 하향, 하반기 보합 전망. 1·2분기 정량 원표는 유료 내려받기 대상이며 공개 소개에 수치 없음. 11/30 인용 수치는 종전 판본으로 유지.'});
export const HBM_PUBLIC_DEC26=Object.freeze({published:'2026-12-26',kind:'보고/자료 공개범위',source:'VLSI Korea Market',url:'https://market.vlsi.kr/reports/hbm-intelligence-memo-2026-12/',note:'공개 요약에서도 HBM3/3E/4의 월별 동일조건 계약가격 이력 부재를 설명. 단일 보도·호가·현물·ASP는 실계약 일별 시계열과 별도.'});

// One forecast edition, two public secondary citations; never an actual price or collector observation.
export const TF_SERVER_CONTRACT_SECONDARY=Object.freeze({
 published:'2026-11-30',asOf:null,kind:'전망/2차 인용',unit:'% QoQ',product:'서버 DRAM 고정가',
 source:'메리츠증권 리서치 · DRAMeXchange 인용',url:'https://opentg.ai/c/meritz_research/dramexchange-11-dram-1-45262',
 channelUrl:'https://t.me/meritz_research/45262',primaryUrl:'https://www.trendforce.com/research/download/RP261130FX',
 rows:Object.freeze([{quarter:'2026-Q4',lo:10,hi:15},{quarter:'2027-Q1',lo:3,hi:8},{quarter:'2027-Q2',lo:0,hi:5},{quarter:'2027-Q3',lo:0,hi:0},{quarter:'2027-Q4',lo:0,hi:0}].map(Object.freeze)),
 corroboration:Object.freeze({published:'2026-12-01',source:'InnovestX · TrendForce 인용',url:'https://www.innovestx.co.th/cafeinvest/th/articles/memory-monthly-update-november-20261201',prior:Object.freeze([{quarter:'2027-Q1',lo:5,hi:10},{quarter:'2027-Q2',lo:3,hi:8},{quarter:'2027-Q3',lo:0,hi:5},{quarter:'2027-Q4',lo:0,hi:5}].map(Object.freeze))}),
 note:'11/30 전망판 · 유료 상세 원표 미대조 · 두 인용은 같은 전망, 별도 관측 아님 · CFM 및 범용 DRAM과 별도 · 실제 체결가 아님'
});
export function serverContractSecondaryFor(quarter,primary){
 if(primary&&(Number.isFinite(primary.lo)||Number.isFinite(primary.near)||primary.direction))return null;
 if(!['2027-Q1','2027-Q2'].includes(quarter))return null;
 return TF_SERVER_CONTRACT_SECONDARY.rows.find(r=>r.quarter===quarter)||null;
}
// Only the shared presentation gets fallback forecast bars. Never mutate restored observations.
export function serverContractDisplayRows(rows){
 const map=new Map(rows.map(r=>[r.quarter,r]));
 for(const q of ['2027-Q1','2027-Q2']){
  const fallback=serverContractSecondaryFor(q,map.get(q));
  if(fallback)map.set(q,{...fallback,kind:'전망',label:'서버 DRAM',secondary:true});
 }
 return [...map.values()].sort((a,b)=>a.quarter.localeCompare(b.quarter));
}

// Separate analyst forecast: not a TrendForce contract observation or an actual transaction.
export const CFM_SERVER_CONTRACT_FORECAST=Object.freeze({
 published:'2026-12-16',publishedAt:'2026-12-16T03:16:00Z',kind:'전망/별도 참고',unit:'% QoQ',
 source:'CFM / MemoryMarket',url:'https://memorymarket.com/a/15014',tableUrl:'https://memorymarket.com/uploads/te/2026/12/20261216072310_6b223c5e6ae1a.png',
 server:Object.freeze([{quarter:'2027-Q1',lo:0,hi:0},{quarter:'2027-Q2',lo:0,hi:0}].map(Object.freeze)),
 enterprise:Object.freeze([{quarter:'2027-Q1',lo:0,hi:0},{quarter:'2027-Q2',lo:-5,hi:0}].map(Object.freeze)),
 note:'CFM 서버 DDR5 RDIMM 및 서버 eSSD 전분기 대비 전망 · 실제 계약가 및 TrendForce 동일 품목 원표와 별도'
});
// Official Samsung business-report division carrying amounts, KRW million; includes non-memory DS.
export const SAMSUNG_DS_INVENTORY=Object.freeze({
 name:'삼성전자 DS 부문',kind:'보고',unit:'KRW 백만원',note:'DS 부문 회계 재고금액 · 메모리 외 사업 포함 · 제품별 실물 재고량 아님',
 rows:Object.freeze([
 {date:'2025-12-31',total:28805919,finished:3308507,wip:22074106,raw:3376739,transit:46567,source:'https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2026_Half_Interim_Report.pdf#page=156'},
 {date:'2026-03-31',total:30248252,finished:3671365,wip:22966714,raw:3581129,transit:29044,source:'https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2026_1Q_Interim_Report.pdf#page=143'},
 {date:'2026-06-30',total:38056737,finished:4297689,wip:29710086,raw:4002333,transit:46629,source:'https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2026_Half_Interim_Report.pdf#page=156'},
 {date:'2026-09-30',total:40335449,finished:4793254,wip:31276069,raw:4218337,transit:47789,published:'2026-11-30',source:'https://images.samsung.com/is/content/samsung/assets/global/ir/docs/2026_3Q_Interim_Report.pdf#page=134'}
 ].map(Object.freeze))
});
