# Hansuk 승인 반영 · 23-179, 27-29, 21-14, 22-11
2026-12-25 KST. 이전 공식 HEAD ff4dca0ef057b29ab85d88a85d5b7401cbc5667c. 개발완료 362/587, 핵심 56/73, 운영수용 0. 판정 전환은 정확 후보 회귀 결과 연결 후 별도 기록. 승인으로 완료를 자동 산정하지 않음.

## 승인 범위
- 23-179: 기존 TEST Supabase에 본인 전용 연구 판본 테이블 신설. 조회·신규 추가만 허용, 기존 판본 수정·삭제 금지. 기존 1단계 데이터/테이블/권한 영향 금지. 실제 저장/복원 검증 허용.
- 27-29: 기관 전망 공식 원문 수집·저장 승인. FOMC SEP 우선, IMF WEO 차순위(출처 표기, 자동 대량/상업적 이용 제한 준수). SEP 원문 대조 후 판정 검토 및 21-14·22-11 진행. 이외 신규 외부 수집, TEST 배포·main merge, 실제 이메일, 결제·자격증명·추가 권한, 모델 적용, OP-01~57 기존 보류. 1단계 재수집 없음. Muse 24~26차 근거 재확인 반복 없음.

## 23-179 실제 TEST 저장소
- 프로젝트 investlab-ledger-test (기존 TEST), 신규 migration phase2_event_revision_archive_20261225, [SQL](../../sql/phase2-event-revision-archive-20261225.sql). 기존 pilot owner+활성 회원 세션 정책 재사용, forced RLS; authenticated SELECT 및 지정 칼럼 INSERT만 허용. PUBLIC/anon/service_role 권한 없음. UPDATE/DELETE/TRUNCATE 차단 트리거, 순번/유일키/선행 해시 FK 및 SHA-256 제약. 관리자의 DDL·백업 복구·프로젝트 삭제까지 금지한다는 의미는 아님.
- 기존 GitHub 연구노트 policy-alternatives-notebook-20261223.json의 실제 6개 연구/12개 판본. 별도 보관함 policy-alternatives-20261223에 처음 11판본 저장, owner SELECT로 확인 후 12번째만 추가. 11개 체인 head d4de02333d82e7e376216b6c6a3b76d90521dcdd8330fc03a5ca4d21e7c92ba0, 최종 12개 head 90c52dc8444db4395f99ead67feae9728f645cb8a021713189e74356dc8e41e9. 기존 자료 원본과 12/12 exact body 및 복원 notebook deep equal. 새 개인 투자정보/외부 원문 저장 없음.
- 실제 DB owner role+기존 활성 세션 claim 사용(서버 테스트; 사용자 브라우저 로그인·인증 토큰 발급 아님, 식별정보 비기록). owner UPDATE/DELETE/TRUNCATE, 중복·다른 owner INSERT, 선행 누락·해시 오류 차단; 관리자 일반 UPDATE/DELETE/TRUNCATE 트리거 차단; 비소유자 SELECT 0 및 anon 거절. 경계 실패 검사는 롤백. 성공 11+1만 영구 기록. 기존 공개 테이블/권한/RLS 스키마 지문 5bec2f3cd65977b7e0eaab2e5375c390 / 기존 정책 7a1c9b4d1f871c3040c719f2d73ed7ea 전후 동일(신규 전용 테이블 제외). 기존 연구 문서 60건 유지 확인 후 승인 SEP 2건 별도 신규 추가.
- 앱은 별도 명시 동의, 기존 TEST 계정/소유자 재확인, 보관함 조회 후 일치 prefix에만 신규 판본 추가, 빈 노트로만 복원. 원문 첨부는 로컬 보유, 자동 업로드 없음. 계정·동의·뷰 변경 시 처리 중지. 자료 진위/실제 작성시각은 인증하지 않음. 별도 보존 기준점을 가진 경우 삭제된 suffix 검출 가능; DB 운영 백업/장기 보존 기간 및 실기기 로그인 인수는 별도. 로컬 관련 94/94, 정확 후보 CI 대기.

## 27-29 원문과 실제 저장
- Board of Governors of the Federal Reserve System, FOMC Summary of Economic Projections Table 1. 승인된 public domain 자료. [2026-09-16 공식 HTML](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20260916.htm), [2026-12-09 공식 HTML](https://www.federalreserve.gov/monetarypolicy/fomcprojtabl20261209.htm). 공식 원본 PDF (각 17쪽) 자체를 저장소 official-sep-20261225에 보존: 9월 SHA256 489f33b935f397ba850714f39924d50f12bf76531387da69bc8183ebe22e67d9 (1,227,336 bytes); 12월 18f74c420102c9042b043ff6cac42fe4a7d963aab4f5f7a89950fe9e92d66866 (1,203,719 bytes).
- 각 원문의 표 1 수치(5 지표 × 5 기간 × 3 중앙값/중앙경향/범위; 현재/직전)와 원문 행 보존. 9월 현재 수치 vs 12월 직전 72/72 유효 셀 및 근원 PCE 장기 미제공 3/3 일치. 9월 표의 6월 이전치 역시 원문 그대로, 독립 6월 원본 확보 주장은 하지 않음. 9월 14:00 EDT(18:00Z), 12월 14:00 EST(19:00Z) 공표문 명시 시각; 실제 최초 서버 게시시각 미측정. 발표문 명시 시각 경계 비교용; 실측 가용성으로 단정하지 않음.
- 기존 TEST research_reference 신규 document_key sep_table1_20260916 / sep_table1_20261209 revision=1. 기존 owner 정책과 세션 사용하여 신규 2건만 INSERT; owner 실제 SELECT 두 payload 원본 추출과 exact JSON 일치. 원본 바이너리는 GitHub 보존, DB에는 표 1 원문 행·수치·원본 URL·SHA256 보존. 기존 문서 수정 없음.
- 정상 기관 비교 및 통화정책 탭에 실제 확보 SEP 거시 목록, 자료수집에 확보 발표 수/IMF WEO 미수집, 성과 탭에 실제 결과 평가 미확인 분리. NDX/SPX 전망으로 간주하지 않음. 참가자 중앙값이지 위원회 확정 경로/실측/모형 적용 아님. 근원 PCE 장기 없음 그대로. 발표문 시각 이전 자료 숨김. 21-14·22-11은 원문 승인·선행 확보 해결; 동일 목표기간 실제 결과·다기관 독립 평가·당시 자체 고정 발행본 부재로 판정 보류. IMF WEO 추가 자동 수집 없음.
- 핵심 최종 재고정·실기기·운영수용·TEST 배포는 별도. 새 증거 없는 25-50 및 외부 rights 차단 항목 반복 보완 금지.
- 변경 후 보안 advisor: 신규 전용 테이블 관련 경고 없음. 기존 private schema RLS INFO 4건 및 Auth leaked password protection WARN 1건만 유지; 권한/인증 변경 미승인으로 손대지 않음.
