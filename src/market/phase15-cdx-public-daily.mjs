// B258: newly dated public report, not a trading quote or account receipt.
// The morning note provides rounded values, not individual trade rows or exact version.
export const CDX_PUBLIC_DAILY=Object.freeze({
 source:'Open-Sourced Rates Observatory / irates.today',
 url:'https://irates.today/credit.html',
 crosscheck:'https://irates.today/index.html',
 asOf:'2026-12-28',checkedOn:'2026-12-29',publishedOn:null,
 reportStatus:'완료 세션 보고 (정확 게시시각 미확인)',
 rows:Object.freeze([
  Object.freeze({id:'cdx_ig',value:56.1,unit:'bp',kind:'보고',definition:'CDX.NA.IG 5Y 공개 거래 스프레드 일별 중앙값'}),
  Object.freeze({id:'cdx_hy',value:105.96,unit:'가격 포인트',kind:'보고',definition:'CDX.NA.HY 5Y 공개 거래가격',equivalentSpread:346.7,spreadKind:'환산 추정',spreadUnit:'bp'})
 ]),
 note:'홈/credit의 완료 세션 기준일이 12/28로 일치. 홈 HY 347bp는 상세 346.7bp 반올림. 이전 12/24 관측과 날짜 분리. 트래커 동일 시리즈·버전·정확 호가시각·거래 건수 미대조. 계정 원행/정기수집 성공 아님.',
 conflict:'B248 검색색인의 HY 105.96bp 표기는 해당 보고에서 거래 가격 105.96pt와 일치; 색인 자체의 단위 오류는 별도 미확정. HY 346.7bp는 가격에서 환산한 등가 스프레드, 공식 지수 호가가 아님.',
 stored:false,formalResult:null
});
export const cdxPublicDaily=id=>CDX_PUBLIC_DAILY.rows.find(r=>r.id===id)||null;

// New completed-session report; keep the historical B258 receipt intact.
// The homepage independently displays IG to one decimal and HY equivalent spread rounded to bp.
export const CDX_LATEST_PUBLIC=Object.freeze({
 source:CDX_PUBLIC_DAILY.source,url:CDX_PUBLIC_DAILY.url,crosscheck:'https://irates.today/',
 asOf:'2026-12-29',checkedOn:'2026-12-31',publishedOn:null,
 reportStatus:'완료 세션 보고 (정확 게시시각 미확인)',
 rows:Object.freeze([
  Object.freeze({id:'cdx_ig',value:56.4,unit:'bp',kind:'보고',definition:'CDX.NA.IG 5Y 공개 거래 스프레드 일별 중앙값'}),
  Object.freeze({id:'cdx_hy',value:105.94,unit:'가격 포인트',kind:'보고',definition:'CDX.NA.HY 5Y 공개 거래가격 일별 중앙값',equivalentSpread:347,spreadKind:'환산 추정 · 정수 반올림',spreadUnit:'bp'})
 ]),
 note:'credit 상세 완료 세션 12/29 · 홈의 IG 56.4bp 및 HY 등가 스프레드 347bp(정수 표시) · DTCC 공개 거래 집계, 공식 지수 호가·계정 원행/정기수집 성공 아님.',
 conflict:'HY 거래가격과 등가 스프레드는 다른 단위. 환산 스프레드는 별도 참고이며 원 거래가격과 연결하지 않음. 동일 트래커 시리즈·정확 만기 및 관측시각 미대조.',
 stored:false,formalResult:null
});
export const cdxLatestPublic=id=>CDX_LATEST_PUBLIC.rows.find(r=>r.id===id)||null;
