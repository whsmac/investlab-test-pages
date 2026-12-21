# 개인 연구 발표본 저장 전 실행 절차
2026-12-21. 기존 Hansuk 승인과 출처별 이용 조건 안에서만 실행한다. 별도 배포, 서버, 계정, 자격증명, 권한 변경은 필요하지 않다. 승인·출처 조건이 맞지 않거나 절차가 실패하면 자동 쓰기를 하지 않는다.

1. 기존 소유자 1명, 개인 전용 프로젝트 investlab-ledger-test, 권한 격리, 공식 일정과 실제 발표·권리 확인. 미발표·변경 없음이면 즉시 종료한다. 관측일·일정·크롤 시각을 최초 공개 시각으로 사용하지 않는다.
2. 개발 브랜치의 검증된 동일 커밋에서 scripts/prepare-private-release.mjs 및 src/analysis/ 안의 phase2-release-preflight.mjs, phase2-m2-archive.mjs, phase2-private-source-snapshot.mjs, phase2-tff-review.mjs, phase2-common-contracts.mjs를 상대 경로 그대로 임시 로컬에서 사용한다. Node 24 기준. 실행 전 소스와 저장 대상·범위를 확인한다. 민감한 입력과 SQL은 GitHub, 로그 및 사용자 알림에 남기지 않는다.
3. node scripts/prepare-private-release.mjs history M2 또는 마지막 인수를 TFF로 실행한다. 출력된 읽기 SQL을 해당 Supabase에서 실행한다. 결과 전체 배열을 history로 사용한다. 누락·잘림·소유자 변경·비어 있음은 중단한다. 원본 user_id나 자격증명을 입력하지 않는다.
4. 비공개 JSON 입력은 source(M2 또는 TFF), history, checkedOn(실행 한국 날짜 YYYY-MM-DD), sourceUrl(공식 보고서), rows 및 명시적으로 검증한 rightsConfirmed, officialReportConfirmed 두 불리언으로 구성한다. M2는 추가로 releaseDate, TFF는 changeBlock을 넣는다.
   - M2는 Board 직접 H.6 날짜별 /releases/h6/YYYYMMDD/ 표 1의 계절조정 M2, 십억 달러. 오름차순 17행 [YYYY-MM 문자열, 쉼표 없는 소수점 한 자리 문자열]. FRED/ALFRED 금지. 정정본·표 구조 변경은 검토 분리.
   - TFF Futures Only는 ES 13874A, NQ 209742 순서로 [보고 기준일 문자열, 루트, 계약 코드 문자열, 미결제약정, 자산운용사 롱, 숏, 스프레딩] 정수 계약 수. changeBlock은 from, to(전회·이번 기준일), ES, NQ(원문 증감 네 정수씩, 같은 순서). 원문에서 독립 판독한다. 다른 상품·13F 금지.
5. 임시 폴더에서 안전한 경로에 umask 077을 적용하고 저장소 루트 기준 node scripts/prepare-private-release.mjs /비공개경로/plan.json < /비공개경로/input.json 을 실행한다. 매번 새 경로를 쓴다. duplicate는 조용히 종료한다. new-content 이외 상태·오류는 자동 반영하지 않는다. 임의 추정·우회 INSERT 금지.
6. new-content인 경우 생성된 비공개 plan.json의 insertSQL이 기존 소유자 한 명, 해당 연구 계열의 불변 문서 한 건, 이력 비교, 충돌 무시, 직렬화 트랜잭션 범위인지 확인하고 전체를 실행한다. 오류나 inserted 0이면 기존 상태 재조회로 확인하며 덮어쓰지 않는다. inserted 1이면 verifySQL을 새 쿼리로 실행해 exact_matches 1을 확인해야 성공이다. 재조회 실패 시 중복 쓰기 금지. 원문 확인일과 기존 불변 버전은 보존한다.
7. 성공은 실제 건수·근거 메타데이터만 공식 개발 브랜치에 기록한다. 임시 입력·계획 파일을 정리한다. 일상 보고·이메일·운영수용·모델 적용은 하지 않는다. 사용자 결정이 필요한 문제만 화면에 알린다.
