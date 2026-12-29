# B215 · Hansuk 전체 지표 자동수집 승인 조건 및 실행 사전검사

2026-12-29 KST. B214 (97300e986c07a5eb827655acd8e1e818501b1137) 이후. Hansuk의 이번 명시 승인:
공식 10종에 국한하지 않고 형님 트래커 47개 전체를 각 공표 주기에 맞춰 정기 확인/신규 수집.
기존 저장본·1단계 수집 경로를 우선 재사용하고 새 관측/정정/자동화 이후 누락분만 추가한다.
공식 출처 우선, 정확 정의 및 원천 약관·이용권리 확인 후 허용된 범위만 수집하고 불확실한 항목은 보류.
기존 본인 Supabase research_reference 개인 연구 범위 및 공유 제한, 실패·누락·정의 변경 기록/보고.
**이 조건은 B197~B214의 "권리 확인 대기 없음" 문구보다 우선한다. 원천 확인 대기 때문에 다른 지표의 수집을 중지하지 않는다.**
기존 보관판은 불변, VIX는 Yahoo ^VIX 일별 정규 종가 우선(권리·정의 확인 전 원표 자동 요청 금지), VXN 제외.
실제 서버 교체, 기기·트래커 대조, 실발송, TEST 배포, main 병합, 2.5, 비용·자격증명·권한·스키마·공유 변경 금지.

## 기존 예약 및 실행
기존 INVESTLAB 공식 지표 수집 태스크는 활성, 매일 07:30 KST, 다음 2026-12-30 07:30 KST.
별도 M2/CFTC 태스크는 신규 복제·일정 변경 금지, 기존 경로 재사용.
07:30 이전 원천 요청 금지(B96). 예정일을 실제 발표 또는 실행 성공으로 보지 않는다.
47개 대장에서 기존 저장·재사용, 미공표, 동일판, 신규 저장·독립 readback, 실패, 권리/정의 보류를 구분한다.
기존 수집 결과를 갱신 상태/패리티로 과대 판정하지 않는다.

## 계정 수집기에 실제 요청 전 가드
`scripts/phase15-account-collect.mjs`의 실제 네트워크 로더는
`scripts/phase15-source-gate.mjs`를 통해 요청마다 원천 경로를 검사한다.
예약 실행자가 최신 같은 SHA 코드 및 local imports를 준비한 다음 아래 절차를 자동 수행한다.
1. 47개 worklist의 기존 보관·1단계 재사용·공표 여부를 우선 확인한다. 원천 공식 약관,
   데이터 소유자 별도 고지, 자동 접근 및 본인 연구용 저장 가능 여부와 해당 지표 정의(단위·시각·공표·관측)
   를 검토한다. 기존 명확한 근거를 재사용하되 최신 변경·새 공급자·추정/보도/정정 신호는 재확인한다.
   신규/정정 후보에 필요한 원천만 진행하며, 근거가 없거나 접근 불가인 원천은 독립 보류한다.
2. `--seen-query`를 기존 소유자/계정 범위에서 전체 성공적으로 읽은 JSON 배열 파일을
   `PHASE15_SEEN`에 지정한다. 조회 실패·부분 결과 대신 빈 배열을 작성하지 않는다.
   실행기는 해당 파일 미지정/잘못된 JSON/키를 거절한다. 기존 본인 확인·CAS/독립 readback 규칙 그대로.
3. 검토 근거를 담은 **당일 KST** private JSON을 임시 경로에 저장하고 `PHASE15_SOURCE_GATE`로 지정한다.
   예시는 합성 원천으로 실제 사용 불가:
   ```json
   {
     "schemaVersion": 1,
     "runDay": "2026-12-30",
     "rules": [
       {
         "origin": "https://source.example",
         "path": "/data",
         "match": "exact",
         "query": {"id": "A"},
         "decision": "eligible",
         "termsUrl": "https://source.example/terms",
         "automatedAccess": true,
         "privateRetention": true,
         "definitionVerified": true,
         "definition": "A 시리즈 일별 정규 종가, 포인트, 거래소 기준일",
         "reason": "실제로 확인한 허용 조항 및 해당 데이터 정의 근거"
       }
     ]
   }
   ```
   각 권한은 정확 origin/path(동적 기사 discovery만 필요한 최소 디렉터리 prefix: 끝에 /),
   공통 API는 series ID 등 query의 고정 식별자를 사용한다. 여러 긍정 규칙의 겹침은 허용하지 않는다.
   `rights-hold` 또는 `definition-hold`와 사유를 명시할 수 있으며 긍정 규칙보다 우선한다.
   승인에는 자동 접근·개인 보관·정확 정의 3개의 명시 확인과 근거 URL/설명이 필수다.
   가드는 실제 약관을 자동 해석하는 것이 아니므로 실행자는 확인하지 않은 사실을 true로 작성하지 않는다.
   manifest 미제공은 빈 허용 목록(재사용은 유지, 실제 요청 0), malformed/다른 날짜는 실패.
