# 845차 — 1회 한정 승인 소진 및 P2 공통 실제 결손 배치 (2026-12-20)

## 기준·승인
844 HEAD 306b465b512aba9ffc52a96b0d7c93fa4c57e9ae부터 시작, 844 공식 기록 대조 일치. 사용자 Hansuk 2026-12-20 1회 승인 원문을 [분리 승인 기록](../us-five-one-time-approval-845-20261220.json)에 5개 경로로 기록. 기존 587개 ID/원문, 40개 등록 지표, 기존 판정 150/587, 운영수용 0 유지. 보완 US-MON-01~05 개발완료 0/5, 운영 0. 신규 완료 0; 부분 구현/자료 증거. 1회 승인 소진·종결 (수집 실패/권리보류 경로도 이 승인에서 재사용하지 않음). A-05~A-15의 위 범위 이외와 OP-01~57 전부 hold; 이후 유사 수집도 새 승인 필요. 자동/DB/운영/TEST/main/모델/이메일/개인 투자정보/Supabase/결제·크레딧/자격증명·권한/무단 업로드 제외. VIX/VXN 개인 비상업 오프라인만; 아침 보고 없음.

### 실제 1회 범위별 결과
- A05-845-H6: 직접 [연준 H.6](https://www.federalreserve.gov/releases/h6/) 공식 월별 보관 문서 2023-12-26~2026-11-24 36개 개별 날짜 제목 대조, 2024-03-26/2025-03-25/2026-03-24 연례 수정 공지 3개, 5개 문서에서 13:00 ET 공표 예정 문구 명시적으로 확인. 날짜가 공개 문서에 표시된 증거일 뿐 실제 최초 공개시각·수정별 값 연쇄·변경된 공개 시각 검증 아님. 새 H.6 시리즈 수치 추출·기존 322개월 반복 수집 없음. ALFRED/FRED 개발 목적 제한 우회 금지.
- A05-845-CFTC: TFF 두 계약 ES 13874A/NQ 209742, Asset Manager/Institutional Futures Only. [12-14 원문](https://www.cftc.gov/sites/default/files/files/dea/cotarchives/2026/futures/financial_lf121426.htm), [12-16 현재 원문](https://www.cftc.gov/dea/futures/financial_lf.htm)에서 정확 코드, OI 및 long/short 4행만 개인 로컬 추출, 합계/원시 숫자 GitHub/CI에 미저장, 해당 시점의 source label 확인. 필터 API 1회 접근 불가, 같은 승인 세션에서 공식 아카이브로 대체(계약·구간 확장 없음). 최초 공개시각 미입증, 수정 여부 unknown; 기준일·출처·검색일·예정일·공표/가용 미확인 상태를 로컬 기록. 산출/실모델/백테스트 미실시. 두 로컬 파일 생성 시각 KST 2026-12-20 16:54:48.584, 이는 원본 실시간 HTTP 수신/최초 공표 시각이 아닌 로컬 캡처 완료 상한의 증거임. `research845-input/cftc-es-nq-20261214-16.json`과 `research845-input/h6-release-headings.json` 각 SHA256은 승인 기록에 있음; scratch 개인 로컬이며 영구 저장·사용자 기기 전달/무단 업로드 없음.
- [CFTC 역사 목록](https://www.cftc.gov/MarketReports/CommitmentsofTraders/HistoricalViewable/index.htm)은 관측일이지 공개일 아님. [공식 FAQ](https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm?type=click)는 전체 과거 공개일 목록 부재/13개월 제한 설명. [중단 및 재개 공지](https://www.cftc.gov/MarketReports/CommitmentsofTraders/HistoricalSpecialAnnouncements/index.htm) 2025-12-09 개정 일정 13개 항목 확인, 예정일을 실제 공개 이벤트로 취급하지 않음. 최근 3년 전수 실제 공개 증빙 불완전; 12-14와 12-16 신규 관측 확보도 historical gate 미통과. 기관 현물 순매수 아님.
- A05-845-HY: 3년 1회 사용자 승인 있었으나 [FRED 약관 및 2024 개정 안내](https://fred.stlouisfed.org/news/2024/06/weve-updated-our-terms-of-use-action-requested) 개발 또는 기계학습용 데이터 제한, ICE 직접 별도 적법 개발 이용권 미입증으로 실제 수치 수집 0. 제공자 권리·새 승인 전 진행 금지.
- A05-845-FINRA: 36개월 1회 승인 있었으나 공식 [이용조건](https://www.finra.org/legal-terms) 접근 불가. 공개 Excel 제공 자체를 개발 목적 라이선스로 추정하지 않음. 기존 동일 파일·열 메타데이터 유지, 새 수치 수집 0.
- A05-845-13F: 별도 대상 결정만, 신규 SEC 공시·개인 투자정보 미수집. 대상 후보 A: BlackRock·Vanguard(대규모 패시브 운용 관찰) 및 Berkshire Hathaway·Bridgewater Associates(상이한 투자전략 관찰) 4곳 또는 Hansuk 지정 1~5곳, 최근 12분기 원공시/수정본 한도 후속 별도 승인 제안. 후보의 정확 공시 제출주체/CIK는 검증 전이며 기관 전체일별 매수도가 아님. CFTC 1회와 분리; 결정 전 수집 금지.
- 실제 일별 5지표 모니터링 완료 아님. 신규 승인 소진 상태를 종합현황에 메타데이터로 표시하고 자동 수집·모델·위험값은 계속 차단. 원본 844 인벤토리 불변. 자료 권리 확인 및 공표시점 뒤에만 사용, 실제 독립 검증 별도.

## P2 19건 한 묶음 판단
823/819/826/830/832/835/838/839/840 기존 기록을 다시 실행하지 않고 원문/잔여·7개 실제 연구 HTML 및 구체 그래프 코드 대조. 확인된 11 하락/상승/200주 교차 상세의 직접 drawTrackerChart 호출, 10 완료 봉 파동의 고정 240개 렌더에 공통 범위 조작 미연결 → 실제 기능 수정. 선택 사건 날짜의 표시 구간 내 재매핑, 밖이면 실제 마지막 표시 관측 선택, 마커 유형 유지/outer toggle, 전체 연구/사례·산출값·목록 유지. 10 파동은 최대 240개 완료 봉 범위 내부만 날짜/확대·축소/이동/전체화면 공통 조작; 결측만 있는 범위 유효 종가 없음, 고립된 1개 관측 표시, 실제 일치봉 마커/확장 지문 마커만 표시, 전체 참조/확정일·연구값 보존, 비동기 세대 차단. 11/10 상태 표시에 승인 한글 지수명 병기. 신규 외부 호출·DB 없음. 17-23/23-35/88/116/127/130, 05, 18, 24/24-11/15/16 부분 근거만; 실제 전체 화면/기기/실자료/운영 검증 및 09 실제 모델 연결 미완료. 다른 개별 구체 결손을 발견할 때만 후속 P2; 그렇지 않으면 별도 실증/승인. 24-17·25-60·26-7·26-9 P4로 이동 (종합 인수/실제 자동·공동 연계), 24-19·24-20 P3 (실제 원문·영향·분야 중요도). 경로 이동은 삭제·완료·승인 아님; 신규 독립 로컬 결손 발생 시 재분류 가능. 넓은 공통 조건 전수 완료 선언 금지.
- 18 → P2-functional-gap: 845 범위 조절 실제 입력일/봉 수를 표시, 기존 표준 기간 및 63/126/252 연구 horizon 구분 유지. 새로운 명칭 결손만.
- 24 → P2-functional-gap: 845 공통 화면 신규 범위/표시 결손 묶음; 24 전체 31개 동작 종합검증 및 실제 인수 대기; 개별 이전 근거 재검증 금지.
- 05 → P2-functional-gap: 845 11 상세/10 파동 상태의 승인 지수 한글명 실제 수정. 다른 화면 구체 미적용 이름만 검토; 기존 830/832/845 반복 금지.
- 23-35 → P2-functional-gap: 845 11 하락/상승/200주 상세 및 10 파동 범위조절 실제 결손 수정; 공통 적용의 다음 구체 미적용 화면만 검토.
- 23-88 → P2-functional-gap: 845 기존 사건 마커의 표시범위와 정확 날짜 연계·결측 차단 보완; 새 실제 이벤트/원문/영구 참조 미확보. 다른 구체 관측 표면만.
- 24-11 → P2-functional-gap: 845 11 상세/10 파동 공통 조작 결손 수정. 24/24-15와 동일 묶음, 다른 신규 결손만.
- 24-15 → P2-functional-gap: 845 24/24-11 공통 범위 및 화면 책임 근거와 묶음. 신규 개별 누락만, 종합 인수 별도.
- 24-16 → P2-functional-gap: 845 기존 10 파동/11 상세의 마커 범위·원 연구 유지; 835/840/845 마커 근거 반복 금지. 다른 구체 실제 관측 표면만.
- 24-17 → P4-approval-dependent: 845 835/840의 동일 로컬 조회/확인 마감 근거 보존. 실제 이벤트 자동표시·영구 자료 및 공표 검증은 승인 의존; 새 로컬 결손 발견 시 재분류.
- 24-19 → P3-empirical-research: 845 기존 정확 ID/일자 팝업·참조 근거 보존. 잔여 실제 원문·실제 변동/영향 및 인과 실증; 영구 DB 별도 P4. 증거 없는 완료 금지.
- 24-20 → P3-empirical-research: 845 840 분야 필터 이미 검증, 임의 주요 사건 기본값 금지. 실제 중요도 근거·분야 검증 필요, 새 구체 분리 결손 없으므로 P3.
- 23-116 → P2-functional-gap: 845 11 상세 3종 및 10 완료 봉 범위/확대/이동/전체화면 공통 적용; 다음 구체 미적용 표면만, 838·845 반복 금지.
- 23-127 → P2-functional-gap: 845 10 파동 기존 렌더 상한 240 보존·표시 조작에서 연구 재계산 금지; 실제 자료 대용량 성능·기기 별도; 다음 구체 미적용 표면만.
- 23-130 → P2-functional-gap: 845 공통 조작 및 320/390/1280 표면 검증에 연계. 실제 사용자 기기 별도; 신규 결손만.
- 26-9 → P4-approval-dependent: 845 839 최신 책임표 기존 검증 유지. 전체 과거 참조 기능 인수 및 D10 통합/운영 검증 남음; 별도 신규 로컬 결손 없으면 반복 금지.
- 17-23 → P2-functional-gap: 845 신규 11 상세/10 파동 공통 모바일 조작 보완. 819/845 기존 검증 반복 금지, 다른 신규 제어만 및 실기기 별도.
- 09 → P2-functional-gap: 845 830/832 승인 모델명 경로 보존. 전 화면의 실제 추가 모델명 결손만 식별; E/F 실제 연결은 별도 P4.
- 25-60 → P4-approval-dependent: 845 830 실제 09/10/12 로컬 생산자와 정확 사례/기간/버전 및 839 책임표 보존; 종합 D10·실자료/공동등록/운영 의존으로 이동, 반복 금지.
- 26-7 → P4-approval-dependent: 845 839 및 큐/장부의 587 원문 보존 검증 유지. D10 실제 누락 전수 기능 및 인수에 종속; 구조 검증만으로 완료 금지.
- 큐 587 고유 행, 기존 순번·ID·단계·기존 판정 경로·잔여 기록 열 무변경 직접 대조(불일치 0), trace 및 완료 장부 변경 없음. P0 150 / P2 13 / P3 254 / P4 118 / P5 52 = 587; 완료율 25.6%, 운영 0.

## 검증 결과
후보 1f01235132c4afe92d0c43fcec4a93dbbbab63de; [run 50599423881](https://github.com/whsmac/investlab-test-pages/actions/runs/50599423881), 5개 job 전부 성공, exact checkout SHA 대조. 단위/구조 37, 상세 세 모드 320/390/1280 1, 기존 11 브라우저 핵심 회귀 41, 파동 이벤트/확장 참조 2, 종합현황 승인표 1 = 82/82 pass, 실패 0/skip 0. 실제 기기 수용 또는 원자료 실증 검증 아님. 전체 변경 없는 검증 반복 제외. 후보 전용 workflow 제외 정확 검증 blob 및 이 기록만 통합.
- `src/ui/market-inflection-page.mjs`: `73314a057330d2e52a14518b32e84caac305e925`
- `src/ui/wave-research-panel.mjs`: `62fd05f5a501b029ad327ae76c9393cb7eaf4dd2`
- `tests/expanded-candidate-wave.browser.test.mjs`: `a01deb8c91fac4bf8ce5ceb58c4ab5561e8b92b3`
- `tests/wave-event-overlay.browser.test.mjs`: `50f961ba56c2b7272bcd4481fea3ff7da7f1d97f`
- `tests/market-inflection.browser.test.mjs`: `819e0fa5d7088b4dcb0a7f865c55bbf079f758a4`
- `tests/phase2-specialist-range.browser.test.mjs`: `6884a50e632ce607e151cfa683e334cf31b70689`
- `docs/phase2/us-five-monitoring-requirements-20261220.json`: `aff1f10bb0f3f6360d8cc96720330287c23826a5`
- `docs/phase2/us-five-one-time-approval-845-20261220.json`: `7219d79e3eb6c901ed9fd0f4617f54a0425a666f`
- `tests/us-five-monitoring-panel.test.mjs`: `51ceff1a88f93cf91ca8541eef9cf25002b95115`
- `tests/us-five-monitoring-plan.test.mjs`: `784213c95a4089f6bedabb317b06b9b99e408765`
- `src/ui/us-five-monitoring-panel.mjs`: `ac1e49e160d66ef49657880e436cf00500beec7a`
- `tests/market-overview.browser.test.mjs`: `a155840171ee0607871e6339509938687fcc7df4`
- `docs/phase2/us-five-monitoring-development-plan-20261220.md`: `2cf4d1425424c50ae2458096d4b23f5513e91ff0`
- `docs/phase2/completion-first-acceleration-queue-20261218.csv`: `a2ba76bdcb282fd95fd97fe7a2cc2bf1e95eb5ff`
- Job 156130716347 exact checkout=true; # tests 37, # pass 37, # fail 0, # skipped 0
- Job 156130716547 exact checkout=true; # tests 1, # pass 1, # fail 0, # skipped 0
- Job 156130716601 exact checkout=true; # tests 2, # pass 2, # fail 0, # skipped 0
- Job 156130716640 exact checkout=true; # tests 1, # pass 1, # fail 0, # skipped 0
- Job 156130716586 exact checkout=true; # tests 41, # pass 41, # fail 0, # skipped 0

## 다음
846: P2 13개의 나머지 구체 로컬 기능 결손(공통 화면별 표시기간/지수명/이벤트 적용) 우선, 중복 근거는 일괄 제외. 13F 후보 명단 확정과 별도 수집 범위, HY/FINRA 제공자 이용권 증명은 Hansuk 개입 항목; 새 승인이 없으면 계속 hold. Muse: 기존 파일 해시 및 로컬 자료 캡처·공표 증빙 정리, 13F 후보의 명단·권리/공시 단위 확인 계획, HTML/그래프별 승인 공통조건 잔여 목록·기계적 테스트(새 외부 수치 수집/권한/무단 업로드 금지); 실제 Muse 수행 확인 없음.
