# 943–945차 미국 지표 출처와 TFF 증감 검증
2026-12-21 KST, 942차 55657e6 기준. Hansuk 919차 승인, 기존 이용조건 및 보고 경량화 유지.

## 943 수집 경계
기존 활성 작업 H.6 월간 및 CFTC ES/NQ 공표 확인을 조회했다. 중복 등록·수정·즉시 재수집 없음. H.6 최신 발표는 직전 검증본과 동일. VIX는 개인 비상업 오프라인만 유지. ICE HY OAS 복제, FINRA 웹 일괄 수집 및 저장은 별도 권리 근거 미확보로 보류한다. 외부 DB 쓰기·13F 없음.
- https://www.federalreserve.gov/releases/h6/
- https://www.cboe.com/terms
- https://fred.stlouisfed.org/series/bamlh0a0hym2
- https://www.finra.org/terms-of-use

## 944 CFTC
2026-12-16 주 2회 전환 공지와 2027년 말까지 잠정 달력의 휴일 예외를 확인했다. 월요일/수요일 포지션, 수요일/금요일 동부 15시 30분 예정. 당국 공표일 변경 시 달력 재검토. 임의 차기 일정 생성 금지. 예정시각은 실제 공개 또는 최초 가용 증거에서 제외한다.
- https://www.cftc.gov/PressRoom/PressReleases/9336-26
- https://www.cftc.gov/MarketReports/CommitmentsofTraders/ReleaseSchedule/index.htm
- https://www.cftc.gov/dea/futures/financial_lf.htm
- https://www.cftc.gov/sites/default/files/files/dea/cotarchives/2026/futures/financial_lf121426.htm

기존 12월 14일·16일 TFF Futures Only 두 문서의 DB 전체 JSON·revision 대조 2/2, 정규화 행 해시 검증. ES 13874A, NQ 209742 미결제약정·자산운용사 롱/숏/스프레딩의 부호 있는 차분과 16일 보고서 전회 대비 증감 8/8 일치. 개별 계약·날짜 혼합과 아카이브 날짜 불일치 차단. 현물 매수도·헤지 의도·시점별 예측력은 미확정. 증감 검증 함수는 독립 실행용이며 기존 자동화에 직접 연결되지 않았다.

## 945 화면 및 인계
기존 과거 인벤토리의 일괄 미승인 문구를 현재 범위로 교체. 한국 시간 공표 예정, 달력 범위 밖 수동 공식 링크 제공. 출처 상태는 기록일 기준이며 실시간 작업 상태가 아니다. node --test tests/phase2-{tff-review,private-source-snapshot,m2-archive,extract-reconciliation}.test.mjs 32/32 통과. 실제 모듈과 DOM 대역으로 40개 항목·최근 기간·초기화·M2 및 출처 표시 확인. 실제 브라우저 미검증. Muse는 모의 일정·휴일·해시·증감 경계 테스트 가능.
16-3 증거만 보완. 587 보존, 개발 완료 169, 운영수용 0, P2 0 P3 226 P4 112 P5 80 유지. 승인 외 실행 없음. 다음은 저장 전 검증 재사용과 미확인 가용시각 분리. 출처 허용 근거 없는 반복 시도 금지.
