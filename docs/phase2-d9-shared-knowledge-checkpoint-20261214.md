# D9 선행 공동 투자 지식센터 — 2026-12-14

기준 `daa4b77c5f3c2a2823314bbcc2500daa8f7cd66a`, 25-1~93 보존 원문 `e9a64837146ea4385b7c68bc13b6221446610b2e` 직접 대조. D7 감사 UI/Pilot 모두 성공(49250457353,49250457404).

## 이번 작업
- 기존 D1/D2 V1 SQL 및 테스트 유지. V2는 같은 테이블 이름을 사용하는 **대체 검토안**, V1과 동시 적용 금지. 실제 마이그레이션 아님.
- 등록 회원 전용 RLS, 서버 할당 ID/작성자/시간, 클라이언트 UPDATE/DELETE 없음. 개인정보 원장/현금/보유 등 기존 테이블 접근 경로 추가하지 않음.
- 텍스트 한 건에 원본 ID 전체 포함, 최대 10개, 중복/null/미존재/이전 자료 아닌 링크 거부, 파생/의견의 원본 연결을 등록과 원자적으로 처리. 원본 관계는 security_invoker 읽기 전용 뷰. 관리자의 원본 삭제에 대한 FK 보장은 없으므로 별도 삭제/보존/계정 수명주기 설계 선행 필요.
- 요청 UUID + 작성자 unique: 중복 재시도를 거부. 멱등 성공 응답 및 충돌 복구 UI는 후속. 제목/분류/지수/발표일 선택, 기존 7개 로컬 주제 사용(16개 위험분야 매핑 미완료). 본문/제목의 리터럴 검색, 등록기간/작성자/분류/지수/모듈 필터, 최신순 100건 제한. 첨부/발표일 필터/토론순/중요도/페이지네이션 후속.
- 자유 입력의 민감정보가 자동 검출된다는 보장 없음. 공동 등록 전 미리보기·명시 확인 및 권리 검토 UI 후속. 개인 초안/금융정보 자동 공유 금지.
- Supabase 공식 RLS 및 함수 권한 문서 확인: https://supabase.com/docs/guides/database/postgres/row-level-security ; https://supabase.com/docs/guides/database/functions ; https://supabase.com/docs/guides/api/securing-your-api . 실제 멤버십/세션 도우미 및 grants, Data API 노출 여부는 적용 전 확인.
- 격리 PostgreSQL 테스트: A/B 공유, 합성 개인 원장 차단, 원본 수정/삭제·작성자 위조·중복 요청·잘못된 부모·직접 링크 쓰기 거부, 분류/검색, 비회원/익명 차단. 실제 Supabase 회원/세션/원장 검증 아님. CI 대기.
- 관리표 25-4, 25-5, 25-8, 25-10, 25-12, 25-14, 25-16, 25-17, 25-18, 25-19, 25-20, 25-22 12행 부분 구현. 587행 및 OP 57 유지. 기존 D7 잔여 큐는 이전 기준 스냅샷.

## 다음 작업
공통 클라이언트 자료 계약·입력 미리보기/피드백/복사/검색 화면을 격리 합성 데이터로 구현. 이후 실제 DB 적용 전 사용자별 권한 검증, 회원 도우미·보안 검토, 백업/복구·관리 삭제 정책, 첨부/원본 권리, 재시도·검색 및 계정별 관심/열람 상태, D8 종합현황 및 D9 알림. 자동 모델 반영/메일 발송 없음. main/TEST/Supabase 변경 없음.


## Synthetic shared workspace and V2 fixture correction

Prior Pilot 49251032598 passed; UI 49251032703 initially in progress. V2 isolated SQL run 49251032510 failed at line 62, job 151520849603: cannot insert into non-updatable view; V1 passed. Added explicit has_table_privilege INSERT denial and accept only specific denial SQLSTATE classes, preserving original SQL/permissions. V2 retest pending. New isolated browser demo uses A/B/C synthetic authors only, no real authorization, network, storage, private draft integration or actual publication. Exact V2 client field allowlist, optional title/classification, preview and separate consent invalidated on edits, literal combined search, feedback/copy/multiple parent derive, append-only originals, root identity dedupe (not source independence or model contribution). Existing knowledge pages/backup remain untouched except additive section. Five unit cases and browser coverage at 4 widths, CI pending. 11 rows updated, 587 retained. Next verify CI, shared client transport and actual membership/RLS prerequisites; D8/D9/OP retained.


