// Human-navigation only. No TrendForce numeric facts, report contents, fetch or storage.
// 2026-12-28 source check: published forecast ranges are not settled contract-price observations.
export const CONTRACT_SOURCE_TERMS='https://www.trendforce.com/about/terms';
export const CONTRACT_SOURCE_CANDIDATES=Object.freeze([
 {quarter:'2026-Q1',publishedOn:'2026-01-05',url:'https://www.trendforce.com/presscenter/news/20260105-12860.html',scope:'서버 DRAM 등 분기 전망; 하한만 공개된 범위는 양쪽 수치를 확정할 수 없음'},
 {quarter:'2026-Q1',publishedOn:'2026-02-02',url:'https://www.trendforce.com/presscenter/news/20260202-12911.html',scope:'1Q26 수정 전망; 기업용 SSD 등 품목별 범위, 종전 전망과 분리'},
 {quarter:'2026-Q2',publishedOn:'2026-03-31',url:'https://www.trendforce.com/presscenter/news/20260331-12995.html',scope:'일반 DRAM·NAND 전체 전망; 서버 DRAM과 정의 다름'},
 {quarter:'2026-Q3',publishedOn:'2026-07-03',url:'https://www.trendforce.com/presscenter/news/20260703-13134.html',scope:'일반 DRAM·NAND 전체 전망; 서버 DRAM과 정의 다름'},
 {quarter:'2026-Q4',publishedOn:'2026-09-30',url:'https://www.trendforce.com/presscenter/news/20260930-13258.html',scope:'일반 DRAM·NAND 전체 전망; 기준 품목은 일치 후보이나 실제 계약 원표 아님'},
 {quarter:'2027-Q1',publishedOn:'2026-12-23',url:'https://www.trendforce.com/research/download/RP261223FW',scope:'공개 연구 소개만 확인; 보고서 원표와 수치 범위 미확보'}
]);

// Public source material is classified by what it actually describes, not converted to range data.
export const CONTRACT_SOURCE_CONTEXT=Object.freeze([
 Object.freeze({kind:'methodology',label:'DRAMeXchange 계약가격 조사 정의 및 이력 이용 범위',url:'https://dramexchange.com/Service/Faqs',scope:'체결 가격 정의와 유료 회원 역사자료 다운로드 범위 · 원표 11칸 미확보'}),
 Object.freeze({kind:'actual-summary',label:'TrendForce 2026-12-01 발표 (3Q 실제 산업 실적 요약 / 4Q 전망)',url:'https://www.trendforce.com/presscenter/news/20261201-13333.html',scope:'DRAM 산업 매출 및 실제 가격 방향 보도와 다음 분기 전망 혼재 · 서버 계약가격 품목별 양 끝값 원표 아님'}),
 Object.freeze({kind:'issuer-results',label:'Micron 2026-12-17 실제 회계분기 실적 발표',url:'https://investors.micron.com/news/press-release/2026/Micron-Technology-Inc--Reports-Record-Results-for-the-First-Quarter-of-Fiscal-2027/default.aspx',scope:'회사 회계분기 실적(종료 2026-12-03) · 시장 전체 계약가격 또는 달력 분기별 범위 대체 아님'})
]);
