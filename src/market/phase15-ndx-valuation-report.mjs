// Individual publicly reported NTM valuation facts, not the tracker series.
// Publication-context point does not establish the exact price/forecast timestamp.
export const NDX_XTB_REPORT=Object.freeze({
 source:'https://www.xtb.com/en/market-analysis/it-s-happened-analysts-have-just-cut-their-earnings-forecasts-for-the-nasdaq-100-for-the-first-time-in-months',
 publisher:'XTB',publishedOn:'2026-12-29',publishedTime:'11:55 (시간대 미표기)',
 checkedAt:'2026-12-29T18:43:41.868Z',kind:'보고/추정',definition:'Nasdaq-100 향후 12개월 예상 이익 기준 P/E',unit:'배',
 points:Object.freeze([
  Object.freeze({asOf:'2026-12-15',value:16.8,basis:'12/15 저점 비교'}),
  Object.freeze({asOf:'2026-12-21',value:18.2,basis:'12/21 전망 수정 전후 비교'}),
  Object.freeze({asOf:null,value:18.9,basis:'12/29 보도 시점 현재값; 정확한 관측 시각 미확인'})
 ]),
 limitation:'트래커 원표·집계 산식과 미대조; 종가·정기 수집·연속 이력 또는 순이익률 전망 아님'
});
export function ndxValuationReport(knownAt=new Date().toISOString()){
 if(!Number.isFinite(Date.parse(knownAt))||Date.parse(knownAt)<Date.parse(NDX_XTB_REPORT.checkedAt))return null;
 return NDX_XTB_REPORT;
}
