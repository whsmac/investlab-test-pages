// Individual publicly reported NTM valuation facts, not the tracker series.
// Publication-context point does not establish the exact price/forecast timestamp.
export const NDX_XTB_REPORT=Object.freeze({
 source:'https://www.xtb.com/en/market-analysis/it-s-happened-analysts-have-just-cut-their-earnings-forecasts-for-the-nasdaq-100-for-the-first-time-in-months',
 publisher:'XTB',publishedOn:'2026-12-29',publishedTime:'11:55 (시간대 미표기)',
 checkedAt:'2026-12-29T18:43:41.868Z',kind:'보고/추정',definition:'Nasdaq-100 향후 12개월 예상 이익 기준 P/E',unit:'배',
 comparison:Object.freeze({startYear:2018,endYear:2026,average:23.5,percentile:7,current:18.9}),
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

// Previously reviewed article (EPS context); new nonduplicate P/E extract.
// Publication date is established, the measurement timestamp/window is not.
export const NDX_XTB_PRIOR_PE=Object.freeze({
 id:'nasdaq100_forward_pe',metric:'Nasdaq-100 선행 P/E 공개 비교',
 population:'Nasdaq-100 지수',target:'예상 이익 기준 P/E · 정확한 이익 전망 기간 및 산식 미확인',
 asOf:null,publishedOn:'2026-12-16',kind:'보고/추정',value:18.1,unit:'배',
 source:'XTB Research / LSEG',url:'https://www.xtb.com/en/market-analysis/chart-of-the-day-what-s-next-for-us100-nasdaq-100-down-18-valuations-near-2018-lows-16-12-2026',
 note:'12/16 12:09 보도(시간대 미표기)의 현재값. 기사 내 12/15 종가는 별도이며 P/E 측정일로 대입하지 않음. 12/29 NTM P/E와 동일 산식·기간 미확인; 순이익률 전망 아님.'
});
