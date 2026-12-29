# B219 · 출처 검토와 47개 일일 대장 계약 정합

2026-12-29 KST. 기준 [B218](https://github.com/whsmac/investlab-test-pages/commit/aa478f970c04697cc0f5a9cb088391bb23543814).
Hansuk의 이번 추가 승인 문구: 공식 지표 10개뿐 아니라 형님 트래커 47개 전부 각 공표 주기에 맞춰 자동수집.
기존 자료/1단계 경로 우선 재사용, 중복 금지. 공식 원천 우선, 약관·이용권리·정확 정의를 먼저 확인,
불확실한 항목은 보류로 기록하고 가능한 항목은 진행. 기존 본인 Supabase 개인 연구, 공유 확대 금지.
실패/누락/정의 변경은 기록·보고.

B217~218의 트래커 기반 입수/정확한 소스·정의·관측일 표기와 B216 소유자 체크포인트, B218 전체 본문 readback,
CDX 순차 append·복원은 유지한다. 이번 명시 조건과 상충하는, **기존 "권리 확인 대기 없음"/권리 보류 불가 문구만
이번 승인으로 대체**한다. 별도 사용자 승인 대기와 불필요한 기존 근거 반복 조사 없이 현재 명확히 허용된 범위부터
계속한다. 과거 수집판·권리판·검증 증거는 수정하지 않는다.

## 기존 예약 적용 지침
- 기존 매일 07:30 KST, 47개 일일 점검과 공표 주기별 신규/정정/실제 누락만 처리; B96 시간 게이트 유지.
- 당일 동일 SHA의 B216 `--seen-envelope-query` 성공한 checkpoint를 `PHASE15_SEEN`으로 전달.
  기존 1단계·본인 저장·M2/CFTC 별도 경로와 실제 동일 판본을 재사용. 공유되는 동일 응답은 실행내 한 번 요청한
  원문을 재사용하며 실패는 해당 원천만 재시도. 새 비용/권한/계정 변경 금지.
- B215의 `PHASE15_SOURCE_GATE` 당일 private manifest를 이용한다. 기존 유효 근거는 재사용하되 변경/정의/수집
  가능 여부를 실제 확인한다. 빈/미제공 manifest에서 등록 공개 경로라는 사유만으로 요청하지 않는다.
  `createAccountSourceGate`는 **등록된 트래커 경로와** 범위에 맞는 eligible review 모두를 요구한다.
  FRED 공통 CSV 주소는 정확한 id, Yahoo 정확 ^VIX 경로는 interval=1d 및 includePrePost=false가 필요하다.
  공급자 전체 blanket 긍정 판단은 허용하지 않는다. 미확정 범위는 rights-hold/definition-hold로 기록하고
  다른 독립 원천 진행. 기존 B217 replay용 tracker 모드는 실제 예약 CLI 기본으로 쓰지 않는다.
  sourceGate.requests에는 공개 origin/path와 등록된 FRED series ID만 별도 기록한다.
  임의 query 값, 원시 수치, 자격증명·개인 키 미출력. 권리/정의 hold 또는 등록 실패/미검토는 실행 수집 성공이 아니다.
- 공식·개별 보도·curated 경로는 새 원자료 요청 전 sourceReview
  ({id,variant,sourceUrl,checkedOn,termsUrl,automatedAccess,privateRetention,definitionVerified,basis,definition})
  객체를 실제 검토 후 작성한다. id·variant·원천 URL·당일 KST·정확 정의·실제 이용근거가 일치해야 한다.
  `node scripts/prepare-phase15-recurring.mjs review`에 {id,variant,sourceUrl,retrievedOn,sourceReview} JSON을
  stdin으로 전달해 사전검사를 한다. 이는 문서화된 실제 검토의 구조 검증이지 약관 판단을 스스로 하는 것이 아니다.
  확인하지 않은 사항을 true로 작성하지 않는다. 불확실하면 해당 경로 보류.
- 신규/정정 저장계획은 B218의 실제 history를 결합한 뒤 `prepareReviewedRecurring(input)` 또는
  기존 CLI(이제 wrapper 사용)를 통해서만 생성한다. B218 CDX pending을 직접 import로 처리할 때도 이 wrapper를 적용한다.
  일반 `prepareRecurring`은 역사 비교·합성 시험용 유지. 과거 tracker-public-report의 rightsCheckedOn=null,
  sourceCheckedOn, kind, maturity, prints와 기존 dedup key·보호 SQL·정규화 payload를 소급 변경하지 않는다.
  실제 sourceReview 근거와 결과는 원천별 점검 기록에 안전한 URL/기준일/상태로 남기고 원문·키·SQL·후보·private
  manifest 전체를 저장소에 보존하지 않는다. 독립 exact readback 및 실제 수집 결과 없이 성공 receipt 불가.
  새로운 자료가 아직 나오지 않은 지표는 미공표, 원천 리뷰 보류는 보류, 실제 실패는 실패로 구분한다.
- 47개 일일대장 V2의 **2026-12-30 이후** 지표별 rights-hold/definition-hold를 다시 허용한다.
  정확한 원천 URL 필수, 미확정 관측일이나 receiptKey 생성 금지. 이미 정기 연결된 공식 지표라도 신규 판본에서
  권리·정의 변경이 있으면 보류로 기록 가능. 과거 대장은 불변, 기존 reuse를 권리 보류로 임의 재분류하지 않는다.
  일일 검증 및 예약 감사에서 rights-conditions-unresolved / definitions-unresolved를 attention으로 표시한다.
  모든 47개 항목 점검·저장 성공·실제 화면 수용을 별개로 보고. 이전 47/59·354 기준과 실패 기록 보존.
- VIX Yahoo ^VIX 일별 정규 Close 우선(정확 자동 접근/개인 저장/정의 검토 전 신규 원표 요청·저장 금지),
  VXN 범위 외, 다른 공급자가 Yahoo 결측을 대체하지 않는다. 반도체 기말 수량, NDX CY2027 전망 순이익률,
  CDX HY 지수 실제 종가는 B218 미확보 그대로; 자료 확인/정의 검토 전 대안 수치를 동일 값으로 승격하지 않는다.

## 개발 검증
B219 신규 7개 합성 시험: 실실행 경로 등록 및 정확 원천 검토의 교집합, FRED series 단위 audit, 불확실 계열
독립 보류, CDX/공식 sourceReview 사전검사와 저장 준비, 47개 일일대장 보류 처리, 감사 경고.
기존 B208 미래 권리 보류 금지 시험은 이번 승인에 따른 신규 보류 기록 조건으로 교체; 허위 관측·receipt 금지 유지.
전체 로컬 684/684 통과, 실패·건너뜀 0. 이 작업은 신규 원자료 요청/수집, DB 쓰기 및 실제 예약 실행 검증이 아니다.
실환경 47지표, 59항목 × 6 = 354칸 75/26/253, 정식 수용 0/59 및 B218 출처 조사 결과 그대로.
실제 서버 교체, 휴대폰/로그인 후 자동 복원, 트래커 새 자료/정기 실행 실제 결과 검증은 기존 Hansuk 시점 대기.
TEST, main, 2.5, 실제 발송, 계정·권한·비용·스키마·공유 범위 변경 없음.
