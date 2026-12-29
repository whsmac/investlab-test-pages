# B194 — 7개 개인 임시 원천 재입수 및 15개 장기 이력 독립 검증 종결점 (2026-12-29 KST)

기준 B193 `3d055dbe639fa9f2ee3088a3611c8ea58f393ab6`. 회사 PC B193 교체 전, Chrome/트래커 재접속·포커스 전환 없이 서버 독립 작업만 수행. 현재 회사 실제 검증 기록은 B191+12/29 일일수집 SHA 기준이며 변경하지 않았다.

## 실제 원파일 재입수 (6/7)
B193 미선택 7파일을 직접 원천에 요청, 이전 SHA/바이트와 비교. FSR 첫 요청 접속시간 초과 후 한 번 재시도 성공. 재입수 파일은 개인 장치 판독과 대조에 한해 일시 이용 후 제거; 원파일/가격 배열을 GitHub, DB, Library로 추가 전송하지 않음. 기존 개인 33파일 ZIP은 변경하지 않음. 원천 URL은 기존 manifest 및 아래 근거 참조.
 
| 파일 | 실제 결과 | 관측·정의·기간 |
|---|---|---|
| SPDJI_DJIA_Performance_Graph.xls | HTTP 403, 재우회 미시도 | S&P 공식 5년 XLS 미확보; 같은 DJIA 가격지수 FRED 대안 우선, 중복 재입수에 전체 개발 중단 금지 |
| NASDAQCOM.csv | HTTP 200, 16314 bytes, 기존 SHA 일치 | Nasdaq Composite 759일, 2023-12-15~2026-12-24, 6/6 |
| DJIA.csv | HTTP 200, 15606 bytes, 새 SHA 확인 | DJIA 760일, 2023-12-15~2026-12-28, 6/6; 결측 32행 유지 |
| NASDAQSOX.csv | HTTP 200, 14964 bytes, 기존 SHA 일치 | PHLX SOX 759일, 2023-12-15~2026-12-24, 6/6 |
| BAMLH0A0HYM2.csv | HTTP 200, 12658 bytes, 새 SHA 확인 | ICE HY OAS % 784일, 2023-12-29~2026-12-24, 5/6; 결측 7행·주말 관측 11일, 3년 시작점 부족. 변동 bp. B146 이전 파일과 합치지 않음 |
| 2026-november-financial-stability-report-accessibility-tables.htm | HTTP 200, 3322094 bytes, 기존 SHA 일치 | 연준 FSR Fig.1.4 LSEG I/B/E/S NTM 예상이익 기준 PER, 442월(1990-01~2026-10), 데이터 마감 10/28; 4/6 월별 지원, 3년 37점 |
| Yahoo_NQ_daily_20261224.csv | HTTP 200, 119888 bytes, 기존 SHA 일치 | Yahoo NQ=F 2차 고정 아카이브 제공 Close, 2019-01-02~2026-12-24, 2010일·3년 755점; 공식 정산/연속물 롤 미확인·기간 수익률 미산출 |

