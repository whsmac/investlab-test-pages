# 23-178 신규 승인 SEP 발표본에 따른 기존 사건 분석 자동 갱신

2026-12-25 KST. 직전 [ef7c18d](https://github.com/whsmac/investlab-test-pages/commit/ef7c18d03a9bacc508c6367a2a8c69f8c41b79ac) 판정 369/587, 핵심 57/73. [원문 §2](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-175-186-prior-proposal.md#L65-L84)는 새 자료 추가 시 사건 분석 자동 갱신을 명시하며, [상세 선행 문서](https://github.com/whsmac/investlab-test-pages/blob/e9a64837146ea4385b7c68bc13b6221446610b2e/docs/phase2/requirements/source-23-175-186-prior-development-response.md#L69-L84)에도 동일 취지가 있다. 기존 [범용 선언 자동 대조](candidate-bundle-20261225-notebook-evidence-review.md)는 실제 원자료 기반 분석 갱신이 아니었음. 해당 결손만 기존 승인 SEP 두 실제 보존 원문으로 보완. 새 외부 자료 수집이나 1단계 시세 재검증 없음.

- 기존 11번 연구노트의 명시 사건 원문 연결에 승인 SEP 발표 두 건의 날짜·정확 URL·원문 공표문 시각을 추가. 원문을 직접 연결한 동일 연구 ID/사건 ID/지수 문맥/날짜에서만 현재 보존 SEP를 자동 비교. 최초 원문과 이후 같은 표의 최신 판본만 비교해 지표·목표기간별 중앙값/중앙경향/범위·방향·변경 건수를 자동 계산. 이후 발표본 전에는 기준판본만, 원문 연결 해제·다른 사건·동의 해제·미확보 출처는 분석하지 않는다. 최초 작성·분석과 실제 기록시각을 덮어쓰지 않으며 현재 작성된 사후 연구다. 사용자가 직접 누르면 새 분석 의견 판본만 추가하고 동일 분석 중복 차단, 기존 완료 상태 유지. 원래 분석과 자료는 저장·내보내기를 직접 선택. 범용 선언 재검토 후보(23-178 이전 기능)도 유지. 자동 외부수집, 뉴스 의미·인과 추정, 시세 반응, 예측 정확성 및 모델 자동 반영은 별도.
- 실제 23-179 승인 기존 본인 TEST 영역에 별도 논리 보관함 official-sep-event-followup-20260916. 개발자가 실제 공개 SEP 표1 연구를 현재 시점 작성, NDX는 연구 문맥일 뿐 실제 가격변동/당시 사용자의 작성 이력 주장 없음. 실제 v1 최초 연구와 v2 명시 원문 연결을 거래 1에서 저장 후 v3 자동 계량 분석 의견을 거래 2에서 정확한 이전 판본 확인 후 추가. 기록시각 2026-12-25T02:02:18.753Z(11:02:18.753 KST), 역사적 발표문 시각과 구분. 별도 읽기 전용 거래에서 owner-role exact body/hash/chain 확인. 실사용자 로그인·인증토큰 신규 발급 없이 기존 활성 세션 및 거래 내부 owner claim으로 수행. 실제 성공 INSERT만, DDL/권한/UPDATE/DELETE/기존 테이블 및 자료 변경 없음. 신규 보관함 독립 기준점 등록으로 최초 정상 이전 suffix도 차단. 원문 연구 본문·계정 식별자는 GitHub에 넣지 않음.

## 판정 증거표 · 출처와 기준일

|항목|실제 근거|출처·기준일|
|---|---|---|
|기준과 후속 원문|2026-09-16 / 2026-12-09 표 1, 발표문 18:00Z / 19:00Z; 실측 최초 가용성 미확인|[9월 공식](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20260916.htm), [12월 공식](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20261209.htm), [기존 보존 근거](https://github.com/whsmac/investlab-test-pages/blob/ef7c18d03a9bacc508c6367a2a8c69f8c41b79ac/docs/phase2/research/candidate-bundle-20261225-sep-revision-archive.md) · 발표일은 각 원문, 재분석 기준 2026-12-25 KST|
|자동 재분석|동일 지표·기간 25칸 중 중앙값 상승14·하락1·동일9·미제공1; 중앙경향 변경19·범위 변경20; 예: 2027 적정 연방기금금리 중앙값 4.1%→4.6%|위 두 공식 표1, [확정 원문 데이터](https://github.com/whsmac/investlab-test-pages/blob/ef7c18d03a9bacc508c6367a2a8c69f8c41b79ac/src/analysis/phase2-official-sep-data.mjs), [자동 비교 구현](../../../src/analysis/phase2-event-sep-followup.mjs), [검사](../../../tests/phase2-event-sep-followup.test.mjs) · 2026-12-25 KST; 실제 실측 전망 결과 아님|
|실제 저장·별도 조회|신규 2+1판본, exact 3/3. 기존 연구18·SEP2·초안2 유지|[승인 TEST](https://supabase.com/dashboard/project/gopofxyezhwpfxbecrxd), [보존 계약](../../sql/phase2-event-revision-archive-20261225.sql), [빌더](../../../scripts/build-sep-event-followup-editions.mjs); 2026-12-25 KST. 아래 독립 보존 검증 기록, 비공개 본문 제외|
|로컬 핵심 관련 단위 묶음|89/89 통과, 실패·skip 0|[새 검사](../../../tests/phase2-event-sep-followup.test.mjs), [기존 노트 검사](../../../tests/phase2-event-notebook.test.mjs), [기존 초안 검사](../../../tests/phase2-event-draft-continuation.test.mjs), [SEP 검사](../../../tests/phase2-approved-revision-sep.test.mjs), [보존 검사](../../../tests/phase2-event-revision-archive.test.mjs) · 2026-12-25 KST; 새 정확 후보 브라우저 CI 별도|

실제 body/chain SHA256 차례:
- v1 9b6a044135f628e454caea49c36e3a6e4e8d8ac108d6c6e90247f83682af57ad
- v2 dab6510587324f211b149a59b8003bc3bc25c95d97588727e802e9c912f9eb68
- v3 3ef546d4b4c519b2410986bdb06011f70e87b552bd222e37fd57531ddb70687d
- 실제 TEST separate read-only owner exact 3/3, 기준점은 [코드](../../../src/analysis/phase2-event-archive-preservation.mjs)·[단위 검사](../../../tests/phase2-event-sep-followup.test.mjs) 연결. 조회 및 신규 추가만 기존 승인. Postgres 17.11 실제 확인. 기존 승인 저장 API·SDK 변경 없음. 새로운 DB SQL 기능/권한 변경 없음. [Supabase 공식 changelog](https://supabase.com/changelog.md) 및 [RLS 공식 문서](https://supabase.com/docs/guides/database/postgres/row-level-security) 2026-12-25 KST 확인, 기존 고정 supabase-js 2.121.0 경로·기존 SELECT/INSERT 정책 재사용.

정확 후보 브라우저 UI/Pilot 회귀 성공 전 P5 유지. 실사용 사용자 브라우저 로그인·실기기 인수 및 모든 신규 원문 유형의 수치/텍스트 자동 구조화·원인 연구, 상시 자동수집/정기 갱신·모델 적용·운영수용 별도. 사용자 보류(TEST 배포·main merge, 실제 이메일, 승인 밖 수집, 결제·자격증명·권한, 모델 적용, OP-01~57), 25-50 반복 금지 그대로. 판정 수를 높이기 위해 23-178의 잔여 기준을 임의 축소하지 않는다.
