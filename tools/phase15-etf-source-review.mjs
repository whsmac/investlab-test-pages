// Local review metadata only; no URL is fetched by this module; never a source route.
const stateStreet='https://www.ssga.com/us/en/footer/terms-and-conditions';
const sec='https://www.sec.gov/data-research/sec-markets-data/form-n-port-data-sets';
const make=(ticker,issuer,url,terms,holdings,rights)=>Object.freeze({
 ticker,issuer,url,terms,holdings,rights,checkedOn:'2026-12-27',status:'hold',
 needs:'정확 fund share-class·as-of·공표일/수집시각·전체 보유종목 및 실제 비중, 현금/기타 잔여 분리, 기존 종가 단일 경로·동일 거래일, 정확 이용권리. 현재 구성으로 과거 구성 추정 금지.',
 historicalCandidate:sec,historyRestriction:'N-PORT 월간 관측·분기 공개; 일간/오늘 구성 또는 실제 공개 전 자료 대체 금지. 개인 이용권 및 tracker 동일성 확인 전 다운로드 금지.'
});
export const ETF_SOURCE_REVIEW=Object.freeze({
 heatmap_spy:make('SPY','State Street','https://www.ssga.com/us/en/individual/etfs/state-street-spdr-sp-500-etf-trust-spy?tab=overview',stateStreet,'Fund Top Holdings와 Index Top Holdings를 구분하며 daily all holdings 제공','일반 사이트 약관 복사·수정·전송 제한; 개인 print-out 허용을 자동 DB·파생 열지도 허용으로 보지 않음'),
 heatmap_dia:make('DIA','State Street','https://www.ssga.com/us/en/individual/etfs/state-street-spdr-dow-jones-industrial-average-etf-trust-dia',stateStreet,'Fund Top Holdings와 Index Top Holdings 구분; daily all holdings 제공','일반 사이트 약관 복사·수정·전송 제한; DIA 구성과 DJIA 지수 권리도 별개'),
 heatmap_qqq:make('QQQ','Invesco','https://www.invesco.com/qqq-etf/en/about.html?gclsrc=3p.ds','https://www.invesco.com/us/en/resources/terms-of-use.html','as-of가 있는 펀드 실제 holdings 및 allocation 제공','사이트 data mining·로봇·추출 및 파생 사용 제한, 별도 명시 허용 필요'),
 heatmap_soxx:make('SOXX','iShares/BlackRock','https://www.ishares.com/us/products/239705/ishares-semiconductor-etf-soxx','https://www.blackrock.com/corporate/compliance/terms-and-conditions','실제 펀드 holdings CSV/as-of 및 일부 과거 기준일, 종목·섹터·비중 제공','BlackRock 일반 약관 개인 비상업 다운로드와 공개/파생 사용 분리; 해당 iShares 상품별 자동 저장 허용 및 제3자 권리 미확정')
});
export const etfSourceReview=id=>Object.hasOwn(ETF_SOURCE_REVIEW,id)?ETF_SOURCE_REVIEW[id]:null;
