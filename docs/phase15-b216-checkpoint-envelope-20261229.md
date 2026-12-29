# B216 · 본인 체크포인트 전체성 확인 및 중복수집 차단

기준 B215 dbde0e8cc6095984e0134a2cc85ef4d3be106ca9. 2026-12-29 KST.
Hansuk 신규 자동수집 승인 조건과 B215 권리/정의 원천 사전검사 유지.

B215에서 PHASE15_SEEN 필수화는 했으나, 기존 `--seen-query`에서 본인 보관 대상이 진짜 없을 때와
보호 owner 조건(단일 pilot owner 및 기존 30조각)이 충족되지 않을 때 모두 빈 키 배열이 가능하다.
부분 결과나 등록된 경로의 revision/format 불일치로 키가 빠지면 기존 데이터를 다시 요청할 가능성이 있다.

## 실행 절차 정정 (B215의 2번 및 과거 --seen-query 지침보다 우선)
1. 같은 SHA에서 `node scripts/phase15-account-collect.mjs --seen-envelope-query`를 실행해 제공되는 **읽기 전용 SQL**을
   기존 승인된 Supabase 본인 영역에서 실행한다. 기존 owner singleton/30조각 조건과 기존 저장 경로를 유지한다.
   새 테이블, 정책, SQL 함수, 계정, 권한, DB 변경은 없다.
2. SQL은 원문/관측값/owner ID를 반환하지 않으며 딱 한 행의 `checkpoint` JSONB를 반환한다.
   실제 성공한 결과의 checkpoint 객체를 변경/재구성하지 않고 임시 파일에 저장해 PHASE15_SEEN으로 지정한다.
   `ownerCount=1`, `candidateCount=keyCount=keys.length`, 정확 형식/유일한 키를 모두 확인한다.
   아래는 **합성** 정상 구조 예이며 실제 계정 결과가 아니다.

   ```json
   {
     "schemaVersion": 1,
     "ownerCount": 1,
     "candidateCount": 0,
     "keyCount": 0,
     "keys": []
   }
   ```

3. 한 행을 확보하지 못했거나 ownerCount 0/2, 등록 key prefix에서 revision/format 불일치,
   malformed/중복, 잘린 배열 등 불일치가 있으면 account collector 호출/신규 쓰기를 멈추고
   해당 경로의 체크포인트 오류를 보고한다. 기존 저장된 자료를 새로 다시 요청하지 않는다.
   다른 독립 원천 그룹은 자신들의 기존 정확한 checkpoint/receipt 및 B215를 적용해 계속한다.
4. 옛 key-only `--seen-query`는 읽기 진단용으로 유지하되 본 실행의 PHASE15_SEEN에는 배열만 넘기지 않는다.
   실제 런타임 `sourceGate`와 `checkpoint.ownerCount/keyCount` 집계는 일일 대장 및 중복 방지 확인용이며
   실제 저장·독립 readback 성과는 별도 보고한다. 원문, 개인 자료, 키 목록, SQL을 GitHub에 넣지 않는다.

## 검증 범위
신규 3개 합성 시험: SQL 단일 집계/보호 scope 유지, 적격 빈 결과와 실패를 구분,
부분/형식/중복 checkpoint 실패. B215 기존 6개 포함 전체 회귀 658/658 통과, 실패·건너뜀 0.
실제 Supabase 실행/DB 변경/예약 실행/실기기·트래커 대조는 없음. 실제 서버 및 트래커 수용 증거를 위 작업으로 승격하지 않는다.
47개 지표, 59개 항목, 354칸(75 통과·26 불일치·253 추가확인), 정식 수용 0/59 그대로.
금지 경계 유지. 
