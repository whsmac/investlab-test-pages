# 3462차 25-50 시장 이벤트 연구와 기관 발표 일정의 공통 알림 연결

2026-12-24 KST · [3458차](residual-3458-event-catalog-20261224.md) 후속. [3446차 판정 순서](residual-3446-decision-audit-20261224.md) 유지. 10 실기기, 23-84 실제 승인 경로, 27-29 원문과 최초 가용 시각, 23-45 사건 원인, 20-5 당시 발표본과 서버 추적의 신규 완료 근거는 확인하지 못했다. [현재 기능 배정](../current-briefing-responsibility-20261220.json)에 따라 11번과 14번에서 각각 별도 파일이 필요했던 공통 알림 연결을 먼저 처리했다.

## 사용 경로와 범위

- [3459차](https://github.com/whsmac/investlab-test-pages/commit/a2bf33cd55ec39de29cf3d06e10684f9e10cc90f) 11번 시장 주요 이벤트 연구에서 공개 자료와 지수·연구 종류를 선택한다. 공통 알림의 시장 이벤트 연구 후보에서 이용조건을 확인하고 **현재 11번 자료로 검토**를 누른다. 기존 내보내기와 같은 사건 기준일을 사용한다. JSON 재업로드나 시세 재요청 없이 7·30·90일을 변경할 수 있다. 이전 자료가 조회 기간에 미치지 못하면 안내한다. 기존 검토 마감일 제한을 유지하고 개인·수동 CSV는 연결하지 않는다.
- [3460차](https://github.com/whsmac/investlab-test-pages/commit/e5fbe3ae0b1c31f36099e89a75cec332d7a82bd2) 14번 기관 전망의 사전등록 발표 검토 결과에서 **이 사건의 일정만 공통 알림에서 검토**를 누른다. 해당 사건의 조회 기준시각까지 기록된 버전만 표시한다. 등록 당시와 발표 직전 버전은 구분한다. 사후 취소로 발표 직전 버전을 덮어쓰지 않는다. 다른 사건, 발표 수치, 기관 전망과 반응 자료를 넘기지 않는다. 별도 수동 일정이나 실시간 알림 목록에 합산하지 않는다.
- 두 연결은 현재 탭에서 동작한다. 기존 자료 변경과 동의 해제 시 이전 검토 결과를 지운다. 파일을 다시 요구하거나 서버로 전송하지 않는다.

## 검사와 인계

- 3459차 로컬 85건 및 GitHub [화면 149건](https://github.com/whsmac/investlab-test-pages/actions/runs/51570346760) · [파동 연구 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51570346768) · [Pilot 단위 114건과 화면 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51570346733) 통과. 합성 자료로 같은 탭의 공개 시세 요청 1회, 기간 변경, 개인 CSV 제외를 확인했다.
- 3460차 로컬 65건과 [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51570718121) 통과. [화면 149/150건](https://github.com/whsmac/investlab-test-pages/actions/runs/51570718164)에서 새 검사가 상태 표시를 빠뜨린 제목으로 요소를 찾다가 시간 초과됐다.
- [3461차](https://github.com/whsmac/investlab-test-pages/commit/e5c9120fd577ca1be3eea2439fa23f26d68a51e6) 두 버전의 제목 전체와 예정 상태, 최신순을 함께 대조하도록 검사를 수정했다. [화면 150/150건](https://github.com/whsmac/investlab-test-pages/actions/runs/51571726121) 및 [Pilot 단위 114건과 화면 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51571726166) 통과. 실패·건너뜀 0건.
- 원장·통합·수집 계획 75건, TEST 검토 기준 17건 통과. 개별 검사 묶음에는 중복이 있어 합산하지 않는다.

[3449차](residual-3449-market-events-data-20261224.md)의 실제 발표와 최초 가용 시각 확인이 남았다. 기존 업로드 검색에서도 두 시각을 대조할 사전등록 일정 원본을 식별하지 못했다. 사용자 선택으로 여는 검토 경로만 연결했고 자동 알림 발행은 미확인이다. 25-50은 P4 유지. 같은 화면 연결을 반복 점검하지 않고 실제 발표 이력과 자동 연결 근거가 추가될 때 재판정한다.

587개 유지. P0 357 · P3 74 · P4 76 · P5 80. 개발 완료 357/587, 잠정 핵심 56/73, 운영수용 0. 공식 핵심 시험 후보 7c0649f는 부분 확인, 실데이터 읽기 전용 검증 미완료. 실사용 테스트와 TEST 검토 모두 미충족이다. 1단계 자료 재수집·추가 검증, 외부 신규 수집, DB·권한 변경 없음. 23-183·184·217과 기존 보류 유지. 배포·main 병합·실제 이메일·모델 적용·OP-01~57 미실행.
