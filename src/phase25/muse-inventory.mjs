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
