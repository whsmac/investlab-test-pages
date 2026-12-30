// Dated public publication facts, checked 2026-12-30 KST.
// Display references only: never populate authenticated rows or collector receipts.
const pts=rows=>rows.map(([date,value])=>({date,value}));
const make=(rows,unit,source,url,note,kind='보고',mode='absolute')=>{
 const points=pts(rows),last=points.at(-1),prior=points.at(-2);
 return {value:last.value,asOf:last.date,unit,source,url,note,kind,points,gapDays:unit==='%'&&rows[0][0].endsWith('-01')?45:undefined,periodNote:'공개 확인 관측점 · 선택 기간 변화 아님',...(prior?{change:mode==='bp'?(last.value-prior.value)*100:last.value-prior.value,changeUnit:mode==='bp'?'bp':' '+unit,changeBasis:'직전 확인 관측 대비'}:{})};
};
const H41='https://www.federalreserve.gov/releases/h41/20261228/';
const w=(v,delta,note)=>make([['2026-12-16',v-delta],['2026-12-23',v]],'USD 백만','Federal Reserve H.4.1',H41,note+' · 12/28 발표 · 수요일 시점 잔액');
const bls='https://www.bls.gov/news.release/archives/';
const pce='https://www.bea.gov/news/2026/personal-income-and-outlays-november-2026';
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
 cpi_headline:make([['2026-09-01',3.7],['2026-11-01',3.7]],'%','BLS CPI-U','https://www.bls.gov/cpi/news.htm','9월 10/14 발표·11월 12/10 발표 · 전년 대비 · 10월 전년비 공백'),
 cpi_core:make([['2026-09-01',2.6],['2026-11-01',2.9]],'%','BLS CPI-U 식품·에너지 제외','https://www.bls.gov/cpi/news.htm','9월 10/14 발표·11월 12/10 발표 · 전년 대비 · 10월 전년비 공백'),
 ppi_headline:make([['2026-09-01',6.3],['2026-10-01',6.5],['2026-11-01',5.7]],'%','BLS PPI 최종수요',bls+'ppi_12152026.htm','기준월 전년 대비 · 9~11월 각 최초 발표 · 10/15·11/13·12/15 발표 (수정 전 판본)'),
 ppi_core:make([['2026-09-01',5],['2026-10-01',5],['2026-11-01',4.9]],'%','BLS PPI FD49104',bls+'ppi_12152026.htm','식품·에너지 제외 · 9~11월 각 최초 발표 · 10/15·11/13·12/15 발표 (수정 전 판본)'),
 pce_headline:make([['2026-10-01',3.8],['2026-11-01',3.8]],'%','BEA PCE',pce,'10월 최초 발표 / 11월 12/23 발표 · 전년 대비 · 반올림 공개값'),
 pce_core:make([['2026-10-01',3.3],['2026-11-01',3.4]],'%','BEA PCE 식품·에너지 제외',pce,'10월 최초 발표 / 11월 12/23 발표 · 전년 대비 · 반올림 공개값'),
 sp500_forward_pe:{value:18.98,unit:'배',asOf:'2026-10-28',source:'Federal Reserve Financial Stability Report · Fig. 1.4 (LSEG)',url:'https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm',note:'11/13 공개 보고서의 마지막 관측값 · 10년 원표는 기존 개인 자료 복원',kind:'보고'},
 // A single reported ICE level, not a redistribution of its licensed time series.
 hy_spread:{value:3.52,unit:'%',asOf:'2026-12-28',source:'ICE BofA US HY OAS · FRED 공개 표시',url:'https://fred.stlouisfed.org/series/BAMLH0A0HYM2',note:'일별 종가 공개 확인 · 원시 시계열은 개인 자료와 별도',kind:'보고'}
});
export const MICRON_INVENTORY={source:'Micron 10-Q · 재고 주석',url:'https://micron.gcs-web.com/node/51321/xbrl-viewer',rows:[{date:'2026-09-03',total:10372,finished:958,wip:8252,raw:1162},{date:'2026-12-03',total:10993,finished:1033,wip:8609,raw:1351}],kind:'보고',unit:'USD 백만'};
export const NDX_Q3_REFERENCE={asOf:'2026-09-30',checkedOn:'2026-12-30',source:'Filings Report · 현재 구성사 SEC 공시 합산',url:'https://www.filings.report/indices/nasdaq-100',margin:22.7,revenue:22.3,marginSample:88,revenueSample:87,total:99};
export const ICI_DOMESTIC={source:'ICI · 미국 주식 ETF 순발행 추정',url:'https://www.ici.org/research/stats/etf_flows',published:'2026-12-29',points:pts([['2026-11-24',15.381],['2026-12-02',19.455],['2026-12-09',40.955],['2026-12-16',28.192],['2026-12-23',50.501]])};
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
  {date:'2025-12-31',total:14289390},{date:'2026-03-31',total:15974133},{date:'2026-06-30',total:17985706},{date:'2026-09-30',total:19355772}
 ],sources:[{label:'SK하이닉스 2026년 1분기 연결재무제표 주석 8 (공개 사본)',url:'https://docs.publicnow.com/viewDoc?filename=41190%5CEXT%5C53A52AFD83F6756C9441578F312B87674B42DE6F_EB7A3F8CA61B7556C21D623B723AF6DB8157952B.PDF#page=32'},{label:'SK하이닉스 2026년 2분기 6-K',url:'https://www.sec.gov/Archives/edgar/data/2120882/000119312526354777/d147827d6k.htm'},{label:'SK하이닉스 2026년 3분기 6-K',url:'https://www.sec.gov/Archives/edgar/data/2120882/000119312526461909/d166755d6k.htm'}]}
]);

// Independently published, not a continuation of the irates same-source series.
export const CDX_NEW_REPORT={date:'2026-12-29',ig:56.45,igTrades:133,hy:105.95,hyTrades:113,maturity:'2031-12-20',source:'Reverse Carry Trade Monitor · DTCC/CFTC 신용 거래 집계',url:'https://reversecarrytrademonitor.com/',kind:'보고/참고',note:'HY는 표시 단위 bp와 기존 가격 포인트가 충돌하여 비교 보류 · 원거래와 공식 지수 호가 미대조'};
