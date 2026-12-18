# 803 — 기존 보존 SEC 자료 기반 현금창출력·설비투자 부담 연구 (22-7)

- 22-7 확정 원문: source-22-1-20-response.md @ e9a64837146ea4385b7c68bc13b6221446610b2e blob 77a4741c1285228048c33d6ccc6576f5ba43a51e. A-01 기존 사용자 자료 오프라인 범위.
- Library 기존 보존 SEC-companyfacts-2026-12-09.zip (1,254,267 bytes; SHA-256 c61586df791c7c6f959314ca5235c53c14c974c22198cac611582d9f19b8ccc5)을 로컬에서 실제 물질화해 읽음. CRC 8/8, 6개 기업 원문 member hash 및 manifest 검증은 기존 load_private_zip 함수 재사용. 직접 SEC 요청/새로운 자료 수집 없음. 원천 서버·공시 원문·당시 최초 가용시각 독립 인증은 아님.
- 기존 candidate agreement의 동일 태그 직접 분기 또는 동일 회계연도 누계 차감 후보를 재사용. 2023-12-31~2026-09-30 12개 분기, 3개 비중첩 4분기 창, 6개 기업, 매출·영업이익·회사 전체 현금 PPE 취득액·영업현금흐름의 정확한 USD 태그. 후보 수치 불일치·결측·부호 오류는 배제. 분기 4개 모두 확보 시만 합산; 현금 PPE/영업현금흐름, PPE 차감 후 영업현금흐름, 영업이익률; 분모 양수 조건. 회사 전체 PPE를 AI CAPEX로 보지 않으며 AI ROI 또는 투자 권고 미산출. 임의 대체 태그, 누계 중복, 시점 역류 없음.
- 실제 오프라인 연구: 288개 기업×분기×지표 슬롯 중 222개 후보값 일치, 54개 미확보, 12개 상충. 최신 4분기 PPE/영업현금흐름 비교 가능 기업 4/6, 최신 두 개 창 모두 계산 가능 3/6. 기업별 수치·비율·증감 방향/원본은 GitHub에 게시하지 않음. 출처·이용권한·가용시각 한계 유지. aggregate coverage metadata only: docs/phase2/sec-cash-capacity-a01-803-20261218.json. Local actual reproduction and CI synthetic/metadata unit checks are separate evidence.
- 판정: 22-7 partial evidence only. AI 지출/산업 수익 실증·검증된 실제 전망·기관/공시 원문 독립 인증 미완료; 운영수용 0. A-01 유지 및 A-05~15/OP-01~57 보류. 다음 804: 명시적 로컬 자료 선택을 통한 10번 화면 현금창출력 비교와 AI 전용 증거 미확인 상태의 사용자 활용 기능, 이후 22-8.
