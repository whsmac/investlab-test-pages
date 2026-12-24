# 3137차 주요 이벤트 일정과 후속 연구, 과거 성능 조회 및 기관 이력

2026-12-24 KST · [3117차](residual-3117-core-review-20261224.md) 다음 묶음. 시작 커밋 [8547f9f](https://github.com/whsmac/investlab-test-pages/commit/8547f9fffbdfa6e691919700da4cd0ea07fd0704).

## 일정과 사건의 구분

- [3118~3122차](https://github.com/whsmac/investlab-test-pages/commit/cd0f19bfc9aa94c693426e845d2b21391a2510d2) 25-50 공통 알림의 예정 시장 이벤트에서 오늘 이후 조회와 지난 7일 또는 30일을 분리했다. 한국시간으로 오늘 중 예정 시각이 지난 항목은 기존 별도 영역에 둔다. 날짜만 있는 일정은 시각을 추정하지 않는다. 지난 날짜는 최신 유효 버전의 사전 기록, 동시·사후 기록, 시각 미상을 구분하며 실제 발표나 예정 후보에 더하지 않는다.
- 23-177의 거래일 목록 대조에서 종가 누락, 목록상 휴장일 종가, 기존 거래소 기록과의 충돌을 날짜·사유별로 모았다. 같은 사건이 다섯 기간에서 보류된 경우 사건 1건, 기간별 합계 5건이다. 날짜를 알 수 없는 보류는 기존 사유별 목록에 유지한다. 1·3·5·10·20·60일 중 기간 버튼을 누르면 해당 기록만 표시하며 대조가 보류된 기간의 수익률과 최대 낙폭은 숨긴다.
- [3127~3129차](https://github.com/whsmac/investlab-test-pages/commit/3af513ebceed52ff0727cc98d38e61e4f54a5e28) 예정 일정과 시장 후보를 순서대로 조회할 때 두 조회 시각 중 이른 시각을 기록 마감으로 쓴다. 그 시각 이후 변경된 일정 버전은 대조에서 제외한다. 시각 경과는 시장 후보 조회 기준이다. 최신 일정마다 일치·취소·시각 미상·미경과·동시 또는 사후 기록·날짜 불일치 중 하나를 부여한다. 한 일정이 두 지수에 걸리면 일정 1건, 일치 2쌍이다. 실제 발표, 인과관계 및 경보 발생은 확인하지 않았다.

## 과거 연구 성능과 기관 전망

- [3123~3126차](https://github.com/whsmac/investlab-test-pages/commit/ff3bbeeb0a1048ef6d23273fbec12498d9a940b8) 15의 고정 V4 성능표와 VIX·미국 10년물 자료 범위를 08 종합현황에서 12 예측성과·자료 관리로 옮겼다. 08의 과거 관측 링크가 두 표로 이동한다. 08에서 고정 성능 JSON 2종을 요청하지 않고 12에서 기존 비교용 모델 자료를 재사용한다. 범위 자료를 읽지 못해도 일반 비교 기능은 유지한다. 서버가 수행한 최근 분석 시각은 여전히 미확인이다.
- [3130~3133차](https://github.com/whsmac/investlab-test-pages/commit/929c904bb68f3b7fc9bc9bf998acc53665f18d6d) 27-29의 기관 발표 이력은 성과 탭에서도 이전·다음 이력으로 이동한다. 8개 성과 비교 영역에서 첫 20개 기관·시나리오 또는 첫 100개 상세 근거로 잘리던 목록을 20건 단위로 조회한다. 집계 대상은 전체 선택 범위다.
- [3134~3136차](https://github.com/whsmac/investlab-test-pages/commit/3ca20d1ddc7ad88f9b9f9a20f2e6f6199526fb53) 기관·외부 분석가의 원문 근거, 표본 대조, 발표 시차 등 기록별 목록도 같은 방식으로 표시한다. 표시 범위만 바꿨다. 검증되지 않은 원문을 확정하거나 모델에 적용하지 않는다.

## 검사 기록

- 3122차 [화면 142건](https://github.com/whsmac/investlab-test-pages/actions/runs/51495121227), [이동평균 156건](https://github.com/whsmac/investlab-test-pages/actions/runs/51495121376), [Pilot 114+3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51495121241) 통과. 로컬 일정·후속 연구·공통 알림 95건 통과.
- 3126차 [화면 142건](https://github.com/whsmac/investlab-test-pages/actions/runs/51495432563), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51495432547), [Pilot 114+3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51495432574) 통과. 320·390·1280px에서 표 이동과 요청 횟수를 확인했다. 390px에서는 범위 자료 응답 실패도 확인했다.
- 3129차 [화면 142건](https://github.com/whsmac/investlab-test-pages/actions/runs/51495627355), [Pilot 114+3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51495627313) 통과. 로컬 일정·사건·공통 알림 36건 통과. 겹치는 시험을 합산하지 않는다.
- [3133차 화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51496707366) 및 3136차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51496900296/job/159145861173), [시나리오 258건](https://github.com/whsmac/investlab-test-pages/actions/runs/51496900230), [Pilot 단위 114건·브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51496900251) 통과. 합성 기관 21개와 목표일 101개에서 마지막 페이지 이동·원문 목록 독립 이동·동의 해제 후 초기화를 확인했다. 3137차 원장·요구사항 67건 및 피드백·TEST 기준 11건 통과.

## 인계

네 항목 모두 P4를 유지한다. 15의 정기 서버 처리와 오류 복구, 23-177의 공식 거래일과 자동 실행, 25-50의 실제 발표 확인과 알림 발행, 27-29의 실제 기관 원문과 최초 발행 시각은 이번 구현과 별도다. 다음은 15의 최신 결과 제공 실패 시점과 20-5의 원래 검색 조건 유지 여부를 기존 기록에서 확인하고 독립적으로 처리할 수 있는 결손을 보완한다.

587개 요구사항 원문 보존. P0 357, P3 74, P4 76, P5 80. 핵심 잠정 56/73, 운영수용 0. 2866차 핵심 시험 부분 확인 유지. 실자료 검증 미완료로 실사용 준비 및 TEST 검토 모두 미충족이다. [인계 원칙](../DEVELOPMENT_HANDOFF.md)에 따라 기존 2단계 고정 연구 요약과 합성 자료만 사용했다. 외부 신규 수집, 1단계 재수집·재검증, 운영 데이터 변경은 없었다. 배포·main 병합·실제 발송·모델 적용·23-183·184·217과 기존 보류를 유지한다.
