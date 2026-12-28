# B148 — 연준 S&P 500 선행 P/E 월별 실제 공개 보고 원표
2026-12-28 KST, B147 f8fe86ada7a8a6d5c51b7be664a3b1d8ebc1e99a 기준. 실제 서버/트래커/수용 검증 제외.

## 실제 원자료
- Muse가 제시한 [연준 2026년 11월 Financial Stability Report Section 1](https://www.federalreserve.gov/publications/2026-november-financial-stability-report-asset-valuations.htm) Figure 1.4의 [공식 접근성 표](https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4)를 실제 원문 HTML로 입수(HTTP 200, 3,322,094바이트, UTC 2026-12-28T14:27:21.347Z, SHA-256 `12baf1ae7e0dc2e081042729396fe8544e82cb64e56b5a5ea41103478aeead60`). 전체 수집이 아니라 해당 Figure 1.4 표만 개인 연구용 일시 파싱. 1990-01~2026-10 442개월, 중복/월 공백 0. 표의 Date YYYY-MM-01은 월 좌표; 원천 주석은 월말 보고, 마지막 달은 [보고서 데이터 마감](https://www.federalreserve.gov/publications/2026-november-financial-stability-report-overview.htm) 2026-10-28. 2026-10-01을 실측일 또는 10월 31일을 마감값으로 임의 표기하지 않음. S&P 500 aggregate forward P/E, LSEG IBES NTM 예상이익 추정 기반, 배수. 공개 중앙값 15.96배 및 442행 계산 중앙값 반올림 일치.
- 원문에 식별된 LSEG 제3자 데이터는 [연준 저작권 안내](https://www.federalreserve.gov/disclaimer.htm)의 별도 권리 범위. 원표 전체 값 배열/원문은 공개 GitHub·DB 또는 신규 공유 파일에 저장하지 않고 임시 원문 제거. 실제 입수 근거 해시/시각/범위만 저장. 향후 개인 장치에서 사용자가 원천 페이지 HTML을 열어 사용할 수 있음. 새로운 자동 네트워크 호출 없음.
- 기존 12월 Grant Bishop/FactSet 대안 및 전달된 수치와 합성하지 않음. 월별 원표는 장기 변화 보조, 일별 트래커/최신값 동일성은 실제 대조 시 확인. 일별/주별 미지원은 정식 354칸 기준을 삭제하는 것 아님.

## 구현/시험
- 개인 HTML 파일의 inert string parsing(HTML DOM 삽입/실행 없음), 정확한 Figure 1.4, 제목·헤더·단위·NTM 주석·LSEG·월 좌표/순서/중복·연속월·유한 양수 및 보고 중앙값 확인. B148 원판 SHA 일치와 구조만 맞는 미대조 파일 분리. 월별 관측좌표, 마지막 보고판 자료 마감, 실제 원문 입수시각 및 개인 열기시각을 구별. 1일/1주 기간 별도 미지원, 1개월/6개월/1년/3년 월 기준 변화와 그래프·중앙값 표시. 예상 이익 기반 값은 추정 표기, 원 자료 최신 P/E와 구별. 파일 해제/인증 변경/탭 이탈/늦은 요청 취소. 정식 수집이나 원표 판정으로 전달하지 않음.
- 실제 원문 442행 및 네 지원기간(2/7/13/37 관측점) 합성 DOM 그래프 4/4 확인. 일/주 미지원, 오류/잘못된 그림/월 좌표/누락/미확인 파일/해제 및 취소 시험. 최종 1.5단계 로컬 회귀시험 334/334 실패 0. 사용자 브라우저·회사 PC 서버/실제 트래커 누적 자료 대조 미실시.
- 우선 대장 별도 추가: 장기 미연결 15개 중 개인 장치 원자료 6개(VIX 및 B146 4개, B148 1개) + B147 대안 1개 = 7/15. 온라인 정식 장기 32/47, 지표47/47, 등록59/59, 보조 다점15/15, 공개 반도체 발표표11/11(보고2/E/F9), 트래커 원표 0/11, 검증칸354, 근거 차단41, 정식 수용0/59 유지. 정식 온라인 원자료/실제 앱 수용과 구별. 
- 다음: 남은 NQ/CNN/CTA/SOX P/E/SP500 성장률이익률/NDX 성장률이익률/HBM/GPU 8개 장기 원천 및 동일 반도체 원표. GPU 임대/시간당 API는 H100 PCIe 80GB 매물 매입 호가와 비동등(대체하지 않음), 별도 유료 매물 API 및 결제 미사용. 실제 환경 검증은 Hansuk 시점. TEST/main/실발송/결제·자격증명·권한/DB 구조·정기수집/2.5 변경 없음.
