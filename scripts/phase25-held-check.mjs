// Reconcile stored public evidence only. A disagreement is not a return,
// and matching amounts need not refer to the same population.
import {validDay} from '../src/market/phase15-model.mjs';
import {PUBLIC_GAP_REFS} from '../src/market/phase15-public-gap-followup.mjs';
import {BTC_ETF_HISTORY_DOC,BTC_ETF_HISTORY_RECEIPT} from '../src/market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174,FARSIDE_B174_BLANK_DATES} from '../src/market/phase15-btc-farside-audit.mjs';
import {etfTotals} from '../src/phase25/comparison-evidence.mjs';
import {operationBasis} from '../src/phase25/rate-editions.mjs';

export function heldCheck(id,ref,plot,asOf){
 if(!ref||!validDay(asOf))return;
 const check=ok=>{if(!ok)throw Error(id+' 보류 자료 대조 불일치');};
 if(id==='btc_etf'){
  const f=FARSIDE_B174;
  if(f.checkedOn>asOf)return;
  check(ref.conflict&&ref.date===f.checkedOn&&ref.url===f.sourceUrl&&etfTotals(f)&&
   new Set(FARSIDE_B174_BLANK_DATES).size===f.allBlankCommonRows&&
   FARSIDE_B174_BLANK_DATES.every(d=>validDay(d)&&d>=f.first&&d<=f.last));
  return {reason:'일별 합계 불일치 · 공란 제외',kind:'보관 대조 집계',first:f.first,date:f.last,
   checked:f.checkedOn,common:f.commonDateRows,blank:f.allBlankCommonRows,exact:f.matchedNonblank,
   roundedOnly:f.matchedNonblankAtOneDecimal-f.matchedNonblank,unresolved:f.differentAfterRounding,
   sources:[{source:'Farside',url:f.sourceUrl,checked:f.checkedOn},
    {source:'CoinBoss',url:BTC_ETF_HISTORY_DOC,collectedAt:BTC_ETF_HISTORY_RECEIPT.retrievedAt}]};
 }
 if(!['btc','srf','nasdaq100_futures','cnn_fear_greed'].includes(id))return;
 const selected=ref.afterCutoff?ref.earlier:ref;
 if(!selected||!plot?.samples)return;
 const date=selected.date;
 const matches=plot.samples.filter(r=>r.date===date);
 if(!matches.length)return;
 const [p]=matches;
 const unit={srf:'USD 백만',btc:'USD/BTC',nasdaq100_futures:'pt',cnn_fear_greed:'점'}[id];
 check(matches.length===1&&validDay(date)&&date<=asOf&&Number.isFinite(p.value)&&
  plot.lines[unit]?.[plot.samples.indexOf(p)]===p.value);
 const sources=[];
 function add(row,scope){
  check(row.source&&row.url?.startsWith('https://')&&Number.isFinite(row.value)&&
   (!row.published||validDay(row.published)&&row.published>=date)&&
   (!row.checked||validDay(row.checked)&&row.checked>=date));
  const late=row.checked>asOf||row.published>asOf||row.receipt?.late||
   (id==='btc'&&date===asOf&&row===p);
  const timing=late?'기준일 종가 이후':row.published<asOf?'이전 보도':
   row.receipt?'수집 기록만 확인':'공개 시점 미확인';
  sources.push({source:row.source,url:row.url,value:row.value,published:row.published,
   checked:row.checked,collectedAt:row.receipt?.collectedAt,scope,timing});
 }
 if(id==='srf'||id==='btc'){
  const primary=PUBLIC_GAP_REFS[id];
  if(primary.asOf!==date)return;
  check(primary.url===selected.url&&primary.unit===unit&&selected.display===primary.value+' '+unit);
  add(primary,id==='srf'?'국채 담보':'장중 보도');
  add(p,id==='srf'?'전체 담보 · 시험 포함':'UTC 일말 기준가격 · 미국 종가 이후');
  if(id==='srf')return {date,kind:'보고',unit,sources,reason:operationBasis.srf};
 }else{
  if(!ref.conflict)return;
  if(id==='nasdaq100_futures')check(selected.url===p.url&&selected.display===p.value+' '+unit);
  else check(selected.display===null&&selected.links?.includes(p.url)&&selected.links.includes(p.crossCheck?.url));
  add(p,'마감 보도');
 }
 const q=p.crossCheck;
 if(q){
  check(q.difference===Math.abs(p.value-q.value)&&p.url!==q.url);
  add(q,id==='btc'?'일말 보고 · 산출 시각 별도':'마감 대조');
 }
 if(id==='btc')return {date,kind:'보고',unit,sources,reason:'장중·일말·UTC 기준 차이'};
 check(q&&q.difference>0);
 return {date,kind:'보고 · 출처 불일치',unit,sources,absoluteDifference:q.difference,
  reason:id==='nasdaq100_futures'?'월물·롤 기준과 CME 정산가 미확인':'공식 마감값 미확인'};
}
