# 3379차 위험 누적과 금융충격 비교 · 후보별 시험표 연결

2026-12-24 KST · [3364차 인계](residual-3364-institution-comparison-20261224.md) 후속

## 22-8 중장기 위험 누적과 악화 추세

[3365~3369차](https://github.com/whsmac/investlab-test-pages/commit/c3b0c895bc6ee2c115ea9bbc971b6835c0965e3d) 시장 종합현황에서 현재 기록과 이전 기록 2~30개를 시각순으로 대조한다. 16개 분야의 선언 점수가 최근까지 연속 상승한 기간, 총 변화, 경과일 기준 평균 변화, 동반 상승 분야별 횟수를 표시한다. 신규 관측일이 확인되지 않은 구간을 따로 센다. 입력 사이의 미관측 경로나 인과관계는 추정하지 않는다. 지수·산정 방법·출처·단위 불일치, 시각 중복, 사후 기록, 불완전한 중간 기록, 관측일 역행, 동일 버전 근거 충돌 시 전체 비교를 보류한다.

[3370~3374차](https://github.com/whsmac/investlab-test-pages/commit/e3177f3836dba0772aeb0a66abf076c683ef7c75) 과거 금융충격과 현재의 D-90·60·30·14·7·1 원지표 방향 비교에 지표별 비중복 집계를 추가했다. 두 관측일로 계산한 변화 구간은 양 끝을 포함한다. 한 비교점 안에서 과거와 현재 구간이 겹치면 제외한다. 비교점 사이에서도 구간이 겹치지 않도록 최대 개수를 남긴다. 동수이면 D-1에 가까운 시점을 우선한다. 방향 일치나 하락 결과는 선택에 쓰지 않는다. 기존 전체 방향 일치율과 독립적으로 보여주며 실제 표본 독립성은 미확인이다.

## 다음 핵심 시험 후보 준비

[3375~3377차](https://github.com/whsmac/investlab-test-pages/commit/a60e02762d7d6b891b3b9bef87c85293bc0ff332) 후보 커밋이 있는 클론에서 아래 명령으로 시험표 초안과 근거를 대조한다. 결과 옵션 생략 시에는 기존대로 미실행 CSV를 출력한다.

```sh
python -B scripts/phase2_candidate_draft.py "$CANDIDATE_SHA" --results results.json
```

입력은 실행별 sha, source(actions 또는 local), status(passed, failed, skipped), evidence(근거 참조), files(시험표 내 파일명 배열)를 담은 JSON 배열이다. 출력의 pendingRequests는 미확인 파일이 남은 요청, failedOrSkipped는 실패 또는 건너뜀 기록이 있는 파일이다. 같은 파일의 상반된 결과가 있으면 근거를 확인할 때까지 미확인으로 남긴다. 파일이 여러 요청에 걸치면 모든 요청에 표시하되 전체 파일 수는 한 번만 센다. 입력한 실행 기록을 대조하는 기능이며 근거 원문과 실행 성공을 자동 인증하지 않는다.

시험표 초안은 73건에 파일 98개를 연결했다. 새 후보를 지정하거나 기존 판정을 변경하지 않았다. 전체 파일이 연결돼도 자동 통과하지 않는다. 공식 핵심 시험은 2866차 7c0649f의 부분 확인 상태다.

## 검사

로컬 위험 평가 39건, 시장 사례 비교 32건, 요구사항·원장·통합 등 65건, TEST 기준 및 후보 대조 17건, 피드백 2건 통과.

- 3369차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51538729934) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51538729973)
- 3374차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51538981330) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51538981360)

3369차·3374차·3377차는 각각 화면 143건과 Pilot 114건 및 3건을 통과했다. 실패·건너뜀 0건.

- 3377차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51539220067) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51539220070)

## 3378차 시험표 대조

[3378차](https://github.com/whsmac/investlab-test-pages/commit/75fa1f7297c8b1c3b2075dc83af9781219839bbb) 3377차의 직접 실행 및 가져오기 75개와 로컬 20개에서 빠진 기관 발표 사건·원본 목록·파동 화면을 연결했다. 기존 원본 목록 검사의 임시 HTML과 제한된 의존 파일 목록을 실제 기관 전망 화면의 로컬 경로로 교체했다. 외부 요청은 차단하고 합성 자료만 사용한다. 파동 검사는 국면의 첫 번째 펼침 항목을 명시했다.

- [파동](https://github.com/whsmac/investlab-test-pages/actions/runs/51540473565) 77건 및 1280·390px 화면 통과
- [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51540473617) 114건 및 3건 통과
- 로컬은 같은 Git 트리 2255e1b8c0aef274ef4c994efdbd7bb03f2e6a8c의 깨끗한 분리 작업본에서 실행했다. node --test로 18개 파일 117건 통과, 실패와 건너뜀 0건. Python unittest로 test_phase2_official_extract.py 3건과 test_phase2_original_preflight.py 2건 통과. 모두 합성 입력이다.
- [격리 화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51540473570/job/159287907343) 145건 통과. 원본 목록과 발표 사건은 각각 112번·113번에서 확인했다.

[3378차 예비 시험표](core-rehearsal-75fa1f7.csv) · [결과 및 실행 근거](core-rehearsal-75fa1f7.json)

요청 73건에 연결된 중복 제외 98개 파일은 격리 화면 작업 직접 실행 68개와 정적 가져오기 9개, 파동 화면 1개, 로컬 보완 20개로 대조했다. 동일 SHA의 파일 실행 근거가 모두 연결됐다. 시험 파일 수와 수정요청 완료 수를 구분한다. 이 표는 준비 상태 점검용이며 실사용 후보 확정 시 해당 버전으로 다시 연결한다. 이전 실행 결과를 이월하지 않는다.

## 판정과 인계

22-8은 실제 위험 누적·분야 간 연관·금융충격 사례 실증이 남아 P3 유지. 587개 보존. P0 357 · P3 74 · P4 76 · P5 80. 잠정 핵심 56/73 · 운영수용 0. 핵심 시험 부분 확인, 실데이터 읽기 전용 검증 미완료로 실사용 테스트 및 TEST 검토 기준 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md) 유지. 수집 중 항목을 포함해 기간·필드별 기존 경로를 우선한다. 합성 입력을 사용했으며 1단계 자료 재수집·추가 검증, 신규 수집, DB 변경 없음. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 기존 보류 유지.
