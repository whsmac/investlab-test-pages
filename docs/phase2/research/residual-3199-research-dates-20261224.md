# 3199차 유사패턴 기준일과 가설·기관 전망 검토 이력

2026-12-24 KST · [3180차 인계](residual-3180-hypothesis-history-20261224.md) 후속

## 19와 23-84 · 날짜와 예측 수정본 대조

[3181~3184차](https://github.com/whsmac/investlab-test-pages/commit/4c0b4bc6c80b93a3a2854213e11e5a0c2186a0c2) 유사패턴 요약을 내보내거나 지식센터에서 읽을 때 비교 구간 종료일이 연구 기준일임을 표시한다. 과거 사례의 후속 관측 종료일은 그 사례에만 속한다. 현재 구간의 미래 목표일은 추정하지 않는다. 예측성과 사례는 예측 기준일과 목표일을 따로 표시한다. 날짜를 편집하면 이전 미리보기와 동의를 초기화하고 일반·정책 연구용 내보내기 모두에서 분석 조건을 대조한다.

[3185~3189차](https://github.com/whsmac/investlab-test-pages/commit/316e0f0b6b53f9c8ac4680f8cdaea136b9d6a0bb) 가설 계획의 시작과 끝은 예측 목표일 범위다. 평가마다 발행과 기록이 일치한 사례, 지연 기록, 사후 모의를 분리했다. 목표일별로 입력 마감과 목표 관측값 가용 시각을 계획 보존 시각과 비교한다. 실제 최초 가용성이나 사전 검증을 인정하지 않는다.

같은 연구·지수·발행 방식·예측 계열에서 수정 버전이 다른 모델 ID나 기준일·기준 종가·목표일을 사용하는 경우 새 평가와 이력 복원을 거부한다. 목표 관측값 수정은 버전을 구분해 보존할 수 있다. 동일 버전 충돌 방지는 유지한다. 19의 실제 형성 및 이탈 원인과 23-84의 운영 승인·권한·철회는 확인되지 않았다.

## 25-13 · 기여도 비교

[3190~3193차](https://github.com/whsmac/investlab-test-pages/commit/2035590315df04ab4b3d2bfd2d9694416e2807d5) 같은 합성 가설의 연속 검토를 목표일로 연결한다. 계획 자체의 추가·삭제와 기존 계획 표본의 편입·제외를 구분한다. 변경 전후의 제외 사유와 달라진 입력 항목을 표시한다. 계획·모델·연구 묶음 변경은 공통 항목으로 표시한다. 성과를 합산하지 않고 실제 모델과 경보에 반영하지 않는다.

## 21-14와 22-11 · 기관 및 자체 예측 비교

[3194~3198차](https://github.com/whsmac/investlab-test-pages/commit/759c749f2d63f41822ca54123a404922d5138b91) 기관 대조, 제외 사유, 기관 누적 표본, 전망 수정, 입력 마감 전후 발표 변경, 발표와 기록 시각, 자체 예측 공통 표본, 지수 기여도 목록을 20건씩 끝까지 조회한다. 각 목록에 맞춰 기관명·목표일·발행일로 표시 범위를 좁힌다. 검색으로 원래 집계와 평가 대상을 변경하지 않는다. 실제 발표본과 자체 전망을 이용한 성과·신뢰도 검증은 보류한다.

## 검사와 인계

- 3184차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51508906263), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51508906348), [Pilot 단위 114건 및 브라우저 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51508906298) 통과.
- 3189차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51509100407), [파동 77건](https://github.com/whsmac/investlab-test-pages/actions/runs/51509100687), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51509100346) 통과.
- 3193차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51509298782), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51509298795) 통과. 사례 누락 사유 및 이력 복원 후 같은 표본 변경 표시를 확인했다.
- 3198차 [화면 143건](https://github.com/whsmac/investlab-test-pages/actions/runs/51509623408), [Pilot 114건 및 3건](https://github.com/whsmac/investlab-test-pages/actions/runs/51509623463) 통과. 390px에서 합성 기관 102개·모델 2개의 포함 및 제외 각 102건 중 마지막 두 건 조회와 대소문자 무관 기관 검색, 검색 해제와 집계 유지를 확인했다.
- 로컬 패턴·사례 89건, 가설 36건, 후속 기여도 19건, 기관·예측성과 50건, 원장·요구사항 67건, 피드백 2건 및 시험 검토 12건 통과. 중복 범위는 합산하지 않는다.

요구사항 587건 보존. 19·25-13·21-14·22-11은 P3, 23-84는 P4 유지. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73 · 운영수용 0. 핵심 시험 2866차 후보 부분 확인 및 실자료 읽기 전용 검증 미완료. 실사용 준비 및 TEST 검토 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md) 유지. 외부 자료 수집, 1단계 재수집·재검증, 운영 데이터 변경 없음. TEST 배포·main 병합·실제 발송·모델 적용·23-183·184·217 등 기존 보류 유지.

다음은 19-18의 연구성과 지속 검토에서 유사사례 부족과 예측력 부족이 구분되는지 확인하고 19의 지식센터 재조회 연결과 함께 처리한다.
