# B175 — FactSet 분기 순이익률 및 연간 전망 발표판 보완
2026-12-29 KST. B174 `1fa37629c3d7e3ad49b4c9492c54858a42c05ee3` 기준.
정확한 트래커 원표·실환경 수용과 별개로 S&P500 성장률·이익률의 장기 부분 이력을 같은 제공자 보고판에서 한 배치로 확보.

## 실제 신규 자료
- [FactSet Earnings Insight 2026-10-23, p.3](https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_102326.pdf#page=3): 공개 PDF 읽기 및 해당 쪽 렌더 확인. S&P 500 순이익률 2021-Q4~2026-Q3의 20개 분기 수치 **원표 인쇄 라벨**을 읽음(픽셀 역산·보간 없음). 19개 과거 분기 보고, 2026-Q3 해칭된 혼합 추정 1개(표지 기업 24% 실적 발표 기준). 2026-Q2 일부 기업의 평가이익 영향 명시. Q3 확정 실적이라고 간주하지 않음. 본문 후기 전망 분기 범위 문구와 나열 수 개수가 달라 그 부분 신규 기록하지 않음.
- [2026-12-18 p.22](https://go.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826.pdf#page=22) 공개 원표 렌더: 2025-Q3과 2026-Q3 두 동일 분기 비교값이 10/23 판과 다름. 후기 보고 수치 2점 별도 저장, 최종 여부·변경 원인 미확인. 10월판 수정/혼합 금지.
- CY2027 매출 YoY **전망(추정)** 4개 별도 관측 좌표: [11/20 p.22](https://insight.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_112026.pdf#page=22)의 9/30 기준 과거값/11/20 당일 판, [10/23 본문 Forward Estimates & Valuation](https://advantage.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_102326.pdf), [12/11 p.15](https://go.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121126.pdf#page=15). 9/30은 11/20 보고서의 사후 인용 기준점이며 [12/18 p.28](https://go.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826.pdf#page=28)에서도 일치; 9/30 원본 판본을 확보했다고 주장하지 않음. 12/18 최신 매출 및 순이익률 전망은 기존 B149 확인 원판을 열 때만 재사용(신규 값 재저장 없음). 이전 CY2027 순이익률 전망 원자료 미확보, EPS/실적/다른 연도로 채우지 않음.
- [12/18 발표판 표지](https://go.factset.com/hubfs/Website/Resources%20Section/Research%20Desk/Earnings%20Insight/EarningsInsight_121826.pdf#page=1) 12/25와 1/1 휴간·다음 발표 2027-01-08 예정 명시. 예정 시각·실제 공표·수집 성공 미확인.
- 신규 개인 사실 총 26개: 분기 20 + 후기 보고 2 + 과거 연간 매출 전망 4. FactSet 원문 전체·차트 이미지·섹터 데이터·원자료 배열 GitHub/DB에 저장하지 않음. 공개 PDF 열람 도구 사용, 원본 PDF 바이트·해시/정확한 원천 공표시각은 미확보. 확인 원판 URL 및 시각과 사실만 개인 자료에 기록, B149 자료 다시 저장하지 않음.
- 개인 Library `FactSet_SP500_quarterly_margin_revisions_20261229.json` 5,064 bytes · SHA-256 `a8f1ff10bbf8ad63b33f0d0e3db52f8715f5e0db6e0b3d5d9f628ee480dfff61` · 기록 UTC 2026-12-28T19:12:11.267Z, 해당 폴더 저장 성공, local Library ID/버전/크기 확인.

## 개발·독립 검증
- S&P500 성장률·이익률 기존 카드에서 별도 개인 exact SHA reader. 10/23 대상분기 장기 표와 6개월/1년/3년 선택 그래프(3/5/13분기), 보고와 혼합추정 색·텍스트 구분, 1일/1주/1개월 미지원. 후기 2점 판본 비교표, CY2027 매출 전망 기준일/보도판 구분 표. 기존 B149 exact 원판 확인 상태에서만 최신 12/18 전망 1행 재사용; 미복원 시 공란. 원천 발표일/확인일/장치 읽기/예정 갱신 구분. 기존 지표·DB·원표·정식 검증 자동 승격 없음.
- 실제 새 개인 파일과 기존 B149 파일 동시 열기: 해시 확인, 20분기, 후기2/과거전망4, B149 최신1 재사용, 3기간 SVG/나머지 미지원, 해제 시 최신행/자료 제거. 실제 데이터로 모의 DOM 확인(실기기/실사용 화면 아님).
- 개인 준비 파일 31개/28 reader 경로(저장22·이전 임시7·기존 VIX2). 개발 작업공간 22개 exact SHA, 실제 21개/21경로 열기, 이전 CNN 대안 1개 의도적 제외, 9개 사용자 장치 자료 미보유.
- 전체 1.5 자동 회귀 439/439 통과, 실패0(신규4). 47/47 지표, 59/59 등록, 354칸/근거 차단41/정식 0/59 유지. 온라인 장기 32/47(미연결15) 불변, 장기 개인/대안 11/15(기존 10 + S&P500 순이익률 부분 이력 1; 공식/전 항목/전 기간 완료 아님), 참고판 15/15, 반도체 공개 참고 11/11 및 정확 트래커 원표 0/11 유지.
- TEST 배포/main 병합/DB 변경/실발송/정기 수집/결제/자격증명/권한/2.5 변경 없음. 실제 서버·화면·형님 트래커 누적 대조 및 수용은 Hansuk 시점에 한정.
