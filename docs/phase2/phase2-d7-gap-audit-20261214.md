# D7 전체 요구사항 중간점검 — 2026-12-14

## 기준 및 범위

- 개발 기준 커밋: `317f9b09397a2ed4fc08e855a53e6eb9e4a16dc2`; 원문 및 OP 보존 기준: `e9a64837146ea4385b7c68bc13b6221446610b2e`.
- 전체 관리표 587행(상위/세부 포함), 단계 배정표 587행, OP 별도 57행을 직접 읽어 비교. 두 Git tree 전체를 조회하여 참조 파일 존재 여부를 확인. 파일 존재는 동작/원문 내용의 일치 또는 실증 검증을 의미하지 않음.
- 직전 지식센터 연결 커밋 CI 3종 completed/success: UI [49249894936](https://github.com/whsmac/investlab-test-pages/actions/runs/49249894936), wave [49249894978](https://github.com/whsmac/investlab-test-pages/actions/runs/49249894978), Pilot [49249894953](https://github.com/whsmac/investlab-test-pages/actions/runs/49249894953).
- 관리표와 배정표의 번호 집합 일치, 중복 0, 요구사항 공란 0, 검증 기준 공란 0. 기존 23-107 대체 상태 유지. 최종 완료 승인 행 0. 기존 원문 내용/요구사항/배정표를 이번 점검에서 변경하지 않음.
- 구현 위치로 명시된 파일 38개 모두 개발 트리에 존재. 근거 열의 docs/phase2 참조 55개 중 개발에 존재 5개, 보존 커밋에만 존재 50개, 양쪽 모두 없음 0개. 50개는 보존 링크를 통해 접근. OP-01~57 직접 확인, 착수 보류.
- 41 부분 구현, 545 미확인, 1 대체. 586 미완료, 1 대체. **관리표 기록의 진척이지 실제 코드 개발률이 아님**. 기존 기능이 있는지 여부는 개별 원문/소스/동작 검증이 필요.

## 주관 단계별 현황

| 단계 | 전체 | 부분 구현 | 미확인 | 대체 |
|---|---:|---:|---:|---:|
| D1 | 11 | 0 | 11 | 0 |
| D2 | 82 | 0 | 82 | 0 |
| D3 | 50 | 0 | 50 | 0 |
| D4 | 227 | 3 | 223 | 1 |
| D5 | 55 | 6 | 49 | 0 |
| D6 | 62 | 12 | 50 | 0 |
| D7 | 36 | 19 | 17 | 0 |
| D8 | 10 | 0 | 10 | 0 |
| D9 | 54 | 1 | 53 | 0 |

## D7 미확인 17행 (상위 24 포함)

| 요구번호 | 다음 검증 대상 |
|---|---|
| 24 | 예측성과·자료 관리 — 24-1~31 전체 확정 |
| 24-1 | 모델별 직관적인 한글 명칭 사용 |
| 24-2 | 모델별 분석방법·활용지표·가중치 설명 제공 |
| 24-11 | 기존 확정 공통 적용 수정의견 전부 반영 |
| 24-13 | 모바일 환경에서 핵심 그래프와 주요 판단결과 우선 표시 |
| 24-15 | 모든 화면의 수정안 작성 및 실제 개발 검증 시 공통 요구사항 준수 여부 점검 |
| 24-18 | 시장 주요 이벤트 연구 모듈 및 16개 위험분야와 연계 |
| 24-24 | 이벤트와 시장 변동 간 인과관계 검증 및 연구결과 축적 |
| 24-26 | 기존 17번 공통 정보등록 및 AI 활용 기능 적용 |
| 24-27 | 사용자 의견·추가 정보·질문·연구가설 자유형 등록 |
| 24-28 | 현재 조회 중인 예측기간·모델·그래프 날짜·시장 이벤트 자동 연결 |
| 24-30 | 사용자 제공 정보의 예측 기여도 검증 및 활용 |
| 24-31 | PC·모바일 공통 입력 인터페이스 및 컴포넌트 재사용 |
| 23-226 | 금리 인상 후 위험·회복 신호의 실증 검증과 반영 통제 |
| 23-235 | 사전경보 시점의 투자판단 효용·반대 사례 검증 |
| 23-236 | 연구 가설·출처·알림 이력 및 통합 인수 |
| 23-240 | 외부 전망 변화·실제 결과 추적 및 경보 연계 |

- 24-1/2: 기존 모델 6개 원문/실제 코드 정의와 당시 모델 버전별 방법·가중치 일치 확인. 임의 모델명/가중치 발명 금지.
- 24-11/13/15/26~28/31: 공통 UI·입력·선택 맥락·AI 연계. D2/D8/D9 공통 적용과 함께 검증. 24-18/24/30: 16개 위험분야·원인과 상관 구분·가설 기여도, D4/D7 실제 자료와 연결.
- 23-226/235/236/240: 순차/분리표본, 금리 인상·반등 실패·외부 전망 추적, 거래일·기회비용·경보 이력 등 실제 자료 검증 미완료. 기존 모델 변경 금지.
- 19개 부분 구현도 운영 완료가 아님. 실제 발행/최초 가용 시점, 공식 거래일, 원본 대조·실측/재학습, 서버 영구 저장, 공통 그래프·성과 필터, 지식센터 자동연계 및 실제 모델 기여도 검증은 별도 인수 필요.

## 단계 번호 정합성 및 후속 실행 순서

기존 승인 종합계획과 587행 배정표에서 **D8은 08 시장 종합현황, D9는 13 공동 투자 지식센터 및 공통 알림/보고서**이다. 최근 대화 인계표에는 D8 지식센터, D9 알림/보고서로 요약되어 시장 종합현황이 명시되지 않았다. 기능 삭제나 승인 변경으로 해석하지 않는다. 다음은 기존 계획과 대화 연속성을 함께 유지할 작업순서 제안:
1. D9의 공동 지식센터 선행 기반(자료 계약·공유/개인 분리·권한·버전·검색·원문)부터 착수하되 기존 D8/D9 주관 배정은 보존.
2. D8 시장 종합현황 10행: 03~08,11~13,23-234; 실제 지수/고점/기간, 위험수준, 미래 전망/통계, 사례 상세, 경보 연결을 필수 인수. 가짜 지수/위험 신호 금지.
3. D9 공동지식센터·뉴스 기능 이전·공통 일일 팝업·주간 보고서/메일, 월간 토의. 메일 실제 활성화 별도 승인. 이전 D1~D7 미확인/부분 구현의 증거를 보완하면서 D10에서 전체 587행 인수; 일괄 완료 금지.
4. D10 실제 원자료·모델·권한/RLS·기존 투자관리 회귀·모바일·복구 및 TEST 배포 검증. 완료 판정 후 OP-01~57 개발 착수 및 사용자 안내.

## 지속 관리

[중간점검 잔여 큐](phase2-d7-gap-queue-20261214.csv)는 기준 커밋의 모든 번호를 주관/연계 단계와 현재 상태로 표시한 파생 스냅샷. 원본 관리표를 대체하지 않는다. 미확인 행은 원문→코드 확인→테스트→실데이터/운영 검증 순서; 부분 구현은 기존 증거 보완 및 미완료 사유 해소; 대체 행은 이력 유지. 다음 작업부터 번호별 구현 위치/근거를 함께 갱신한다.

## 근거 문서 위치

| 경로 | 기준 |
|---|---|
| `docs/phase2/requirement-source-index-20261214.md` | [개발](https://github.com/whsmac/investlab-test-pages/blob/317f9b09397a2ed4fc08e855a53e6eb9e4a16dc2/docs/phase2/requirement-source-index-20261214.md) |
| `docs/phase2/requirements/23-201-218-ai-productivity-fed-policy.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/23-201-218-ai-productivity-fed-policy.md) |
| `docs/phase2/requirements/23-219-226-rate-hike-recovery.md` | [개발](https://github.com/whsmac/investlab-test-pages/blob/317f9b09397a2ed4fc08e855a53e6eb9e4a16dc2/docs/phase2/requirements/23-219-226-rate-hike-recovery.md) |
| `docs/phase2/requirements/23-227-236-failed-rebound-early-warning.md` | [개발](https://github.com/whsmac/investlab-test-pages/blob/317f9b09397a2ed4fc08e855a53e6eb9e4a16dc2/docs/phase2/requirements/23-227-236-failed-rebound-early-warning.md) |
| `docs/phase2/requirements/23-237-240-bloomberg-2027-outlook.md` | [개발](https://github.com/whsmac/investlab-test-pages/blob/317f9b09397a2ed4fc08e855a53e6eb9e4a16dc2/docs/phase2/requirements/23-237-240-bloomberg-2027-outlook.md) |
| `docs/phase2/requirements/24-forecast-performance-data-management.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/24-forecast-performance-data-management.md) |
| `docs/phase2/requirements/25-common-alert-module-allocation.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/25-common-alert-module-allocation.md) |
| `docs/phase2/requirements/25-shared-investment-knowledge-center.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/25-shared-investment-knowledge-center.md) |
| `docs/phase2/requirements/26-news-briefing-integration.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/26-news-briefing-integration.md) |
| `docs/phase2/requirements/27-institution-outlook-review.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/27-institution-outlook-review.md) |
| `docs/phase2/requirements/source-14-2-pilot-40-indicators.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-14-2-pilot-40-indicators.md) |
| `docs/phase2/requirements/source-14-final-confirmed-response.txt` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-14-final-confirmed-response.txt) |
| `docs/phase2/requirements/source-15-final-confirmed-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-15-final-confirmed-response.md) |
| `docs/phase2/requirements/source-16-confirmed-proposal.txt` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-16-confirmed-proposal.txt) |
| `docs/phase2/requirements/source-17-1-13-response.txt` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-17-1-13-response.txt) |
| `docs/phase2/requirements/source-17-14-22-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-17-14-22-response.md) |
| `docs/phase2/requirements/source-17-23-34-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-17-23-34-response.md) |
| `docs/phase2/requirements/source-17-common-scope-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-17-common-scope-response.md) |
| `docs/phase2/requirements/source-17-final-confirmed-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-17-final-confirmed-response.md) |
| `docs/phase2/requirements/source-17-priority-adjustment-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-17-priority-adjustment-response.md) |
| `docs/phase2/requirements/source-18-final-confirmed-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-18-final-confirmed-response.md) |
| `docs/phase2/requirements/source-19-confirmed-proposal.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-19-confirmed-proposal.md) |
| `docs/phase2/requirements/source-20-1-6-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-20-1-6-response.md) |
| `docs/phase2/requirements/source-20-7-14-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-20-7-14-response.md) |
| `docs/phase2/requirements/source-21-confirmed-proposal.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-21-confirmed-proposal.md) |
| `docs/phase2/requirements/source-22-1-20-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-22-1-20-response.md) |
| `docs/phase2/requirements/source-22-21-32-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-22-21-32-response.md) |
| `docs/phase2/requirements/source-22-33-42-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-22-33-42-response.md) |
| `docs/phase2/requirements/source-22-43-51-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-22-43-51-response.md) |
| `docs/phase2/requirements/source-22-core-goals-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-22-core-goals-response.md) |
| `docs/phase2/requirements/source-23-1-174-confirmed-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-1-174-confirmed-response.md) |
| `docs/phase2/requirements/source-23-1-186-confirmed-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-1-186-confirmed-response.md) |
| `docs/phase2/requirements/source-23-1-200-confirmed-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-1-200-confirmed-response.md) |
| `docs/phase2/requirements/source-23-1-36-response.txt` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-1-36-response.txt) |
| `docs/phase2/requirements/source-23-105-116-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-105-116-response.md) |
| `docs/phase2/requirements/source-23-117-130-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-117-130-response.md) |
| `docs/phase2/requirements/source-23-131-148-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-131-148-response.md) |
| `docs/phase2/requirements/source-23-149-162-prior-research-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-149-162-prior-research-response.md) |
| `docs/phase2/requirements/source-23-149-162-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-149-162-response.md) |
| `docs/phase2/requirements/source-23-163-174-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-163-174-response.md) |
| `docs/phase2/requirements/source-23-175-186-prior-development-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-175-186-prior-development-response.md) |
| `docs/phase2/requirements/source-23-175-186-prior-proposal.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-175-186-prior-proposal.md) |
| `docs/phase2/requirements/source-23-187-192-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-187-192-response.md) |
| `docs/phase2/requirements/source-23-193-200-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-193-200-response.md) |
| `docs/phase2/requirements/source-23-201-218-confirmed-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-201-218-confirmed-response.md) |
| `docs/phase2/requirements/source-23-37-48-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-37-48-response.md) |
| `docs/phase2/requirements/source-23-49-64-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-49-64-response.md) |
| `docs/phase2/requirements/source-23-65-86-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-65-86-response.md) |
| `docs/phase2/requirements/source-23-87-104-response.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-87-104-response.md) |
| `docs/phase2/requirements/source-24-1-31-confirmed-review.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-24-1-31-confirmed-review.md) |
| `docs/phase2/requirements/source-24-risk-review-transcript.txt` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-24-risk-review-transcript.txt) |
| `docs/phase2/requirements/source-25-1-93-confirmed-review.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-25-1-93-confirmed-review.md) |
| `docs/phase2/requirements/source-26-1-14-confirmed-review.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-26-1-14-confirmed-review.md) |
| `docs/phase2/requirements/source-27-1-32-confirmed-review.md` | [보존](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-27-1-32-confirmed-review.md) |
| `docs/phase2/research-sources.md` | [개발](https://github.com/whsmac/investlab-test-pages/blob/317f9b09397a2ed4fc08e855a53e6eb9e4a16dc2/docs/phase2/research-sources.md) |
