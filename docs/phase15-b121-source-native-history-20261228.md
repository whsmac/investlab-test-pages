# B121 — 미연결 원천 직접 이력 및 반도체 원자료 대조 (2026-12-28 KST)

기준 B120 e3deb41644c532fa5432abd1cc5b30d8bdc15e7b. 신규 시계열 수집·저장을 못 한 경우에도 사용자 원천 확인은 가능하도록 정확 원천 페이지에 직접 연결. 링크 클릭에 의한 일반 열람만; iframe/요청/자동 수집/원문 복제 없음. 내부 그래프 연결, 갱신/수용 근거로 계산하지 않음.

| 지표 | 확인된 공개 제공자 화면 | 제한 |
| --- | --- | --- |
| DJIA | https://fred.stlouisfed.org/series/DJIA | S&P DJI 일별 price close, 재생산 제한 |
| Nasdaq COMP | https://fred.stlouisfed.org/series/NASDAQCOM | Nasdaq 일별 close, NDX 대체 불가 |
| SOX | https://indexes.nasdaq.com/Index/Overview/sox | 정확 SOX·기간 선택 기능 확인, 다운로드/전체 이력 권한 미확인; SOXX/ESOX 대체 금지 |
| VIX | https://fred.stlouisfed.org/graph/?id=VIXCLS 및 https://www.cboe.com/tradable-products/vix/vix-historical-data | Cboe 원천 개인 비상업 직접 보기 안내, 내부 수집 아님, VXN 제외 |
| HY OAS | https://fred.stlouisfed.org/series/BAMLH0A0HYM2 | ICE OAS, 원천 %; 2026-04부터 3년 제공 안내, BP 변환/공급자 저장 미검증 |
| BTC ETF | https://farside.co.uk/BTC/ 및 https://farside.co.uk/bitcoin-etf-flow-all-data/ | 일별 미국 현물 ETF 순유입 US$m (2024-01-11 첫 행, 2026-12-24 최신 일반 표 확인); 원본 범위·결측·판본 대조 필요, AUM 대체 금지. 사이트 all rights reserved, 복제 없음 |

실제 원천 6 지표 8 링크. 내부 기간 비교 미확보일 때만 상세 화면에 직접 열람 링크 노출. 나머지 9개 장기 미연결은 B112 사유 유지(CNN 지수, GPU/HBM 특정 규격 가격, S&P·SOX 예상 P/E, CTA 조건부 수급, NQ 롤/정산, NDX/S&P 성장·마진 전망). 정확 SOX/NQ Yahoo history web 열람 도구에서 접근 실패, 신규 수집 시도 없음. 링크는 이용조건/수치 연결 승인이 아님.

반도체: DRAMeXchange [FAQ](https://dramexchange.com/Service/Faqs) 실제 계약 체결 범위 및 Silver 이상 역사자료 다운로드 안내 확인. [TrendForce 12-01](https://www.trendforce.com/presscenter/news/20261201-13333.html) 3Q 실제 산업 매출 및 가격 방향/4Q 전망 혼합. [Micron 12-17](https://investors.micron.com/news/press-release/2026/Micron-Technology-Inc--Reports-Record-Results-for-the-First-Quarter-of-Fiscal-2027/default.aspx) 실제 회사 회계분기 실적(12-03 종료), 시장 계약가격/달력 분기 범위와 다름. 원천 정의, 실제 실적 요약, 회사 실적 별도 링크로 분류; 기존 6개 전망 후보 보존. 원표 11개 실제 가격 범위는 미확보, 값/밴드 생성 없음 및 구조상 미공표 1칸 유지. 원천 계약/회원/결제 요구를 사용자에게 요청하지 않음.

251/251 로컬 테스트 (DOM fixture 링크 8, VXN 제외, 값·시간·iframe 미생성, 계약 zero-range). 59×6=354·정식0/59·B105부분근거328·B109 장기32/47 역사판(15 미연결)·직접 정기17 보류, 최신 ETF 가격 참고50/이전판13 위치 구분. B110~121 실제 Windows 및 원본 대조 이후 수용. TEST/main/DB·일정·자격증명·권한·결제·실발송·2.5 변경 없음.
