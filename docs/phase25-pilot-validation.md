# InvestLab 2.5 개발판 검증 기록
> 후속 변경은 [2.5 후속 검증 기록](phase25-next-validation.md)에 정리했다. 아래 내용은 1차 구현 시점 기준이다.

작업 기준은 1.5 커밋 `96f3841`이며 전용 브랜치는 `feature/phase25-market-forecast-08`이다.
08은 `market-forecast.html`, 나머지 화면은 `phase25.html#09`부터 `phase25.html#14`까지다.
기존 1.5 로컬 읽기 주소는 `http://127.0.0.1:8765/`이다. 기존 호스트 검증을 유지한다.

## 실제 게시 자료

[기존 GitHub Pages 실행 52480173370](https://github.com/whsmac/investlab-test-pages/actions/runs/52480173370)의 성공한 github-pages 산출물 18127396919에서 data 디렉터리를 읽었다. 2026-12-29 생성 자료로 브라우저 요청에 같은 파일을 응답했다. 공개 URL 직접 요청은 403이었으므로 공개 호스트의 HTTP 헤더와 CORS는 검증 범위 밖이다. 테스트는 기존 유효기간 검사를 그대로 적용하므로 재검증할 때는 최신 산출물이 필요하다.

| 기존 파일 | 2026-12-28 관측값 |
|---|---|
| market-index-benchmarks.json | NDX 27,924.63 및 SPX 7,418.97, 각 1,254개 관측 |
| market-trends-public-review.json | 미국 10년물 5.036%, WTI 79.89, 금 3,603.10 |
| portfolio-public-history.json | TQQQ 54.01, QLD 77.29 USD |
| 기존 환율 이력과 recent-usdkrw-history.json | USD/KRW 1,333.25 |

## 동작과 한계

- **모델 제안** 08~12에서 유사 구간 중앙값 v1 한 가지를 쓴다. 최근 20거래일과 유사한 과거 구간 20건 이상에서 이후 10거래일을 추정한다. 09에서 기간을 바꿔도 08의 모델 설정은 유지된다. 11의 보조 지표와 반대 신호는 가중치에 포함하지 않는다. 1.5의 전체 트래커 정의를 재사용하며 47개 지표 모두에 검증된 관측값이 있는 것은 아니다.
- **전략 제안** 10은 선택한 종목에 배정할 현금과 수량을 직접 입력한다. 전망 최저·최고점 및 비용 가정은 제안이다. 매매 규칙과 시장 조건은 이 브라우저의 로컬 저장소에 남는다. 공유 기기 사용 시 유의한다. 08과 해당 화면을 열 때 자료로 판정한다. 자동 주문, 상시 감시, 외부 발송은 없다.
- **실제 검증** 08에서 표시한 전망의 최초 저장 시각과 기준가를 브라우저에 기록한다. 12는 이후 실제 관측만 채점한다. 과거 복원이나 모의 전망으로 기록을 채우지 않는다. 같은 기기의 기록은 사용자 편집이 가능하며 서버에서 인증된 발행 이력은 아니다.
- **자료와 레포트** 13은 TXT·MD와 선택 공유 JSON을 현재 탭에 보관한다. 원문은 사용자가 공유 대상으로 지정한 것만 파일에 포함한다. 개인 초안은 비공개 자료를 포함할 수 있다. 현재와 직전 주간·월간 초안을 열람 및 자료 변경 시 자동 계산한다. 서버 예약 실행이나 계정 간 동기화는 없다.
- **브리핑** 14는 기존 1.5 출처 자료, 동의 후 읽는 본인 연준 보관본, 13에서 반영한 자료를 사용한다. 별도 뉴스 수집기는 없다. 기관 전망은 사용자 자료에서 같은 지수·목표일만 비교한다. 인증된 개인 계정 조회와 실제 기관 원문은 이번 공개 자료 검증에 포함되지 않았다.

## 재현

저장소 루트에서 Node.js와 Python Playwright 및 Chromium을 사용한다.

```sh
node --test tests/phase25*.mjs tests/{historical-patterns,phase15-application-integration,phase15-analytics,phase15-market-trends,phase15-fed-briefing}.test.mjs
python tests/phase25_browser.py
python tests/phase25_browser.py /path/to/unpacked-pages/data
```

52개 테스트 통과. Chromium의 320, 390, 1280px에서 가로 넘침을 검사하고 사례 선택, 전략 계산, 조건 도달, 자료 반영, 08 알림, 중복 전망 방지, 뉴스 브리핑 이동을 검증했다. 실제 원본 데이터는 커밋하지 않았다.
