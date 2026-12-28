# B139 — 실제 수용 검증 기록의 354칸 단일 세션
기준 B138 4d100530908d7ed12004e920aa456707a2f2f282. 서버 실행·실제 화면·트래커 누적 대조는 Hansuk 실제 검증 시점 유지. 현재 정식 수용 0/59.

## 실제 검증 시 일괄 사용
- 기존 우선 검토표의 59개×6기준/354개 좌표와 41개 기존 차단 사유를 그대로 사용하는 장치용 판정 기록 도구 추가. 동일 근거를 지표/기준 여러 좌표에 명시적으로 연결할 수 있어 같은 원천/기기/복원 확인을 반복하지 않고 세션 끝에 한 번 집계한다. 새 형식에도 N/A는 없으며 원본 미제공은 실제 미제공 증거와 InvestLab 독립 검증으로 처리한다.
- `node tools/phase15-acceptance-session.mjs --template FULL_SHA` : 최종 개발 SHA를 지정하여 아직 아무 실제 판정이 없는 JSON 출력. 사용자 실제 검증 때 장치에만 파일로 저장. `node tools/phase15-acceptance-session.mjs --check FULL_SHA LOCAL_JSON` : 같은 최종 실행판의 사용자 기록만 읽기 전용 점검/집계. 파일을 자동 저장/전송하지 않음. 실제 단계에서 기존 B138 누적 대조의 차이/단측/기준 차이 후보를 증거 조사에 활용하되 자동 통과 금지.
- `session`에 실제 실행판 SHA, 비배포 여부, 기기/환경, 검토 기간, 검토자. `evidence`에 고유 id, kind(tracker-observed/investlab-observed/source-reviewed/independent-reviewed/account-reviewed), sessionSha, observedOn, 장치 안의 근거 위치를 가리키는 localRef, covers(예: dow@value_source). 행마다 decision(null/pass/fail/blocked), evidenceRefs, note, 기존 차단사유별 해소 기록, trackerDisposition(provided/not-provided/null). 원시 개인 자료/보유/시세/이미지·인증 정보 GitHub에 올리지 않음.
- pass는 실제 화면, 해당 기준별 원천·독립·트래커·계정 근거와 이전 차단 사유 해소를 명시해야 하며 모두 여섯 기준이 pass인 항목은 '수용 검토 가능'으로만 집계. 명시적인 Hansuk 확인에 근거하여 approval(confirmedBy, confirmedOn, localRef, itemIds)를 기록해야 '기록상 수용' 집계에 포함된다. 누락/중복 좌표, 판본 불일치, 근거가 다른 좌표·날짜를 가리키는 경우 및 6개 기준 미통과 항목의 수용 요청 거부. 형식과 근거 위치의 완결성 검사일 뿐 실제 증거의 진위, 실제 환경 또는 Hansuk 승인 여부를 도구가 인증하지 않는다. 실제 검사·판단의 책임을 대체하지 않음.
- 실제로 빈 대장 템플릿 생성/검사 실행: 354칸 pending, pass/fail/blocked 각 0, 수용 후보/수용 0. 신규 합성 단위시험 5개(누락/중복·SHA, 명시 승인 분리, 해석/갱신 독립 근거, 계정·원천·기존 차단 및 세션/날짜/좌표). 합성 기록은 시험 프로세스 안에서만 사용.
- 전체 308/308 회귀시험 통과(실패 0). B138 보완 외 실제 신규 원자료 확보/저장/온라인 이력 연결/원표 확보 없음. 등록59/59, 값 연결47/47, 온라인 장기32/47, 계약 정확 원표0/11·참고 범위8/11, 41 사전 차단/354 정식 대기, 수용0/59. ETF 세부 후순위. TEST/main/DB/실발송/수집일정/결제/자격증명/권한/2.5 변경 없음.
