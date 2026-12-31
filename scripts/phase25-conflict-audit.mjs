// Reconcile saved reports only. Provider differences are not time-series changes.
export function conflictEvidence(d,asOf,modules){
 const {id,reference:r,changeAudit}=d;
 if(id!=='nasdaq100_futures'&&id!=='btc_etf')return ['',''];
 const fail=()=>{throw Error(id+' 출처별 보류 근거 불일치')};
 const {a,b,afterCutoff}=changeAudit?.context??{};
 if(d.used||d.observation||!d.comparison?.hold||!r?.conflict||r.date>asOf||!a||!b||afterCutoff!==false)fail();
 if(id==='nasdaq100_futures'){
  const {publicIndexReference,NQ_RTH_REFERENCE:other}=modules.history;
  const primary=publicIndexReference(id,'3y');
  const index=series=>{
   const map=new Map();
   for(const p of series.points){
    if(p.date>asOf)continue;
    if(map.has(p.date)||!Number.isFinite(p.value)||!p.sourceUrl)fail();
    map.set(p.date,p);
   }
   return map;
  };
  const left=index(primary),right=index(other);
  const matches=(row,p)=>p&&row.date===r.date&&row.value===p.value&&row.url===p.sourceUrl&&row.unit==='pt';
  if(!matches(a,left.get(r.date))||!matches(b,right.get(r.date))||a.url!==r.url||
     a.value===b.value||r.display!==a.value+' pt'||r.kind!=='보고/참고'||
     primary.unit!=='pt'||other.unit!=='pt'||b.url!==other.url)fail();
  const common=[...left.keys()].filter(day=>right.has(day));
  const different=common.filter(day=>left.get(day).value!==right.get(day).value);
  return [r.date+' 마감 보도 · Profitabul '+a.value.toFixed(2)+' / Little Bird Trading '+b.value.toFixed(2)+
   ' pt · 절대 차이 '+Math.abs(b.value-a.value).toFixed(2)+' pt · 공통 '+common.length+'일 중 '+different.length+'일 차이 · 월물·정산가 미확인',b.url];
 }
 const {FARSIDE_B174:f,FARSIDE_B174_BLANK_DATES:blank,FARSIDE_B186:review}=modules.flows;
 const {BTC_ETF_HISTORY_RECEIPT:receipt,BTC_ETF_HISTORY_URL:url}=modules.coin;
 const n=f.commonDateRows-blank.length;
 if(receipt.sha!==f.coinBossSha||receipt.sha!==review.coinBossSha||!review.exactReceiptUnchanged||
    receipt.first!==f.first||receipt.last!==f.last||receipt.count!==f.commonDateRows||
    review.pendingDate!==f.latestAllBlankNotInCoinBoss||review.reviewedOn>asOf||
    new Set(blank).size!==blank.length||blank.length!==f.allBlankCommonRows||n!==f.nonblankRows||
    blank.some(day=>day<f.first||day>f.last)||a.date!==f.last||b.date!==f.last||
    [a,b].some(p=>p.unit!=='일'||p.url!==f.sourceUrl)||
    a.value!==f.matchedNonblank||b.value!==f.matchedNonblankAtOneDecimal||
    n-a.value!==f.differentDisplayedTotals||n-b.value!==f.differentAfterRounding||
    r.display!=='일별 순유입 미확정'||r.kind!=='대조 기록 · 수치 제외')fail();
 return [f.first+' ~ '+f.last+' Farside / CoinBoss 대조 기록 · 공란 '+blank.length+'일 제외 '+n+
  '일 중 표시 합계 '+(n-a.value)+'일 불일치 · 소수 첫째 자리 반올림 후 '+(n-b.value)+'일 불일치 · '+review.pendingDate+' 공란 별도',url];
}
