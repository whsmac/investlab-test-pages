# 27-24 · 승인 보존 목록과 개인 모니터링 출처의 연결 · 2026-12-25 KST

기준 [8420174](https://github.com/whsmac/investlab-test-pages/commit/8420174a9a2eb8fa926a0a43a4bd24a47f6e175d), 정확 [UI Chromium 179/179 실패0 skip0](https://github.com/whsmac/investlab-test-pages/actions/runs/51716959194/job/159874216249), [Pilot 성공](https://github.com/whsmac/investlab-test-pages/actions/runs/51716959204), 2026-12-25 KST. GDP 후보 21-14·22-11의 독립 기여도·원통계·자체 발행 잔여 보류 유지.

[Hansuk 직접 원래 목록](hansuk-27-24-original-list-20261225.md), [개인 원문 확보](hansuk-27-24-complete-20261225.md), [Muse 후속 원문·그룹 대조](hansuk-27-24-muse-delivery-20261225.md)와 달리 기존 개인 모니터링 출처 추가 UI에는 과거 복원 기관만 선택 가능(컬럼비아 및 개별 보고서 구분 누락). 실제 보존된 원문 메타데이터를 직접 연결하는 새 기능 경계 해결. 원래 X 전체 href 추정/우회/재수집·원문 복제·권리 확인의 반복 작업 없음. 개인 목록에서 보존 목록 이용확인 후 보고서별 출처·그룹·이름을 입력란에 채움; 사용자가 분야 선택 및 추가 버튼을 눌러야만 개인 목록에 기록. 직전 개인 파일 형식·복원·제외·충돌 차단 유지. 자동 접근·결제·DB/모델/공유 등록 없음. 기존 복원 레지스트리 및 추가 우선 그룹도 변경하지 않음.

| 실제 기존 승인 메타데이터 기반 결과 | 증거·기준일 |
|---|---|
| 보고서 번호 26/26, 기관 그룹 23, 동일 그룹의 별도 보고서 ID 유지(골드만삭스 2, JP모건 3). 컬럼비아 누락 해결. 26개 개인 모니터링 입력/파일 왕복 격리 성공; 실제 자동수집·서버 등록 없음. | [승인 보고서 보존](hansuk-27-24-complete-20261225.md), [그룹](hansuk-27-24-muse-delivery-20261225.md), [연결 계약](../../../src/analysis/phase2-confirmed-report-watch-targets.mjs), [단위](../../../tests/phase2-institution-collection.test.mjs), 2026-12-25 KST |
| 13번 ING: 전체판 다운로드 URL 미확인, 별도 기존 요약판 출처로만 표시. 20번 뉴버거: 확인된 공식 [대상 페이지](https://www.nb.com/solving)와 실제 보존 PDF 주소 구분. 2번 Goldman Sachs 공식 요약을 별도 미확보 전체 연구로 대체하지 않음. | 위 보존 및 Muse 대조 기록, 2026-12-25 KST |
| 12번 [아문디](https://research-center.amundi.com/files/nuxeo/dl/7b5b55e0-81d7-4b9d-ac71-513f8f0ad431?inline=), 17번 [컬럼비아](https://docs.columbiathreadneedle.com/documents/Multi-Asset%20Investment%20Outlook%202027%20-%20Technological%20tailwind%2C%20geopolitical%20headwind.pdf?inline=true)의 Hansuk 제공 고정 공개 매개변수 주소만 정확 일치(보고서 ID·그룹·이름·전체 주소) 예외. 일반 쿼리, 추가 토큰, 변경 주소, 잘못된 그룹/이름, fragment 계속 차단. 허용은 로컬 문자열의 보존/복원만, 실제 네트워크 접근·자료 권리 부여 아님. | [개인 목록 계약](../../../src/analysis/institution-watchlist.mjs), [단위](../../../tests/phase2-institution-collection.test.mjs), 2026-12-25 KST |

[개인 모니터링 UI](../../../src/ui/institution-watchlist.mjs) · [컬렉션](../../../tests/phase2-institution-collection.test.mjs)·[기관 registry](../../../tests/phase2-institution-registry.test.mjs)·[개인 가설](../../../tests/phase2-private-institution-hypotheses.test.mjs) 관련 로컬 49/49 통과·실패0. [브라우저](../../../tests/phase2-institution-collection-privacy.browser.test.mjs) 목록 동의/철회, ING·뉴버거 구분, 컬럼비아 선택·개인 저장 및 초기화 검사 추가, 구문 확인·정확 후보 실행 대기. 기준 2026-12-25 KST.

27-24 수집 대상 유지 기능의 신규 연결 검증은 전진. 원래 X 전체 href 일치, 출판사 이용권 인증, 실제 전망 실증은 여전히 미확인으로 전체 P3 유지(기존 판정 기준 불변); 새 증거 전 동일 보완 반복 금지. [판정 370/587, 핵심 57/73, 운영수용0](decision-20261225-sep-event-followup.md). TEST 배포/main/이메일/모델/OP 및 기존 보류 유지.
