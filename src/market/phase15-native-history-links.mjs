// Human navigation to verified provider-hosted history only. No fetching, embedding,
// extraction, data re-use, permission change, observation or collection receipt.
const row=(label,url,detail,checkedOn='2026-12-28')=>Object.freeze({label,url,detail,checkedOn});
export const NATIVE_HISTORY_LINKS=Object.freeze({
 dow:Object.freeze([row('S&P DJI 공식 DJIA 기간 조회 및 Export','https://www.spglobal.com/spdji/en/indices/equity/dow-jones-industrial-average/','B172 USD Price Return 5년 XLS 1,255거래일 실제 확인 · 개인 장치 원본 직접 열기','2026-12-29'),row('DJIA 원천 그래프 (FRED)','https://fred.stlouisfed.org/series/DJIA','S&P DJI 일별 가격지수 종가 · DIA ETF 대체 아님')]),
 nasdaq:Object.freeze([row('Nasdaq GIW COMP 장마감 직접 조회','https://indexes.nasdaqomx.com/Index/History/COMP','B171 공식 EOD 759거래일 XLSX 직접 확보 · 2023-12-15~2026-12-24 · 개인 원본','2026-12-29'),row('NASDAQ Composite 원천 그래프 (FRED)','https://fred.stlouisfed.org/series/NASDAQCOM','COMP 일별 종가 · Nasdaq-100/NDX 대체 아님'),row('Nasdaq Trader 공식 연초 이후 일별 통계','https://nasdaqtrader.com/Trader.aspx?id=DailyMarketFiles','COMP 종가 필드 공식 정의 및 2026 TXT 245거래일 실제 확인 · 개인 장치 파일 연결 · 온라인 자동 수집 아님')]),
 sox:Object.freeze([row('SOX 원지수 기간 조회 (Nasdaq GIW)','https://indexes.nasdaqomx.com/Index/History/SOX','B171 공식 EOD 759거래일 XLSX 직접 확보 · SOXX/ESOX 대체 아님','2026-12-29'),row('SOX 원천 일별 이력 (FRED NASDAQSOX)','https://fred.stlouisfed.org/series/NASDAQSOX','Nasdaq, Inc. 일별 SOX 지수 · B146 실제 759개 원천 관측 확인 · 개인 장치 파일 연결')]),
 vix:Object.freeze([row('VIX 원천 그래프 (FRED)','https://fred.stlouisfed.org/graph/?id=VIXCLS','Cboe VIXCLS 일별 종가 · VXN 제외'),row('Cboe VIX 원본 역사자료','https://www.cboe.com/tradable-products/vix/vix-historical-data','제공자 직접 열람·다운로드 안내 · InvestLab 내부 수집 아님')]),
 hy_spread:Object.freeze([row('ICE BofA 미국 HY OAS 원천 그래프 (FRED)','https://fred.stlouisfed.org/series/BAMLH0A0HYM2','일별 OAS, 원천 단위 % · bp 혼동 금지 · 2026년 4월부터 최근 3년 제공 안내')]),
 gpu_price:Object.freeze([row('GPUDojo H100 PCIe 80GB 판매처별 호가표','https://gpudojo.com/h100-pcie','B149 실제 17관측일·판매처별 22개 호가 · 배송/세금 별도·신품/중고 혼합 · 체결가 아님')]),
 nasdaq100_growth_margin:Object.freeze([row('Filings Report 현재 Nasdaq-100 구성종목 분기 공시 그래프','https://www.filings.report/indices/nasdaq-100','B153 69분기 공개 원천 표시 사실 · 현재 구성 소급/90 of 99 · 공식 NDX 및 CY2027 전망 아님 · 개인 파일만','2026-12-29')]),
 sp500_growth_margin:Object.freeze([row('FactSet CY2027 Earnings Insight 공개 원본','https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826A.pdf?mod=article_inline','B149 실제 보고판 2016~2025 순이익률 실적 / 2026~2027 순이익률 및 매출 성장률 추정 · 대상연도 기준 · B175 별도 10/23 분기 보고판/후기 비교')]),
 nasdaq100_futures:Object.freeze([row('Trading-Commodity NQ 근월물 원천 표 및 CSV 안내','https://trading-commodity.com/download/nq/','B151 공개 15거래일 Close 표 확인 · 장기 CSV 실제 미확보 · 원천 정산/롤 미대조'),row('MarketParquet NQ 연도별 롤 비율조정 마지막 종가','https://marketparquet.com/data/futures/nq','B156 실제 19연도 공개 집계 · 2026 부분연도, 일별 원자료 미확보 · 개인 참고','2026-12-29')]),
 cnn_fear_greed:Object.freeze([row('Darthh 공포·탐욕지수 2차 공개 자료','https://github.com/Darthh/fear-and-greed-index-data','B151 실제 1,296행 · 2026-08-14 종료 과거 파일 · 공식 최신값 아님'),row('Feargreedflow 무료 일별 CSV','https://feargreedflow.com/data','B152 실제 752행 · 12/28 마지막 행 장중값 별도 · 두 판본의 47개 수치 차이, 합치지 않음')]),
 sox_forward_pe:Object.freeze([row('History of Market SOX 선행 P/E 원천 그래프','https://historyofmarket.com/semi/semi-fwdpe/','공개 NTM 예상이익 배수 · 주별/자체 일별 판형 분리 · 원천 직접 열람만 · 내부 자료 연결 없음'),row('BankInvest 2026-06-01 SOX 12개월 선행 P/E 공개 보고 그래프','https://bankinvest.dk/media/0eajqbjt/bankinvest-ugekommentar-20260601.pdf?mediaId=7214#page=13','Macrobond 출처 보고 이미지 · 장기 시계열 원표 미확보 · 외부 조회만, 별도 판형','2026-12-29')]),
 sp500_forward_pe:Object.freeze([row('연준 FSR 선행 P/E 월별 원표','https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4','B148 실제 공개 원판 442개월 확인 · LSEG IBES NTM 예상이익 기준 · 2026-10-28 자료 마감 · 개인 보고서 파일')]),
 btc_etf:Object.freeze([row('미국 현물 BTC ETF 순유입 원천 차트 (Farside)','https://farside.co.uk/BTC/','일별 순유입·유출 US$ million · AUM 변화 아님'),row('Farside 전체 일별 순유입 표','https://farside.co.uk/bitcoin-etf-flow-all-data/','2024-01-11부터 공개 표 확인 · 종목 범위/누락/보고판은 원천 확인 · 트래커 동일 정의 미판정'),row('CoinBoss 공개 BTC ETF 순유입 API 문서','https://www.coinboss.com/api-docs/reference/etf-flows','B147 실제 일별 보고 집계 758행 · B174 전체 758 공통일 대조: 표시 합계 706 일치(공란 16 포함)·52 차이 · AUM 별도 · 원천 대안')])
});
export function nativeHistoryLinks(id,view){
 if(!Object.hasOwn(NATIVE_HISTORY_LINKS,id)||!view||!Array.isArray(view.points))return [];
 // Do not clutter a fully comparable local chart.
 if(view.points.length>=2&&(view.change||view.flow))return [];
 return NATIVE_HISTORY_LINKS[id];
}
