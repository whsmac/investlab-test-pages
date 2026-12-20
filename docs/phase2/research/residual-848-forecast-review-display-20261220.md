# 848차 — 12 예측성과 화면의 모델명·지수명·기간 실제 표시 결손 보완 (2026-12-20)

기준 847차 91531206a384a22c8b5b97e76e0576c223db6054; P2 13건 중 05/09/18 실제 공통 표시 결손만 배치 보완. 승인된 6개 한국어 모델명을 원래 registry ID와 함께 표기; 미등록 ID는 이름 미확인 표시, 기존 V1~V5 벤치마크 버전과 혼동 금지. 12 복합모델 비교 제목, 급등·급락/환경별/징후 추가 전후 성과/모델 기준 변경·후보 검토에서 약어만 표시되던 곳을 보완. 지수 선택 메뉴, 과거 관측 표, 방향/징후 상태를 한글명과 원 ID로 표시. 실제 관측일 5/10/20/60/120/240 표준기간명 병기, 63/126/252는 정확 관측일 유지. 계산·입력·원본 식별자·표본·이력·실제 모델 구현/승인 변경 없음. 별도 원천·데이터 수집 없음; 846 B 결정대로 CFTC ES/NQ만, 13F 제외, 기존 1회 승인 소진. A-01 기존자료 개인 비상업 오프라인·point-in-time·VIX/VXN 제한, A-05~15·OP-01~57·기타 hold 유지, 아침 보고 없음.

587 고유 요구사항 및 큐 전체 열 대조, 05/09/18 next 3셀만 변경; 원문/잔여/판정 장부 무변경. P0 150, P2 13, P3 254, P4 118, P5 52; 150/587(25.6%), 운영수용 0, 완료 추가 0. 전체 화면/실기기 E/F 실제 연계 및 실제 인수 미완료. 830/832/846/847 반복 금지.

검증 후보 3983467075d1a021f56ed89162f55193b86de3a2; [run 50621341232](https://github.com/whsmac/investlab-test-pages/actions/runs/50621341232) 3 job 성공, exact checkout 확인, 5/5 pass (실패·skip·cancel 0, 320/390/768/1280 합성 브라우저 포함). 실제 사용기기 인수/실자료 검증 아님. 후보 workflow 제외 정확 검증 blob 및 이 기록만 연결.
- unit 156199471803 exact checkout=true; # tests 1; # pass 1; # fail 0; # cancelled 0; # skipped 0
- browser (warning-review) 156199472034 exact checkout=true; # tests 1; # pass 1; # fail 0; # cancelled 0; # skipped 0
- browser (model-review) 156199472269 exact checkout=true; # tests 3; # pass 3; # fail 0; # cancelled 0; # skipped 0
- `src/ui/local-factorial-review-panel.mjs`: `17b8be2b23d79984fb91bb15a4f36c66480afa8f`
- `src/ui/model-review-page.mjs`: `8d10dd3e2594035ec836d108a65e9d7fbc5eefe2`
- `src/ui/phase2-research-display.mjs`: `d7705398006743bf9bc51ffd85f4325ba373d2b8`
- `src/ui/phase2-warning-review-panel.mjs`: `58b5c3f2b93c7afbe053719e9df032764e5205a1`
- `src/ui/directional-warning-review-panel.mjs`: `b3572b7cedb84f1951b194bc62ab80d8ece7d2aa`
- `model-review.html`: `fcafd39f3b2a38af1e3ed3ac3381a1f59fccc726`
- `tests/phase2-research-display.test.mjs`: `c8c7b8346eb4281289037d6abd1fbef1e2c8c366`
- `tests/warning-review.browser.test.mjs`: `4da8062d2256d52408bed48cc52582d15734e885`
- `tests/model-review.browser.test.mjs`: `c113be327efc6258a6358c1d03f6574c84ab560c`
- `docs/phase2/completion-first-acceleration-queue-20261218.csv`: `3d562b669f1bfd2af801dc1815e15fe99ab66eec`

다음 849: 13 공동 지식 및 08 공유 보고서에 기존 예측 사례의 생 modelId/ticker 표시가 남아 있어 기존 정확 식별자/저장 기록을 바꾸지 않고 표시만 보완. Muse: 미적용 명칭·모바일 전 화면 인벤토리, 기존 공표 증빙과 해시 정리. 13F·새 수집·운영 작업 금지.