# B146 — 실제 나스닥 공식 일별 종가 대체 입수 및 FRED 동일 처리 배치
2026-12-28 KST. B145 e3aff6f69ddc8ca114e99c097efcb84fd0542f9e 기준. Hansuk 실검증 전 독립 개발·원천 파일 확보·오프라인 검증.

## 실제 입수 및 검증
- [Nasdaq Trader Daily Market Files](https://www.nasdaqtrader.com/Trader.aspx?id=DailyMarketFiles)의 CSV 링크 실패에 대한 대체 경로 [2026 공식 TXT](https://www.nasdaqtrader.com/dynamic/dailyfiles/daily2026.txt) HTTP 실제 원문 다운로드 성공. 56,138바이트, 245거래일(헤더 1줄 제외), 2026-01-02~12-22. 입수 UTC 2026-12-28T14:00:59.499Z, SHA-256 `2d53aac1f020f63dd8acaee7cfb59092c746e2dd0a088611b3f68f616d823b0a`. Composite 종가만 읽고 N100 및 고저가와 구분. Nasdaq Trader/FRED 동일 거래일 245/245 값 일치·차이 0, FRED 12/23~24 단독 기록 2개. 이는 형님 트래커 대조가 아니다.
- 같은 FRED CSV 처리 배치: 요청 범위 2023-12-15~2026-12-28. 아래는 실제 받은 원자료의 비어 있지 않은 관측값 수/기간이지 새로 계산한 시세나 추정값이 아니다. 공백은 생성하지 않음.

| 지표 / 원천 시리즈 | 실제 관측행 | 최초~최종 | 원천 결측 | 기간 비교 |
|---|---:|---|---:|---:|
| Nasdaq Composite [NASDAQCOM](https://fred.stlouisfed.org/series/NASDAQCOM) | 759 | 2023-12-15~2026-12-24 | 29 | 6/6 |
| 다우 [DJIA](https://fred.stlouisfed.org/series/DJIA) | 759 | 2023-12-15~2026-12-24 | 31 | 6/6 |
| PHLX 반도체 [NASDAQSOX](https://fred.stlouisfed.org/series/NASDAQSOX) | 759 | 2023-12-15~2026-12-24 | 31 | 6/6 |
| HY OAS [BAMLH0A0HYM2](https://fred.stlouisfed.org/series/BAMLH0A0HYM2) | 786 | 2023-12-26~2026-12-23 | 7 | 5/6 |

합계 3,063관측행·23/24기간. 원천 HY OAS는 %, 변화는 bp, 소스의 주말 관측 11개는 그대로 유지; 최근 3년 제공 제한으로 3년 변화의 기준 관측값 없음. DJIA/SOX는 ETF나 총수익 지수 대신하지 않음. 원파일 입수시각·SHA-256·바이트·범위 등 네 지표 실제 입수 증거는 `FRED_LOCAL_SOURCES`에 기록, 값 배열은 저장하지 않음. 위 245 Nasdaq Trader 관측은 FRED와 중복되므로 합계에 더하지 않음.
- Nasdaq 원문은 [Nasdaq Trader 개인 이용 안내](https://m.nasdaqtrader.com/Trader.aspx?id=CopyDisclaimMain) 범위의 개인 비상업용 변경 없는 한 파일로 프로젝트 개인 Library에 보존(`NasdaqTrader_daily2026_20261228.txt`), 공개 GitHub에 직접 저장하지 않음. Copyright © 2021, The Nasdaq, Inc. All rights reserved. FRED 원문은 이번 시험에서만 임시로 입수·열고 삭제, [FRED 이용조건](https://fred.stlouisfed.org/legal/) 및 각 원천의 별도 데이터 권리 범위 유지. DB/서버/재배포용 값은 추가하지 않음.

## 구현 및 실제 시험
- Nasdaq 공식 TXT/FRED CSV의 개인 장치 직접 선택, 동일 판본 바이트 해시 확인, 다른 두 판본의 정확한 겹침 비교, 관련 없는 지수·미래일·중복·순서·형식·범위 검증; 선택 CSV의 원천 미대조 상태 명시. 원천 관측일, 원본 입수시각, 장치 읽기시각 별도. FRED DJIA/SOX/HY는 공통 CSV 입력·그래프 구현 및 각각의 출처/종류/단위 유지. 기존 기간 계산과 그래프 재사용, 일반 자동 수집·정식 현재가와 구별. 해제·로그아웃·탭 이탈 등 상태 정리.
- 실제 4개 CSV 바이트 및 Nasdaq TXT를 입력하여 실제 관측행/기간·SHA·일치 비교 및 합성 DOM 그래프 4/4 확인. 단위/오프라인 DOM 시험(잘못된 시리즈, 중복, 미래일, 결측, 원천 미대조, 해제·늦은 응답 포함) 신설/기존 우선검증 대장·직접 링크 시험 보완. 최종 전체 1.5단계 로컬 회귀 327/327 통과, 실패 0. Hansuk 브라우저·실제 로그인 세션·서버 검증 아님.
- 기존 VIX 오프라인 원자료 확인 1개와 합산하면 15개 장기 미연결 중 원자료 개인 장치 확인 5/15. 15/15의 보조 다점 기록·공개 반도체 발표표 11/11(보고 2 및 E/F 9) 기존 유지. 정식 온라인 장기 32/47, 정확한 트래커 계약 원표 0/11, 등록 59/59, 지표 값 연결 47/47, 검증칸 354(기존 근거 차단 41), 정식 수용 0/59 유지. 소스별 독립 증거 대장 B146 반영; 원천 확보와 실제 사용/수용 분리.
- 아직 독립적으로 조사할 후보는 정확한 NQ 연속선물 판형, CNN 주식 심리, Farside ETF 순유입 등 오프라인 원자료 미확인 10개 및 정확한 반도체 원표/수정 발표판. 동일 원천 그룹의 유효 경로만 새로 조사하고 이전 반복 조회·보도 증량은 피한다. 트래커 누적 데이터 실제 대조 및 수용은 Hansuk 검증 때. TEST/main/실발송/결제/권한/자격증명/DB 변경/정기수집 일정/2.5 개발 없음.