## Shared transport candidate — account-bound RPC and idempotency

Prior 2f0c24c all four completed/success (RLS 49251648897, Pilot 49251649059, wave 49251648877, UI 49251649165). Added separate review-only SQL extension (after V2, not live migration): invoker member gate, expected UID checked in write/search operation, exact payload allowlist, identical retry returns same entry, conflicts fail. Existing grants/RLS retained. JS injected transport disabled unless explicit enable+expected UID+generation callback, getUser and member gate before/after operations, no private queries or secrets, duplicate in-flight guard, uncertain response returns same request ID for deliberate retry; no automatic retry or local persistence. Actual SDK/Data API, session lifecycle, concurrent transaction and live membership integration remain unverified. Direct existing V2 table grants remain; request payload exactness applies to RPC route, no claim of exclusive write API. No UI activation, no real DB changes. Seven mocked unit tests and additional disposable PostgreSQL assertions; CI pending. 5 rows updated/587 retained. Supabase docs: https://supabase.com/docs/reference/javascript/auth-getuser ; https://supabase.com/docs/reference/javascript/rpc ; https://supabase.com/changelog.md. Next: common module input/context wiring in isolated UI, verify CI, then D8 market overview; D9 actual server integration and D10/OP remain.


## Cross-module shared composer entry and fixture syntax repair

Previous 6889bd7 UI 49252359334 and Pilot 49252359226 success. Isolated SQL 49252359284 failed at line 94, job 151525350664: DO dollar quote lost by string replacement in added test block. Corrected only test delimiters, unchanged SQL permissions. All seven investment modules and six other market research modules now have fixed common composer entry into knowledge center (13 itself existing). Same centralized synthetic composer, no duplicate input screen, noopener/noreferrer. Module code only from private pages; public index-only selector on 09/10/11/12/14 with exact NDX/SPX allowlist, no arbitrary data or text, invalid hash fail closed. No automatic publication or personal draft/ledger read. New unit and 3-width browser tests. 7 rows partial, 587 and OP retained. Not actual cross-user sharing; period/model/date/event context, direct server activation and automatic related knowledge remain. Next CI, related research lookup safe context, D8 market overview. No main/TEST/DB changes.


## Shared related research lookup

Previous de387a9 six CI success: D5 49253103194, MA 49253103023, RLS 49253102980, wave 49253102972, UI 49253102979, Pilot 49253102917. Added explicit synthetic-only JSON export from existing shared workspace and read-only popup on 08/09/10/11/12/14; no private storage or network. Strict packet schema, synthetic author, ordered lineage, 500 records/2MB, separate consent. Default current public index when available, automatic matching after import or filter changes, topic/index/literal keyword, direct parents and children, root dedupe, declared date cutoff with descendants excluded. UTC day cutoff capped by current instant, not historical availability proof. Cross-topic linked rows shown as links, not independent evidence. No model effect. Four unit cases and three-width browser test. 5 traceability rows partial, 587/OP retained. Actual DB search, semantic event/source matching and verified vintage not implemented. Next D8 overview and remaining detailed context; no main/TEST/DB change.


## Common alert review and weekly reservation foundation

Previous 61fad9e UI 49257850410, Pilot 49257850183, wave 49257850043 success. Reopened approved 25 allocation and full 25-46~85. Shared top alert entry home + 14 modules; explicitly activated per-page synthetic fixture only, no persistent data, no live auth/alerts/email. Reuse prior alertView (unread active important only), injectable controller claim before popup, separate individual reads and daily close, same-day version updates and KST midnight, two synthetic users and simulated re-entry. Prior SQL receipt candidate retained unchanged. Weekly KST Monday key is provisional bookkeeping, not actual weekday/time; explicit opt-in, due date, current-week fresh review and report ID/version, atomic in-memory fixture reservation, unknown or sent outcome blocks repeat, confirmed not-sent only one retry with same report. Actual server atomicity/consent state, real alert producer, per-version history, actual cross-device/session validation, report contents and mail provider not integrated. No new Supabase changes, no main/TEST deploy. 5 unit cases, browser static all pages and 3 widths, 20 partial rows, 587/OP preserved. Next shared report assembly and server-side reservation design, then D10 and OP. CI pending.


