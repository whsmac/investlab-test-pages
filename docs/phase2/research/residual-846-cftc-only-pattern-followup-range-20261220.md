# 846차 – B안 CFTC ES/NQ 한정 및 09 실제 날짜 후속 그래프 공통 제어 (2026-12-20)

기준 845차 ba7b8578f765aa5607e6a2497282ea49cce026d7, 587/150/0, P2 13건. Hansuk B안: 13F 수집 제외, CFTC ES 13874A·NQ 209742 Futures Only asset manager/institutional만. 현물 순매수·일별 거래량이 아니다. US-MON-05 계획, route, 메타데이터 UI 수정; 과거 845 분리 승인·결과는 변경하지 않음. 845 1회 승인 소진, 재사용 금지. 이번 수집·업로드·실제 시점 연구·실제 모델 없음. 미래정보 제한 및 A-01 기존자료 개인 비상업 오프라인·VIX/VXN 제한 유지; A-05~15/OP-01~57 hold, 운영/DB/TEST/main/이메일/결제/권한 등 변경 없음. 다섯 지표는 실제 수치 미연결; 매일 아침 보고 없음.

## 구현 및 잔여
P2 13건을 05/18 명칭, 09 메뉴 후속 날짜 그래프 공통 조건(23-35/88/116/127/130, 24/24-11/15/16, 17-23), 요구사항 09 모델명 묶음으로 처리. 공개 이후 관측, 동결 경로 비교, 개별 사례 후속 그래프를 실제 날짜에 한하여 공통 표시기간·확대/축소·이동·전체화면에 연결. 선택 변경은 원 기준일·사례·표·계산을 변경하지 않는다. 원 연구 공개 범위/확인 마감 및 원본 마커 ID 유지, 화면 표시점만 정확 날짜에 제한. 05 유사패턴 표시 지수명 네 곳, 18 표준 기간명+관측일. 요구사항 09 모델명 E/F 실제 적용은 보류; 830/832 기존 근거 유지. 정규화 D+n 그래프는 달력 날짜로 허위 변환하지 않는다. 13건의 큐 후속 기록만 변경; 원 요구사항/잔여 기록과 판정 장부 무변경. 전체 화면·실자료·실기기·종합 인수 미완료로 완료 판정 추가 없음. P0 150 / P2 13 / P3 254 / P4 118 / P5 52 = 587, 운영 0. 후보 및 기준 큐 588개 행(헤더 포함) 및 587 고유 ID 대조, 13개 next 열만 변경, 그 외 셀 무변경.

## 검증
후보 fb792d84bfe4a4bd3b5b20e4dda531638e707133; [run 50620557042](https://github.com/whsmac/investlab-test-pages/actions/runs/50620557042) 4 job 전부 성공, exact checkout SHA 확인. 32/32 pass, 실패·skip·cancel 0 (단위/구조 25, 후속 이벤트 1, 유사패턴 핵심 5, 종합현황 1); 합성/local 자동 검증, 실제 사용자 인수·수치 실증 아님. 검증 워크플로 제외 정확 후보 blob 및 이 기록만 개발 브랜치에 연결.
- browser (market-overview) 156197004163 exact checkout=true; # tests 1, # pass 1, # fail 0, # cancelled 0, # skipped 0
- unit 156197003837 exact checkout=true; # tests 25, # pass 25, # fail 0, # cancelled 0, # skipped 0
- browser (pattern-followup-event) 156197004105 exact checkout=true; # tests 1, # pass 1, # fail 0, # cancelled 0, # skipped 0
- browser (pattern-research) 156197003974 exact checkout=true; # tests 5, # pass 5, # fail 0, # cancelled 0, # skipped 0

- `src/analysis/phase2-us-five-monitoring.mjs`: `bfc402c6bc658bef87fc8dbc19e0e4359b5b055a`
- `docs/phase2/us-five-monitoring-requirements-20261220.json`: `0449954fe49e174c407196f4f5e9f1fa82c992d3`
- `src/ui/us-five-monitoring-panel.mjs`: `a119bc2d923e46411f16d70a065b4bbce58d0a55`
- `tests/phase2-us-five-monitoring.test.mjs`: `252314f3c0a77f015fcf679b14511d05c84be399`
- `tests/us-five-monitoring-plan.test.mjs`: `fa1a6799cd1e885adf6f1f76644975ecafa19eca`
- `tests/us-five-monitoring-panel.test.mjs`: `be7eb9d1bacace3a1c88cbad70bf908a8c759cbf`
- `docs/phase2/us-five-monitoring-development-plan-20261220.md`: `bbeb82ead8a11cb5c38fb327fb3fbc8373416d9e`
- `src/ui/pattern-research-page.mjs`: `e9fbfbbeca9f337883107246192b278f65ebbd7c`
- `src/ui/pattern-correspondence.mjs`: `390bd77050bcbce3a06f123e0577901c64e4c1ea`
- `tests/pattern-followup-event.browser.test.mjs`: `db237903c0d41c4f1d4cdf6a51e58ccc0f8c34f9`
- `tests/pattern-research.browser.test.mjs`: `6302359e1f730d7659e9a6826d4327e5668e51d1`
- `tests/market-overview.browser.test.mjs`: `8fc9247d44de8299b33b877f11b9463b0b21b6c3`
- `docs/phase2/completion-first-acceleration-queue-20261218.csv`: `f471ed1680870e108decfbf5d42c6bed1c2c5060`

## 다음
847: 09 두 지수 동시 수익률/격차 실제 날짜 그래프의 아직 미적용 공통 조작 및 표시 명칭을 우선. 다른 공통 화면의 구체 결손만 확인; 별도 로컬 분리 불가능한 잔여는 P3/P4. 실제 공표증빙·권리·신규 취득은 별도 승인 요청. Muse: 기존 CFTC/H.6 자료 공표 증빙 목록 및 파일 해시 정리, 기존 화면별 공통조건 잔여 인벤토리와 로컬 검증(승인 범위 외 수집/업로드/운영 금지). 13F 대상 확인/수집 작업도 제외. 실제 Muse 수행 확인 없음.
