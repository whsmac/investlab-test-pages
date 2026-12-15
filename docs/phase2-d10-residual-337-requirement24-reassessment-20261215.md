# D10 residual 337 — requirement 24 completion-first review

Canonical source blob d383f666c951a3058d74856597f05599d1e2e4eb. Verified branch 5bdede9a6ba587d498656809c21f9197aee569a1. A means local development verified, B functional gap, C independent real data/empirical evidence, D operation/acceptance. Multiple letters describe remaining work, not a change of the canonical exclusive triage. Candidate results are not counted as completion. Existing 587 scope preserved. 24-1,3,4,6,8,9,23 locally complete (7/31); all others still partial. No new operating actions.

| ID | Route | Requirement | Evidence/state | Remaining |
|---|---|---|---|---|
| 24-1 | A | 6개 모델 명칭 | 317–318 검증 | 실제 모델/버전 독립 검증 별도 |
| 24-2 | B/C | 분석방법·지표·가중치 | 초기 정의와 기록별 버전/해시 표시 | 실제 버전별 설정 원문, 지표 목록 및 결합 근거 |
| 24-3 | A | 통합 그래프 | 324 검증 | 실제 자료 독립 검증 별도 |
| 24-4 | A | 그래프 스타일 | 319 검증 | 운영 인수 |
| 24-5 | C | 날짜 축 | 320 검증 | 공식 거래일·실제 자료 |
| 24-6 | A | 예측 기준일 | 321 검증 | 실제 기록 확보 별도 |
| 24-7 | B/C | 기간 선택 | 323 검증 | 표준 거래일 기간·미종료 중간평가 |
| 24-8 | A | 모델 표시 | 317 검증 | 운영 인수 |
| 24-9 | A | 날짜별 값·오차 | 322 검증 | 실제 자료 별도 |
| 24-10 | B/C | 성과표 연동 | 325 검증 | 위험·국면·기관·단순 기준 공통 표본 및 실증 |
| 24-11 | B/D | 공통 요구 | 기존 화면·공통 구성 | 전체 공통 대응표 및 인수 |
| 24-12 | B/D | 반응형 | 333 후보(334 오류 재검증) | 실기기 및 전 화면 검증 |
| 24-13 | D | 모바일 핵심 결과 | 333 후보 | 그래프 우선순위·개수 및 실기기 |
| 24-14 | B/C | 상세 펼치기 | 326 검증 | 당시 자료·오차 원인 실제 연결 |
| 24-15 | B/D | 공통 준수 검증 | 기존 통합 시험 | 전체 8개 모듈 개별 인수 |
| 24-16 | B/C/D | 이벤트 공통 그래프 | 12번 로컬 표식 검증 | 08·09·10 등 적용 범위, 실제 사건 및 DB |
| 24-17 | B/C/D | 조회기간 사건 표시 | 334 수정 후보 | 실제 원본·공식 거래일·자동수집 승인 |
| 24-18 | B/C | 16개 위험분야 | 기존 16분야 정의, 사건 직접 링크 | 공식 사건 원본 ID별 분야 매핑 |
| 24-19 | B/C | 이벤트 상세 | 328–329 검증 | 원자료 및 인과 검증 |
| 24-20 | B/C | 중요도·분야 필터 | 330 전용 통과, 전체 대기 | 분야/중요도 독립 근거 |
| 24-21 | B/C | 괴리와 사건 | 331 전용 통과, 전체 대기 | 실제 오차 및 원인 검증 |
| 24-22 | C | 선행 위험징후 | 332 전용 통과, 전체 대기 | 실제 시점·공통 표본·학습 비교 |
| 24-23 | A | 번호 및 목록 연동 | 327 검증 | 실기기 인수 |
| 24-24 | C | 인과 연구 축적 | 기존 가설/대안 검토 및 328 미검증 안내 | 원문·대안 설명·독립 인과연구 |
| 24-25 | B/D | DB 재사용 | 원본 사건 ID 직접 연결·중복 체크 | 실제 DB 공통 조회·운영 승인 |
| 24-26 | B/D | 공통 입력 | 335 후보 | 실제 서버·첨부·AI 운영 |
| 24-27 | D | 자유형 등록 | 기존 공통 로컬 입력 | 실제 첨부·음성·공유 저장 인수 |
| 24-28 | B/D | 조회조건 연결 | 335–336 후보 | 실제 등록 후 영구 연결·원본 동일성 |
| 24-29 | C/D | 공동 지식센터 | 기존 로컬 체험·연계 | 실제 원문 검증·공동 DB·접근권한 |
| 24-30 | C/D | 사용자정보 기여도 | 기존 가설 비교 | 실제 동일 표본·승인·반영 이력 |
| 24-31 | B/D | 공통 컴포넌트 | 335–336 후보 | 전체 화면 공통 UI 및 실제 DB 인수 |

Next: prioritize B local gaps in 24-2,7,11,15,16,18,25; review actual existing artifacts before further feature changes. 24-26/28/31 wait for exact 335–336 tests; do not repeatedly redesign. No new external acquisition, actual DB, TEST, main, model or OP approval.
