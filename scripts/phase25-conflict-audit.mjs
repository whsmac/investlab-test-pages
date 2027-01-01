import {etfTotals,etfReadNote,verifiedEtfReads} from '../src/phase25/etf-reconciliation.mjs';
import {validDay} from '../src/market/phase15-model.mjs';
import {referencePlot} from '../src/phase25/reference-history.mjs';
import {pairedReports} from '../src/phase25/paired-reports.mjs';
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
 const totals=etfTotals(f);
 if(!verifiedEtfReads||etfReadNote(receipt,review)!==verifiedEtfReads)fail();
 if(!totals||receipt.zeroRows!==blank.length||f.checkedOn!==review.reviewedOn||
    review.lastValidDate!==f.last||review.coinBossRows!==receipt.count||review.coinBossBytes!==receipt.bytes)fail();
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
  '일 중 표시 합계 '+(n-a.value)+'일 불일치 · 소수 첫째 자리 반올림 후 '+(n-b.value)+'일 불일치 · '+review.pendingDate+' 공란 별도 · '+totals,url];
}

// This ledger lists shared observations only. The dates of publication and
// review remain separate, including reports published after the forecast.
export function sourcePairs(release,asOf,history,follow){
 const rows=[['1.5 판본','전망 기준일','지표','관측일','출처 A','보고값 A','A 보도일','원문 A',
  '출처 B','보고값 B','B 대조일(KST)','원문 B','단위','출처 간 절대 차이','제약','활용','화면 11 관측일별 대조']];
 const a=follow.CNN_BENZINGA_HISTORY,b=follow.CNN_CLOSE_REFERENCE;
 const nq=history.publicIndexReference('nasdaq100_futures','3y'),rth=history.NQ_RTH_REFERENCE;
 for(const [id,left,right,unit,note] of [
  ['btc',{source:history.PUBLIC_BTC_ROWS[0].source,points:history.PUBLIC_BTC_ROWS},
   history.publicIndexReference('btc','3y'),'USD/BTC',history.PUBLIC_BTC_NOTICE+' · UTC 일말과 산출 시점 별도 · 등락률 아님'],
  ['cnn_fear_greed',a,b,'점','2차 마감 보도 · 공식 종가 미확정'],
  ['nasdaq100_futures',nq,rth,'pt','정규장 마감 보도 · 월물·롤·정산가 미확인']
 ]){
  const pairs=pairedReports(left.points,right.points,asOf);
  const displayed=new Map(referencePlot(id,asOf)?.samples.map(p=>[p.date,p])??[]);
  if(!pairs.length)throw Error(id+' 공통 관측 누락');
  for(const {date,first,second,difference} of pairs){
   const url=first.url??first.sourceUrl;
   const rightUrl=second.sourceUrl??right.url;
   if(!url||!rightUrl||id==='cnn_fear_greed'&&(!validDay(first.published)||first.published<date||!validDay(right.checked)))
    throw Error(id+' 보도일·출처 확인 필요');
   const later=first.published>asOf||right.checked>asOf;
   const sample=displayed.get(date);
   if(sample&&(sample.value!==first.value||sample.url!==url||sample.crossCheck?.value!==second.value||
      sample.crossCheck?.difference!==difference||sample.crossCheck?.url!==rightUrl))
    throw Error(id+' '+date+' 그래프와 출처 대조표 불일치');
   const status=sample?'선택한 관측값 출처에 표시':first.published>asOf?'기준일 이후 보도':
    first.published===asOf?'당일 보도 · 종가 전 공개 미확인':'그래프 표시 구간 밖';
   rows.push([release,asOf,id,date,left.source,first.value,first.published??'미확인',url,
    right.source,second.value,right.checked??'미확인',rightUrl,unit,difference,note,
    (id==='btc'&&date===asOf?'기준일 UTC 일말 · 미국 장 마감 후 · 사후 참고':later?'기준일 이후 보도·대조 포함':'공개 시각 미확인')+' · 모델 제외',status]);
  }
 }
 return rows;
}
