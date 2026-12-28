# B116 — DIA 후속 연차 공시 및 이전 공시 별도 표시

기준 B115 d44964e3297f2aed8fd79b41bd349a34beb763c3. 2026-12-28 KST 확인. 실제 SEC 공식 원문 https://www.sec.gov/Archives/edgar/data/1041130/000119312526505820/d81546dn30d.htm (N-30D, DIA, October 31 2026). Common stocks 63–92행 30개, 93행 total common stocks USD 44,852,604,134, 193/197행 NAV USD 44,876,983,718, 30행 전합과 공식 subtotal 동일. 원표 평가액/NAV 계산 비중이며 원표 개별 공시비중 아님. 거래소 종가로 역산하지 않음. SEC index 및 submissions 원문 접근 실패, acceptedAt 및 indexUrl null; checkedOn 2026-12-28, collectionAt null. 현재 일별 구성 아님, PIT 불가·수집 성공 아님. 공식 공시 원문만 명시하고 미확인 접수 정보 링크는 없음. 정확한 공시번호·URL·날짜·확인일의 해당 판본만 상태 대장 부분 자료로 반영.

DIA 기존 7/31 NPORT와 SOXX 기존 6/30 NPORT를 별도 펼침으로 실제 당시 주식 비중 열람. 새 판본 DIA 30개(전체 ETF 기본 주식 포지션 666 유지); B115 발행사 SEC 등록 주식 종류 근거에 새 DIA 행·수량·값·판본을 정확히 고정해 11개 티커 연결 보존(CUSIP/ISIN 없음). SPY24/DIA11/QQQ11/SOXX2=48 위치; 실제 기존 가격 확인과 다름. 이전판에 가격 소급 연결 없음. 상승비율과 현재 구성 확정 없음.

기존 Yahoo 1단계 자산 추가 확인: GitHub Actions artifacts 목록 실제 39개(최근 investlab-test-yahoo-auto-price-evidence 2026-12-26, id 17898937097). main .github/workflows/test-yahoo-pages-deploy.yml 설정에 따라 market-trends-public-review.json은 runner.temp에서 검증 후 Pages 사이트에만 복사; 별도 증거 artifact는 yahoo-price-probe/review-candidate/publication-preflight/feed-coverage/public-review와 SEC review만 명시. 해당 artifact 목록 및 workflow만 읽었고, ZIP 바이너리 connector 다운로드 불가, 시장동향 원자료 포함으로 간주하지 않음. 신규 Yahoo 수집/워크플로 실행 없음. 기존 게시 URL을 실제로 읽은 B109 실환경 증거는 보존; B110~116 가격 실표시는 Windows 최신판 확인 필요.

자동검증 node --test tests/phase15-*.test.mjs 244/244. 354칸, 정식 0/59, B105 부분근거 328/354(역사판), B109 장기그래프32/47 및 미연결15, 반도체 계약11, 직접 정기17 보류 그대로. TEST 배포/main 병합/DB 쓰기/실발송/일정/결제·자격증명·권한/2.5 변경 없음.
