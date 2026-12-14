# D10 residual 20 — 52 unconfirmed requirements after local-workflow pass (2026-12-15 KST)

Canonical trace snapshot 6aef97914a5ead2a966067f4ef379d38156ee914. 534 partial, 52 unconfirmed, 1 superseded; 586 unfinished, zero final accepted. No unconfirmed IDs remain in previous LOCAL lane, but 534 partial requirements retain incomplete functional/data/operational verification. Do not treat this as implementation completion.

## DATA — actual source and empirical studies (42)

| ID | Requirement |
|---|---|
| 16-11 | 파생상품 분석자료 자동 축적 및 예측성과 검증 (우선순위: 높음) |
| 17-7 | 기관 발표 전망과 실제 투자 행동 비교 |
| 22-29 | 복수의 시장 주기를 거치는 장기 투자전략 검증 |
| 23-27 | 위험경보 및 상승 전환 판단모델 개선 활용 |
| 23-29 | 금융위기 전후 기관 전망 및 보고서 자동수집 |
| 23-67 | 시장 구조적 위험 이벤트 자동 발굴 추가 |
| 23-83 | 검증된 연구성과의 기존 시장예측 모듈 활용 |
| 23-97 | 객관적 데이터 및 검증된 연구결과의 예측 활용 |
| 23-144 | 과거 연구성과의 시장전망 자동 활용 |
| 23-152 | 달러 고점 이후 신흥국 주식시장 회복 연구 |
| 23-153 | 국채 금리 고점 이후 주택건설주 회복 연구 |
| 23-154 | 국제유가 고점 이후 소비 관련 주식 회복 연구 |
| 23-155 | 신용위험 완화 이후 시장 내부 건전성 개선 연구 |
| 23-158 | 관련 경제·금융·산업별 지표 자동수집 |
| 23-159 | 기관별 시장판단 기준의 유효기간 및 일반화 가능성 연구 |
| 23-162 | 검증된 기관 연구성과의 시장예측 모듈 자동 활용 |
| 23-163 | 주요 투자기관의 통화정책 전망 상시 모니터링 |
| 23-164 | 연준·투자기관·선물시장 금리 전망 비교 |
| 23-165 | 금리 인상 종료·동결·인하 예상 시점 관리 |
| 23-170 | 시장 컨센서스 및 주가 선반영 정도 연구 |
| 23-171 | 기관 전망과 실제 경제지표 교차검증 |
| 23-173 | 기관 전망 변화의 미래 시장예측 자동 활용 및 성과 검증 |
| 23-176 | 신규 이벤트 발견부터 전망 활용까지 자동 처리 과정 구축 |
| 23-178 | 신규 자료 발견 시 기존 이벤트 분석 자동 재검토 |
| 23-194 | 패턴별 실제 고점 선행성, 오경보율, 이후 수익률 및 낙폭 검증 |
| 23-198 | 파동·패턴 분석과 이동평균선·거래량·16개 위험분야의 복합 기여도 검증 |
| 23-199 | 유튜브·X 등 외부 개인 분석가의 전망과 기관 전망의 적중도 비교 |
| 23-201 | 연준 위원별 발언·투표·통화정책 성향 변화 이력 관리 |
| 23-202 | 매파·비둘기파 성향 변화의 정책 전환 선행성 검증 |
| 23-203 | 점도표 내 전망 분포 및 소수 의견 변화 연구 |
| 23-205 | 연준의 AI 관련 연구조직 및 공식 보고서 모니터링 |
| 23-206 | AI 기술 발전과 노동생산성 향상 관계 연구 |
| 23-207 | AI 처리비용 및 단위 생산비용 하락 추세 연구 |
| 23-208 | AI 투자 확대에 따른 수요·비용 인플레이션 연구 |
| 23-209 | AI에 의한 물가 상승·하락 압력 비교 분석 |
| 23-210 | AI 도입에 따른 고용시장 구조 변화 연구 |
| 23-211 | AI 생산성 향상과 기대 인플레이션 변화 연구 |
| 23-212 | 기업 차환 여건 및 신용등급별 스프레드 연구 강화 |
| 23-213 | 기업 부도율 변화와 주가지수 하락 선행성 검증 |
| 23-214 | 생산성 향상에 따른 금리 인하와 경기침체형 인하 비교 |
| 23-215 | AI 산업·물가·통화정책·신용시장 복합 시나리오 연구 |
| 23-240 | 외부 전망 변화·실제 결과 추적 및 경보 연계 |

## GATE — persistent storage, devices and operations (10)

| ID | Requirement |
|---|---|
| 17-13 | 서버 DB 저장 및 전망·공시 변경이력 관리 |
| 17-26 | 휴대폰 공유 메뉴를 통한 자료등록 |
| 17-27 | 음성 받아쓰기 및 음성파일 등록 |
| 17-32 | 향후 INVESTLAB 내부 AI 실시간 음성 대화 연계 |
| 22-21 | 실제 사용자 포트폴리오 미래 평가액 전망 |
| 23-36 | 연구자료·분석결과·가설·검증결과의 서버 DB 저장 |
| 23-47 | 기존 연구사례 영구 보존 |
| 23-126 | 연구기록 임시저장 및 기기 간 이어서 작성 |
| 23-148 | 역사적 연구자료의 영구 보존 및 지속적 활용 |
| 23-236 | 연구 가설·출처·알림 이력 및 통합 인수 |

## Next execution order (proposed, not source acquisition evidence)

1. Audit existing offline datasets, manifests, source rights, coverage and data gaps. Prioritize index prices and official policy history, exchange calendar, actual as-of vintage evidence; then official macro and credit series, source-specific restrictions and clear manual acquisition requests only when essential. Preserve 1990+ scope, 2000+ specified empirical work and recent-three-year priority. Do not extrapolate coverage.
2. Use approved public source paths and official original records for policy, rates, CPI/PCE/PPI, production, labor and credit. Evaluate genuine point-in-time data and release lag before backtest. Distinguish downloadable current vintages from original availability. No paid purchase, restricted content scraping or actual DB writes. Do not silently replace CDX IG or non-comparable measures.
3. Run frozen-rule historical validation, pattern false alarm/miss and contribution studies; record sample limits and counterexamples. No model or alert weights changed until verified and approved. Then institutional/AI-sector data and actual source-specific research.
4. Prepare OP-01~57 separate operational data management plan and offline storage/permission checks; production DB, test deployment, emails and real account access remain approval gates. Check 534 partially implemented IDs against actual acceptance criteria as well as 52 unconfirmed.
