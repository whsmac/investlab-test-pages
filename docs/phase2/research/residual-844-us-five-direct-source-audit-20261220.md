# 844차 — 미국 5개 지표 기존 직접 출처 자료 검토·주기/권리 게이트 보완 (2026-12-20)

- 개발 기준 HEAD 7422ad881b933eb1179ef7702419f3c2f02c1c57, 843차 통합 확인. 기존 원문 587, 승인 40 지표 등록부, 큐, 완료 장부 변경 없음. 개발완료 150/587, 운영수용 0; 추가 US-MON-01~05 개발완료 0/5 및 운영수용 0. 844차는 partial evidence.
- Hansuk 2026-12-20 지시: 다섯 지표 모두 US; 매일 아침 보고 없음. 2000년 이후·최근 3년 우선. 출처별 권리, 최초 공개 및 수정 이력 검증 전 실제 시점 연구/모델 적용 금지.

## 기존 업로드 A-01 기술검토
- [844 인벤토리 V2](../us-five-existing-inventory-844-20261220.json): Board 직접 H.6 M2 (H6/H6_M2/M2.M, 계절조정 십억 USD) 2000-01~2026-10 322개월, 결측·월간 공백 0; 최근 35개월 MoM/YoY 산출 가능 확인. 2000년 이전 492개 제외. 기존 ALFRED 2개는 README 선언 빈티지 메타데이터만(최근 36개), 수치 사용 안 함.
- CFTC TFF Futures Only Asset Manager/Institutional: ES 13874A, NQ 209742 각각 2006-06-13~2026-12-08 1,070개, 최근 155개; 순포지션/미결제약정 대비 순포지션 산출 가능, 정상 7일 변화쌍 각각 153, 과거 7일 초과 공백 11. 다른 계약 45,664행 제외. 현물 기관 순매수액 아님. 2026-12-14 기준 신규 주기 관측 없음.
- CFTC [공식 변경 공지](https://www.cftc.gov/PressRoom/PressReleases/9336-26): 2026-12-16부터 TFF 포함 COT 주 2회, 월/수 관측 후 수/금 15:30 ET 예정, 휴일 예외; 일정은 실제 공개시각 증거 아님. 기존 I26 등록부 원문 보존, 신규 모니터 경로만 관측일별 주기 변경.
- Board [이용 안내](https://www.federalreserve.gov/disclaimer.htm), CFTC [공개정보 조건](https://www.cftc.gov/sites/default/files/cftc/cftcprivacy.htm)과 [데이터셋 정의](https://publicreporting.cftc.gov/Commitments-of-Traders/TFF-Futures-Only/gpe5-46if/about_data) 대조: 직접 정부정보의 조건부 이용범위 안에서 기존 파일 개인 오프라인 기술검토만; 원본 제공 시점 및 해당 업로드 바이트의 독립적 출처 인증 미완료. 실제 경제지표 수치/파생 수치 원장·GitHub·CI에 게시하지 않음. 행 수/기간/파일 해시 등 검증 메타데이터만 기록.
- FINRA 기존 Excel 2개 동일 바이트, 시트/헤더 및 규정상 정의 확인. 목적별 이용조건·월별 실제 공표시각 미확인, 숫자 처리 금지. [FINRA 출처](https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics): 통상 다음 달 셋째 주, 피드 없음. [FRED/ALFRED 이용조건](https://fred.stlouisfed.org/legal/terms/) 개발 목적 제한 → ALFRED/HY 실제 개발 입력 차단, 합성 경로만. VIX/VXN 기존 권리·개인 독립 기술검토 범위 유지, 통합 모델/결합/재배포 금지.

## 구현과 변경 검증
- Python 오프라인 정확 시리즈/계약·형식·날짜·결측·산출가능성 감사; 네트워크/원자료 내보내기 없음.
- 5개 모니터: TFF 사전 주간/전환 이후 주 2회, 정확 계약 코드·Futures Only·Asset Manager/Institutional, 직접 H.6 정확 시리즈 식별; 원천별 관측 입력 제한 및 기존 공개/가용/수집·수정시각 게이트 유지. ALFRED 어댑터 관측 입력 차단, 합성만.
- 시장 종합현황: V2 자료 준비 메타데이터, 정확한 두 계약·기존/신규 주기 차이·FINRA 동일 파일·M2 직접/ALFRED 구분 표시. 실제 수치 및 시장 위험 판단 미연결, 자동수집/아침보고 없음.
- 후보 a24c030daad17fd8addf3ba11a08794b348cfff0; GitHub Actions [run 50597721336](https://github.com/whsmac/investlab-test-pages/actions/runs/50597721336), job 156125453179, exact checkout SHA 확인. Python 4, Node 42(원문 587/큐/40 registry/hold 포함), Chromium 브라우저 회귀 1 통과 = 47/47. 전체 변경 없는 검증 반복 생략. 개발 브랜치에는 검증된 16개 blob 그대로 및 본 기록만 통합(후보 전용 workflow 제외).
- `scripts/phase2_us_direct_offline.py`: `b203de559fc5bc2d07a66260238ca4826473d4a1`
- `src/analysis/phase2-alfred-manual-snapshot.mjs`: `def38dfcbeac9d876f3afbba622bfd97420c5733`
- `src/analysis/phase2-us-five-monitoring.mjs`: `28f9a9323251f9c777bf0e2fb9b67605c1a440ed`
- `tests/phase2-m2-alfred-csv.test.mjs`: `14655cd115b13629bea6adffb8d49a31e6a57e74`
- `tests/phase2-us-five-monitoring.test.mjs`: `e7e42ee385942677ea692049ddd33472ec86cd38`
- `docs/phase2/us-five-existing-inventory-844-20261220.json`: `6cd61d6282371eb3d88dc20259213ee9f60797b6`
- `tests/test_phase2_us_direct_offline.py`: `9a031a1c2dac4216d181c8e23d93566fe7f68d70`
- `tests/phase2-vintage-selection.test.mjs`: `b4fd94e1984a6e1806755b92097f7735aead57ce`
- `src/analysis/phase2-m2-alfred-csv.mjs`: `29bc98663520d84b2b1f6e12305ef97ae5cfadbf`
- `tests/us-five-monitoring-panel.test.mjs`: `cd958ed849551b2e3fa78837fb0d13de9b677b90`
- `tests/us-five-monitoring-plan.test.mjs`: `2217ac767f61f16f0a7aa8e21bbd9030b2909ed9`
- `src/ui/us-five-monitoring-panel.mjs`: `1f9dac0bd8896990d089f4b418b4be7d8bc4d9ab`
- `docs/phase2/us-five-monitoring-development-plan-20261220.md`: `6bbf4bb0371a74a1a5181e55d51495ff18eff5ea`
- `docs/phase2/us-five-monitoring-requirements-20261220.json`: `77a8c97163d756d660c70db6a3b705a08453bc4c`
- `tests/market-overview.browser.test.mjs`: `12e97257b450723536e9f55948e439acf31fadc5`
- `src/analysis/phase2-alfred-vintage-import.mjs`: `0eb9b00299c97641d85394d287f1031eb6b9b6d4`

## 잔여와 승인안
- US-MON-01 ICE HY: 개발 목적 권리 확정된 직접 원천 필요, FRED 제한 우회 금지. US-MON-02 기존 H.6는 기술검토만, 실제 공표/초기·수정본 시점 증거 부족. US-MON-03 VIX: 별도 권리 확대 없이는 결합/모델 적용 금지. US-MON-04 FINRA: 목적별 이용권 및 제공일 증거 부족. US-MON-05: TFF는 선물 포지션 대체 지표, 13F는 분기 보유 변화; 실제 일별 기관 거래 근거 없음.
- A-05 신규 1회 승인 후보(각각 별도 명시 승인 전 실행 금지): 직접 Board H.6 최근 36개월의 원발표/수정본/공개 증거만(기존 CSV 재수집 제외), CFTC ES/NQ TFF 2026-12-14 이후 누락 구간과 최근 3년 공표 증빙만; 공개 일정만으로 실제 공개 입증 금지. FINRA 우선 이용조건 입증, 수치 수집/처리 별도. 13F 기관 명단·최근 12분기 범위 승인 전 보류. 승인 거절 시 관련 실증/수집 항목 P3/P4 보류, 승인 없는 다른 로컬 작업만 계속.
- Muse 분담: 기존 업로드 개인 PC 내 원본 파일 해시/출처·공표 증빙 파일 목록 대조, 중복 확인, 같은 검증 단계 스크립트/테스트 재현, 자료 증빙만 목록화. 신규 외부 수집·업로드·자격증명/권한 변경 금지.
- A-05~A-15, OP-01~57 전부 보류. 신규 외부 금융자료 수집, 반복, 실제 DB, 개인 실제 투자정보 접근, 실제 모델, 이메일, 배포, main 병합, Supabase 운영변경, 결제, 자격증명, 권한, 승인 초과 업로드 없음. 다음 845: 허용된 직접 원천의 공표 증거 확인 및 관련 승인 대기 항목 분리, 다른 완료 가능 큐 우선.
