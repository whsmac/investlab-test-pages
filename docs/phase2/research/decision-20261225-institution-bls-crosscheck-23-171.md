# 23-171 개발 완료 판정 · 실제 기관 전망과 경제지표 교차검증
2026-12-25 KST. [원문 번호별 직접 대조](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-163-174-response.md#L561-L566), blob f8c06333d0a0b255a2d5b13b2be7af5f9331c842: 기관 전망과 실제 경제지표 교차검증. [정확 후보 1f2bdb8](https://github.com/whsmac/investlab-test-pages/commit/1f2bdb848f2b0befbbed4320373eb94b84378e52), [실제 출처·수치·날짜별 표](candidate-20261225-institution-bls-vintage-crosscheck.md). 기존 일반 선언 기반 엄격 시점/동일정의/최초·수정판/중복·계보/반복기간 분모 검사와 분리된 공식 보관 자료 사후 대조.

| 신규 실제 근거 | 결과(계산 2026-12-25 KST) | 공식 출처 및 기준일 |
|---|---|---|
| SEP 2024 Q4 | 월별 헤드라인과 동일 1월 발표판 3개월 평균 각 4.133…%, 4.1% 정밀도. 선택 전망 4개 오차 동일 | [2025-01-10 BLS](https://www.bls.gov/news.release/archives/empsit_01102025.htm), [SEP 날짜별 표](candidate-20261225-sep-unemployment-outcome.md) |
| WEO 2024 연간 | 12개월 각 4.033…%, 4.0% 정밀도, 두 월 수정 방향 상쇄. 3개 전망 오차 및 후속 과거치 연결 | [2025-01-10 BLS](https://www.bls.gov/news.release/archives/empsit_01102025.htm), [2025-10-14 WEO B1](https://www.imf.org/-/media/files/publications/weo/2025/october/english/tableb.pdf#page=1), [과거 발표별 표](candidate-20261225-weo-unemployment-outcome.md) |
| SEP 2025 Q4 | 10월 미발표·11월 4.6→4.5%·12월 4.4%, 일부 월 대체 금지, 전체기간 오차 미산출 | [2025-12-16 BLS](https://www.bls.gov/news.release/archives/empsit_12162025.htm), [2026-01-09 BLS](https://www.bls.gov/news.release/archives/empsit_01092026.htm) |
| 정확 후보 검사 | 관련 분석 56/56, 판정/요구사항 41/41 로컬; Chromium 182/182 실패0 skip0, Pilot 성공 | [후보](candidate-20261225-institution-bls-vintage-crosscheck.md), [UI 51729150492 job 159913833135](https://github.com/whsmac/investlab-test-pages/actions/runs/51729150492/job/159913833135), [Pilot 51729150500](https://github.com/whsmac/investlab-test-pages/actions/runs/51729150500), 2026-12-25 KST |

원문의 실제 경제지표 교차검증이라는 독립 개발범위에서 두 기관 전망·실제 실업률(각 정의 및 기간)·수정표·공백 차단·원문 링크·화면 회귀를 확보했다. 기존 GDP/물가 후속값 비교와 일반 선언형 엄격 교차검증 기능은 그대로 유지한다. 보관본 헤드라인은 인증된 최초 원본이 아니며 소스의 실제 최초 가용시각, 이력 전수/원본 바이트 인증·공통 독립 실증·당시 사용한 전망 및 시장예측 기여·모델 적용은 별도이고 기존 엄격 PIT 판정에 넣지 않는다. 21-14/22-11의 더 넓은 실제 독립 비교·예측성과는 미완료 유지. 판단 범위를 운영수용이나 역사적 최초 가용성으로 확장하지 않는다. 신규 수집/1단계 재수집·재검증 및 DB 쓰기 없음.

587개 원문 및 기존 535행 triage·미확인 51행 역사 보존, 원문 확인 overlay 1건 추가. 판정 370→371/587, 미판정 216, 핵심 57/73, 운영수용 0. P0 371/P3 73/P4 72/P5 71 = 587. TEST 검토 400까지 29건 및 기타 세 조건 미충족. 1.5/2.5, 25-50 반복금지, 승인 밖 수집·TEST 배포·main·실제 발송·결제/권한·모델·OP 기존 보류 유지. 사용량 자체 측정 불가, 실제 판정 순증 1.
