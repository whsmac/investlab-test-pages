import {VIX_HOLD_REASON} from './phase15-vix-policy.mjs';
// Phase 1.5 inventory. Design: b576ad7; no provider connection here.
// "candidate" is NOT a verified feed, permission, or observed publication schedule.
import {officialHold} from "./phase15-collection-policy.mjs";
import {referenceSettingsFor} from "./phase15-reference-settings.mjs";
export const PERIODS=Object.freeze([
 {id:'1d',label:'1일'},{id:'1w',label:'1주'},{id:'1m',label:'1개월'},
 {id:'6m',label:'6개월'},{id:'1y',label:'1년'},{id:'3y',label:'3년'}
]);
export const GROUPS=Object.freeze([
 ['liquidity','연준 유동성·정책'],['rates','금리·환율·원자재·가상자산·선물'],
 ['indices','주요 지수'],['risk','신용·심리'],['flows','수급·레버리지'],
 ['valuation','밸류에이션·실적'],['inflation','물가'],['chips','반도체 가격'],['supplement','기존 보조 지표']
]);
export const SNAPSHOT_FIELDS=Object.freeze(['itemId','value','unit','asOf','collectedAt','source','sourceUrl','estimated','method','version']);
const reuse=(route,symbol,source,sourceUrl)=>({route,symbol,source,sourceUrl});
const published='https://whsmac.github.io/investlab-test-pages/data/';
const mt=(symbol)=>reuse('market-trends',symbol,'Yahoo Finance 일별 종가 (기존 게시 파일)',published+'market-trends-public-review.json');
const idx=(symbol)=>reuse('market-indices',symbol,'Yahoo Finance 지수 종가 (기존 게시 파일)',published+'market-index-benchmarks.json');
const fx=reuse('portfolio-fx','USDKRW','Federal Reserve H.10 / Yahoo Finance 보조','https://www.federalreserve.gov/releases/h10/');
const held=(candidate,reason='공동 사용 이용조건·수집 범위 및 원천 판본 확인 전')=>({candidate,reason});
const official=(candidate)=>held(candidate,'기존 저장 범위·정확한 시리즈·공표 주기 확인 전; 승인 범위 밖 수집 금지');
const vixHeld=held('Yahoo Finance ^VIX / Cboe / 기존 FRED VIXCLS',VIX_HOLD_REASON);
const hy=held('ICE/FRED','기존 권리 확인 결과 자동수집·DB 저장 불가; 별도 허용 근거 필요');
const finra=held('FINRA','기존 권리 확인 결과 자동수집·DB 저장 불가; 별도 허용 근거 필요');
const D='일간',W='주간',M='월간',Q='분기',I='비정기',U='확인 필요';
const row=(group,id,label,kind,unit,cadence,binding,extra={})=>Object.freeze({
 group,id,label,kind,unit,cadence,binding,tracker:group!=='supplement',
 display:'market-trends.html',requiredFields:SNAPSHOT_FIELDS,
 dateRule:'실제 원천 관측 기준일; 수집일과 구분',historyPolicy:'기존 저장 우선; 트래커 필요 기간은 확인 후 진짜 누락분만',
 collectionHold:officialHold(id),references:Object.freeze(referenceSettingsFor(id).lines.map(Object.freeze)),interpretation:'원천 관측값·기준일 및 실제 변화만 표시',...extra
});
export const INDICATORS=Object.freeze([
 row('liquidity','on_rrp','ON RRP 잔액','balance','USD 백만',D,held('뉴욕연준 공식 대안 · 당일 국채 담보 낙찰 합계','시험 거래 포함; 잔액과 다름; 본인 읽기 대기')),
 row('liquidity','srf','스탠딩 레포(SRF) 사용액','balance','USD 백만',D,held('뉴욕연준 공식 대안 · 모든 overnight repo 낙찰 합계','시험 포함, 정규 SRF 사용액과 구분; 본인 읽기 대기')),
 row('liquidity','sofr','SOFR','rate','%',D,held('뉴욕연준 공식 일별 SOFR · 본인 연구 보관판','공식 effectiveDate·% 금리, SOFR Averages/Index와 구분 · 실제 계정 검증 대기')),
 row('liquidity','fed_assets','연준 총자산','balance','USD 백만',W,held('연준 H.4.1 RESPPMA_N.WW · 기존 개인 보관본','기존 937~939차 H.4.1 수요일 잔액 저장; 본인 명시 조회 가능(실인증 검증 대기)')),
 row('liquidity','fed_treasuries','연준 국채 보유','balance','USD 백만',W,held('연준 H.4.1 수요일 보유액 · 개인 보강판','1회 보강 저장 · 본인 명시 조회 가능, 실제 계정 검증 대기')),
 row('liquidity','bank_reserves','은행 지급준비금','balance','USD 백만',W,held('연준 H.4.1 RESH4R_N.WW · 기존 개인 보관본','기존 937~939차 H.4.1 수요일 잔액 저장; 본인 명시 조회 가능(실인증 검증 대기)')),
 row('liquidity','tga','재무부 TGA 잔고','balance','USD 백만',W,held('연준 H.4.1 RESPPLLDT_N.WW · 기존 개인 보관본','기존 937~939차 H.4.1 수요일 잔액 저장; 일간 TGA와 혼합 금지; 본인 명시 조회 가능(실인증 검증 대기)')),
 row('liquidity','fed_target_range','기준금리 목표범위','range','%',I,held('연준 FOMC · 기존 선별 발표 표본','기존 선별 표본 및 본인 1회 보강 효력일 이력 · 실제 계정 검증 대기'),{interpretation:'상한·하한 구분; 단일 수치로 대체하지 않음'}),
 row('liquidity','m2','미국 M2 통화량','balance','USD 십억',M,held('연준 H.6 · TEST research_reference 기존 개인 보관 발표본','기존 H.6 2문서 개인·동의 기반 저장본; 보관 판본/소유권/동의 읽기 경로 재사용 필요. 공용 게시 금지')),
 row('rates','us2y','미국 국채 2년물 금리','rate','%',D,held('미 재무부 명목 수익률 · 기존 TEST 개인 보관 이력','기존 2000~2023 및 2026 보관본 우선; 2024~2025 및 2026-12 후반 1회 보강 저장. 본인 2 Yr 보관본 명시 조회 가능(실인증 검증 대기)')),
 row('rates','us10y','미국 국채 10년물 금리','rate','%',D,mt('^TNX'),{interpretation:'수익률 수준과 bp 변화; 기존 1단계 값 그대로'}),
 row('rates','usdkrw','원/달러 환율','price','KRW/USD',D,fx),
 row('rates','wti','WTI 원유 선물','price','USD/배럴',D,mt('CL=F')),
 row('rates','btc','비트코인','price','USD/BTC',D,held('Coin Metrics Community PriceUSD 공식 대안','UTC 일말 산출 기준가격 · 개별 거래소 종가 아님 · 형님 공급자 미대조')),
 row('rates','nasdaq100_futures','CME 나스닥100 선물','price','지수 포인트',D,held('CME; 만기·연속물 기준 확인')),
 row('indices','sp500','S&P 500','price','지수 포인트',D,idx('SPX')),
 row('indices','dow','다우존스','price','지수 포인트',D,held('지수 제공처 확인')),
 row('indices','nasdaq','나스닥 종합','price','지수 포인트',D,held('지수 제공처 확인')),
 row('indices','nasdaq100','나스닥100','price','지수 포인트',D,idx('NDX')),
 row('indices','sox','필라델피아 반도체 SOX','price','지수 포인트',D,held('지수 제공처 확인')),
 row('risk','hy_spread','하이일드 스프레드','rate','%',D,hy,{referencePending:true}),
 row('risk','cdx_ig','CDX 투자등급','spread_bp','bp',U,held('지수 제공처·계약 단위 확인'),{referencePending:true}),
 row('risk','cdx_hy','CDX 하이일드','spread_bp','단위 확인 필요',U,held('지수 제공처·가격/스프레드 정의 확인'),{referencePending:true}),
 row('risk','vix','VIX','points','포인트',D,vixHeld,{interpretation:'위험선은 참고 기준 · Yahoo 종가와 Cboe·FRED 공통 이력을 구분'}),
 row('risk','cnn_fear_greed','CNN 공포·탐욕 지수','points','포인트',D,held('CNN')),
 row('risk','fear_greed','가상자산 공포·탐욕 (Alternative.me 대안)','points','포인트',D,held('Alternative.me 비트코인 심리지수','본인 보관 읽기·트래커 공급자 대조 대기'),{alternativeDefinition:'Alternative.me 비트코인 심리지수 · Muse 확인: 트래커 공급자 동일 · 값/기준일 미대조'}),
 row('flows','margin_debt','FINRA 신용잔고','balance','금액',M,finra,{referencePending:true}),
 row('flows','retail_buying','개인 매수','flow','금액',I,held('추정 원천 확인'),{estimate:true}),
 row('flows','algo_buying','알고리즘·CTA 매수','flow','금액',I,held('추정 원천 확인'),{estimate:true}),
 row('flows','pension_buying','연기금 매수','flow','금액',I,held('추정 원천 확인'),{estimate:true}),
 row('flows','institutional_buying','기관 매수','flow','금액',I,held('기존 승인 기관 매수도 저장본 우선; CFTC 포지션과 독립')),
 row('flows','btc_etf','비트코인 ETF 자금흐름','flow','금액',U,held('ETF 자금흐름 원천 확인')),
 row('valuation','sp500_forward_pe','S&P 500 선행 P/E','multiple','배',U,held('컨센서스 원천 확인')),
 row('valuation','nasdaq100_forward_pe','나스닥100 선행 P/E','multiple','배',D,held('컨센서스 원천 확인')),
 row('valuation','sox_forward_pe','SOX 선행 P/E','multiple','배',U,held('컨센서스 원천 확인')),
 row('valuation','sp500_growth_margin','S&P 500 성장률·이익률','multi','%',Q,held('실적/전망 원천 확인'),{estimate:true,forecast:true}),
 row('valuation','nasdaq100_growth_margin','나스닥100 성장률·이익률','multi','%',Q,held('실적/전망 원천 확인'),{estimate:true,forecast:true}),
 row('inflation','cpi_headline','CPI 전체','inflation','%',M,held('BLS 개인 1회 보강판','NSA/SA 별도 보존 · 본인 조회 및 실제 계정 검증 대기')),
 row('inflation','cpi_core','근원 CPI','inflation','%',M,held('BLS 개인 1회 보강판','NSA/SA 별도 보존 · 본인 조회 및 실제 계정 검증 대기')),
 row('inflation','ppi_headline','PPI 최종수요 전체','inflation','%',M,held('BLS 개인 1회 보강판','NSA/SA 별도 보존 · 본인 조회 및 실제 계정 검증 대기')),
 row('inflation','ppi_core','근원 PPI (공식 대안)','inflation','%',M,held('BLS FD49104 식품·에너지 제외','본인 보관 읽기·트래커 정의 대조 대기'),{alternativeDefinition:'BLS FD49104 식품·에너지 제외 · 형님 트래커 정의 일치 미확인'}),
 row('inflation','pce_headline','PCE 물가지수 전체','inflation','%',M,held('BEA 개인 정기 보관판','Table 2.8.4 · 2017=100 SA · 본인 조회 및 실계정 검증 대기')),
 row('inflation','pce_core','근원 PCE','inflation','%',M,held('BEA 개인 정기 보관판','Table 2.8.4 · 2017=100 SA · 본인 조회 및 실계정 검증 대기')),
 row('chips','dram_price','DRAM 가격','price','단위 확인 필요',U,held('TrendForce 등 원천·규격 확인')),
 row('chips','nand_price','NAND 가격','price','단위 확인 필요',U,held('TrendForce 등 원천·규격 확인')),
 row('chips','hbm_price','HBM 가격','price','단위 확인 필요',I,held('추정 원천·규격 확인'),{estimate:true}),
 row('chips','gpu_price','GPU 가격','price','단위 확인 필요',I,held('추정 원천·규격 확인'),{estimate:true}),
 row('supplement','gold','금 선물','price','USD/트로이온스',D,mt('GC=F'))
]);
export const SECTIONS=Object.freeze([
 ['market_summary','전날 주식시장 핵심 요약'],['fed_briefing','연준 브리핑'],
 ['heatmap_spy','SPY 히트맵'],['heatmap_qqq','QQQ 히트맵'],
 ['heatmap_dia','DIA 히트맵'],['heatmap_soxx','SOXX 히트맵'],
 ['watchlist','관심종목 (사용자별 분리)'],['update_status','항목별 갱신 상태·기준일'],
 ['contracts_table','서버 DRAM·기업용 SSD 계약가격 분기 표'],
 ['contracts_band','계약가격 상승률 밴드 그래프'],['inventory','재고·수량 불릿과 요약'],
 ['glossary','반도체 용어 풀이 (14개)']
].map(([id,label])=>Object.freeze({id,label,display:'market-trends.html',status:'pending'})));
export const byId=new Map(INDICATORS.map(d=>[d.id,d]));
