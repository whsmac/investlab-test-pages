import {btcReview} from '../src/phase25/btc-daily.mjs';
import {annual} from '../src/phase25/earnings.mjs';
import {CNN_BENZINGA_HISTORY,CNN_CLOSE_CORROBORATION,NDX_CY_ESTIMATE,PENSION_MID_REVISION} from '../src/market/phase15-use-followup.mjs';
import {dashboardEditions} from '../src/phase25/dashboard-valuation.mjs';
// Reconcile stored public evidence only. A disagreement is not a return,
// and matching amounts need not refer to the same population.
import {validDay} from '../src/market/phase15-model.mjs';
import {PUBLIC_GAP_REFS} from '../src/market/phase15-public-gap-followup.mjs';
import {BTC_ETF_HISTORY_DOC,BTC_ETF_HISTORY_RECEIPT} from '../src/market/phase15-btc-etf-local-history.mjs';
import {FARSIDE_B174,FARSIDE_B174_BLANK_DATES} from '../src/market/phase15-btc-farside-audit.mjs';
import {etfTotals,verifiedEtfWindow} from '../src/phase25/etf-reconciliation.mjs';
import {nyFedReceipt} from '../src/phase25/scalar-reference.mjs';
import {operationBasis} from '../src/phase25/rate-editions.mjs';

