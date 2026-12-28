# B157 — SOX 공개 보고 참고판 및 NQ 최신 일봉 1회 교차 확인
B156 `d2ea7efecb559e67a3c1b6c3e16fc2abfeba0bcc` 기준, 2026-12-29 KST. 남은 보조 자료 우선. B142/B143/TABLE 기존 수치 재수집/재저장 없음, B150 제한 원표 다시 다운로드하지 않음.

## SOX 선행 P/E
- [Corgi Asset Management 12/23 보고](https://corgiam.com/blog/chip-sell-off-lithography-ai-photonics) 공개 HTML 직접 HTTP200, 393,384 bytes, SHA-256 `7f169e284010414f8cc749eb8766aae851cdfa18adb07768ef757a55f9a45245`, 완료시각 UTC 2026-12-28T16:00:56.466Z. 본문과 Bloomberg 12개월 블렌드 컨센서스 명시된 차트 설명에서 개별 서술 사실 4개만 개인 보관. 2025-04 및 2026-11은 월까지만, 2026-06-22/12-07 정확일, 2025 비교점의 정확 원천행 미확인. 전체 HTML/차트/원표 보관 없음.
- [MarketWatch 11/06](https://www.marketwatch.com/story/chip-stocks-are-the-cheapest-theyve-been-in-nearly-seven-years-how-low-is-too-low-7edd732d) 공개 검색 기사 발췌에서 FactSet 구성종목 가중 rolling 12개월 예상 EPS 기준 개별 수치 3건 확인(2022-10-14, 2025년 말, 2026-11-05 기사 상대일). 열린 문서 원문 전체 직접 열람은 미완료. 연말 날짜 조작 금지, 2025년 말은 B143 Bloomberg와 다른 공급자.
- [Alger 공개 보고](https://www.alger.com/Pages/OnTheMoney.aspx?pageLabel=AOM-When-the-Chips-Are-Down) 웹 공개 주석(직접 HTML 요청은 503) FactSet 11/05 NTM 수치 1건 및 2016-11-30~2026-11-05 월말 기준 10년 평균 1건. 보고월 2026-11, 실제 발표일 미확인. 평균은 관측점 아님.
- 동일 11/05 FactSet 계열 보고 두 수치 불일치, 원판/정밀도 등 사유 확인 못 함. 임의 평균·선택·단일 최신값 승격 금지. 세 보고처 별도, 정확일 산점도는 개별 보고처 내에서도 연결선 없음. 월·연말 및 기간평균은 표만. 공식 지수/공식 장기 원자료/동일 tracker 정의 아님. Bloomberg·FactSet 전체 데이터/판본 접근 및 재배포 없음. B150 History of Market 제한 자료를 이용한 새 보존/차트 아님.
- 개인 Library JSON 9행(개별 보고 8점, 기간평균 1개) 6,079 bytes SHA-256 `633f82c090cbd20b239664dbf0900b4c4af5f6c1c6713c1d305419d11ad4a3a5` 입수일 12/29 KST, 파일 기록 UTC 2026-12-28T16:02:29.923Z. Library 실제 저장·로컬 ID/버전과 크기 확인. 수치 배열은 GitHub/DB 비저장. 장치 파일 정확 해시 및 판본 좌표 확인, 출처/보고일/기준일 정밀도·보고/추정·기간평균 표시 및 해제. 실제 파일 합성 DOM에서 9행, 2개 별도 SVG(4개 정확일 점, 단일 점 보고처는 표), 불일치 표시, 해제 확인. 실제 Hansuk 브라우저 아님.

## NQ 실제 공개 최신 일봉 — 신규 일별 관측 0
- [제공자 공개 안내](https://marketparquet.com/guides/free-nq-mnq-futures-historical-data)의 [최신 일봉 Parquet](https://marketparquet.com/api/data/download/futures_daily/latest.parquet) 1회 HTTP200, 9,099 bytes, SHA-256 `60a46f0486d45fc2a74ce736c8e3639e32d6c4f56000d0dd0ca8b948a24770e0`, 완료 UTC 2026-12-28T16:00:50.775Z. 전체 응답 107행 중 NQ 1행 필터링, 2026-12-24 날짜/종가 B151 마지막 근월물 보도 및 B156 연도 요약 실제 개인 파일과 일치. 동일 관측일이므로 신규 일별 종가 0, 원본 파일/다른 종목/행 비저장. B156 19개 연간 집계와 합성하지 않음. 거래소 공식 정산가 또는 같은 롤 정의로 검증된 것은 아님.
- [CME 공식 Daily Bulletin](https://www.cmegroup.com/market-data/daily-bulletin.html): 직전 거래일 자료·다음 영업일 preliminary/final 표기. [Section 11 PDF](https://www.cmegroup.com/daily_bulletin/current/Section11_Equity_And_Index_Futures.pdf) 실제 요청 HTTP503, 85 bytes 오류 본문; 직접 정산가 미확보. 2027-01-01부터 보고서 개편 공지, 새 파일명/URL 추정 금지. DataMine 장기 원표/계정/키/결제 접근 안 함. 새 권한 필요 없는 최신 공개 입수 경로를 기록했으나 정기 수집은 실행하지 않음.

## 배치 끝 검증
- 로컬 회귀 364/364(신규 4개) 실패0. 우선 배치 JSON 재생성, 정식 59×6=354칸·차단41·정식 수용0 확인. 장기/대안 개인10/15(연간 집계 포함) 그대로, 개인 원자료/별도 보조판 15/15(이번 마지막 SOX 보고 보조판; B143의 개별 보도 인덱스와 구별). 정식 온라인32/47·미연결15, 등록59/59·지표 연결47/47, 반도체 공개 참고 11/11·정확 동일 트래커 원표0/11 그대로. 한 개 자료 존재는 원표 완전성/사용자 화면/수용 검증 아님.
- 실제 화면·트래커 대조·정식 수용 Hansuk 시점. TEST/main·실발송·DB 변경·정기 수집·권한/자격증명/결제·2.5 없음. 임시 원문/Parquet/오류 응답 삭제.
