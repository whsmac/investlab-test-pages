# 17-1 · 17-7 기관·투자자 동향의 기존 CFTC 보관본 조회 연결
2026-12-25 KST. 직전 [7b080ae](https://github.com/whsmac/investlab-test-pages/commit/7b080ae08d3467f946b226ddf36e36d49d1e5a38) UI [51722883434](https://github.com/whsmac/investlab-test-pages/actions/runs/51722883434) (job 159893524322, offline browser 회귀 단계 포함 성공), Pilot [51722883457](https://github.com/whsmac/investlab-test-pages/actions/runs/51722883457) 성공. 이 근거로 직전 21-12 승인 공식 SEP 공통 참조 구현의 회귀를 연결한다(21-12 전체 판정·운영수용 아님).

- 기존 실제 보관본 근거: [16-3 확정 근거](decision-20261225-tff-16-3.md), [5개 주체의 원문·정합성·저장·화면 대조](candidate-bundle-20261225-tff-five-categories.md). 관측 기준일 2026-12-16/21, 실제 확인 2026-12-25; [CFTC 12-16 아카이브](https://www.cftc.gov/sites/default/files/files/dea/cotarchives/2026/futures/financial_lf121626.htm), [12-21 확인 당시의 CFTC 최신 발표 경로](https://www.cftc.gov/dea/futures/financial_lf.htm) (변동 가능). 12-23 15:30 ET는 예정 시각만; 실측 최초 가용 시각 아님. 실수치 재공개·원본 재수집·실 DB 재조회 없음.
- 기관 동향 탭에서 명시 동의 후 기존 TEST 계정의 TFF 관측 2개 및 보완 문서 1개만 기존 인증·owner/module/key 범위 SELECT로 연결한다. M2 조회 없음, 새 인증/권한/DB 변경 없음. 보완 문서가 없으면 자산운용사만 표시; 전체 5개 주체 확보로 표시하지 않는다. 로컬 기존 JSON도 인증되지 않은 대조로 표시하며 TFF만 노출한다.
- 탭 이탈·접기·계정 및 연결 변경·화면 전환 시 개인 값 해제; 선물 포지션과 현물 순매수/실제 거래량/헤지 의도 구분. 모델/위험판단/기관 전망 일치 점수 없음. 13F 및 신규 자료 수집 없음.
- 2026-12-25 로컬 합성 [76/76 단위시험](../../../tests/us-five-monitoring-panel.test.mjs) (기관 collection/registry/filings 포함, 실패 0) 통과. 신규 [기관 탭 합성 Chromium](../../../tests/investor-filings.browser.test.mjs)은 후보 GitHub CI 대기. 실제 계정·실기기 수용시험의 대체 근거가 아니다.
- 17-1 잔여: 5탭의 실제 기관 시장지수 전망/성과 자료 및 종합 활성 경계. 17-7 잔여: 실제 주체별 주식 보유/거래·전망과 독립 주체 관계, 기업행위·투자목적 검증 및 실제 사용자 인수. 21-12 공통 자동화 잔여(13 생산자, 전 모듈 연계·실데이터 검증/운영); 이번 수동 승인 조회를 자동 연계로 판정하지 않는다. 동일 항목 새 증거 없으면 재보완하지 않는다.

개발 완료 370/587, 핵심 57/73, 운영수용 0, 실사용 TEST 준비 미도달. [판정 및 TEST 검토 기준](../TEST-REVIEW.md). 25-50 및 TEST 배포/main merge/실제 이메일·문자·카카오/승인 외 수집/결제·자격증명·권한/모델/OP-01~57, 1.5·2.5 구현 착수 보류 유지.