- FRED 4개는 원천 관측값(추정 아님), Nasdaq/S&P/ICE 권리자 표기. DJIA와 HY 새 개별 SHA·입수 UTC·범위·결측은 `FRED_LOCAL_SOURCES`의 추가 판본에 기록. 기존 판본과 둘 다 고정 SHA 인정하지만 새 미확정 파일은 기존 옵트인/원천 미대조 정책 유지. 실제 원천/확인 판본 표기가 새 판본에 맞게 출력. 6개 중 이전 해시 4, 새 확인 해시 2. NQ는 2차 대안, FSR은 예상 이익 기반 월별 보고, 최신 트래커 일별 값과 동일시하지 않음.
- Nasdaq FRED ↔ 기존 GIW 원본 COMP/SOX 각각 공통 759일, 양쪽 단독일 0, 소수 둘째 자리 차이 0. DJIA FRED 12/28과 기존 AP 12/28 보도 종가 소수 둘째 자리 일치. 모두 실제 로컬 원파일 비교, 트래커 대조 아님.
- 원천: [FRED DJIA](https://fred.stlouisfed.org/series/DJIA), [NASDAQCOM](https://fred.stlouisfed.org/series/NASDAQCOM), [NASDAQSOX](https://fred.stlouisfed.org/series/NASDAQSOX), [ICE HY OAS](https://fred.stlouisfed.org/series/BAMLH0A0HYM2), [연준 FSR 원표](https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4), [고정 NQ 아카이브](https://raw.githubusercontent.com/Chief-rich/nasdaq100-data/704dfbb06607a7fa7c308dc5ab3368aa7a7e7602/data/nq_daily/history.csv). 기존 B146/B148/B160의 개인 열람·재배포 금지 범위 유지.

## 15개 장기 이력, 354개 검증칸
- 33개 기존 개인본 + 실제 재입수 6개를 같은 앱 reader로 로컬 시험. 39파일 선택, 실제 열기 37파일/35조회경로(구 CNN 2개 정책상 미개방, XLS 1개 미확보), 17/17 영향 항목 개인 참고가 열린 상태. preflight 고정 SHA 37파일 + VIX 쌍 기존 집계 2파일 일치. 이 수치는 회사 PC에서 아직 관찰하지 않음.
- `tools/phase15-b194-source-recheck.mjs`: 장기 미연결 15개 각각 실제 참고 상태, 남은 정확한 원천/정의/실환경 대조를 명시. B194 독립 근거는 우선검증 도구의 15개 이력 항목 및 수치·이력·보관 45개 좌표에 분리 연결(정식 판정 결과 null), 실제 세션 JSON은 변경하지 않음. HBM LTA/스팟/ASP, GPU 호가/체결, Goldman 조건부 전망, NDX 전망 이익률 vs 실적 등 동일하지 않은 원자료의 합성 금지. ETF 추가 구성종목 확장은 후순위.
- 본 온라인 장기 그래프 32/47 유지, 미연결 15개 모두 독립 참고 경로 점검. 개인 원자료 또는 대안의 실제 이용가능성 개선이지 본 그래프 온라인 연결 승격 아님. 정확 원표 0/11, 공개 발표표 11/11 참고 유지.
- 실제 세션 354개 전체 검증 형식 정상: 통과 75, 불일치 26, 보류 253, 미검토 0, 6기준 충족 0, 정식 수용 0/59. 실제 화면/트래커/수용을 이번 독립 근거만으로 바꾸지 않음. 전체 로컬 회귀 503/503, 실패 0.

## 다음 실제 검증 일괄 준비
- B193 대신 B194 최신 커밋으로 1회 교체 권장. 기존 33개 개인 ZIP을 해제한 동일 폴더에, B194 `tools/phase15-b194-personal-source-download.ps1`는 원천으로부터 6개를 **사용자가 선택적으로 한번에 직접 입수**하는 보조 도구. 자동 실행·사이트 fetch·스케줄·업로드·서버 실행 없음. 알려진 SHA만 기존 파일 덮어쓰기 없이 추가, 다른 판본은 미추가하고 경고. 스크립트는 Windows PowerShell 실제 실행 미검증 (현재 환경에 PowerShell 없음); 공식 URL, 고정 SHA 및 실제 원천 재입수와 동일 reader는 검증 완료. 이전 XLS 403은 제외, FRED DJIA를 사용. 회사 PC에서 원천 차단 또는 새로운 판본이면 기존 개인 파일 유지하고 실제 파일 선택 단계에서 별도 안내.
- 잔여 독립 한계: S&P XLS 직접 요청 403(우회 금지), 최신 SOX/COMP 공식 EOD 판본 확정·HY 3년 제한·정의가 다른 NQ/전망·비공개 계약 원표·트래커 누적 정확 판본은 기존 B171~B191 및 이번 직접 경로로 미확정. 같은 보도/원천 반복 요청이나 임의 값 생성은 검증 가치 없음. 새 적격 판본/동일 정의 자료가 확인될 때만 추가 수집, 실제 화면/트래커 대조 및 수용은 Hansuk 편한 시점. 
- Chrome 및 현재 탭 조작 0, TEST 배포/main/2.5/DB 쓰기/실발송/권한·자격증명 변경 0.
