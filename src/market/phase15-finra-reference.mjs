// B235: source table facts, isolated from Z.1 alternate and all storage/receipt paths.
const freeze=x=>{if(x&&typeof x==="object"){Object.values(x).forEach(freeze);Object.freeze(x);}return x;};
export const FINRA_REFERENCE=freeze({
 "batch": "B235",
 "id": "margin_debt",
 "source": "FINRA Margin Statistics",
 "url": "https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics",
 "definition": "FINRA Rule 4521(d), 고객 증권 마진계좌 차변잔고 총액, 월 마지막 영업일 결제 기준",
 "unit": "USD 백만",
 "kind": "보고",
 "checkedOn": "2026-12-29",
 "publishedOn": null,
 "publicationNote": "공식 페이지 정확 게시일 미표시; 통상 다음 달 셋째 주. 관측월과 조회일을 분리.",
 "rows": [
  [
   "2026-11",
   1360714
  ],
  [
   "2026-10",
   1448360
  ],
  [
   "2026-09",
   1480054
  ],
  [
   "2026-08",
   1453832
  ],
  [
   "2026-07",
   1417225
  ],
  [
   "2026-06",
   1502072
  ],
  [
   "2026-05",
   1415557
  ],
  [
   "2026-04",
   1304281
  ],
  [
   "2026-03",
   1220922
  ],
  [
   "2026-02",
   1253192
  ],
  [
   "2026-01",
   1279042
  ],
  [
   "2025-12",
   1225597
  ],
  [
   "2025-11",
   1214321
  ]
 ],
 "corroboration": {
  "source": "BitsDay",
  "publishedOn": "2026-12-14",
  "url": "https://bitsday.com/en/finra-margin-debt-november-2026-record-decline/",
  "note": "11월·10월·전년 11월 금액 동일. 기사 날짜는 FINRA 공식 게시일 아님."
 },
 "formalResult": null,
 "accountWrites": 0
});
export const FINRA_URL=FINRA_REFERENCE.url;
export function finraEvidence(){
 const f=FINRA_REFERENCE,[[month,value],[priorMonth,prior]]=f.rows,annual=f.rows.find(([m])=>m===String(Number(month.slice(0,4))-1)+month.slice(4))[1];
 const pct=(a,b)=>((a/b-1)*100).toFixed(2);
 return {title:'FINRA 월말 고객 차변잔고 (공식 보고)',detail:[month+' '+value.toLocaleString('en-US')+' '+f.unit,priorMonth+' '+prior.toLocaleString('en-US')+' '+f.unit,'전월 '+pct(value,prior)+'% · 전년동월 +'+pct(value,annual)+'%',f.definition,'공식 게시일 미확인 · 조회 '+f.checkedOn,'Z.1 분기 추정 대안과 혼합하지 않음 · 트래커 원행 미대조'].join(' · '),source:f.source,url:f.url,additionalSource:f.corroboration.source+' '+f.corroboration.publishedOn,additionalUrl:f.corroboration.url};
}

// FINRA reports balances as of the last business day of a US month. Until
// the New York calendar month has ended, do not treat that month's table
// as a completed monthly observation. KST/UTC month labels are not US dates.
export function finraClosedMonth(at){
 const time=Date.parse(at);
 if(!Number.isFinite(time))return null;
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',year:'numeric',month:'2-digit'}).formatToParts(new Date(time));
 const year=Number(parts.find(p=>p.type==='year')?.value),month=Number(parts.find(p=>p.type==='month')?.value);
 return Number.isInteger(year)&&Number.isInteger(month)?new Date(Date.UTC(year,month-2,1)).toISOString().slice(0,7):null;
}
