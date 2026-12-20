# 850차 — 공통 그래프 모바일 실제 입력/터치 크기 결손 개선 (2026-12-20)

849차 aa3a90f4370d256e6e030304f30173821a10de6e 이후 P2 공통 화면 조건 8건(23-35,24,24-11,24-15,23-116,23-127,23-130,17-23) 묶음: 기존 모바일 화면의 라벨 13px, 범위 버튼 44px인 실제 공통 UI 결손을 보완. 600px 이하 모바일 날짜/관측점 입력 및 버튼 17px·최소 높이 48px, 라벨 17px, 상태 17px, 설명 16px, 작은 폭에서 날짜 세로/버튼 2열 줄바꿈, 전체화면 작은 가로모드 기존 조건 보존. 계산/연구/원자료/이벤트 기준일 및 선택 ID 무변경. 11 상세/10 파동/12 누적 오차의 실제 브라우저 computed 글자와 bounding box 높이를 측정. 09·08 핵심 회귀 확인. 실기기, 전체 UI 실측이나 실제 사용자 인수 아님.

개발방향 결정: 846~850 실제 신규 결손만 묶음 처리, 추가 완료 판정 없음. 587개 원문/ID/잔여/판정 장부 및 큐의 next 외 열 무변경(8 next 셀만). P0=150, P2=13, P3=254, P4=118, P5=52, 개발완료 150/587 (25.6%), 운영 0. 846 B CFTC ES/NQ만, 13F 제외, 845 1회 승인 소진, 추가 취득 별도 승인, A-01 기존 자료 개인 비상업 오프라인, VIX/VXN 제한, 다섯 지표 공개시점 규율, A-05~15/OP-01~57 및 기타 hold, 실제 신규수집/업로드/운영/모델/아침 보고 없음.

## 검증
초기 후보 a67006f97dadf33994fce032210edf084dae40a3 [run 50621945812](https://github.com/whsmac/investlab-test-pages/actions/runs/50621945812) 중 09 유사패턴, 10 파동, 11 상세, 08 종합현황 4 job(8/8) 성공. 12 예측성과 1 실패 발견: #forecastView ID 특이 규칙 min-height 44가 공통 48px를 덮어씀. 제품 차이는 model-review.html의 600px 이하 범위 제어만 48px 덮어쓰기, 추가 검증 workflow뿐인 보완 후보 40d922fd2632d4ae7ac206fa97a8dcae4e9d14e3 [run 50622105265](https://github.com/whsmac/investlab-test-pages/actions/runs/50622105265) 12 예측성과 및 모델검토 2 job(6/6) 성공. 초기 성공 4 job은 변경 영향 없어 반복하지 않음. 최종 동일 검증 blob 14/14 pass(실패·skip·cancel 0), 초기 1 실패는 수정 후 해소. 각 job exact checkout SHA 확인.
- browser (pattern-research) 156201375564 exact checkout=true; # tests 5; # pass 5; # fail 0; # cancelled 0; # skipped 0
- browser (expanded-candidate-wave) 156201375862 exact checkout=true; # tests 1; # pass 1; # fail 0; # cancelled 0; # skipped 0
- browser (phase2-specialist-range) 156201375923 exact checkout=true; # tests 1; # pass 1; # fail 0; # cancelled 0; # skipped 0
- browser (market-overview) 156201375953 exact checkout=true; # tests 1; # pass 1; # fail 0; # cancelled 0; # skipped 0
- browser (forecast-view) 156201882319 exact checkout=true; # tests 3; # pass 3; # fail 0; # cancelled 0; # skipped 0
- browser (model-review) 156201882622 exact checkout=true; # tests 3; # pass 3; # fail 0; # cancelled 0; # skipped 0
- `assets/event-research-workspace.css`: `d9ba29e2f482902f79ce4d57cb6b39d4df6a0600`
- `tests/phase2-specialist-range.browser.test.mjs`: `6de8831d7029270d7e75645aadca13321df74f49`
- `tests/expanded-candidate-wave.browser.test.mjs`: `82a3d5fd08d1f754d34feedc726bf0874c1dd933`
- `tests/forecast-view.browser.test.mjs`: `18b1473dd13d18daa9eedfac0672d5916651f635`
- `docs/phase2/completion-first-acceleration-queue-20261218.csv`: `373b333ca7ddfb23002282d6eadb87946b541904`
- `model-review.html`: `effd0d6d893366da0802eed88819072a1ac5ad0b`

## 다음
851: P2 13건에서 신규 실제 날짜 장기/부분 대응 지도 표시범위의 정확 사례 교집합·이벤트·원 연구 유지 여부를 하나의 모듈 묶음으로 보완. 23-127 등 실자료 성능/실기기·영구 저장에 종속된 잔여와 09 E/F 모델 연결 등 승인 의존 잔여는 추가 로컬 독립 단위 식별 가능 여부를 일괄 판단, 없으면 P3/P4 이동. 846~850 수정한 조각만 재검증하지 않음. Muse: 7개 주요 화면의 실제 미적용 그래프/표시명/컴퓨티드 글자·터치 인벤토리, 기존 CFTC/H.6 파일 해시·공표 증빙 정리 (신규 외부 취득/13F/운영/권한/무단 업로드 금지). 실제 Muse 작업 미확인. 새로운 수집/권리·운영 승인 없이 개발 가능 범위 계속.