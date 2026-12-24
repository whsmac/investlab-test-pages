# 3296차 이벤트 후속 연구의 표본과 낙폭 경로

2026-12-24 KST · [3277차 인계](residual-3277-derivative-pairs-20261224.md) 후속

## 11 이벤트 연구 · 23-177 및 23-45

[3278~3282차](https://github.com/whsmac/investlab-test-pages/commit/80bc3114e0541ed122a8746d67c5ddced4ce5dd5) 목록 전체 후속 관측 현황에 거래일 목록을 연결하면 1·3·5·10·20·60번째 관측에 대해 각 기간의 일치 사건과 여섯 기간 모두 일치한 사건을 자동으로 구분한다. 각 표본의 수익률 중앙값, 최대 낙폭 중앙값, 상승·보합·하락 건수에서 원래 사건 목록으로 이동한다. 기간별 결과가 있어도 장기 관측이 끝나지 않은 최근 사건은 공통 표본에서 빠질 수 있다. 거래일 파일이 바뀌거나 동의를 해제하면 이전 결과를 지운다.

[3283~3286차](https://github.com/whsmac/investlab-test-pages/commit/17712c61356c284f34e509eeef576b7c6216d44e) 이전 기준일을 제외하고 대조 기준일을 포함하는 구간에서 목표일이 도래한 일치 결과를 모은다. 사건일이 이전 기준일과 같으면 기존 사건이다. 한 사건이 여러 기간에서 끝나도 전체 사건 수에는 한 번만 들어간다. 같은 날의 별개 신호는 유지한다. 현재 파일을 사용하므로 해당 시점의 실제 발표나 이전 조회 기록을 증명하지 않는다.

[3287~3291차](https://github.com/whsmac/investlab-test-pages/commit/14c20192e1b3c06a87a8d2df182b092411dcfab9) 23-45의 비중복 선택 함수를 공용으로 분리했다. 공통 표본에서 60번째 관측이 먼저 끝나는 사건 순으로 고르고 동률이면 기존 목록 순서를 따른다. 수익률 기준은 직전 종료일에 시작해도 되고 종가 기준은 직전 종료일을 공유할 수 없다. 선택된 사건은 짧은 기간에도 그대로 사용한다. 공통 사건 상세에서 제외 원인과 선택 구간을 대조할 수 있다. 관측 구간 분리는 원인의 독립성을 보장하지 않는다.

[3292~3295차](https://github.com/whsmac/investlab-test-pages/commit/8971017683d9ad1c5103a57ce5ea889a8c93a14d) 거래일 대조가 일치한 사건에서 기준일과 목표일 종가, 최대 낙폭의 고점과 저점, 해당 고점 이상으로 처음 회복한 날짜와 저점 이후 관측 횟수를 표시한다. 최대 낙폭이 같으면 첫 구간을 사용한다. 목표일 이후 종가를 배제하고 중간 공백 또는 결과 불일치가 있으면 경로를 표시하지 않는다.

## 검사

네 배치 모두 화면 143건, Pilot 114건과 3건 통과. 이동평균 구조 검사는 아래 순서대로 159·161·162·164건 통과. 실패와 건너뜀은 모두 0건이다.

- 3282차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51525730623) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51525730633) · [이동평균 구조](https://github.com/whsmac/investlab-test-pages/actions/runs/51525730629)
- 3286차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51525895968) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51525895841) · [이동평균 구조](https://github.com/whsmac/investlab-test-pages/actions/runs/51525895967)
- 3291차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51526084518) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51526084567) · [이동평균 구조](https://github.com/whsmac/investlab-test-pages/actions/runs/51526084524)
- 3295차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51526294071) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51526294233) · [이동평균 구조](https://github.com/whsmac/investlab-test-pages/actions/runs/51526294083)

로컬 사건 탐색·연구노트·중복 집계 140건, 복합 사건 11건, 원장·요구사항 등 67건, 피드백 2건, TEST 기준 13건 통과. 73개 핵심 시험표 초안의 두 항목에 기존 화면 및 단위 시험 파일이 연결된다. 공식 후보 재고정은 보류했다.

## 판정과 인계

23-177은 공식 거래일과 실제 자동 실행 근거가 없어 P4 유지. 23-45는 독립 사건 여부의 실증이 없어 P3 유지. 요구사항 587개 보존. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73 · 운영수용 0. 핵심 시험은 2866차 후보 부분 확인이며 실데이터 읽기 전용 검증 미완료. 실사용 테스트와 TEST 검토 조건 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md)을 유지한다. 수집 중인 항목·기간·필드까지 기존 경로를 우선 사용한다. 이번 작업은 합성 입력과 기존 코드에 한정했다. 1단계 재수집·추가 검증, 신규 자료 수집, DB 변경 없음. TEST 배포·main 병합·외부 발송·모델 적용·OP-01~57·23-183·184·217 등 기존 보류 유지.
