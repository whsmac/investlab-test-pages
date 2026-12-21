// Private, one-window retrospective audit. No network, orders or live price fallback.
import {validDay,indexRows} from '../ledger/pilot-portfolio-history.mjs';
import {projectLedger} from '../ledger/pilot-portfolio-projection.mjs';
import {tradeSettlement} from '../ledger/pilot-brokerage-settlement.mjs';
import {validateAllocation} from './investment-strategy-tracker.mjs';
import {replayDocument} from './strategy-tracker-document.mjs';
import {strategyHistoryReview} from './strategy-tracker-history.mjs';

const symbols=['TQQQ','QLD','USD','BITU'];
const start='2026-11-27',end='2026-12-20';
function check(ok){if(!ok)throw Error('ETF 대조 자료 확인 필요');}
export function sampleRows(d){
 check(d?.format==='INVESTLAB_ETF_PRIVATE_SAMPLE_V1'&&d.period?.length===2&&d.period[0]===start&&d.period[1]===end);
 check(d.source==='OHLC.io public coverage'&&d.basis==='as_traded'&&d.currency==='USD'&&d.researchOnly===true&&d.redistribute===false);
 check(d.collectedDayKst==='2026-12-22'&&d.observedThrough==='2026-12-18'&&d.pointInTimeVerified===false&&d.splitHistoryComplete===false);
 check(Array.isArray(d.splitEventsInSample)&&d.splitEventsInSample.length===0&&Array.isArray(d.rows)&&d.rows.length===20);
 const keys=new Set();
 return d.rows.map(({ticker,date,close})=>{
  check(symbols.includes(ticker)&&d.sourceUrls?.[ticker]==='https://ohlc.io/coverage/'+(ticker==='TQQQ'?'xnas':'arcx')+'-'+ticker.toLowerCase());
  check(validDay(date)&&date>='2026-12-14'&&date<=d.observedThrough&&Number.isFinite(close)&&close>0);
  const key=ticker+'|'+date;
  check(!keys.has(key));keys.add(key);
  return {ticker,date,close,as_traded_close:close};
 });
}
export function reviewWindow({doc,ledger,etf,existing}){
 const rows=sampleRows(etf);
 check(Array.isArray(existing)&&existing.every(r=>r.ticker==='TSLA'&&validDay(r.date)&&r.date>=start&&r.date<=end));
 const market=indexRows([...rows,...existing.map(({ticker,date,close})=>({ticker,date,close,as_traded_close:close}))]);
 const accounts=new Map(ledger.accounts.map(a=>[a.id,projectLedger(ledger,a.id)]));
 replayDocument(doc,ledger,tradeSettlement,validateAllocation,accounts);
 const active=doc.strategies.filter(s=>s.status==='active'&&s.actualOrigin?.date===start);
 check(active.length===1&&active[0].target?.symbol==='TSLA');
 const s=active[0];
 const {rows:history,accountGapDays}=strategyHistoryReview(s,ledger,market,{end,checkAccount:true,exactDay:true});
 const matched=history.filter(r=>[r.valueUsd,r.holdUsd,r.relativeUsd,r.netFundingUsd,r.benchmarkUsd].every(Number.isFinite));
 for(const r of matched){
  check(Math.abs(r.valueUsd-r.benchmarkUsd-r.relativeUsd)<1e-7);
  check(Math.abs(r.benchmarkUsd-r.holdUsd-s.actualOrigin.extraCash-r.netFundingUsd)<1e-7);
 }
 return {days:history.length,matchedDates:matched.map(r=>r.date),accountGapDays,
  splitHistoryComplete:false,performanceVerified:false,modelEligible:false};
}

// Only read an already stored owner document and existing benchmark observations.
// Do not add these prices to current quotes, the shared chart, or closure snapshots.
export async function loadPrivateSample(client,owner,doc){
 if(!owner||!doc.strategies.some(s=>s.status==='active'&&s.actualOrigin?.date===start&&s.target?.symbol==='TSLA'))return null;
 const key='etf_daily_review_20261222_v1';
 const {data,error}=await client.from('investlab_phase2_documents')
  .select('user_id,module,document_key,revision,payload').eq('user_id',owner)
  .eq('module','research_reference').eq('document_key',key).maybeSingle();
 if(error||!data)return null;
 check(data.user_id===owner&&data.module==='research_reference'&&data.document_key===key&&data.revision===1);
 sampleRows(data.payload);
 const {data:prices,error:failure}=await client.from('market_price_observations')
  .select('trading_date,close_price,companies!inner(ticker)').eq('companies.ticker','TSLA')
  .eq('currency','USD').eq('price_basis','raw').gte('trading_date',start).lte('trading_date',end);
 if(failure||!prices?.length)return null;
 const existing=prices.map(r=>({date:r.trading_date,close:Number(r.close_price),ticker:r.companies.ticker}));
 return {etf:data.payload,existing};
}

export function privateSampleNote(sample,doc,ledger,selected){
 if(!sample||!doc?.strategies?.some(s=>s.id===selected?.id&&s.status==='active')||selected?.status!=='active'||selected.actualOrigin?.date!==start||selected.target?.symbol!=='TSLA')return '';
 try{
  const {matchedDates,accountGapDays}=reviewWindow({...sample,doc,ledger});
  if(!matchedDates.length)return 'ETF 별도 검산 · 같은 날 종가로 대조 가능한 날이 없습니다.';
  return 'ETF 별도 검산 · '+matchedDates.length+'일 대조 ('+matchedDates.join(', ')+') · 당일 종가만 사용'
   +(accountGapDays?' · 잔고 불일치 '+accountGapDays+'일 제외':'')
   +' · 분할 이력과 공표 시각 미확정 · 전체 성과 및 종료 계산에 미반영';
 }catch{return 'ETF 별도 검산 보류 · 시세와 원장 배정을 확인하세요.';}
}
