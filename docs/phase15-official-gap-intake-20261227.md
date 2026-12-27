# 1.5단계 공식 10개 1회 승인 및 누락자료 보강 — 2026-12-27 KST
기준 HEAD [2cf25ae](https://github.com/whsmac/investlab-test-pages/commit/2cf25ae54f1f6384fb4b3f09458005a7843e69b4), 확정 설계 b576ad7. Hansuk의 명시적 후속 1회 승인으로 배치 34의 공식 10개 수집 승인 대기만 해제. 기존 저장/원자료 우선, 진짜 누락만, 최근 3년 및 전년비 선행 구간, 기존 개인 연구용 Supabase 범위, 신규 반복 수집/공유 금지, 정의·약관 모호 시 보류. 기존 5종 승인 유지. 개인 실제 계정·실브라우저/트래커 대조는 계속 보류.

## 집행 및 증거
2026-12-27 existing TEST Supabase research_reference 메타데이터에서 본인 소유자 singleton, RLS 및 FORCE RLS, anon SELECT/INSERT 차단 확인. 본인 실제 로그인에 의한 RLS 확인은 아님. 기존 총자산/지준/TGA의 2023-12-13~2026-12-09 157개 수요일, 명목 수익률의 2000~2023 및 2026-12-14까지 6,242 원천행(최근 구간 250행) 확인. 해당 저장 행 재수집/재저장 없음. 기존 Library H.4.1 CSV의 SHA와 이미 기록된 원천 SHA 일치 확인, 부족 국채 보유 필드 157개만 추출. 원자료·사용자 식별자 GitHub 비공개.

| 항목 | 추가 보존 행(원천 관측 수와 수용 판정은 별개) | 범위 및 원천(2026-12-27 확인) |
|---|---:|---|
| 총자산/지준/TGA | 각 1 | 2026-12-16 수요일 잔액, [H.4.1 2026-12-17 발표](https://www.federalreserve.gov/releases/h41/20261217/) |
| 연준 국채보유 | 158 | 2023-12-13~2026-12-09 기존 CSV 157 + 12-16 신규 1, [H.4.1](https://www.federalreserve.gov/releases/h41/) |
| 목표범위 | 8 | 변경 효력일 2024~2026-12-10, [Board open market operations](https://www.federalreserve.gov/monetarypolicy/openmarket.htm); 2023-07-27 기준은 [기존 선별 표본](./phase2/fomc-source-samples-20261215.json) 재사용 |
| 2년물 | 507 | 2024:250, 2025:249, 2026-12-15~24:8, [Treasury 공식 XML feed](https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml), [방법론](https://home.treasury.gov/policy-issues/financing-the-government/interest-rate-statistics/treasury-yield-curve-methodology) |
| CPI 전체 | 88 | NSA 2022-11~2026-11 49월, SA 2023-09~2026-11 39월; 각각 2025-10 원천 결측 1 포함, [BLS API](https://www.bls.gov/developers/api_signature_v1.htm) CUUR0000SA0/CUSR0000SA0 |
| 근원 CPI | 88 | 동일 월 범위 및 각 결측 1; CUUR0000SA0L1E/CUSR0000SA0L1E, [BLS CPI](https://www.bls.gov/cpi/) |
| PPI 전체 | 88 | 동일 월 범위, WPUFD4/WPSFD4, [BLS PPI](https://www.bls.gov/ppi/); 잠정치 원천 주석 보존 |
| 근원 PPI | 0 | BLS [PPI 시리즈](https://www.bls.gov/ppi/)에서 식품·에너지 제외와 식품·에너지·무역서비스 제외 정의 구분; 트래커 기준 확인 대기, 신규 수집 안 함 |
| 합계 | 940 | 9개 지표, 18개 문서(157행 기존 파일 필드, 783행 신규 공식 자료, 원천 결측 4행 포함) |

- 실제 원천 요청: Treasury XML 3개 기간 각 1회 HTTP 200(2026-12-27 수집), BLS unregistered v1 6개 시리즈 1회 POST(2022~2026 연도 단위 요청 후 필요한 월만 선별); BLS NSA 선행 2022-11 3행은 같은 응답에서 추가, 재요청 없음. H.4.1 12/24 발표 직접 확인 실패, 12/23 기준 관측 미확인으로 기록; 확인된 12/16 이후 추정·채움 없음. FOMC 마지막 변경 효력일 이후 현재 적용 연장 검증 없음.
- [Fed 이용조건](https://www.federalreserve.gov/disclaimer.htm), [미국 정부 저작권](https://www.copyright.gov/title17/92chap1.html), [BLS 이용조건](https://www.bls.gov/developers/termsOfService.htm), [BLS v1](https://www.bls.gov/developers/api_signature_v1.htm), [Supabase RLS](https://supabase.com/docs/guides/database/postgres/row-level-security) 및 [변경기록](https://supabase.com/changelog) 2026-12-27 확인. BLS 고지 원문: BLS.gov cannot vouch for the data or analyses derived from these data after the data have been retrieved from BLS.gov. BLS 원천에서 읽은 날 표기. 자료 공유·모델·PIT 사용 금지.
- 기존 테이블 investlab_phase2_documents / research_reference / revision 1 / private-descriptive-only. 승인 토큰 HANSUK_PHASE15_OFFICIAL_20261227_ONCE. 15문서 937행 삽입 후 동일 BLS 응답에서 필요한 3문서 3행 추가. 18/18 문서 전체 JSONB 동일성 및 revision 1 실제 readback 확인. 기존 키/관측 충돌 방지, ON CONFLICT DO NOTHING; update/delete/DDL 없음. 저장 필드: 원천 관측/효력일, raw value, 수집시각(확인 가능 시), 원천발표일(확인 가능 시), 출처/약관, 추정 여부, 원천 SHA 및 정규화 행 SHA/버전, null/footnotes. 불명확한 시각 null; H.4.1/FOMC 웹 확인일만 존재. 기존 파일의 최초 수집시각 모름. 데이터가 정확한 JSON으로 보존되었음을 검증했으나 사용자 실제 세션/RLS 및 화면 표시 수용은 미검증.
- [고정 키 메타데이터](../src/market/phase15-official-gap-keys.mjs): 자료값 및 본인 식별자 미포함. 이 문서와 키 목록은 추가 수집 허가가 아니다. 1회 수집 완료된 9지표 추가 수집 금지, 근원 PPI 정의 확인 필요로 보류. 기존 5종 정기수집/개인 Supabase 승인 그대로. 신규 반복/공유/실발송/2.5/TEST/main/결제/자격증명/권한 변경 없음.

## 연결 검증 (배치 36, 2026-12-27)
- [전용 읽기](../src/market/phase15-private-archive.mjs) 및 [보강판 투영](../src/market/phase15-official-gap.mjs): 본인 명시 조회, 기존 정확 키 및 보강 정확 키만, user_id/module 일치, 인증 전후 동일, read-only. 18문서의 원천·판본·수집/발표 메타데이터·정규화 SHA/행·결측 검증, 기존 4종과 중복 없는 날짜 병합, 공백 보존, 공개 FOMC 표본의 기준 효력일만 재사용. 근원 PPI 보류. 현재 탭 이탈/저장 설정 변경 시 개인 자료 제거 및 공개 FOMC fallback 복구. BLS NSA 전년비와 SA 전월비/연율 분리, 원천 notice 및 실제 조회일 표기. H.4.1 미확인 상태 및 원천 수집 성공/읽기 분리; 발표시각/수집시각 불명은 계속 미확인.
- [신규 검증](../tests/phase15-official-gap.test.mjs) 및 [검토표](../tools/phase15-review-plan.mjs) 별도 저장 근거 9개(기존 개인 5개와 중복 4개). 전체 132/132 통과 실패 0, Node 24.24.0, 2026-12-27 KST. 이미 읽어온 18문서 내용을 비공개 로컬 fixture로 사용하여 9개 지표의 합성 DOM 표시 및 탭 이탈 후 8개 신규 개인값 제거/정책 공개 선별 표본 복구 1회 통과. 4개 기존 자료 미복원 조건에서도 부분자료 정상 표시; 실제 개인 계정/전체 기존+신규 개인 원천 통합 읽기/실브라우저·실트래커 판정 아님. 저장 원자료는 GitHub에 기록하지 않음. 이후 보관본을 재수집하지 않음.