4. 동일 URL의 성공 응답을 같은 실행 내 메모리에서 재사용하고 실패는 다음 독립 재시도를 허용한다.
   허용된 요청 및 차단된 요청은 stdout `sourceGate.requests`의 origin/path/status/count로 기록.
   query 값·원문·개인 키 미출력. 기존 audit와 함께 held 원천과 사유를 각 지표 대장에 연결한다.
   표준 원천/개별 보도 및 다른 별도 collector도 동일한 사전 확인 정책 준수(이 CLI 가드가 전체 태스크의
   모든 도구 호출을 기술적으로 강제하는 것은 아님). 실제 저장 전 권리/정의 변경 및 source license
   안내 변경을 다시 검증한다. 원본 미확인·불일치·권리 미확정은 저장하지 않는다.
5. 기존 개인 저장 및 읽기 검증 후 신규 exact metadata만 GitHub에 남기며 manifest 원문, SQL, 원시 자료는
   저장소 외에서만 사용하고 임시 파일 삭제.

## 조건 재확인 (약관·정의 문서만, 원시 자료 재입수 없음)
- FRED [서비스 이용조건](https://fred.stlouisfed.org/legal/terms/)은 개인/비상업적 사용을 허용하되
  제3자 저작권과 추가 제한 및 적절한 출처 표시, 서비스에 지장을 주는 수집 금지 조건이 있다.
  [API 별도 조건](https://fred.stlouisfed.org/docs/api/terms_of_use.html)도 원천 권리를 대체하지 않는다.
  [NASDAQCOM](https://fred.stlouisfed.org/series/NASDAQCOM/), [VIXCLS](https://fred.stlouisfed.org/series/VIXCLS/),
  [ICE HY OAS](https://fred.stlouisfed.org/series/BAMLH0A0HYM2) 각각 공급자/지수 정의·고지를 별도로 점검한다.
  FRED 전체를 일괄 허용/거부하지 않는다. 이번 검토는 새 자동 DB 저장 권한의 포괄 확인이 아니다.
- Yahoo [API 이용조건](https://legal.yahoo.com/us/en/yahoo/terms/product-atos/apitnc/index.html)은 API 접근과 라이선스에
  관한 별도 계약이다. [일반 약관](https://legal.yahoo.com/us/en/yahoo/terms/otos/index.html) 문서 검색은 됐으나 전문
  접근 확인 실패. 비공식 chart 경로의 자동 수집·개인 보존의 정확한 허용 근거를 이번에는 확정하지 못했으므로
  신규 원표 요청은 rights-hold로 시작하고 적격한 공식/공개 개별 보도 대안은 정의와 출처 및 권리 확인 후 별도 처리한다.
  기존 VIX 저장값, 원천 구분 및 Yahoo 우선 원칙은 변경하지 않는다.
- 나머지 B214의 동일 정의 미확보 3종(공급사 기말 반도체 재고 수량, Nasdaq-100 CY2027 순이익률, CDX HY 실제 종가)은
  정확 출처·정의·기준일 확인까지 보류. 보고·전망·거래 집계 대안을 실제 수치로 승격하지 않는다.

## 검증
B214 실제 47 지표 / 59 항목 / 354칸 기준 유지: 75 통과, 26 불일치, 253 추가 확인, 0/59 정식 수용.
B215는 원천 요청 사전 차단, 해당 경로/시리즈 오용 방지, 다른 경로 진행, 실행 내 중복 응답 재사용,
실패 재시도, checkpoint 필수화를 합성 시험 6개로 확인. 전체 로컬 655/655 통과, 실패·건너뜀 0.
실제 원시 자료 신규 요청/수집, DB 쓰기, 예약 수집 실실행, 트래커·로그인·휴대폰 대조 없음.