// A forecast edition may predate the intraday quote. Reconcile its
// day-end reports independently, without treating either as a live price.
export function btcPeriodChecks(plot,asOf){
 const review=btcReview(asOf);
 return [review?.dayPair,review?.weekPair].filter(Boolean).map(({stat,utc,opposite})=>{
  const samples=plot?.samples??[];
  const from=stat.points[0].date;
  const start=samples.findIndex(p=>p.date===from);
  const rows=samples.filter(p=>p.date>=from&&p.date<=asOf);
  if(rows.length!==stat.points.length||!rows.every((p,i)=>{
   const a=utc.points[i],b=stat.points[i],q=p.crossCheck;
   return samples[start+i]===p&&plot.lines?.[stat.unit]?.[start+i]===a.value&&
    p.date===a.date&&p.value===a.value&&p.url===a.sourceUrl&&p.source===a.source&&
    q?.value===b.value&&q.url===b.sourceUrl&&q.source===stat.source&&q.unit===stat.unit&&
    q.difference===Math.abs(a.value-b.value);
  }))throw Error('btc 일말 보고 기간·출처·관측값 불일치');
  return {from,through:asOf,days:rows.length-1,unit:'%',kind:'보고값 계산 · 사후 참고 · 모델 제외',
   statMuse:stat.change,coinMetrics:utc.change,opposite};
 });
}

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
   displayedWindow:verifiedEtfWindow,roundedOnly:f.matchedNonblankAtOneDecimal-f.matchedNonblank,unresolved:f.differentAfterRounding,
   totals:{unit:'USD 백만',coinBoss:f.sumCoinBoss,farsideDaily:f.sumFarsideDisplayedDaily,
    difference:f.coinBossMinusFarsideDaily,kind:'보고 합계 차이 계산 · 개별 날짜별 차이 미확인'},
   sources:[{source:'Farside',url:f.sourceUrl,checked:f.checkedOn,timing:'대조일 · 최초 게시일 미확인'},
    {source:'CoinBoss',url:BTC_ETF_HISTORY_DOC,collectedAt:BTC_ETF_HISTORY_RECEIPT.retrievedAt,timing:'수집 기록 · 최초 게시일 미확인'}]};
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
 function report(row,scope,observed,utcEnd=false){
  check(row.source&&row.url?.startsWith('https://')&&Number.isFinite(row.value)&&
   (!row.published||validDay(row.published)&&row.published>=observed)&&
   (!row.checked||validDay(row.checked)&&row.checked>=observed));
  // Collection and verification timestamps cannot establish first publication.
  const timing=utcEnd&&observed===asOf?'기준일 종가 이후 UTC 일말':
   row.published>asOf?'기준일 이후 보도':row.published===asOf?'당일 보도 · 종가 전 공개 미확인':
   row.published?'이전 보도':row.checked>asOf?'기준일 이후 대조 · 최초 공개일 미확인':
   row.receipt?.late?'기준일 종가 이후 수집 · 최초 공개 시각 미확인':
   row.receipt?'수집 기록만 확인':'공개 시점 미확인';
  return {source:row.source,url:row.url,value:row.value,published:row.published,
   checked:row.checked,collectedAt:row.receipt?.collectedAt,receiptUrl:row.receipt?.url,scope,timing};
 }
 function add(row,scope){
  sources.push(report(row,scope,date,id==='btc'&&row===p));
 }
 const history=[];
 const [primaryScope,secondaryScope]=id==='srf'?['전체 담보 · 시험 포함','국채 담보']:
  id==='btc'?['UTC 일말 기준가격','일말 보고 · 산출 시각 별도']:['마감 보도','마감 대조'];
 // Keep each source on its own basis. A cross-source spread is never a daily change.
 for(const [i,a] of plot.samples.entries()){
  if(id==='srf'){
   const original=nyFedReceipt(id,a.date,asOf);
   check(['url','collectedAt','late'].every(k=>a.receipt?.[k]===original?.[k]));
  }
  const b=a.crossCheck;
  if(!b)continue;
  check(validDay(a.date)&&a.date<=asOf&&(!history.length||history.at(-1).date<a.date)&&
   plot.lines[unit]?.[i]===a.value&&a.url!==b.url&&a.source!==b.source);
  const difference=id==='srf'?undefined:Math.abs(a.value-b.value);
  check(b.difference===difference);
  history.push({date:a.date,kind:'보고',sources:[report(a,primaryScope,a.date,id==='btc'),
   report(b,secondaryScope,a.date)],absoluteDifference:difference});
 }
 if(id==='srf'||id==='btc'){
  const primary=PUBLIC_GAP_REFS[id];
  if(primary.asOf!==date)return;
  check(primary.url===selected.url&&primary.unit===unit&&selected.display===primary.value+' '+unit);
  add(primary,id==='srf'?'국채 담보':'장중 보도');
  add(p,id==='srf'?'전체 담보 · 시험 포함':'UTC 일말 기준가격 · 미국 종가 이후');
  if(id==='srf')return {date,history,kind:'보고',unit,sources,reason:operationBasis.srf};
 }else{
  if(!ref.conflict)return;
  if(id==='nasdaq100_futures'&&!ref.afterCutoff)check(selected.url===p.url&&selected.display===p.value+' '+unit);
  else check(selected.display===null&&selected.links?.includes(p.url)&&selected.links.includes(p.crossCheck?.url));
  add(p,'마감 보도');
 }
 const q=p.crossCheck;
 if(q){
  check(q.difference===Math.abs(p.value-q.value)&&p.url!==q.url);
  add(q,id==='btc'?'일말 보고 · 산출 시각 별도':'마감 대조');
 }
 if(id==='btc')return {date,history,kind:'보고',unit,sources,reason:'장중·일말·UTC 기준 차이'};
 check(q&&q.difference>0);
 return {date,history,kind:'보고 · 출처 불일치',unit,sources,absoluteDifference:q.difference,
  reason:id==='nasdaq100_futures'?'월물·롤 기준과 CME 정산가 미확인':'공식 마감값 미확인'};
}

