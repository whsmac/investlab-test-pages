# B223 · 형님 트래커 기존 자료 재사용 및 무료 대체 출처 보강

2026-12-29 KST · B222 후속. 기존 Supabase 개인 연구 보관 자료와 무료 공개 자료를 대조했다. 형님 Muse 트래커의 원래 화면/최신 행은 이번 실행에서 직접 열람하지 못했으므로, 보관된 트래커 전달 사실과 외부 공개자료를 구분한다. 값의 기준일·정의가 불명확한 부분은 추정 보정하지 않는다.

## 핵심 결론

- 반도체 재고: 기존 트래커 관련 보관자료가 이미 3개 이상의 서로 다른 관측 범위로 존재한다. VLSI/TrendForce의 범용 DRAM 공급업체 재고 주수, 삼성증권 추정의 메모리 3사 및 미국 하이퍼스케일러 재고 주수, TrendForce 기업용 SSD 공급사 재고의 정성 보고를 별도 계열로 재사용한다. 기업용 SSD와 DRAM의 숫자를 합치지 않는다.
- Nasdaq-100 CY2027: 트래커 전달값 EPS 성장 40.5%를 유지한다. ChartRow 링크는 해당 전망을 독립 검증하지 못했고 기준일과 순이익률은 미확인이다. Longbridge 2026-12-04 보도는 일회성 비영업손익 제외 sell-side EPS 성장 컨센서스가 40.5%라는 보강 근거이나 동일 산식·판본임을 입증하지 않는다. 별도 공개 대체자료 Sterling Capital 2026-12-07의 FactSet/Goldman/Daily Shot bottom-up consensus는 27%로 다른 추정치다. 두 전망은 나란히 표시하고 합치거나 교체하지 않는다.
- CDX.NA.HY S47 5Y: 기존 트래커 보관값 346bp는 irates.today 공개 거래 표본 가격을 환산한 등가 스프레드 추정치다. LSEG/LCH의 무료 공개 정산가격에서 2026-12-24 CDX-NAHYS47V1-5Y, Series 47 Version 1, fixed coupon 500, maturity 2031-12-20의 정산가격 1.059721을 확인했다. 공식 원시 정산가격(표시 단위 미확인)과 거래 표본 환산 스프레드(bp)는 별도 시리즈로 표시한다. 실제 Muse 트래커가 V1인지, 같은 관측/마감 기준인지 확인되기 전에는 대조칸을 합격 처리하지 않는다.

## 재사용 근거

### A. 반도체 재고

| 구분 | 기존 보관/공개 출처 | 관측/발행 기준 | 내용 | 표시 제한 |
|---|---|---|---|---|
| 범용 DRAM 공급업체 | VLSI Korea, TrendForce 인용 | 보고월 2026-10, 발행 2026-11-10 | 공급업체 평균 재고 2~4주 | 범용 DRAM 공급사 평균. 서버 DRAM 전용이나 전체 산업 재고량 아님 |
| 메모리 3사 추정 | 삼성증권 메모, 연합인포맥스 보도 | 보고서 기준 2026-12-10, 보도 2026-12-17 | 삼성전자·SK하이닉스·마이크론 약 3주 | 애널리스트 추정. 확정 재고 실사 아님 |
| 미국 하이퍼스케일러 | 같은 삼성증권 메모/연합인포맥스 | 동일 | 5~6주 | 미국 대형 클라우드 사업자 재고 추정. 공급사 재고와 다른 모집단 |
| PC·스마트폰 제조사 | 같은 보도 | 동일 | 재고 주수 상승 방향 | 방향성만 보존. 수치 미제공 |
| 기업용 SSD 주요 공급사 | TrendForce 2026-06-11 공개 보도 | 2026-Q1 | 주요 공급사 재고가 역사적으로 낮은 수준 | 분기말 수량·단위 미공개. 매출 18.46bn USD는 재고량이 아님 |
| DRAM 공급사·고객 재고 | TrendForce DRAM Market Bulletin 2026-05-20 공개 요약 | 2026-05-20 발행, 2Q26 중 | 공급사 재고가 바닥을 형성했고 서버 우선 배정 | 정성 보고. 분기말 재고 수량 미공개 |

기존 개인 보관자료 재사용 (개인 내부 식별자는 기록에서 제외).

공개 출처:
- https://www.vlsi.kr/ko/daily-silicon-2026-11-10-ko/
- https://news.einfomax.co.kr/news/articleView.html?idxno=4450147
- https://www.trendforce.com/presscenter/news/20260611-13092.html
- https://www.trendforce.com/research/download/RP260520SX

처리: 이미 저장된 원문 요약과 해시를 재사용한다. 중복 수집·새 숫자 산출 없음. 재고 2~4주, 약 3주, 5~6주는 서로 다른 모집단/기준의 자료로 병렬 표시한다. 기업용 SSD 정량 재고와 서버 DRAM 기말 수량은 아직 미확보이며 유료 보고서 본문에 표가 있는지는 미확인이다. 공개 요약만으로 정량치를 만들지 않는다.

### B. Nasdaq-100 CY2027 성장·순이익률

