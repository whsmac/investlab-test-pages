# B171 — Nasdaq GIW COMP·SOX 공식 3년 EOD 원본 직접 확보·개인 파일 연결
2026-12-29 KST. B170 `4e8e0e217530911c6b16be92d04396e1eb52fe20` 기준. B164의 2023~2025 Nasdaq Trader 연도 TXT 미제공(HTML 오류) 이후 새 공식 조회 경로 확인. B146 FRED, Trader 2026 TXT, 이전 B142~B170 공개 자료는 재다운로드·재저장하지 않음.

## 실제 입수
- Nasdaq Global Index Watch의 [NASDAQ Composite COMP](https://indexes.nasdaqomx.com/Index/History/COMP), [PHLX Semiconductor SOX](https://indexes.nasdaqomx.com/Index/History/SOX) 공개 Performance 화면을 별도 클라우드 브라우저에서 실제 열고 3Y → 날짜 달력 2023-12-15~2026-12-24, End of Day 선택. 두 화면 모두 759행 표시, Download 실제 실행 후 정상 XLSX 2개 확보. COMP [직접 내보내기 경로](https://indexes.nasdaqomx.com/Index/ExportHistory/COMP?startDate=2023-12-15T00:00:00.000&endDate=2026-12-24T00:00:00.000&timeOfDay=EOD), SOX [직접 내보내기 경로](https://indexes.nasdaqomx.com/Index/ExportHistory/SOX?startDate=2023-12-15T00:00:00.000&endDate=2026-12-24T00:00:00.000&timeOfDay=EOD). 로그인/계정 생성·승인 변경 없이 공개 메뉴만 사용. 장중 12/28의 헤더 가격 및 미확정 EOD 공백행은 수집하지 않음.
- 각 원본 History 시트 Trade Date, Index Value, Net Change, High, Low 열. 종가(Index Value) 759행씩(합계 1,518개 지표-거래일 관측) 직접 확인. 날짜 내림차순 행 정렬, 날짜 중복·주말·가격 범위 이상 없음. 연도별 2023년 10/2024년 252/2025년 250/2026년 247. COMP 2026년 이전 거래일 512개 거래소 직접 입수 경로 확보. 2026 B146 기존 개인 TXT 245거래일(1/2~12/22)과 교차: 245/245 소수 둘째 자리 표기 일치, 원시 정밀도 정확 일치 0(저장 XLSX는 자릿수가 더 많음), 12/23~24 GIW 별도 관측. B146 FRED CSV와 과거 실제 교차는 임시 원본 현 부재로 새로 하지 않음; SOX FRED와 개별 수치 대조 미실시. FRED 기존 759 이력 중복 가능, 새로운 거래일 1,518일 추가로 계산하지 않음. SOX는 가격지수, SOXX/ESOX/NDX/총수익 버전 제외. 관측 거래일과 공표/입수시각 분리(정확 공표시각 미확인).
- 별도 공개 반도체 동일 분기·품목 사후 정확 범위 검색: 6/01 일반 DRAM 실제 산업 요약은 서버 혼합 지표가 아니며 12/01~12/03 사후 요약도 동일 양끝 범위 없음. B140/B166/B170 기존 판본 유지, 수치 재입수/대체 없음.

## 개인 저장과 읽기
- 개인 Library에 명시 Download 원본을 변경 없이 보관. `Nasdaq_GIW_COMP_EOD_20231215_20261224.xlsx` 52,352 bytes SHA-256 `a190ec96f09d2f0a01883d210d0a8a7aa2d5d0cbf773cd1c73165535f95cf739` (완료 기록 2026-12-28T18:11:57.080Z), `Nasdaq_GIW_SOX_EOD_20231215_20261224.xlsx` 52,134 bytes SHA-256 `5a1cc53f13bc119a72010fdaf95ad5ba6ae00524b1fe18ba22695edc70308613` (완료 기록 2026-12-28T18:14:20.721Z). [Nasdaq 법적 안내](https://www.nasdaq.com/legal), [GIW 고지](https://indexes.nasdaqomx.com/Home/Disclaimer) 개인 연구·비상업 열람 범위. 배포/타인 공유/제품 데이터셋/서버/DB/자동 정기 수집 금지 유지. 수치 배열·XLSX·이미지 GitHub 미수록.
- 같은 reader: 정확 원본 해시 검증 후에만 해당 History 시트의 확정 ZIP byte range를 브라우저 내장 deflate-raw로 해제, 시트 길이·SHA·날짜·열·값·순서·범위 확인. 일반 XLSX 파서/신규 권한/서드파티 런타임 도입 없음; 다른 판본은 거부하며 차후 새 파일은 별도 근거 필요. 원시 종가 정밀도 보존, 종가만 선택하여 기존 로컬 기간 계산과 그래프 사용. 두 지표 각 6/6 기간 가능 및 합성 DOM 정상, 개별/일괄 해제. GIW와 FRED/Trader 그래프 별도, 정식 현재값/갱신/자동 수집과 무관. 현 수치 대조 준비의 2개 명시 원천 좌표 추가, 동일 원시 정밀도·출처/판본일 때만 수치 대조 가능(트래커 실제 기록 미대조).
- 개인 파일 계획 28개(저장20, 이전 임시6, 기존 사용자 VIX2)/25경로. 실제 scratch 20개 중 19개/19경로 개방, CNN 이전 대안 1개 미병합. 두 XLSX 정확 판본 실제 읽기 및 회귀 425/425(신규4). 동일 구조 배치 처리 완료.

## 유지
- 등록59/59, 연결47/47, 장기 온라인32/47·미연결15, 장기/대안 개인10/15(두 지표는 이전부터 포함)·참고 원천15/15. 공식 원표 직접 신규 확보 지표 2개이나 기존 온라인 미연결 숫자를 줄이거나 신규 실제 트래커 대조로 승격하지 않음.
- 반도체 공개 참고11/11, 동일 트래커 원표0/11, 354칸/현 근거 차단41/정식 수용0/59 그대로. Hansuk 회사/집 실제 비배포 서버 실행/화면·트래커 누적 대조·실환경 수용 미실시. TEST/main/DB·정기수집·실발송/2.5·결제·권한·자격증명 변경 없음.
