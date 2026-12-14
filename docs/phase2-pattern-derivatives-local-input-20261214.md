# D10 잔여 개발 3차 — 과거 유사패턴 직접 조절 및 파생자료 입력

## 분석 구간
기존 날짜 입력, 전체 구간 이동 슬라이더와 별도로 분석 시작·끝 경계를 그래프에서 직접 조절한다. 각 경계는 3~240개 입력 관측일 제약을 적용한다. 드래그 중에는 선택영역 미리보기만, 종료 후 확정 및 재검색. 방향키/Shift 방향키와 Home/End도 지원한다. 선택 구간 주위 최대 40개 관측일씩의 탐색 범위를 표시하되 기존 기준일 이후 가격은 그 기준일 변경 확정 전에는 숨긴다. 관측일 자체가 실제 거래일이라는 독립 검증은 별도이다. 실제 휴대폰 멀티터치 개선 및 기기 검증은 후속.

## 파생상품 수급자료 로컬 입력
09번 과거 유사패턴 연구 화면의 '선물·미결제약정·투자주체·변동성 수급 연구'를 연다. 이용조건을 확인하고 JSON을 입력한다. 최대 4MB, 전체 12,000개 레코드. 아래는 합성 입력 예시이며 실제 거래소나 CFTC 자료가 아니다.

```json
{
  "format":"INVESTLAB_DERIVATIVES_LOCAL_V1",
  "futures":[{"sourceId":"fixture","evidenceRef":"synthetic","observationDate":"2020-01-30","publishedAt":"2020-01-30T22:00:00Z","availableAt":"2020-01-30T22:00:00Z","firstAvailableVerified":true,"root":"NQ","contract":"NQH20","expiry":"2020-03-20","settlement":105,"volume":120,"openInterest":230,"spotClose":103,"spotAvailableAt":"2020-01-30T22:30:00Z"}],
  "positions":[{"sourceId":"fixture","evidenceRef":"synthetic","observationDate":"2020-01-28","publishedAt":"2020-01-31T22:00:00Z","availableAt":"2020-01-31T22:00:00Z","firstAvailableVerified":true,"root":"NQ","scope":"futures-only","category":"asset-manager","long":110,"short":40}],
  "volatility":[{"sourceId":"fixture","evidenceRef":"synthetic","observationDate":"2020-01-30","publishedAt":"2020-01-30T22:00:00Z","availableAt":"2020-01-30T22:00:00Z","firstAvailableVerified":true,"indicator":"VIX","value":15}]
}
```

- root: NQ, ES, VX, ZN, 6J, DX, RTY, CL, GC, HG.
- futures의 contract와 expiry는 공급자 원본 계약과 만기. settlement는 원본 정산가, volume/OI는 계약수 기준, 값 누락은 null. 현물 기준값은 NQ/ES에만 입력하고 같은 관측일임을 입력자가 확인한다. 현물 미확보는 spotClose와 spotAvailableAt 모두 null. 실제 정산 시각/현물 동시 시각은 독립 검증 필요.
- positions의 scope: futures-only, futures-options-combined. category: dealer, asset-manager, leveraged-funds, other-reportables, nonreportable. long/short는 보고서의 원본 계약수, 누락 null. 순포지션과 직전 관측 대비 변화만 계산; 포지션 의도 추정 금지.
- volatility의 indicator: VIX9D, VIX, VIX3M. 같은 출처와 관측일의 현물 비율만 계산한다.
- 출처·관측일·계약/보고범위/분류 중복은 거절한다. firstAvailableVerified는 제출자가 원본 가용시점을 확인했다는 선언이며 독립 검증 아님.
- 기준일 UTC 전일 종료까지 알려졌다고 입력된 데이터만 사용한다. 관측일과 발표일·가용시각을 분리한다. 기간 변경 시 재필터링. 최신 입력 관측일이 오래되었을 수 있다. 서로 다른 계약·출처·보고 범위를 이어 붙이지 않는다. VX 근월·차근월 차이는 같은 출처의 같은 최신 관측일, 해당 관측일 이후 만기 계약만 비교. 비율은 선물 기간구조와 구분. 단순 베이시스만 계산; 이론가·롤오버·옵션 체인/감마/만기집중, 실제 자료수집, 예측성능 실증, 모델 E/F 결합은 후속. 로컬 탭 연구용이며 실제 DB 저장·가중치 변경·경보 없음.
