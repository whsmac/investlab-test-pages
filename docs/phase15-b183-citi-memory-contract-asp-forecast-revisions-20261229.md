# B183 — Citi 2027년 DRAM/NAND 계약 ASP 이전·수정 전망 별도 참고판
2026-12-29 KST. B182 `abd180a78b2a3de21dd51568f1e00d68c881420f` 기준. 실제 서버·화면·형님 트래커 누적 대조·정식 수용은 Hansuk 검증 시점.

## 신규 수치 자료
- [Investing.com 영문 공개 보도](https://ng.investing.com/news/stock-market-news/citi-expects-memory-market-conditions-to-soften-in-1h27-93CH-2865685) 2026-12-17, [Stocktwits 독립 기사](https://stocktwits.com/news-articles/markets/equity/memory-market-to-soften-in-the-first-half-of-2027-ddr-5-prices-could-fall-to-1-700-says-citi-mu-skhy-sndk-in-focus/cNdcgUYRa27?.tsrc=rss) 같은 날짜의 표·단위 및 [Investing.com 국문 번역](https://kr.investing.com/news/stock-market-news/article-93CH-2212853) 공개 열람. 두 매체 2027년 1~4분기 DRAM 및 NAND 계약 ASP 변동률 전분기 대비(%) 이전/수정 전망 16개 숫자 모두 일치. Investing.com 영문 AI 지원·편집자 검토, 국문 AI 번역 표기. 동일 Citi 추정 출처 보도 교차확인이지 독립 모델 실증은 아님. Citi 원메모 자체 미열람, 정확 발행일·관측일/시각과 개별 품목 구성·가중치 미확인. 기사 내 11/22 이전 메모 날짜는 DDR5 현물 문맥이므로 ASP 이전 판본 날짜로 추정하지 않음. 두 전망은 보도 기준일만 동일하게 표시.
- 2027-Q2 DRAM 별도 대체 전망 확보, 기존 TrendForce 일반 DRAM 미공표 좌표는 그대로 공란(정의·범위 다름). 다른 기관 전망 또는 DRAMeXchange 실측으로 승격하지 않음. 동일 출처 2027-Q2 이외 분기와 NAND도 같이 저장하되 기존 B140/B173 및 B166/B170 계약 참고 보도 재저장 없음. 가격 수준·현물가격·회사별 ASP·매출 성장률이나 연간 누적 수익률 계산 없음.
- [TrendForce 12/23 공개 요약](https://www.trendforce.com/research/download/RP261223FW) 2027 Q1의 제품별 가격 방향 설명만 확인. 일반 DRAM Q2 수치 없음. PDF 제한 원표 다운로드·결제 없음. 기존 11/27 공개 발표에서 제공하지 않은 Q2 동일 기관 수치를 만들지 않음.
- 개인 Library `Citi_memory_contract_ASP_2027_forecast_revisions_20261229.json` 1,918 bytes SHA-256 `f27ba6a39564ad3142998a91f10e7863396a9ffaa569d37202b500def0930fc5`, 기록 UTC 2026-12-28T20:50:56Z, 입수일 2026-12-29 KST. Library `libfile_a4779f6e623881919e885c0611d61a04` v0 저장 및 로컬 ID/버전 검증. 기사 전체·제한 원표 미복사, 개인 개별 사실만 저장. 실제 숫자 배열 GitHub/DB 저장 없음.

## 구현·배치 검증
- 고정 SHA/크기, 출처·보도일자·품목·목표 분기·단위·추정 분류 검증 reader. 기존 계약표 및 밴드 별도 Citi 참고 구역(이전/수정 전망, pp 차이, 0% 기준선), 값은 실제 개인 파일에만 존재. 최신 공식값·정식 갱신·정식 트래커 원표 및 수용 판정 불변. 우선 배치의 2027년 해당 4개 계약 좌표에 별도 기관 참고 링크만 연결(정식 sourceUrl 변경 없음).
- 개인 파일 36개/33경로(저장27·이전 임시7·사용자 VIX2), 실제 저장 파일 27개 중 26개/26경로 읽기 성공, CNN 이전 대안 1개 미병합, 나머지 9개 작업공간 미보유. 실제 새 판본 SHA·8행/16개 숫자 파싱 및 모의 DOM에서 2표/8개 행, 이전/수정 16개 막대, Q2 음수, 해제 정상. Hansuk 실기기 검증 아님.
- 전체 1.5 회귀 **465/465 통과**, 실패0(신규3). 47/47 지표, 59/59 등록, 354칸, 근거 차단41, 정식 수용0/59, 온라인 장기32/47(미연결15), 기존 장기 개인/대안11/15, 개인 공개 참고15/15, 반도체 공개 참고11/11, 정확 트래커 원표0/11 및 미공표 구조 1칸 유지. Citi 별도 전망은 B181 108행/96조건/12보류의 정확 보도판 대조 좌표에 자동 합산하지 않음.
- TEST 배포/main 병합/DB 변경/정기 수집/실발송/결제·자격증명·권한/2.5 개발 없음. 
