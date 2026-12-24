# 3180차 연구가설 계획 전환과 평가 이력 복원

2026-12-24 KST · [3164차 인계](residual-3164-samples-directions-20261224.md) 후속

## 19 연구가설과 검증 결과 축적

[3165~3168차](https://github.com/whsmac/investlab-test-pages/commit/b98f3445d060a403b6ca2d89f2937aa3169d26ff) 지식센터의 합성 연구 화면에서 보존된 평가 대상과 작성 중인 조건을 구분한다. 선택한 계획을 작성란에 복사해 새 조건을 만들 수 있다. 계획을 바꾸거나 새로 등록하면 이전 사례 파일과 동의를 지운다. 파일 읽기 중 조건을 변경하면 결과를 추가하지 않는다.

[3169~3171차](https://github.com/whsmac/investlab-test-pages/commit/82d27de050144fc24277b5dbb5dc213ef8a5afe8) 같은 계획의 연속 평가를 목표일로 대조한다. 같은 지수·발행 방식·사례 식별자에서 버전이 바뀌면 버전 변경으로, 같은 목표일의 다른 사례는 교체로 표시한다. 추가·제외·동일 사례도 구분한다. 사례 구성이 달라진 두 평가의 충족률 차이로 모델 개선을 판정하지 않는다.

## 23-84 미검증 연구 결과의 자동 반영 방지

[3172~3176차](https://github.com/whsmac/investlab-test-pages/commit/5136a5024b2c75b7d37d741ba6203061df47454b) 합성 자료로 한정해 선택 연구의 원문 대조 정보와 사후 계획, 평가 시각, 입력 사례를 개인 JSON 파일로 저장한다. 저장·읽기는 별도 확인을 거친다. 원본 연구를 먼저 열고 그 연구의 계획이 비어 있는 상태에서 8MB 이하 파일을 복원한다. 이 파일만으로 원본 연구를 새로 만들지 않는다. 판정·승인 필드는 허용하지 않는다. 원래 평가 시점으로 모두 재계산한 뒤 한꺼번에 반영한다. 마지막 평가가 잘못돼도 앞부분만 남기지 않는다.

[3177~3179차](https://github.com/whsmac/investlab-test-pages/commit/bbc97ac281a3f6eb512cf4cb4f65ab9421bcee1b) 같은 연구의 다른 계획에도 동일 사례 버전의 내용 일치 조건을 적용한다. 충돌하면 기존 이력을 유지한다. 수정 사례는 별도 버전으로 구분한다. 원본의 진위와 실제 발행 여부는 미확인이다. 복원은 독립 검증·권한 부여·모델 적용을 수행하지 않는다.

## 검사와 인계

- 3168차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51505562593), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51505562591), [Pilot 단위 114건과 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51505562575) 통과.
- 3171차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51505718366), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51505718346) 통과. 3176차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51506002155), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51506002102), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51506002148) 통과.
- 3179차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51506160184), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51506160173), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51506160166) 통과. 네 화면 너비에서 승인 필드 거부, 읽기 중 동의 철회 후 재확인 시 이전 작업 무효화, 계획 2건·평가 3회 복원을 확인했다.
- 최종 로컬 가설·관련 화면 계약 34건, 원장·요구사항 67건, 피드백 2건, 시험 검토 12건 통과. 중복은 합산하지 않는다. 다음 후보 초안의 19·23-84에 관련 시험을 연결했다. 기존 파일을 요청별로 추가 연결해 전체 73개 요청, 고유 파일 89개는 동일하다. 후보 통과로 산입하지 않았다.

19는 실제 반복 행동과 형성·이탈 원인에 대한 실증이 남아 P3 유지. 23-84는 실제 승인·버전·철회 권한 처리 미확인으로 P4 유지. 요구사항 587건 보존. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73, 운영수용 0. 2866차 후보 부분 확인과 실자료 읽기 전용 검증 미완료로 실사용 준비 및 TEST 검토 모두 미충족.

[재사용 원칙](../DEVELOPMENT_HANDOFF.md)을 유지했다. 외부 자료 수집, 1단계 재수집·재검증, 운영 데이터 변경 없음. TEST 배포·main 병합·실제 발송·모델 적용·23-183·184·217 등 기존 보류 유지.

다음은 19의 유사패턴 형성·이탈 근거와 지식센터 가설을 연결할 때 목표일과 연구 기준일을 구분하는지 확인하고, 23-84의 운영 권한 관련 보류는 유지한다.
