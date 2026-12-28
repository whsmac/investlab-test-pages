# B114 · 더 최근 SOXX 실제 공시와 기존 종가 재사용 연결

B113 `de72fb5784447ec4cd2ed4e18847c2ab25805bb7` 이후 서버 비의존 작업. 날짜 2026-12-28 KST.

## SOXX 2026-09-30 공시판

B112의 2026-06-30 판본 원본 보존. 공식 [SEC directory](https://www.sec.gov/Archives/edgar/data/1100663/000207169126029080/)의 실제 링크를 통해 [접수 index](https://www.sec.gov/Archives/edgar/data/1100663/000207169126029080/0002071691-26-029080-index.html) 및 [접수 header](https://www.sec.gov/Archives/edgar/data/1100663/000207169126029080/0002071691-26-029080-index-headers.html) 확인, 2026-11-27 13:42:54 EST(18:42:54 UTC). 원문 [NPORT-P](https://www.sec.gov/Archives/edgar/data/1100663/000207169126029080/xslFormNPORT-P_X01/primary_doc.xml) 34행 완전 추출, 주식 31·기타3. 평가액/NAV 비중 대조 전체 오차 1e-8 %p 이내; 주식과 기타 포함 비중 합계가 100% 초과해도 조정하지 않는다. 해당일 기존 이후 최신 **확보된** 판본을 조회, 원표 원본 사실만 보존(일별 현재판 아님, 최초 공개 시각 불명). 같은 날짜의 다른 판본 충돌시 거부. ETF 4개 기본 표시 총 666 주식 보유 포지션/기타6 (서로 중복 가능한 포지션).
 
## 기존 1단계 종가 재사용

정확한 CUSIP와 Nasdaq/NYSE 상장 ticker 동시 표기 SEC NPORT equity 원문 10개 사실 대조. 증권별 검증 원문 URL은 `src/market/phase15-sec-price-reference.mjs` 보존. 10개 증권 모두 기존 MARKET_SECTORS 및 1단계 Yahoo 가격 스코프에 이미 포함. DIA 8/30, QQQ 8/101, 2026-09-30 SOXX 2/31 정확 ID 연결; SPY 연차보고서 개별 CUSIP 미기재라 명칭 기반 추정 금지. SPY 같은 관측일 별도 NPORT-P 공시의 NAV는 N-30D 보고서 NAV와 다르므로 두 판본을 섞지 않고 B113 연차보고서만 표시한다.

실제 가격 원본은 기존 loadPublishedMarketTrends 경로의 검증 완료 상태만 수용: 종가, 공통 실제 관측일/구간 비교일, stale/미확인·미래 날짜 제외, 공통 최신일이 기존 7일 경과 정책 넘으면 보류. 일부 색 비교는 별도 참고 자료이며 전체 종목 상승비율/ETF 수익률/과거 검증으로 승격하지 않음. 명칭 추정, 새로운 가격 fetch, DB 쓰기 없음. 현재 회사 Windows 서버/1단계 게시 JSON 접근 불가로 B114 가격 숫자 실제 표시 확인은 0; 기존 B110 및 B109 실데이터 로더 복원은 역사 기록. 새 source mapping은 실제 SEC facts, 기간 계산/렌더 검증은 합성 fixture로 구분.

## 검증 및 제한

- phase15 전체 240/240. 59×6=354칸, 정식0/59, B105 역사 부분 근거328/354 유지. 장기 그래프 B109 32/47, 15 장기 원표 이력 신규 0; VIX FRED 차트 실제 공개 링크는 확인되나 CBOE 저작권 고지 및 데이터 재현 조건 기존대로, 단일 보도 사실 외 새 DB 수집 없음. TrendForce 공개 보도 후보 추가 검토에서 전망과 실적 매출/ASP(계약가격 범위와 다른 값) 혼동 확인, 11 실제 범위 미연결 유지. 원본 트래커 저장 수치 추가 복제 없음.
- B110~114 실환경 실행은 나중에. TEST/배포/main/2.5/실발송/권한/자격증명/예약/결제 변경 없음.