## D9 shared report assembly

Previous 8781f47 MA 49258671609/D5 49258671514/Pilot 49258671652/wave 49258671513 success; UI 49258671520 failed only on asynchronous dialog close assertion (151546762271), now waits for detach. Reopened approved 25/26 archive. Shared synthetic workspace only, common briefingPeriod and lineage, direct date range, period registration and prior roots, selected evidence and manual stance labels, optional synthetic reference validated, latest market review explicitly insufficient; actual data not linked. Immutable in-tab report versions and exact local file, search by type/range/keyword, overview daily reader same renderer. No private vault reads, automatic email, real data/DB writes. Notice selection contract reuses alertView but actual alert source not connected; existing private briefing preserved. 21 partial rows, 587/OP retained. Existing generated production reports not established. Report feedback/copy, actual collection, server archive, report reservation binding, print and genuine source validation remain. New 3 unit and three-width browser tests pending. No main/TEST/DB change.


## D9 common alert/report database review

Prior 9ac3a4a UI 49259368833/Pilot 49259368793/wave 49259368845 all success. Add review-only SQL extension after daily-alert-receipt-rls.sql; not a migration. Public notices/reports visible only to active members and not future-dated, immutable to browser, version chain; research-only and market review insufficient. Individual version read and daily receipt separate; owner-only preference, no recipient email. Server-day and expected user RPC, claim only active unread important latest, uniqueness existing daily table, legacy unscoped RPC execute revoked. Snapshot cap rejects overflow; direct column-limited inserts remain RLS guarded. Shared text V2 unchanged. Disposable test checks two members, inactive/anon, direct empty claim, duplicate, version update and isolation. Trusted publication, source/lineage, chronology, real DB membership and cross-tab race stress, client adapter and mail reservations not yet verified; no live DB/deploy/mail. 9 partial rows, 587/OP preserved, new CI pending.


## D9 common review session adapter

Prior 2ecbf94 isolated RLS 49259957815 and Pilot 49259957797 passed. Add report bounded literal search RPC and owner-only preference read/set (no email), existing fixture extended. Disabled-by-default injectable existing Supabase client; expected uid + member gate before and after operation, synchronous auth event invalidation/unsubscribe, caller clear callback, fail closed/no automatic retry, no client/key/storage creation. Shared read transport reused, PostgreSQL microsecond timestamps normalized to UI milliseconds, strict module type. Alert preview does not claim; explicit authority methods fit prior controller. No active page binding; actual visible data clearing must be wired/tested in later UI activation. 5 mock unit cases, SQL tests, 7 partial rows, 587/OP preserved. Actual Supabase/TEST unchanged. Next weekly server reservation and guarded UI binding, no producer or delivery enabled.


## D9 weekly reservation database review

Prior 1b481ed RLS 49260599854/Pilot 49260599730/UI 49260599867 success. Review-only private schema, owner-only invoker functions with explicit grants revoked, no worker role or live DB. Unique (user,KST Monday week,attempt) and preference row lock serialize reservation against opt-out and other reservations; original report version FK, weekly research-only insufficient review at/after supplied due time, recent period end and latest visible version. Due date/time supplied only by trusted fixture; not a chosen sending schedule. At most two attempts, second only confirmed-not-sent with same report/version/schedule and current consent. Simulated sent or uncertain blocks retry; outcome settles once; no emails/addresses/provider/scheduler. Actual target membership check at reservation and dispatch, provider reconciliation/idempotency, concurrent multi-connection stress, real immutable report source and approved schedule/cost required before activation. Six partial rows; 587/OP preserved. SQL fixture pending; no TEST/main/Supabase change. Next guarded shared UI binding and data supply.


## D9 server review UI candidate

Prior 56aaa05 isolated SQL 49261152276, Pilot 49261152135, UI 49261152280 all success. Explicitly mounted injected session panel, no automatic activation; alert preview and explicit read, bounded report/shared search, explicit owner preference confirmation, no popup claim/delivery, no fallback. Auth invalidation clears DOM and rejects late results. Four synthetic DOM test cases added; actual browser login page wiring, mobile browser test, dispatch eligibility, multi-connection stress and data provenance remain pending. Traceability five rows partial; 587 retained; OP unchanged. No main/TEST/live DB/email changes. New CI status pending verification.
