// B250 public report evidence, not account receipt or replacement history.
export const FNG_PUBLIC=Object.freeze({
 "batch": "B250",
 "id": "fear_greed",
 "key": "fear_greed@value_source",
 "source": "Alternative.me",
 "url": "https://api.alternative.me/fng/",
 "providerPage": "https://alternative.me/crypto/fear-and-greed-index/",
 "checkedOn": "2026-12-29",
 "asOf": "2026-12-29",
 "timestamp": "1798502400",
 "observedAt": "2026-12-29T00:00:00.000Z",
 "kind": "보고",
 "classification": "Extreme Fear",
 "unit": "index points",
 "value": 12,
 "rows": [
  [
   "2026-12-29",
   "12",
   "1798502400",
   "Extreme Fear"
  ]
 ],
 "sourceHashKind": "normalized-selected-rows",
 "rowsSha": "753bfb8f29b1aae1e5d2c8b1c7ea773fe4b4a6f8f0d3c88c004d6a250963e084",
 "priorCommittedThrough": "2026-12-28",
 "priorProviderReported": 13,
 "corroboration": [
  "https://fgscore.com/en/markets/crypto",
  "https://structurelens.com/markets/crypto-fear-and-greed-index"
 ],
 "sourcePublishedOn": null,
 "accountWrites": 0,
 "formalResult": null,
 "note": "공식 기본 API 응답의 숫자·UTC timestamp·분류 확인. 기본 limit 1은 문서 명시. web 표시 결과에서 선별 행 정규화, 원시 바이트 해시 아님. 기존 12/28 보관 수치/계정 원행은 재수집·변경하지 않음. 실제 계정 중복조회 및 저장·정기수집 성공 미검증."
});
export function fngPublicEvidence(id){if(id!==FNG_PUBLIC.id)return [];const f=FNG_PUBLIC;return [{title:"Alternative.me 최신 일별 공개 보고",detail:"기준 "+f.observedAt+" · 보고 "+f.value+"점 ("+f.classification+") · 조회 "+f.checkedOn+" · 기존 보관판 "+f.priorCommittedThrough+" 이후 1개 신규 원천 관측 · 계정 저장/자동수집 성공 미확인",source:f.source,url:f.url,additionalSource:"Alternative.me 지표 및 이용조건",additionalUrl:f.providerPage}];}


// Display-only website observation, not a JSON API row or account receipt.
// Prior values reuse B250 and the previous tracker display; no re-fetch of history.
export const FNG_DISPLAY_PUBLIC=Object.freeze({
 date:'2026-12-31',value:19,prior:10,priorDate:'2026-12-30',checkedOn:'2026-12-31',
 source:'Alternative.me',url:FNG_PUBLIC.providerPage,classification:'Extreme Fear',kind:'보고',
 crosscheck:'https://exchanges.com/crypto/fear-and-greed',crosscheckReadAt:'2026-12-31T00:42:00Z',
 note:'공개 페이지 현재값 · 12/31 UTC 날짜 및 전일값은 독립 표시판으로 대조 · API 원행/계정 저장 확인 아님',
 points:Object.freeze([
  {date:FNG_PUBLIC.priorCommittedThrough,value:FNG_PUBLIC.priorProviderReported,sourceUrl:FNG_PUBLIC.url},
  {date:FNG_PUBLIC.asOf,value:FNG_PUBLIC.value,sourceUrl:FNG_PUBLIC.url},
  {date:'2026-12-30',value:10,sourceUrl:FNG_PUBLIC.providerPage},
  {date:'2026-12-31',value:19,sourceUrl:FNG_PUBLIC.providerPage}
 ].map(Object.freeze))
});
// Called only after matching the existing Alternative.me series. Append only
// newer real observations, never replace a stored day or a pending revision.
export function appendFngDisplayPoints(rows,releases=[]){
 const last=rows.reduce((d,r)=>r.date>d?r.date:d,'');
 return [...rows,...FNG_DISPLAY_PUBLIC.points.filter(p=>p.date>last&&!releases.some(r=>r.id==='fear_greed'&&r.asOf===p.date&&r.state==='revision'))];
}