function documentPair(id,points,asOf,check){
 const observations=[];
 function match(i,label,row,value,unit,kind){
  const p=points[i];
  check(p?.label===label&&p.date===row.date&&p.date<=asOf&&p.url===row.url&&p.unit===unit&&
   p.value===value&&p.published===row.published&&row.source);
  observations.push({series:'저장 보고서',source:row.source,unit,kind});
 }
 if(id==='cnn_fear_greed'){
  const history=CNN_BENZINGA_HISTORY,c=CNN_CLOSE_CORROBORATION;
  const prior=history.points.findLast(r=>r.date<c.asOf);
  check(prior&&c.asOf<=asOf);
  match(0,'최초 기사 마감값',{...prior,source:history.source},prior.value,'점','2차 보고');
  match(1,'후속 기사 전일값',{...c,date:prior.date},c.prior,'점','2차 보고');
 }else if(id==='pension_buying'){
  const p=PENSION_MID_REVISION;
  check(p.target===p.alternate.target);
  match(0,'Goldman 모델',p,p.value,'십억 USD',p.kind);
  match(1,'BofA 모델',p.alternate,p.alternate.value,'십억 USD',p.alternate.kind);
 }else if(id==='btc_etf'){
  const f=FARSIDE_B174;
  check(etfTotals(f)&&f.checkedOn<=asOf);
  const row={date:f.last,url:f.sourceUrl,source:'Farside · CoinBoss'};
  match(0,'표시값 일치',row,f.matchedNonblank,'일','보고값 대조 집계');
  match(1,'소수 첫째 자리 일치',row,f.matchedNonblankAtOneDecimal,'일','보고값 대조 집계');
 }else if(id==='sp500_growth_margin'){
  const row={...annual,date:annual.published};
  match(0,'이익 성장률',row,annual.earnings,'%','추정/전망');
  match(1,'순이익률',row,annual.margin,'%','추정/전망');
 }else if(id==='nasdaq100_growth_margin'){
  const n=NDX_CY_ESTIMATE,row={...n,date:n.asOf};
  match(0,'EPS 성장률',row,n.earnings.find(([year])=>year===2027)?.[1],'%','추정/전망');
  match(1,'매출 성장률',row,n.revenue.find(([year])=>year===2027)?.[1],'%','추정/전망');
 }else return;
 return {observations};
}

// Cross-check supplemental pairs against the plotted or secondary series,
// never the primary quote solely because its date happens to match.
export function supplementalSeries(id,points,plot,asOf){
 const check=ok=>{if(!ok)throw Error(id+' 별도 근거 계열 불일치');};
 const units={btc:'USD/BTC',nasdaq100_futures:'pt',retail_buying:'십억 USD',
  sox_forward_pe:'배',cpi_headline:'%',cpi_core:'%',hbm_price:'USD/스택'};
 const unit=units[id];
 check(points.length===2);
 if(!unit)return documentPair(id,points,asOf,check);
 check(plot?.lines?.[unit]&&plot.kind);
 const observations=points.map((point,index)=>{
  const secondary=id==='btc'||(id==='nasdaq100_futures'&&index===1);
  const matches=plot.samples.filter(p=>p.date.slice(0,point.date.length)===point.date);
  check(matches.length===1);
  const [sample]=matches;
  const row=secondary?sample.crossCheck:sample;
  check(row&&row.source&&row.value===point.value&&row.url===point.url&&sample.date<=asOf&&
   (!point.unit||point.unit===unit)&&plot.lines[unit][plot.samples.indexOf(sample)]===sample.value&&
   (!row.published||row.published===point.published));
  return {source:row.source,kind:secondary?'보고':plot.kind,unit,series:secondary?'보조 출처':'그래프',
   edition:row.edition,editionDate:row.editionDate,firstRelease:row.firstRelease};
 });
 const proof={observations};
 if(id==='sox_forward_pe'){
  const editions=dashboardEditions(asOf).filter(r=>r.known);
  const last=editions.at(-1);
  check(last&&points.every((p,i)=>{
   const r=editions.at(i-2);
   return r&&p.date===r.date&&p.published===r.published&&p.url===r.url&&p.value===r.sox.value;
  }));
  const repeated=[];
  for(const r of editions.reverse()){
   if(r.sox.value!==last.sox.value||r.sox.average!==last.sox.average)break;
   const sample=plot.samples.find(p=>p.date===r.date);
   check(sample?.url===r.url&&sample.published===r.published&&sample.value===r.sox.value&&
    sample.benchmark?.average===r.sox.average);
   repeated.unshift({date:r.date,published:r.published,url:r.url});
  }
  proof.dashboard={value:last.sox.value,average:last.sox.average,editions:repeated};
 }
 return proof;
}
