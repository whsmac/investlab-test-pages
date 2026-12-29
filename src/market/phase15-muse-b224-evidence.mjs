// User-supplied Muse B224 public-report handoff, received 2026-12-29.
// Display only: no observations, account writes, new collection, or acceptance changes.
const tech='https://tech-insider.org/hbm4-memory-shortage-dram-inventory-2026/';
const luminix='https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/2';
export const MUSE_HANDOFF='Muse 전달 공개자료 · 2026-12-29 · 이 실행에서 원문 재수집/독립 확인하지 않음';
export const inventoryReferences=Object.freeze([
 {id:'kb-finished',population:'삼성전자·SK하이닉스 완제품 메모리',metric:'완제품 재고 보유 기간',value:'10일 미만 (정상 30~45일)',basis:'2026년 12월 초 보도 문맥 · 정확 관측일 미확인',publication:'2026-12-01~02 보도',kind:'추정',source:'KB증권 / Tech Insider',url:tech,note:'9월 기존 KB 추정과 동일한 수치이나 별도 보도판. 새로운 관측일로 확정하지 않음. DRAM 50~60%, NAND 60~70%는 수요 충족률이며 재고 기간 아님.'},
 {id:'micron-accounting',population:'마이크론 회사 전체',metric:'회계 재고액 / DIO',value:'110억 USD · DIO 115일 (전 분기 129일)',basis:'2026-12-03 분기말',publication:'2026-12-17 발표',kind:'보고',source:'Micron / The Motley Fool 실적발표 기록',url:'https://fool.com/earnings/call-transcripts/2026/12/18/micron-mu-q1-2027-earnings-call-transcript',note:'원재료·재공품 등 포함. 완제품 보유 기간 또는 서버 DRAM 단독 아님.'},
 {id:'samsung-accounting',population:'삼성전자 그룹 전체',metric:'회계 재고액',value:'72.0조 KRW',basis:'2026-09-30',publication:'정확 보도일 미확인',kind:'보고 (제3자 전달)',source:'UseLuminix',url:luminix,note:'메모리 사업만의 재고가 아님.'},
 {id:'sk-accounting',population:'SK하이닉스 회사 전체',metric:'회계 재고액 / DIO',value:'약 135억 USD · DIO 약 111일',basis:'2026년 9월',publication:'정확 보도일 미확인',kind:'추정 (제3자 계산)',source:'UseLuminix',url:luminix,note:'제품별 수량·완제품 기간과 다른 정의.'},
 {id:'pc-components',population:'PC OEM 및 PC 유통채널',metric:'부품 재고 기간 / 유통 재고 정상 대비',value:'8~10주 (정상 4~6주) · 유통채널 40~70% 높음',basis:'2026년 12월 조사 · 정확 관측일 미확인',publication:'2026-12-18',kind:'추정',source:'Morgan Stanley 공급망 조사 / UDN',url:'https://money.udn.com/money/story/5607/9953589',note:'DRAM 단독 아님. OEM과 유통채널의 두 수치를 합산하지 않음.'},
 {id:'cloud-ai',population:'미국 주요 클라우드 구매처',metric:'AI 메모리 / AI 부품 재고 기간',value:'AI 메모리 약 10일 · AI 부품 2주 미만',basis:'2026년 12월 초 · 정확 관측일 미확인',publication:'2026-12-01~02 보도',kind:'추정',source:'KB증권 / Tech Insider',url:tech,note:'기존 하이퍼스케일러 일반 메모리 5~6주와 범위가 다름.'},
 {id:'distribution-pc-phone',population:'일부 PC 유통 및 스마트폰 유통',metric:'유통 재고 기간',value:'일부 PC 2분기분 초과 · 스마트폰 약 2개월분',basis:'2026년 12월 보고 문맥 · 정확 관측일 미확인',publication:'2026-12-14',kind:'추정',source:'키움증권 / UseLuminix',url:luminix,note:'유통채널 기준, 공급사 또는 OEM 재고 아님.'},
 {id:'distribution-dram',population:'DRAM 유통업체',metric:'유통 재고 기간',value:'2~4주',basis:'2026년 4월',publication:'정확 발표일 미확인',kind:'보고',source:'Procurement Spectrum',url:'https://procurement-spectrum.com/reports/2026_Memory_Crunch_Report.pdf',note:'VLSI/TrendForce 범용 DRAM 공급업체 평균과 모집단·기준월이 다름.'},
].map(Object.freeze));
// Already represented by pcRelease, so never create a second set of bars or observations.
export const pcCorroboration=Object.freeze({source:'TrendForce / Slicast (Muse 전달)',publication:'2026-11-11',url:'https://slicast.com/zh/article/gh91bx',note:'기존 3분기 말 6~9주 → 4분기 초 7~10주와 동일 범위. 보고/추정 보강 출처만 추가.'});
export const inventoryOpen=Object.freeze([
 '서버 DRAM 공급사 단독 재고 주수·수량: TrendForce 2026-12-02 공개 정성 표현만 확인되었다는 전달.',
 '기업용 SSD 공급사 재고 주수·수량: 2026년 1분기 저점 이후 공개 정량 수치 미확인.',
 '범용 DRAM 공급사 11~12월 새 주수: KB 완제품 및 기존 삼성증권 약 3주 외 동일 정의 새 수치 미확인.',
 'DRAM 14주(12-21)·eSSD 12주는 리드타임으로 재고가 아님.',
 '무료 공개 검색에서 미확인, 유료 필수 또는 확보 불가능이라고 판정하지 않음.'
]);
export const leadTimeSource='https://www.vlsi.kr/en/trendforce-dram-essd-lead-time-export-controls-en/';
export const ndxReferences=Object.freeze([
 {title:'CY2027 연간 EPS 성장 컨센서스 보도',value:'40.5%',basis:'2026-12-04 보도 · 비영업 일회성 손익 제외 sell-side 컨센서스',source:'Longbridge',url:'https://longbridge.com/en/news/308283438'},
 {title:'CY2027 연간 EPS 성장 대체 전망',value:'27%',basis:'2026-12-07 보고 · bottom-up 별도 컨센서스',source:'Sterling Capital / FactSet·Goldman·The Daily Shot',url:'https://sterlingcapital.com/cdn/Weekly-Market-Recap-12-07-26.pdf#page=2'},
 {title:'2027 Q1·Q2 EPS 성장률 (전년동기비)',value:'약 35% · 약 13%',basis:'2026년 10월판 · 분기 전망 · 단순 평균으로 연간값 산출 금지',source:'Nasdaq Global Indexes / Bloomberg',url:'https://www.nasdaq.com/docs/global-indexes/biweekly-investment-insights/earnings-show-me-moment#page=1'}
].map(Object.freeze));
export const ndxMarginStatus='CY2027 Nasdaq-100 순이익률: 미확보. EPS 성장률 28% 등은 순이익률 아님. QQQ 후행 19.2%, SOX, Nasdaq Inc. 개별기업 전망 27.2%, S&P 500 순이익률로 대체하지 않음. 무료 공개 검색에서 미확인; 유료 필요·확보 불가능은 미판정.';
// B223 already collected evidence; raw unit is not established. No price-to-spread conversion.
export const cdxSettlement=Object.freeze({
 instrument:'CDX-NAHYS47V1-5Y',series:47,version:1,fixedCouponRaw:500,maturity:'2031-12-20',
 valuation:'2026-12-24',publication:'2026-12-28',rawPrice:'1.059721',unit:'공개 원시 정산가격 · 표시 단위 미확인',
 source:'LSEG/LCH CDSClear',url:'https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data'
});
