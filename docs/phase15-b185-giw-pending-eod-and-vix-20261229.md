# B185 — 신규 EOD 미공표 행 처리 및 VIX 공개 파일 검증 연장
2026-12-29 KST. B184 `282e53fa999b441b332eb8ab3caa0e41fbf865a4` 기준. 회사 PC/실서버·실사용 화면·트래커 누적 실대조·수용은 Hansuk 검증 시점.

## 실제 원천 파일 5개 확인
공개 경로를 12/28 미국 정규 장마감 이후 1회 확인. 아래 시간은 다운로드 파일의 이 환경 기록 시각(한국시간), 원천 공표/갱신 시각 아님. 모든 응답 HTTP 200. 개인 연구 범위 일시 검사 후 신규 파일 원자료 삭제; 기존 B171 원본/Library 파일은 변경하지 않음.

| 출처·판본 | 기준일/관측 종료 | 입수 시간(KST, 12/29) | bytes | SHA-256 |
|---|---|---|---:|---|
| Nasdaq GIW COMP EOD | 12/24; 12/28 미확정 | 06:12:40 | 52406 | `4578bf057dab3f286fe42654e7d060e6d160dfdce6c88068ac3d1ba2f2c0f86c` |
| Nasdaq GIW SOX EOD | 12/24; 12/28 미확정 | 06:12:40 | 52155 | `82406d76ab66604af08ad7f3cc17f4e193098027a79f703f87312ec15ed06208` |
| Nasdaq Trader daily2026 | 12/22 | 06:13:13 | 56138 | `2d53aac1f020f63dd8acaee7cfb59092c746e2dd0a088611b3f68f616d823b0a` |
| Cboe VIX History CSV | 12/24 | 06:15:39 | 476338 | `2613ceff9a2d3158d7a2ef0eb60f8202ae67e410cad627e13de19005b4d42354` |
| FRED VIXCLS CSV | 12/24 | 06:15:44 | 162462 | `0ac40c46b1c70930c43b596da84626f15ec4fd3574d03e62b48de41d56c1ab97` |

- [COMP 공식 기간 조회](https://indexes.nasdaqomx.com/Index/History/COMP), [SOX 공식 기간 조회](https://indexes.nasdaqomx.com/Index/History/SOX). 정확 요청 URL: [COMP](https://indexes.nasdaqomx.com/Index/ExportHistory/COMP?startDate=2023-12-15T00:00:00.000&endDate=2026-12-28T00:00:00.000&timeOfDay=EOD), [SOX](https://indexes.nasdaqomx.com/Index/ExportHistory/SOX?startDate=2023-12-15T00:00:00.000&endDate=2026-12-28T00:00:00.000&timeOfDay=EOD). 양 파일 모두 새로운 날짜 12/28의 Index Value·Change·High·Low 전부 0; 공식 확정 종가 0으로 취급 불가. 기존 B171 원본 759일씩 총 1,518일 원시 종가·날짜 정확히 일치, 신규 유효 관측 **0**. 공식 EOD 최신 유효 12/24 유지, 12/28 미확정(원천 결과 기준이며 공표 여부/시각 확정 아님). [Nasdaq Trader](https://www.nasdaqtrader.com/dynamic/dailyfiles/daily2026.txt)는 기존 파일 SHA 동일, 12/22 종료. 장중·예비 보도 수치를 확정 EOD로 저장하지 않음.
- [Cboe 원천 안내](https://www.cboe.com/tradable-products/vix/vix-historical-data), [공개 CSV](https://cdn-api.cboe.com/api/global/us_indices/daily_prices/VIX_History.csv), [FRED VIXCLS](https://fred.stlouisfed.org/series/VIXCLS), [공개 CSV](https://fred.stlouisfed.org/graph/fredgraph.csv?id=VIXCLS). Cboe 9,345개 종가, FRED 9,648행 중 9,346개 종가·302개 공백. 공통 **9,345/9,345 정확 일치**, 1990-01-02~2026-12-24. Cboe만 있는 날 0, FRED만 있는 날 1, Cboe 일중 OHLC 범위 예외 47(기존 B125와 동일 개수; 일중값 미사용). 12/28 양 원천 미입수, 추정/선물/현재값 대체 금지. 공통 범위 종료 B125 12/08에서 12/24까지 12거래일 추가(두 검사 집계 차이, 기존 B125 원파일과 행별 직접 재대조한 결과는 아님). 6기간 모두 pt 단위 계산 가능, 3년 776점. 원시 값 미복제, 개인 장치 보유 B125 두 파일의 대체/갱신 아님. 공개 파일 일시 입수 2개, 별도 집계만 보존, 정기/온라인 연결 없음.

## 구현 및 검증
- B180 신규 GIW reader: 정확 최신 전부 0인 행만 별도 미확정 처리. 부분 0/과거 0/이상 날짜/기존 마지막 날 이하/원시 정밀도 불일치/20일 미만 겹침은 차단. 미확정 날짜만 있고 새 유효 종가 없음은 `pending`, 후보 그래프 미표시·기존 그래프/정식 비교 좌표 유지. 이후 유효 행이 실제로 있을 경우에만 별도 후보 그래프, 최신 미확정 행 제외. 기존 SHA 원본 parser 엄격성 불변. UI 미확정 날짜·신규 유효 0행·기존 마지막 날짜 및 장치 열기 시각만 표시, 공표·갱신 성공 표시하지 않음.
- 실제 원본 2개와 새 파일 2개를 Node File API 호환 reader로 검증: 각 base ready/12-24, 후보 pending/12-28, 공통 759, 신규0, 후보 그래프 null, 기존 비교 chunk 1. VIX 실제 두 공개 CSV도 기존 개인 reader로 ready/12-24, 공통 9,345/6기간, 해제 후 chunk 0. 이 테스트는 실제 회사 PC/브라우저 아님.
- B125 개인 파일 근거를 보존하면서 B185 공개 파일 검사 집계만 별도 표시·우선 검증 계획에 추가. 새 VIX 판본을 사용자 기기에 저장한 것 아님. B184 37개/34경로(저장28·이전 임시7·사용자 VIX2) 불변.
- 새 테스트 4개 포함 전체 `node --test tests/phase15*.test.mjs` **473/473 통과**, 실패 0. 지표 47/47·등록59/59·59×6=354칸·근거 차단41·정식 수용0/59·온라인 장기32/47(15 미연결)·개인 장기/대안11/15 유지. 반도체 공개 참고11/11·정확 트래커 원표0/11 불변. 보도판 대조 115행/99조건/16보류 유지.
- TEST 배포/main 병합/실서버·실화면/트래커 실제 대조/DB·정기수집·실발송/결제·권한·자격증명/2.5 변경 없음.
