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
