# 1.5단계 공식 원천·수집 승인 경계 (2026-12-26 KST)

기준: [확정 설계 b576ad7](https://github.com/whsmac/investlab-test-pages/blob/b576ad7/docs/phase15-market-trends-design-20261225.md), [기존 승인 원장 2026-12-21](https://github.com/whsmac/investlab-test-pages/blob/7f08694971afc20c2d5c7272f63cec567514375a/docs/phase2/hansuk-approval-1-5-20261221.json), [항목별 진행 대장](./phase15-parity-progress-20261226.md). 이번 확인은 공식 문서·이용조건 확인이며 신규 관측값의 수집/적재/재검증을 수행하지 않았다. 아래는 승인 요청 후보이며 사용권 확정이나 공동 이용 허가로 간주하지 않는다.

| 대상 | 공식 근거 (확인일 2026-12-26 KST) | 연결 조건·정의 | 판정 |
|---|---|---|---|
| 연준 총자산·지급준비금·TGA·국채 보유 | [Board H.4.1 DDP](https://www.federalreserve.gov/datadownload/Choose.aspx?rel=h41), [H.4.1 release](https://www.federalreserve.gov/releases/h41/), [Board disclaimer](https://www.federalreserve.gov/disclaimer.htm) | 기존 3종 저장본 우선, 실제 결측만. 국채는 H.4.1의 미국 국채 직접보유 정의(전체 증권·SOMA 시가 혼용 금지). 주간 관측 정의를 트래커와 대조; TGA 주간과 일간 임의 대체 금지. DDP 개별 패키지 생성 기능은 2026-11-12 폐지, 사전 구성 다운로드 2027-03-31/페이지 2027-07-01 제거 예정(공식 공지 기준); 공식 release archive/SDMX XML 대체를 검토하되 전체 대형 ZIP 반복 다운로드 금지. | 본인 기존 읽기 3종 유지; 새 국채 필드/누락 보강 수집 승인 대기 |
| 기준금리 목표범위 | [Board Open Market Operations](https://www.federalreserve.gov/monetarypolicy/openmarket.htm), [Board disclaimer](https://www.federalreserve.gov/disclaimer.htm) | 기존 FOMC 표본 7건 유지. 목표범위 공식 상·하한, 변경 효력일/발표일 구분. 전체 변동일과 최초 시작 상태가 확인돼야 step 표시. | 완전한 최신 구간의 새로운 수집 승인 대기 |
| 미국 국채 2년물 | [Treasury methodology (2025-02-18)](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/treasury-yield-curve-methodology/), [공식 일별 금리](https://home.treasury.gov/resource-center/data-chart-center/interest-rates/TextView?type=daily_treasury_yield_curve) | 보간된 명목 CMT/par yield, 실제 거래 체결금리 아님. named 2 Yr만; 기존 2024~25 공백 및 2026-12-14 이후 실제 게시분만 후보로 판단. 기존 10년물 경로 변경 금지. | 기존 개인 저장본 재사용 유지; 누락 1회 수집 범위 승인 대기 |
| CPI 전체/근원 · PPI 전체/근원 | [BLS API terms](https://www.bls.gov/developers/termsOfService.htm), [BLS 개발자 안내](https://www.bls.gov/audience/developers.htm) | 원천 series ID, 계절조정/비조정, 기준월, 단위, 근원 PPI 제외 범위가 정확히 트래커 정의와 일치할 때만. 원천/수집 날짜 및 BLS 이용조건에 따른 안내, 로고 금지, API 제한 준수. 과거 실업률 승인으로 신규 물가 수집을 확대하지 않는다. | 새 4종 수집 승인 대기, 정확한 근원 정의 미일치 시 보류 |
| ON RRP · SRF | [NY Fed Markets Data APIs](https://markets.newyorkfed.org/static/docs/markets-api.html), [NY Fed Terms](https://www.newyorkfed.org/privacy/termsofuse.html) | 두 시설별 실사용/낙찰액·시간·관측일 구분(오퍼 한도·잔액 정의 혼용 금지). API 문서가 검색되나 직접 열람의 규격 본문은 확인 불가로 endpoint/필드 미확정. NY Fed 제3자 자료 권리 및 면책 등 조건 준수 필요. | 약관 및 정확한 API 검증·별도 범위 승인까지 보류 |
| SOFR | [NY Fed SOFR 설명](https://www.newyorkfed.org/markets/reference-rates/sofr), [NY Fed Terms — Reference Rates](https://www.newyorkfed.org/privacy/termsofuse.html) | 담보부 익일물 원천. 공표일과 관측일 구분. 원천의 지정 고지/면책문 전체를 출처 표시와 별도로 정확히 포함할 수 있는지 검토 및 이용조건 동의 필요(일반 출처 링크로 대체 금지). | 별도 약관/승인 전 보류 |
| PCE 전체/근원 | [BEA PCE](https://www.bea.gov/data/personal-consumption-expenditures-price-index), [BEA API guide (2024-11-14)](https://apps.bea.gov/API/docs/) | 월별 공식 정의 및 원래 지수 수준·변화율 구분, 수정판 보존. API는 등록 UserID 필요; 현재 등록·자격증명 변경 승인 없음. 키 없이 사용 가능한 공식 다운로드 후보의 정확한 표/정의·이용조건 확인 후 별도 요청. | 새 접근·수집 승인 전 보류 |
| M2 | 기존 12-21 승인 원장, 기존 배치 02/06 | 직접 Board H.6의 기존 개인 archive/승인된 공표 기반 반복 경로만. 기존 원본·판본 재사용, 다른 저장본·FRED·공동 공개 금지. | 기존 승인 범위 내 진행 가능; 신규 승인 요청 아님 |

## 결정 요청 A — 1회 결측 보강 범위 (미승인)

위 첫 4행의 10개 지표: H.4.1 네 종 + 기준금리 목표범위 + 명목 2년물 + CPI/PPI 네 종. 기존 저장본을 우선 사용하여 최근 3년 표시를 위한 **실제 결측 날짜 및 필드만** 보강(월별 전년비 산식에 필요한 선행 최대 12개월은 필요한 경우만, 기존 저장자료 우선). 수치·정의·이용조건 확인 및 공표/가용시각/원천/추정여부/판본 보존이 가능한 범위로 제한한다. 기존 승인된 TEST Supabase Hansuk 개인 저장 경로만, append-only, raw 공개 업로드 금지. 필요한 원천 권리 불확실/정의 불일치, 권한·스키마 변경 필요 시 해당 부분 정지. 새로운 자동 수집·공동 서비스·TEST 배포·main·외부 메신저/이메일 실발송·유료/키/계정/권한 변경 미승인 유지. NY Fed, BEA, 민간 제공자, VIX/VXN 및 ICE/FINRA 제약은 이 요청에 포함하지 않는다. 권리 모호한 데이터는 Hansuk 동의만으로 권리를 해결했다고 해석하지 않는다.

다음: 승인된 M2 경로의 누락분 및 소비 연결은 기존 승인 내 계속, 다른 항목은 기존 자료와 UI 구조만 계속 개선할 수 있다. 10개 신규 범위는 승인 후 기존 저장 인벤토리 대조부터 시작(재수집/재검증 최소화). 항목별 완전 패리티는 트래커 실제 나란히 비교 전까지 미완료.

## Hansuk 추가 지시 — 2026-12-27 KST

결정 요청 A의 10개 지표 **Hansuk 결정 대기·보류 확정**. 승인 전에는 신규 결측/필드 수집을 시작하지 않는다. 정확한 ID: fed_assets, fed_treasuries, bank_reserves, tga, fed_target_range, us2y, cpi_headline, cpi_core, ppi_headline, ppi_core. 기존 자료 명시 읽기와 순수 구현·검증은 계속하며 승인 범위(Supabase 개인 연구 저장, 12-21 원장의 미국 5종 반복 수집 조건·원천 권리)를 그대로 유지한다. 기존 원천 자료 읽기와 새 원천 수집은 별개의 판정. 결정 요청을 반복하지 않고 독립 구현 우선. 권리 보류 및 2.5/배포/실발송/권한·결제·자격증명 변경 제한 유지.

## Hansuk 후속 지시 — 2026-12-27 KST (배치 34)

공식 10종 결정 대기 상태 및 기존 승인 범위를 그대로 유지한다. 승인 버튼을 누르지 않고 신규 수집을 시작하지 않는다. 실제 개인계정/RLS/사용환경이 필요한 검증도 보류. 추가 독립 개발 작업이 확인되지 않으면 중단하고 [재개 조건](./phase15-resume-gates-20261227.md)만 기록한다. 2.5·TEST 배포·main 병합·실제 발송 금지.

## 2026-12-27 Hansuk 후속 1회 승인 집행
이전 결정 대기 기록의 10종에 한해 명시적인 1회 승인으로 집행하였음. [집행·저장 기록](./phase15-official-gap-intake-20261227.md). 9종 보강 완료, 근원 PPI 정확 제외 정의 미확정 보류, 추가 수집 및 신규 스케줄/공유 금지. 다른 원천/이용권리 및 기존 승인 범위 유지.

## 2026-12-27 Hansuk 전체 트래커 정기수집 추가 승인
[신규 승인 및 실행 계약](./phase15-recurring-collection-20261227.md)이 위 1회 한정 추가수집 차단을 대체한다. 47지표 등록 범위에서 기존 경로 6, 신규 조건부 정기 9, 원천/정의/권리 보류 32; 보조 금 기존 경로. 기존 승인 M2/CFTC 작업 재사용. 권리 확인 전 수집 금지, 개인 Supabase 저장만, 공유/TEST/main/2.5/실발송/권한등 기존 금지 유지.