| 근거 | 기준 | 값 | 정의/판정 |
|---|---|---:|---|
| Muse 트래커 전달 보관값 | CY2027, 기준일 미확인 | EPS 성장 40.5% | 사용자 전달 전망 사실. 원천 링크는 ChartRow earnings이나 화면에서 동일 전망 미확인 |
| Muse 트래커 보관값 | CY2027 | 순이익률 null | 트래커 전달 기록에도 수치 없음. 임의 계산 금지 |
| Longbridge 보강 | 2026-12-04 보도 | EPS 성장 40.5% | 일회성 비영업손익 제외 sell-side 컨센서스. 원래 ChartRow와 같은 산식·판본으로 확정하지 않음 |
| Sterling Capital / FactSet·Goldman·The Daily Shot | 2026-12-07 보고서 | EPS 성장 27% | 2027 bottom-up consensus의 별도 공개 추정치. 40.5%와 병렬 표시, 대체 금지 |
| State Street Chart Pack | 2026-11-30 기준 | Nasdaq-100 2026 EPS 성장 약 44.5% | 2026 전망이므로 CY2027 값으로 사용하지 않음 |

기존 개인 보관자료 재사용 (개인 내부 식별자는 기록에서 제외).

출처:
- https://chartrow.com/nasdaq-100/earnings
- https://longbridge.com/en/news/308283438
- https://sterlingcapital.com/cdn/Weekly-Market-Recap-12-07-26.pdf#page=2
- https://www.ssga.com/library-content/pdfs/etf/us/statestreet-monthly-chart-pack.pdf#page=21

처리: 트래커 전달 40.5%는 전달값/추정으로 유지, Longbridge와 Sterling의 전망을 출처별 별도 비교 근거로 추가. 순이익률은 미확보 유지. 서로 다른 기간(2026 vs 2027), EPS 성장 vs 매출 성장, 조정 전후를 섞지 않는다.

### C. CDX.NA.HY S47 5Y

| 자료 | 기준일 | 값 | 정의 |
|---|---|---:|---|
| Muse 트래커 보관/irates.today | 2026-12-24 | 346bp | 공개 DTCC 거래 표본 가격을 flat hazard·회수율 40%·SOFR 할인 등으로 환산한 등가 스프레드 추정 |
| LSEG/LCH CDSClear | 2026-12-24 valuation, 2026-12-28 게시 | 1.059721 (공개 원시 가격, 표시 단위 미확인) | CDX-NAHYS47V1-5Y, Series 47 V1, fixed coupon 500, maturity 2031-12-20의 공식 Markit LCH settlement price |

출처:
- https://irates.today/credit.html
- https://www.lseg.com/en/post-trade/clearing/lch-services/cdsclear/essentials/pricing-data
- https://www.ice.com/products/28687609/Markit-CDX.NA.HY

처리: 공식 정산가격을 신규 대체 근거로 추가한다. 346bp를 공식 종가라고 부르지 않는다. LCH settlement price(표시 단위 미확인)와 거래 표본 equivalent spread(bp)는 각각의 출처·기준일·단위·방법을 유지한다. V1/V2·마감 시각 및 실제 트래커 표시 행이 나란히 확인되기 전에는 수치 불일치칸을 통과로 바꾸지 않는다.

## 구현/수용 경계

- 47개 지표, 59개 항목, 6기준 354칸을 유지한다.
- B222 기준 통과 75, 불일치 26, 보류 253, 정식 수용 0/59를 유지한다. 이 배치의 공개자료 추가는 수용 판정이 아니다.
- 기존 private research archive 및 원문 경로를 재사용하며 중복 수집하지 않는다.
- 트래커 전달값·보도·애널리스트 추정·공식 정산가격을 서로 다른 evidence kind로 표시한다.
- TEST 배포, main 병합, 서버 교체, 실폰·자동복원·정기수집 검증은 수행하지 않는다.
- B222 회귀 709/709는 이전 배치 기록이다. 이번 문서는 증거 분류/출처 보강 기록이며 신규 테스트 통과를 주장하지 않는다.

## 다음 독립 작업
1. 기존 inventory 원문 보관 자료가 실제 UI의 재고 카드/설명으로 모두 노출되는지 정적 연결을 점검한다.
2. LSEG 정산가격의 날짜·계열·V1/V2·단위 필드를 별도 CDX evidence로 모델에 연결한다.
3. Nasdaq-100 CY2027 EPS 40.5% 전달값과 27% 공개 대체 전망의 차이를 기간·조정기준별로 분리하고, 순이익률은 무료 공개자료에서 동일 지수·동일 기간 값이 확인될 때만 추가한다.
4. 실환경 대조와 수용 판정은 Hansuk 검증 대기 상태로 둔다.

B225 정정: 개인정보 보호를 위해 내부 보관 식별자를 최신 문서에서 제거했다. 기존 계정 자료를 실제 읽었으며 정확한 조회 횟수는 미기록, 쓰기는 없었다. 정산가격 표시 단위는 확인되지 않아 points 표기를 철회한다. 기존 Git 이력은 변경하지 않았다.
