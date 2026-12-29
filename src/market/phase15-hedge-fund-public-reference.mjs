// Independent, public second-hand report. Not the tracker daily institutional flow.
export const HEDGE_FUND_REPORT=Object.freeze({
 source:'Goldman Sachs Prime Services / Investing.com (편집자 검토 AI 지원 보도)',
 url:'https://uk.investing.com/news/stock-market-news/hedge-funds-cut-us-market-exposure-while-buying-single-stocks-93CH-5052393',
 asOf:'2026-12-24',publishedOn:'2026-12-28',kind:'보고',period:'12/24 종료 주간',
 population:'Goldman Prime Services 헤지펀드 표본; 미국 기관 전체 아님',
 grossLeverage:203.1,netLeverage:45.4,longBuyToShortSale:2.1,
 note:'지수 상품·ETF 순매도, 개별 종목 순매수. 레버리지 및 매매비율은 일별 현물 순매수 금액이 아님; 원자료 및 정확 표본 미확인.'
});
export function hedgeFundEvidence(id){
 if(id!=='institutional_buying')return [];
 const r=HEDGE_FUND_REPORT;
 return [{title:'헤지펀드 주간 포지션 (별도 참고)',detail:[r.population,r.period,'기준일 '+r.asOf,'보도 '+r.publishedOn,r.kind,
  '총 레버리지 '+r.grossLeverage+'% / 순 레버리지 '+r.netLeverage+'% / 롱 매수 대 숏 매도 '+r.longBuyToShortSale+':1',r.note].join(' · '),source:r.source,url:r.url}];
}
