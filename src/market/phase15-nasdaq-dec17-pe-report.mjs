// A previously identified public Nasdaq research edition, separate from
// tracker daily values. Publication is known; valuation timestamp is not.
const url='https://www.nasdaq.com/articles/global-indexes/biweekly-investment-insights/a-look-back-and-a-look-ahead';
export const NASDAQ_DEC17_PE_REPORTS=Object.freeze([
 Object.freeze({id:'nasdaq100_forward_pe',metric:'Nasdaq-100 선행 P/E 공개 비교',population:'Nasdaq-100 지수',value:17}),
 Object.freeze({id:'sp500_forward_pe',metric:'S&P 500 선행 P/E 공개 비교',population:'S&P 500 지수',value:16.6})
].map(r=>Object.freeze({...r,url,source:'Nasdaq Investment Insights',publishedOn:'2026-12-17',asOf:null,kind:'보고/추정',unit:'배',target:'예상 이익 기준 P/E · 전망 기간 및 산식 미확인',note:'같은 보고서 내 다른 그래프의 12/15 기준일을 P/E에 적용하지 않음. 공개 근사 배수이며 트래커 종가·동일 산식·순이익률 전망 아님.'})));
