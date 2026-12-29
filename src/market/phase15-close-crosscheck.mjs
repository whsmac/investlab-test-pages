// B242: public cross-check of existing close values, never a new feed.
const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export const CLOSE_CROSSCHECK=freeze({
 "batch": "B242",
 "checkedOn": "2026-12-29",
 "date": "2026-12-28",
 "scope": "existing EOD reuse and public source comparison only",
 "rows": [
  {
   "id": "nasdaq",
   "symbol": "COMP",
   "storedRaw": 25090.63047132032,
   "priorHeadline": 25017.48,
   "priorClose": 25187.15,
   "fredClose": 25090.63,
   "fredUrl": "https://fred.stlouisfed.org/series/NASDAQCOM",
   "fredUpdated": "2026-12-28 22:39 CST",
   "sheetMatch": true,
   "overlap": 759,
   "source": "Nasdaq GIW/B195+B196 local worksheet · FRED",
   "note": "기존 GIW/AP 값 재확인; 신규 관측 아님."
  },
  {
   "id": "sox",
   "symbol": "SOX",
   "storedRaw": 9825.0742193937,
   "priorHeadline": 9634.51,
   "priorClose": 9743.25,
   "fredClose": 9825.07,
   "fredUrl": "https://fred.stlouisfed.org/series/NASDAQSOX",
   "fredUpdated": "2026-12-28 22:46 CST",
   "yahooClose": 9825.07,
   "yahooUrl": "https://finance.yahoo.com/quote/%5ESOX/history/",
   "alternateOverview": 9825.07,
   "alternateUrl": "https://indexes.nasdaq.com/index/Overview/SOX",
   "otherOverview": "https://indexes.nasdaq.com/index/overview/SOX",
   "sheetMatch": true,
   "overlap": 759,
   "source": "Nasdaq GIW/B195+B196 local worksheet · FRED · Yahoo",
   "note": "같은 날짜 소문자 overview 9634.51은 이전 표시판, 대문자 Overview 9825.07이나 Previous Close/Net Change 불일치. 실제 EOD 행과 보관 시트/FRED/Yahoo 종가 일치; 조회 경로별 캐시·시각 차이 가능, 정확 원인은 미확인."
  },
  {
   "id": "nasdaq100",
   "symbol": "NDX",
   "priorHeadline": 27786.31,
   "priorClose": 28003.51,
   "fredClose": 27924.63,
   "fredUrl": "https://fred.stlouisfed.org/series/NASDAQ100",
   "fredUpdated": "2026-12-28 22:38 CST",
   "yahooClose": 27924.63,
   "yahooHeadline": 27924.64,
   "yahooUrl": "https://finance.yahoo.com/quote/%5ENDX/history/",
   "source": "FRED · Yahoo 일별 종가 표",
   "note": "Yahoo 헤더 27924.64와 일별 표 27924.63 차이 0.01pt. FRED 일별 종가와 일별 표 일치; 1단계 원본 및 B230 공식 헤더와 구분. 기존 계정 자료 일치 여부 미확인."
  }
 ],
 "formalResult": null,
 "accountWrites": 0
});
export function closeEvidence(id){
 const r=CLOSE_CROSSCHECK.rows.find(x=>x.id===id);
 if(!r)return [];
 return [{title:'12/28 일별 종가 판본 대조',detail:[CLOSE_CROSSCHECK.date,'보고',r.sheetMatch?'기존 GIW 원시 종가 '+r.storedRaw+' · 759일 겹침 일치':null,'FRED '+r.fredClose+' · 갱신 '+r.fredUpdated,r.yahooClose!==undefined?'Yahoo 일별 표 '+r.yahooClose:null,'B230 표시 Last '+r.priorHeadline,r.note,'조회 '+CLOSE_CROSSCHECK.checkedOn+' · 정식 트래커 대조 미실행'].filter(Boolean).join(' · '),source:'FRED / Nasdaq',url:r.fredUrl,additionalSource:r.yahooUrl?'Yahoo Finance 일별 표':null,additionalUrl:r.yahooUrl}];
}
const valuation={
 sp500_forward_pe:'https://dollarliquidity.com/en/valuation/sp-500-forward-pe',
 nasdaq100_forward_pe:'https://dollarliquidity.com/en/valuation/nasdaq-100-forward-pe',
 sox_forward_pe:'https://dollarliquidity.com/en/valuation/semiconductor-forward-pe'
};
export function valuationSourceEvidence(id){
 return Object.hasOwn(valuation,id)?[{title:'12/28 선행 P/E 공개판',detail:'NTM 컨센서스 가중 추정 산출 · 12/29 열람 · 기존 관측 및 독립 API 판본과 별도 · 공개 인용 연구 기록 B241 · 제품용 시계열 라이선스 별도, 가격 미확인',source:'Dollar Liquidity (dollarliquidity.com)',url:valuation[id],additionalSource:'데이터 이용범위',additionalUrl:'https://historyofmarket.com/license/data/'}]:[];
}
