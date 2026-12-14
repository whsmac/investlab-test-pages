# D8 시장 종합현황 1차 — 2026-12-14

기준 `5c78336973bac9e19291ebb510ebd485b0ebb49f`. 관리표 D8 배정 03~08,11~13,23-234 직접 대조. 이번 03/04/05/06/08 부분 구현. 이전 D9 lookup Pilot 49253818279 성공; UI 49253818299, wave 49253818401 초기 진행 중. 다음 확인 필요.

- 기존 indexObservation / validateInflectionHistory 유지. 관측일 기준 calendar-month 범위 (월말 clamp), 1/3/6/12/36/60개월 선택. 관측 순서/양수 종가 검증, 20/60/120/240 관측일 SMA 선택, 기간 밖 직전 관측도 계산에 포함, 부족하면 null. 실제 거래일 calendar/원본/최신성 독립 검증 없음. 종가에 대한 최대/최소이고 장중 고저 아님.
- 20관측일 기준 날짜, 최근 1년 관측 최고 종가 대비, 동일값은 최근 발생일, 달력일 경과, 시작 자료 부족 표시. 차트 날짜별 상세/고저 표시. 나스닥100·S&P500 명칭.
- 시장 위험수준 상단 판단 보류. 발령일·기간·최근 3개월 이력 없음 명시. 정상/위험단계 판정 및 실측 경보, 자동 주문, 메일 없음.
- 신규 단위 3건 및 기존 3폭 브라우저 검증 확장. 관리표 5행 부분 갱신, 587/OP 보존. 실제 DB/TEST/main 변경 없음.
- 다음 D8: 07/11/12 실제 흐름과 과거 유사 사례 미래 경로 및 기간별 통계의 동일 모델·기준일 연동, 13 사례 상세 및 근거, 04/23-234 실제 위험 수준 검증·이력과 개인 현금전환 읽기전용 검토, D9/OP 유지. 고정 사후 자료를 실시간 예측으로 승격 금지.


## D8-2 continuous observed and descriptive scenario paths

Prior D8-1 UI 49254296646, Pilot 49254296627, wave 49254296601 completed/success. Replaced separate recent chart and four disconnected period charts/tables in local snapshot with one same-bundle, exact close/asOf anchored chart and selected-period summary. Observed line ends at anchor; selected supported A-D median historical paths start there and extend in index points, dashed. Future D+n candidate sessions, never fabricated calendar dates. 63/126/252 observed rows; missing observations remain gaps. Minimum existing 20 matches, path integrity and terminal check; E/F unavailable, no fake paths, no model promotion. Approved descriptive names from existing registry. Existing evidence, separate technical research and manual simulator reference retained. Basic period-linked table; distribution/mean/max/ratio and case detail next D8-3/4. Unit tests (3) and mocked worker browser at three widths; existing real local sample unit retained. 07/11 partial, 587/OP preserved. Actual data freshness, forecast issuance, rights, calendar and E/F not verified. No main/TEST/DB changes. New CI pending.


## D8-3 case distribution summary

Prior 3fc3855 UI 49254891743 and Pilot 49254891771 passed; wave 49254891703 failed at tests/wave-panel-browser.mjs:229 (legacy expected five tables, actual two). Replaced outdated layout count with six-model rows, all four period transitions, and distribution rows; no changes to scoring or thresholds. Calculate statistics directly from selected factorial case paths in local worker, require same count/horizon/median/frequency for display. Linear-interpolated empirical 10/90 percentiles, min/max terminal, mean, up/flat/down, baseline-relative extrema (include zero), within-period peak-to-trough drawdown, event counts (baseline threshold). 20-case minimum unchanged; no independent probability or actual prediction. Detail disclosure collapsed by default. Added unit/browser coverage and existing snapshot test, CI pending. 11/12 partial, 587/OP preserved. Next D8-4 historical case details then D8-5 risk. No main/TEST/DB changes.


## D8-4 selected case detail

Prior 3c73b2b UI 49255402837, Pilot 49255402829, wave 49255402756 all success. Added local collector for original ranked cases and deduplicated required feature rows only, exact path and nonoverlap check, no reranking or new evidence. Popup model/case choice (also individual insufficient cohorts, explicitly excluded from aggregate), observed historical chart, 20/60/120/240 SMA, normalized current/past anchor 100 with actual date correspondence and historical outcomes only, baseline extrema and MDD, prior-session macro comparison plus dates. 240 SMA descriptive, not model feature. Volume absent by strict wave packet format; no invention. Related synthetic file lookup preset ticker and historical anchor date, no semantic event match or verified availability. Unit tests and full sample browser extension, CI pending. 08/13 partial; 587/OP preserved. Next D8-5 risk evidence/history, D9, D10, OP. No main/TEST/DB changes.


## D8-5 risk review foundation

Previous 07a67f5 UI 49256170508/Pilot 49256170439/wave 49256170394 success. Reopened approved 14 text at 20cbe138 and 23-234. Existing point-in-time timeline reused in local-only capped packet (31 checkpoints/12k records/2MB), source binding and availability gates; declared assessment must match checkpoint, have support and counter indicator evidence and release condition. User-provided score mapped to approved initial research bands only, no automatic calculation, calibration, actual issuance, risk priority ranking, or alert. Separate research history 3 calendar months anchored on last checkpoint, gap not forward-filled, sampled checks not continuous duration. All 16 domains and 40 indicator statuses, raw change and streak. Synthetic fixture, manual local import; no data transmission or DB. Four unit tests + three-width browser, pending CI. 04/14/23-234 partial, 587/OP preserved. Remaining actual score acceleration/thresholds/validation and priority, actual 3-month risk history, cash conversion read-only and D9 integration. No main/TEST changes.


## D8-6 read-only cash conversion comparison

Prior da19314 UI 49257149700/Pilot 49257149762/wave 49257149717 all success. Add active authenticated portfolio panel outside retired risk template, use existing selected-account allocation and current valuation; no direct ledger/storage/network reads or writes, no order. Fixed link from overview/risk review, no sensitive context in URL. User chooses whole equity or one holding, proportional hypothetical conversion, independent negative/positive assumptions; non-target holdings, FX, cash fixed, no fees/tax/interest/slippage, no sequential recovery claim. Existing research-reference file optional and display-only, no index-to-security mapping. Clear on scope/valuation/auth changes, no default recommended ratios. Four arithmetic unit tests and isolated markup browser test at three widths; actual authenticated end-to-end and historical risk decision utility/fees/delay remain. 23-234/235 partial, 587/OP retained. No main/TEST/DB changes.
