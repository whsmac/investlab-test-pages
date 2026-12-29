// Individually reviewed factual observations only; not an automated article scraper, market series, or data feed.
// New observations require checked-in edition-specific metadata before an exact append.
export const CURATED_REPORTS=Object.freeze({
 cdx_ig:Object.freeze({series:'IRATES_DTCC_CDX_NA_IG_5Y_TRADED_MEDIAN_BP',provider:'Open-Sourced Rates Observatory, irates.today',url:'https://irates.today/credit.html',original:'https://irates.today/cds_series.json',rights:'https://irates.today/about.html',observation:'2026-12-24',published:null,unit:'bp',rightsCheckedOn:'2026-12-27',reviewMode:'explicit-series-license',reviewBasis:'About/Downloads: 공개 DTCC CFTC Part 43 거래 데이터의 독립 집계 시계열 출처 표기 조건 이용 허용. Credit 화면 latest day with index prints 12/24 및 Index curves 12/24 열 51건 확인, 12/25 거래 없음. 원표·S&P DJI 라이선스 시계열 아님. 화면 build 12/26, 정확 최초 발표일 미확인.',alternativeDefinition:'CDX.NA.IG 5년 on-the-run 공개 거래 표본의 일별 거래 스프레드 중앙값(bp) · 공식 지수 마감 호가와 다름',notice:'DTCC 미국 SDR 공개 거래 표본 집계 · 5년 bucket 4.3~5.6년·최신 만기 최소 5건 · 전체 시장/공식 지수 호가 아님 · 만기 roll, 휴장/무거래 공백 유지 · 출처 표기 조건 사용'}),
 cdx_hy:Object.freeze({series:'IRATES_DTCC_CDX_NA_HY_5Y_EQUIVALENT_SPREAD_BP',provider:'Open-Sourced Rates Observatory, irates.today',url:'https://irates.today/credit.html',original:'https://irates.today/cds_series.json',rights:'https://irates.today/about.html',observation:'2026-12-24',published:null,unit:'bp',rightsCheckedOn:'2026-12-27',reviewMode:'explicit-series-license',reviewBasis:'About/Downloads: 공개 거래 데이터 독립 집계 출처 표기 조건 이용 허용. Credit 화면 latest day 12/24, Index curves 12/24 열 103건과 equivalent spread 확인. 12/25 무거래. 화면 build 12/26, 최초 발표일 미확인. S&P DJI 원표 아님.',alternativeDefinition:'CDX.NA.HY 5년 on-the-run 거래 가격 중앙값에서 환산한 등가 스프레드(bp) · 공식 지수 가격/스프레드와 다름',notice:'DTCC 미국 SDR의 HY 5년 공개 거래 표본 가격을 flat hazard·회수율 40%·SOFR 5년 할인·분기 프리미엄으로 환산한 등가 스프레드 추정 · 가격 포인트 아님 · roll/무거래 공백 유지 · 출처 표기 조건 사용'}),
 cnn_fear_greed:Object.freeze({series:'AKTIENCHECK_CNN_FNG_US_CLOSE_REPORTED',provider:'AktienCheck Redaktion / CNN Business',url:'https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026',original:'https://aktiencheck.de/artikel/angst-und-gier-index-heute-25-12-2026',rights:'https://aktiencheck.de/impressum',observation:'2026-12-24',published:'2026-12-25',unit:'포인트',rightsCheckedOn:'2026-12-27',reviewMode:'single-independent-public-fact',reviewBasis:'독일어 편집부 원보도 FAQ에 12/24 미국 장 마감 후 CNN 지수 명시, 12/25 09:08 CET 기사. 법적 고지상 정보 제공, 별도 공식 데이터 라이선스 미확인. 단일 기사 숫자 사실과 출처만 비공개 개인 연구 보존; 본문/차트/웹 원표/자동화 권리를 부여하지 않음.',notice:'CNN 주식시장 공포·탐욕 지수 12/24 미국 장 마감 후 개별 보도값 · 0~100 포인트 · 공식 직접 원표 및 수정판 권리 미확인 · 가상자산 지수 아님'}),
 sp500_forward_pe:Object.freeze({series:'GRANT_BISHOP_SP500_PRIOR_EPS_MARK_TO_CLOSE_ESTIMATE',provider:'Grant Bishop (FactSet 발표 기반 자체 추정)',url:'https://grantbishop.com/answers/is-the-sp-500-overvalued',original:'https://grantbishop.com/answers/is-the-sp-500-overvalued',rights:'https://grantbishop.com/terms',observation:'2026-12-23',published:null,unit:'배',rightsCheckedOn:'2026-12-27',reviewMode:'single-independent-public-fact',reviewBasis:'12/24 분석 기준일의 12/23 종가 자체 계산 추정값(정확 게시일 미확인), 12/18 FactSet 발표(12/17 종가 기준) 예상 12개월 이익을 고정. 출처 약관 12/14판 읽기 및 짧은 인용·링크 허용; 원표나 전체 글/데이터 feed 수집 아님. 발행 사이트는 기계 초안·인간 승인 명시.',alternativeBasis:'factset-ntm-eps-fixed-to-observed-sp500-close',estimateReleaseOn:'2026-12-18',alternativeDefinition:'12/18 FactSet 발표 기준 예상 이익 고정 후 12/23 S&P500 종가로 재산출한 NTM P/E 독립 추정 · 연준 FSR LSEG IBES 실제 컨센서스와 다름',notice:'Grant Bishop의 독립 계산 추정값 · 이익전망은 12/17 종가 기준 12/18 FactSet 보도판에 고정 · 12/23 종가 관측, 12/24 분석 기준일(실제 게시일 미확인) · 공식 최신 컨센서스/10년 평균 아님'}),
 sox:Object.freeze({series:'MARKETTIMES_PHLX_SOX_CLOSE_REPORTED',provider:'마켓타임스',url:'https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/',original:'https://markettimes.co.kr/2026/12/25/%EB%89%B4%EC%9A%95%EC%A6%9D%EC%8B%9C-%EB%A7%88%EA%B0%90-12%EC%9B%94-24%EC%9D%BC-%EB%AF%B8%EC%A4%91-%EB%AC%B4%EC%97%AD%ED%9C%B4%EC%A0%84%EC%97%90%EB%8F%84-ai%EC%B9%A9-%EA%B7%9C%EC%A0%9C-%EA%B0%95/',rights:'https://www.markettimes.co.kr/terms-of-service/',observation:'2026-12-24',published:'2026-12-25',unit:'지수 포인트',rightsCheckedOn:'2026-12-27',reviewMode:'single-independent-public-fact',reviewBasis:'송명학 기자 12/25 공개 시장 마감 보도 단일 사실; §7 영리/제3자 이용 제한과 별도 법적고지의 무단 전재 금지를 준수하여 개인 연구 숫자 한 건과 출처만 보관. Nasdaq 공식 원표나 기사의 표현/표 복제 또는 자동 데이터피드 이용 아님.',notice:'미국 12/24 조기폐장 PHLX SOX 가격지수 종가 개별 보도 사실 · SOXX ETF 아님 · 공식 시계열 권리/실대조 미확인 · 비공개 개인 연구 참고'}),
 dow:Object.freeze({series:'CBC_DJIA_CLOSE_REPORTED',provider:'CBC뉴스',url:'https://cbci.co.kr/news/articleView.html?idxno=639181',original:'https://cbci.co.kr/news/articleView.html?idxno=639181',rights:'https://cbci.co.kr/com/service.html',observation:'2026-12-24',published:'2026-12-25',unit:'지수 포인트',notice:'12/24 미국 조기폐장 DJIA 가격지수 종가에 관한 개별 공개 보도 사실 · 기사 문장/표 복제 없음 · 개인 연구용 · 자동 집계/이력 권리 미확인'}),
 nasdaq:Object.freeze({series:'CBC_NASDAQ_COMPOSITE_CLOSE_REPORTED',provider:'CBC뉴스',url:'https://cbci.co.kr/news/articleView.html?idxno=639181',original:'https://cbci.co.kr/news/articleView.html?idxno=639181',rights:'https://cbci.co.kr/com/service.html',observation:'2026-12-24',published:'2026-12-25',unit:'지수 포인트',notice:'12/24 미국 조기폐장 Nasdaq Composite 가격지수 종가에 관한 개별 공개 보도 사실 · NDX와 다름 · 기사 문장/표 복제 없음 · 개인 연구용 · 자동 집계/이력 권리 미확인'}),

 btc_etf:Object.freeze({series:'FARSIDE_US_SPOT_BTC_ETF_NET_FLOW_REPORTED',provider:'Farside Investors',url:'https://farside.co.uk/BTC/',original:'https://farside.co.uk/BTC/',rights:'https://farside.co.uk/BTC/',observation:'2026-12-24',published:null,unit:'USD 백만',flowBasis:'미국 현물 BTC ETF 일별 총 순유입',notice:'Farside 공개 집계 · 미국 현물 BTC ETF 전체 보고 순유입(USD 백만), 실제 자금흐름 공식 통계 아님 · 원표 기준일만 확인, 최초 게시시각 미확인 · 단일 사실 개인 연구 참고, 자동 추출/이력 권리 미확인'}),
 hbm_price:Object.freeze({series:'LUMINIX_HBM3E_36GB_12HI_REPORTED_CONVERSION',provider:'Luminix / 매일경제',url:'https://www.useluminix.com/reports/industry-analysis/memory-shortage-after-micron/source/1',original:'https://m.mk.co.kr/news/business/12167164',rights:'https://www.useluminix.com/terms',observation:'2026-10-02',published:'2026-12-18',unit:'USD/36GB 12-Hi stack',notice:'보도 기반 환산 추정 · HBM3E 36GB 스택, 원 언론 보도일 기준 · 실제 거래/계약가격 아님 · 보도보고서 발행 2026-12-18 · 대량 수집 금지'}),
 gpu_price:Object.freeze({series:'ALITEQ_H100_PCIE_80GB_EBAY_ASK_SAMPLE',provider:'Aliteq / GPU Poet',url:'https://aliteq.com/h100-price?v=dec27',original:'https://aliteq.com/h100-price?v=dec27',rights:'https://aliteq.com/editorial-policy',observation:'2026-12-25',published:'2026-12-27',unit:'USD/H100 PCIe 80GB card',notice:'eBay 매물 3건 평균 호가 추정 · 실제 체결가 아님 · 표본 관측일 2026-12-25 / 보도일 2026-12-27 · 자동 크롤링 권리 미확인'})
});
export const CURATED_APPROVAL='HANSUK_PHASE15_REPORT_FACT_20261227';
// Append only after source-specific verification. Exact dates, article and rights proof, no values.
// Same source/basis only; incompatible definitions need separate reviewed route, never stitch them.
export const CURATED_REPORT_FOLLOWUPS=Object.freeze([]);
const validDay=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const https=s=>{try{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.hash&&s.length<=600&&!/[<>\s]/.test(s)&&!Array.from(u.searchParams.keys()).some(k=>/token|api.?key|secret|auth|session|password/i.test(k));}catch{return false;}};
// A report's dated explanation changes with the observation. Keep its stable method and
// the previous estimate release day distinct; the stored dated explanation remains immutable.
function consistentAlternative(base,previous,e){
 if(!base.alternativeBasis)return (e.alternativeDefinition||null)===(base.alternativeDefinition||null)&&!e.alternativeBasis&&!e.estimateReleaseOn;
 if(base.alternativeBasis!=='factset-ntm-eps-fixed-to-observed-sp500-close'||e.alternativeBasis!==base.alternativeBasis||!validDay(e.estimateReleaseOn)||e.estimateReleaseOn<previous.estimateReleaseOn||e.estimateReleaseOn>e.observation)return false;
 const md=d=>d.slice(5).replace('-','/');
 return e.alternativeDefinition===md(e.estimateReleaseOn)+' FactSet 발표 기준 예상 이익 고정 후 '+md(e.observation)+' S&P500 종가로 재산출한 NTM P/E 독립 추정 · 연준 FSR LSEG IBES 실제 컨센서스와 다름';
}
export function curatedEditions(id,followups=CURATED_REPORT_FOLLOWUPS){
 const base=Object.hasOwn(CURATED_REPORTS,id)?CURATED_REPORTS[id]:null;
 if(!base)return [];
 const editions=[base];
 for(const e of followups.filter(e=>e.id===id)){
  // B217 source review dates do not certify a rights review. Old records
  // still require the original evidence and cannot be silently relabelled.
  const tracker=e.reviewMode==='tracker-public-report';
  const checked=tracker?e.sourceCheckedOn:e.rightsCheckedOn;
  if(tracker&&(e.rightsCheckedOn!==null||!['보고','추정','전망 추정'].includes(e.kind)||
   new URL(e.url).origin!==new URL(base.url).origin||new URL(e.original).origin!==new URL(base.original).origin||
   e.rights!==base.rights))throw Error('트래커 출처 확인 오류');
  if(tracker&&(id==='cdx_hy'||id==='cdx_ig')&&(e.url!==base.url||e.original!==base.original||
    e.kind!==(id==='cdx_hy'?'추정':'보고')||!validDay(e.maturity)||e.maturity<=e.observation||
    !Number.isSafeInteger(e.prints)||e.prints<5))throw Error('CDX 집계 확인 오류');
  if(!validDay(e.observation)||e.observation<=editions.at(-1).observation||e.series!==base.series||e.provider!==base.provider||e.unit!==base.unit||(e.flowBasis||null)!==(base.flowBasis||null)||!consistentAlternative(base,editions.at(-1),e)||!https(e.url)||!https(e.original)||!https(e.rights)||!validDay(checked)||checked<e.observation||e.published!==null&&(!validDay(e.published)||e.published<e.observation||e.published>checked)||!['single-independent-public-fact','explicit-series-license','tracker-public-report'].includes(e.reviewMode)||typeof e.reviewBasis!=='string'||!e.reviewBasis.trim()||e.reviewBasis.length>500||typeof e.notice!=='string'||!e.notice.trim()||e.notice.length>500)throw Error('보도 판본·원천 검증 오류');
  editions.push(Object.freeze({...e}));
 }
 return editions;
}
export function curatedReport(id,observation=null,followups=CURATED_REPORT_FOLLOWUPS){
 const editions=curatedEditions(id,followups);
 return (observation===null?editions[0]:editions.find(e=>e.observation===observation))||null;
}
export function validCuratedRow(id,r,followups=CURATED_REPORT_FOLLOWUPS){const s=Array.isArray(r)&&curatedReport(id,r[0],followups);return !!s&&r.length===2&&typeof r[1]==='string'&&(s.flowBasis?/^-?\d+(\.\d+)?$/:/^\d+(\.\d+)?$/).test(r[1])&&Number.isFinite(+r[1])&&(id==='cnn_fear_greed'?/^\d{1,3}$/.test(r[1])&&+r[1]<=100:!!s.flowBasis||+r[1]>0);}
