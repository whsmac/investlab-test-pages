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

// Cell-level navigation evidence only. A source's category/date may be known
// without an authorized numeric observation or an identical tracker definition.
// Public summary / actual / forecast / direction are kept distinct.
const cellSource=(label,kind,date,dateKind,url,note)=>Object.freeze({label,kind,date,dateKind,url,note,checkedOn:'2026-12-28'});
export const CONTRACT_CELL_SOURCES=Object.freeze({
 'dram@2026-Q1':cellSource('서버 DRAM','forecast-one-sided','2026-01-05','발표일','https://www.trendforce.com/presscenter/news/20260105-12860.html','서버 DRAM 분기 전망의 한쪽 경계만 공개 · 실제 계약 범위 아님'),
 'dram@2026-Q2':cellSource('서버 DRAM','actual-summary-range','2026-09-09','보고서 수정일','https://www.trendforce.com/research/download/RP260907MR','분기 종료 후 서버 DRAM 평균 가격 범위 소개 확인 · 계약가격 원표와 동일 범위 및 판본 미확정'),
 'dram@2026-Q3':cellSource('서버 DRAM','forecast-range','2026-07-09','발표일','https://www.trendforce.com/presscenter/news/20260709-13140.html','서버 DRAM 품목별 전분기 대비 양쪽 전망 범위 확인 · 실제 분기 계약 범위 아님'),
 'dram@2026-Q4':cellSource('일반 DRAM','forecast-range','2026-09-30','발표일','https://www.trendforce.com/presscenter/news/20260930-13258.html','일반 DRAM 전분기 대비 전망 범위 · 실측 계약 원표 아님'),
 'dram@2027-Q1':cellSource('일반 DRAM','forecast-direction','2026-12-23','보고서 수정일','https://www.trendforce.com/research/download/RP261223FW','DRAM 품목별 방향성 소개 · 일반 DRAM 전체 양쪽 범위는 공개 소개에서 미확보'),
 'ssd_nand@2026-Q1':cellSource('기업용 SSD','forecast-range','2026-02-02','발표일','https://www.trendforce.com/presscenter/news/20260202-12911.html','기업용 SSD 전분기 대비 수정 전망 범위 · 실제 계약 원표 아님'),
 'ssd_nand@2026-Q2':cellSource('NAND 전체','forecast-range','2026-03-31','발표일','https://www.trendforce.com/presscenter/news/20260331-12995.html','NAND 전체 전분기 대비 전망 범위 · 실제 계약 원표 아님'),
 'ssd_nand@2026-Q3':cellSource('NAND 전체','forecast-range','2026-07-03','발표일','https://www.trendforce.com/presscenter/news/20260703-13134.html','NAND 전체 전분기 대비 전망 범위 · 실제 계약 원표 아님'),
 'ssd_nand@2026-Q4':cellSource('NAND 전체','forecast-range','2026-11-19','발표일','https://www.trendforce.com/presscenter/news/20261119-13314.html','NAND 전체 수정 전망 범위 · 9/30 기존 전망과 분리 · 실제 계약 원표 아님'),
 'ssd_nand@2027-Q1':cellSource('NAND 전체','forecast-range','2026-11-19','발표일','https://www.trendforce.com/presscenter/news/20261119-13314.html','NAND 전체 1분기 하락 전망 양쪽 범위 공개 · 실제 계약 원표 아님'),
 'ssd_nand@2027-Q2':cellSource('NAND 전체','later-quarters-direction','2026-11-19','발표일','https://www.trendforce.com/presscenter/news/20261119-13314.html','2027년 후속 분기 하락 확대 가능성 · 2분기 특정 전망 및 양쪽 범위 미확보')
});
// B166: quarter-end report, not another forecast or a quantitative range.
export const CONTRACT_POSTQUARTER_EVIDENCE=Object.freeze({
 'dram@2026-Q1':Object.freeze({label:'서버 DRAM',kind:'reported-direction',direction:'up',lower:null,upper:null,date:'2026-06-05',dateKind:'보고서 수정일',url:'https://www.trendforce.com/research/download/RP260604NU',note:'1Q26 서버 DRAM 공급사 순위 분기 종료 후 공개 소개: 계약가격 상승세 설명. 6월 보고 문맥이며 Q1 실제 전분기 대비 수치·양끝 범위·정확 관측일은 미공개. Q1 전망과 분리.'}),
 'dram@2026-Q3':Object.freeze({label:'서버 DRAM',kind:'reported-direction',direction:'up',lower:null,upper:null,date:'2026-12-03',dateKind:'보고서 수정일',url:'https://www.trendforce.com/research/download/RP261203VO',corroboratingUrl:'https://www.trendforce.com/research/download/RP261202YC',corroboratingDate:'2026-12-02',note:'분기 종료 후 서버 DRAM 계약가 상승 방향 보고 · 정확한 QoQ 상승률·양끝 범위·실측 체결일 미공개 · 7월 전망 범위와 별도'})
});
export function contractPostquarterSource(cell){
 if(!cell)return null;const key=cell.series+'@'+cell.quarter,e=Object.hasOwn(CONTRACT_POSTQUARTER_EVIDENCE,key)?CONTRACT_POSTQUARTER_EVIDENCE[key]:null;return e&&e.label===cell.label?e:null;
}
export function contractCellSource(cell){
 if(!cell||cell.lower!==null||cell.upper!==null)return null;
 const key=cell.series+'@'+cell.quarter;
 const item=Object.hasOwn(CONTRACT_CELL_SOURCES,key)?CONTRACT_CELL_SOURCES[key]:null;
 return item&&item.label===cell.label?item:null;
}
