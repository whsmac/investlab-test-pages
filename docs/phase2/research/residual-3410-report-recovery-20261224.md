# 3410차 예측성과 보고서 재조회와 평가 대기 구분

2026-12-24 KST · [3392차 인계](residual-3392-research-history-20261224.md) 후속

## 15번 분석결과 자동 관리

[3393~3397차](https://github.com/whsmac/investlab-test-pages/commit/6a4fffd6daf0b5b8618913fd02b82204700bf182) 예측성과 화면에서 과거 성능, 고정 V4 연구, 새 시장자료 검증 집계 중 실패한 보고서에 재조회 버튼을 표시한다. 과거 성능표가 있어야 V4의 기준일과 실행 번호를 대조할 수 있다. V4가 맞지 않으면 해당 자료만 보류하고 비교군과 지수 선택을 유지한다. 중복 클릭을 막고 응답 본문이 멈춘 경우에도 제한 시간을 적용한다. 크기 초과·잘못된 UTF-8·잘못된 JSON은 자동 재시도하지 않는다. 502·503·504 일시 오류만 같은 주소에서 한 번 재시도한다. 서버가 대기 시간을 지정하면 자동 재시도를 생략하고 그 시간까지 재조회를 제한한다.

[3398~3400차](https://github.com/whsmac/investlab-test-pages/commit/e0e67d3a3b6e543926ba1070ea98944bfe733ba1) 시장 환경 화면에서도 같은 보고서 조회 처리를 사용한다. 실패 시 빈 표와 비활성 선택 상태로 전환하며, 복구 후 자료 범위와 다섯 종목의 성능표를 다시 표시한다. 나스닥100과 S&P500은 명칭을 앞에 표시한다.

[3401~3405차](https://github.com/whsmac/investlab-test-pages/commit/1e3f6f9f0fab3f24cd3a69699c6c39d687a57419) 지수 성능·예측 이력·운영 상태의 게시 요약에서 최근 기록일, 전체 기록 수, 관측 기간별 평가 완료 건수를 대조한다. 최근 일부만 담은 이력의 최초일과 완료 건수를 전체 기록과 비교하지 않는다. 두 지수의 평가 종료일 불일치를 구분한다. 시세 기준일과 연구 기록일은 각각 유지한다. 한 보고서를 다시 조회해도 다른 이력의 선택 날짜를 유지한다.

[3406~3409차](https://github.com/whsmac/investlab-test-pages/commit/1659a3c2dbb95296ebfdd9188d67b51a1c412c13) 5·10·20 관측일별 전체 미완료에서 도래 후 미평가를 빼 기한 전 대기 건수를 표시한다. 게시 자료에 거래일 근거가 없거나 완료·도래·미평가 합계가 맞지 않으면 분류를 보류한다. 기한 전 대기는 누락이나 처리 실패로 집계하지 않는다.

## 검사

로컬 고정 보고서·모델·지수·메뉴·그래프 검사 44건, TEST 기준 17건, 요구사항·원장·통합 등 65건 통과.
GitHub 격리 화면은 3397차 146건, 3400·3405·3409차 각각 148건 통과. 네 버전 모두 Pilot 단위 114건과 화면 3건 통과. 실패·건너뜀 0건.

- 3397차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51544438321) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51544438257)
- 3400차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51544586337) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51544586283)
- 3405차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51544903406) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51544903429)
- 3409차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51545140923) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51545140800)

## 판정과 인계

15번은 서버 정기 분석·결과 저장·오류 이력·실자료 자동 성과 검증이 남아 P4 유지. 다음 핵심 시험표 초안은 73건에 중복 제외 102개 파일이며 3378차 예비 검사 결과를 이월하지 않는다. 공식 핵심 시험은 2866차 후보 부분 확인, 실데이터 읽기 전용 검증은 미완료다. 실사용 테스트 및 TEST 검토 기준 미충족.

587개 보존. P0 357 · P3 74 · P4 76 · P5 80. 잠정 핵심 56/73 · 운영수용 0. [1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md)에 따라 수집 중인 자료까지 기존 경로를 우선한다. 재조회 대상은 2단계 생성 보고서 6개로 제한한다. 1단계 자료 재수집·추가 검증, 신규 수집, DB 변경 없음. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 기존 보류 유지.
