# 3277차 파생 수급 비교와 투자주체별 관측 근거

2026-12-24 KST · [3255차 인계](residual-3255-warning-risk-20261224.md) 후속

## 12 예측성과·자료 · 16 및 16-9

[3256~3260차](https://github.com/whsmac/investlab-test-pages/commit/7382f4ab93967078fcf8bfe2911677bb19e69bff) 기존 A~D를 유지하고 연구용 비교 쌍을 A와 E, D와 F로 정했다. 같은 기준일과 목표일의 절대 수익률 오차를 %p 단위로 비교한다. 감소폭은 앞 모델의 절대오차에서 뒤 모델의 절대오차를 뺀 값이다. 모델 버전이나 설정이 섞이면 해당 쌍의 평균을 보류한다. E와 F의 파생 수급 비중 40%와 25%는 초기 연구 설정이다. 다른 항목의 비중도 바뀌며 입력 파일의 모델 이름만으로 실제 가중치와 사용 자료를 확인할 수 없다. 두 모델의 성과 차이를 파생 수급의 독립 기여도로 해석하지 않는다.

[3261~3265차](https://github.com/whsmac/investlab-test-pages/commit/d4269d8f0bcc85412cb55529b1ae063b0bc507a1) 선택 모델 대조와 별도로 A~F 여섯 모델이 모두 있는 공통 표본을 달력일 수별로 확인한다. 같은 길이 안에서 먼저 시작한 기간을 선점하고 누락·중복·지연·미확정 사유를 보존한다. 길이가 다른 표본은 합산하지 않는다. 발행·기록 시각이 같은 경우만 볼 때도 제외된 기간을 다른 기간으로 교체하지 않는다. 과거 모의 자료는 별도다.

[3270~3272차](https://github.com/whsmac/investlab-test-pages/commit/f4ec9ca4c6382f43afd01f327cd0881abced7391) 선택 첫 모델 대비 기준 종가·발행 시각·입력 마감 차이와 당일 지연 기록 모델을 표시한다. 비교 기준을 정답으로 간주하지 않는다.

## 09 과거 유사패턴 · 16 및 16-3

[3266~3269차](https://github.com/whsmac/investlab-test-pages/commit/3808a389f4b19613be9f8812007f6c191404ee04) 자산운용사 선물 ES·NQ의 출처별 가용 관측일을 모아 인접 두 날짜의 순포지션 변화를 대조한다. 어느 한쪽이 빠지면 해당 구간의 두 종목 비교를 보류한다. 양쪽 모두 없는 날짜는 식별할 수 없다. 네 관측의 가용 시각 중 가장 늦은 값을 표시한다.

[3273~3276차](https://github.com/whsmac/investlab-test-pages/commit/2b05add31541f9edec2b3e07fea9dd6aab5cd7c4) 같은 출처·종목·보고 범위 안에서 딜러, 자산운용사, 레버리지 펀드, 기타 보고 대상, 비보고 대상의 인접 관측을 대조한다. 롱과 숏이 두 날짜 모두 확인되는 주체가 둘 이상일 때만 주체 간 비교 시각을 표시한다. 선물만 담은 자료와 옵션 합산 자료를 분리한다. 헤지 목적이나 현물 매매 방향은 추론하지 않는다.

두 화면 모두 동의한 로컬 입력을 사용한다. 가용 시각은 입력의 선언에 한정된다. [기존 CFTC 기록](../private-release-tff-20261224.json)의 발표 및 최초 가용 시각은 미확인이다. 공표 예정일이나 저장일로 대체하지 않았다.

## 검사

아래 다섯 커밋에서 각각 격리 화면 143건, Pilot 114건과 3건 모두 통과했다. 배포는 실행하지 않았다.

- 3260차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51522453260) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51522453216)
- 3265차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51522741100) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51522741102)
- 3269차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51523152444) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51523152460)
- 3272차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51523329428) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51523329471)
- 3276차 [화면](https://github.com/whsmac/investlab-test-pages/actions/runs/51523761604) · [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51523761584)

로컬 예측·파생 112건, 원장·요구사항 등 67건, 피드백 2건과 TEST 기준 13건 통과. 핵심 시험표 생성 시 16에 두 화면과 관련 분석 검사를 연결했다. 73개 항목의 시험표 초안 생성은 확인했으며 후보 재고정 및 통과 판정은 보류한다.

## 인계

요구사항 587개 보존. 16·16-3·16-9는 P3 유지. P0 357 · P3 74 · P4 76 · P5 80. 핵심 잠정 56/73 · 운영수용 0. 2866차 후보 핵심 시험 부분 확인, 실데이터 읽기 전용 검증 미완료. 실사용 테스트 준비 및 TEST 검토 조건 미충족.

[1단계 재사용 원칙](../DEVELOPMENT_HANDOFF.md)을 계속 적용한다. 수집 중인 범위까지 항목·기간·필드와 기존 경로를 우선 확인하고 실제 부족분만 구분한다. 이번 작업에서 1단계 재수집·추가 검증, 신규 자료 수집, DB 변경 없음. TEST 배포·main 병합·실제 이메일·모델 적용·OP-01~57·23-183·184·217 등 기존 보류 유지.
