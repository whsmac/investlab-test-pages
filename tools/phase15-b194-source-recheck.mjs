// Actual 2026-12-29 offline source-file checks, aggregate metadata only.
// No raw prices, automatic requests, actual-device or formal acceptance claim.
export const B194_FILE_RECHECK=Object.freeze({
 expected:40,selected:39,opened:37,paths:35,priorTemporary:7,reacquired:6,
 exactExisting:4,newVerifiedEdition:2,alternateNotOpened:2,affected:17,
 missing:'SPDJI_DJIA_Performance_Graph.xls',missingHttp:403,rawRetained:false
});
const evidence=(status,remaining)=>Object.freeze({status,remaining,mainGraphConnected:false,actualNewBrowserVerified:false});
export const B194_HISTORY_DISPOSITION=Object.freeze({
 dow:evidence('FRED DJIA 760일·6기간·12/28 AP 보도 소수 둘째 자리 일치; S&P 원본 XLS HTTP 403','FRED 개인 그래프 실제 기기 확인, 동일 트래커 기준/전체 이력; XLS 원본 재입수는 필수 중복 아님'),
 nasdaq:evidence('FRED와 GIW COMP 공통 759일·소수 둘째 자리 차이 0, 양쪽 단독일 0; 6기간','12/28 공식 COMP EOD 최신값·트래커 전체 기간/참조선 대조'),
 sox:evidence('FRED와 GIW SOX 공통 759일·소수 둘째 자리 차이 0, 양쪽 단독일 0; 6기간','12/28 공식 SOX EOD 최신값·트래커 전체 기간/참조선 대조'),
 nasdaq100_futures:evidence('고정 Yahoo NQ 2차 원파일 2010일·3년 755점·기간 수익률 없음','CME 정산/계약월/롤 정의의 동일 트래커 기록 및 전체 기간'),
 vix:evidence('B193 사용자 파일 쌍 공통 9333일·6기간, 이번 39파일 reader 성공','공통 종료 12/08 이후 실제 갱신 및 기기 대조'),
 hy_spread:evidence('새 FRED ICE 784행·5기간 (3년 기준점 부족)·주말 원천 기록 11일 유지','3년 비교 전체 원천 및 최신/동일 기준 트래커 확인'),
 cnn_fear_greed:evidence('B188 장 마감 이후 2차 751행 판본 선택; 이전 두 판본 미개방','CNN 공식 동일 제공자 판본/종료/누적 트래커'),
 btc_etf:evidence('CoinBoss 758행 대안; B174/B186 Farside 차이 52일 기존 검토','집계 정의·공란·상품 범위 일치 및 트래커 실제 누적'),
 algo_buying:evidence('Goldman 조건부 1주/1개월 보도판 개인 reader 성립','Goldman 동일 시나리오·대상·발행일 누적; 실제 매수 아닌 전망'),
 sp500_forward_pe:evidence('연준 FSR Figure 1.4 원문 해시 일치 442개월·4기간 (3년 37점), 데이터 마감 10/28','LSEG NTM 월별 보고와 일별 트래커 정의/최신 값 분리, 실제 기기 확인'),
 sox_forward_pe:evidence('B157 동일 정의 아님을 명시한 개별 공개 예상 PER 보고','동일 제공자 NTM/FY1 정의 누적 원표'),
 sp500_growth_margin:evidence('FactSet 연간·분기/판본별 공개 보고 개인 파일','동일 대상연도·발표일·이익/매출/마진 전망 원표'),
 nasdaq100_growth_margin:evidence('FilingsReport 구성 공시 분기 실적 및 기존 성장 전망 별도','동일 정의 순이익률 전망 원천·판본 (실적 및 EPS 대체 금지)'),
 hbm_price:evidence('HBM 원통화/공급사/Gb·SKU 별도 공개 보고 개인 파일','동일 세대·용량·단위·계약/LTA vs 스팟/ASP 추정 트래커 누적'),
 gpu_price:evidence('GPU Poet 12개월 H100 PCIe 호가 및 별개 소매/체결 보고','동일 SKU·호가/실제 체결 정의·트래커 누적')
});
