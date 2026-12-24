# 후보군 묶음 · 현재 TEST 계정의 기존 발표본 읽기

2026-12-24 KST. 기준 [c31810b](https://github.com/whsmac/investlab-test-pages/commit/c31810be940d8c993f628e606f297e0c6506eeeb), 직전 [UI](https://github.com/whsmac/investlab-test-pages/actions/runs/51593064929), [Pilot](https://github.com/whsmac/investlab-test-pages/actions/runs/51593064452), [Wave](https://github.com/whsmac/investlab-test-pages/actions/runs/51593064198) 모두 성공. [기존 보관값 로컬 대조](candidate-bundle-20261224-stored-release-display.md)의 실제 수치·렌더 결과 및 합성 브라우저 결과 재사용.

08 개인 발표본 대조에서 수동 JSON 준비 제약을 해소했다. 명시 동의·버튼 클릭 시에만 기존 TEST 공개용 연결 설정과 기존 세션을 사용한다. 기존 라이브러리 공급자 jsDelivr의 Supabase JS 2.121.0 고정 버전(공개 패키지 확인), [getUser](https://supabase.com/docs/reference/javascript/auth-getuser) 서버 확인 전/후 동일 계정, 기존 RLS에 더해 owner/module/revision/key 범위 검사. 기존 H.6 36회 문서·12월 22일 문서, 기존 TFF 12월 16·21일 문서 네 키(정확 키 또는 내용 기반 접미사)만 SELECT. 각 1건이어야 표시하고 누락·중복·오응답·인증 변경은 차단한다. 기존 로컬 JSON 경로 보존. 로그아웃·계정/연결 변경·숨김 탭·닫힘·동의 철회·초기화·이탈 시 출력/대기 처리 해제. 권한/스키마·자격증명 설정, 모델·경보, 신규 수집, DB 쓰기 없음.

실제 TEST DB SELECT는 기존 singleton owner 및 research_reference에 한정한 신규 키 필터의 건수 검증 1회, 네 대상 각각 revision 1 한 건. 원자료 재조회·공개 없음. 이 관리 연결은 실제 브라우저 사용자의 인증/RLS 실행 또는 CDN 실행 확인이 아니다. 관련 로컬 검사 78/78 통과(실패·건너뜀 0), 브라우저 시험 구문 통과, 합성 인증/실제 화면 경로 CI 연결. 로컬 Chromium 실행 파일 부재; 새 CI 및 실제 인증 화면 대조는 미확인. TEST 배포 승인 전 동작을 실제 고객 환경에 연결하지 않는다.

23-23·16-3의 실제 화면 연결 준비 부분 근거 개선, 전체 최초 공개·원문·자동 확보 및 다른 주체/헤지/실증 조건 보류. Muse 외부 분담 근거 재확인·1단계 자료 재수집/추가검증 없음. 357/587 · 미판정 230 · 핵심 56/73 · 운영수용 0. 순증 0, 사용량 미측정. TEST 및 실사용 준비 미충족. 핵심 10의 같은 구현 버전 실기기 조작 증거는 별도 필요(실사용 준비 때 핵심 후보 고정). HY/FINRA 허용 경로 및 VIX 오프라인 제한 유지. 배포·main 병합·실제 이메일·모델 적용·OP-01~57 없음.
