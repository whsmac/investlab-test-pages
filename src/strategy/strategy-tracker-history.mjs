import {strategyExecutionRows,executionBases,originalPricePoint} from './strategy-tracker-comparison-view.mjs?v=20261205-fair1';
import {liquidationComparison} from './strategy-tracker-actual-start.mjs?v=20261205-fair1';
import {replayDocument} from './strategy-tracker-document.mjs?v=20261211-daynet1';
import {evaluateStrategy,validateAllocation} from './investment-strategy-tracker.mjs';
import {tradeSettlement} from '../ledger/pilot-brokerage-settlement.mjs';
import {projectLedger} from '../ledger/pilot-portfolio-projection.mjs';
import {ledgerAsOf,priorObservation,validDay} from '../ledger/pilot-portfolio-history.mjs';
const DAY=86400000,ms=d=>Date.parse(d+'T00:00:00Z'),day=n=>new Date(n).toISOString().slice(0,10),positive=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
function observation(market,ticker,date,start,requiresRaw,floor,maxAge){
 const rows=market.get(ticker)||[],q=priorObservation(rows,date,maxAge);
 if(!q)return {reason:maxAge===0?'당일 종가 미확보':'종가 미확보 또는 7일 초과'};
 if(!validDay(q.date)||q.date>date||q.date<floor)return {reason:'거래 이후 종가 미확보'};
 const basis=priorObservation(rows,start,7);
 let last=basis?.split_factor;
 for(const row of rows){
  if(row.date>date)break;
  if(row.date<=start||!positive(row.split_factor))continue;
  if(positive(last)&&Math.abs(last-row.split_factor)>1e-10)return {reason:'분할 검산 필요'};
  last=row.split_factor;
 }
 if(requiresRaw&&!positive(q.as_traded_close))return {reason:'거래 당시 가격 기준 미확인'};
 const price=q.as_traded_close??q.close;
 return positive(price)?{price,date:q.date}:{reason:'종가 오류'};
}
export function strategyHistory(s,ledger,market,options={}){
 return strategyHistoryReview(s,ledger,market,options).rows;
}
export function strategyHistoryReview(s,ledger,market,options={}){
 const closed=s.status==='closed',start=s.startedAt.slice(0,10);
 const {end=closed?s.closure.endedAt.slice(0,10):day(Date.now()-DAY),maxDays=366}=options;
 if(!validDay(start)||!validDay(end)||!Number.isInteger(maxDays)||maxDays<1||maxDays>366)throw Error('성과 조회기간 오류');
 const out=[],gaps=new Map();
 const gap=reason=>gaps.set(reason,(gaps.get(reason)||0)+1);
 if(end<start)return {rows:out,gaps};
 if(closed){
  const stop=s.closure.endedAt.slice(0,10);
  if(!validDay(stop)||stop<start)throw Error('종료일 오류');
  const until=end<stop?end:stop,from=day(ms(until)-(maxDays-1)*DAY);
  for(const row of s.closure.history){
   if(!validDay(row.date)||row.date<start||row.date>stop)throw Error('종료 이력 날짜 오류');
   if(row.date>=from&&row.date<=until)out.push(structuredClone(row));
  }
  return {rows:out,gaps};
 }
 const entries=new Map(ledger.entries.map(e=>[e.id,e]));
 if(entries.size!==ledger.entries.length)throw Error('중복 원장 거래 ID');
 replayDocument({version:1,strategies:[s]},ledger,tradeSettlement,()=>true,new Map());
 const rawSince=new Map();
 for(const e of ledger.entries){
  if(e.accountId===s.accountId&&e.brokerage&&e.symbol&&validDay(e.date)&&(!rawSince.has(e.symbol)||rawSince.get(e.symbol)>e.date))rawSince.set(e.symbol,e.date);
 }
 const maxAge=options.exactDay===true?0:7;
 const quote=(ticker,date,floor=s.actualOrigin?start:'')=>observation(market,ticker,date,start,rawSince.has(ticker)&&rawSince.get(ticker)<=date,floor,maxAge);
 const targetPrice=d=>s.target.kind==='stock'?quote(s.target.symbol,d).price:s.target.symbol==='KRW'?(positive(priorObservation(market.get('USDKRW'),d,maxAge)?.close)?1/priorObservation(market.get('USDKRW'),d,maxAge).close:null):1;
 const bases=s.actualOrigin?executionBases(strategyExecutionRows(s,ledger)):[];
 // Check a strategy against its own account, including unallocated transactions.
 // This is a necessary bound, not historical proof of combined strategy capacity.
 const changes=new Set(ledger.entries.filter(e=>e.accountId===s.accountId).map(e=>e.date));
 let projected=null,applied=-1,account=null,accountGapDays=0;
 const targetBase=s.actualOrigin?s.actualOrigin.saleGross/s.actualOrigin.quantity:targetPrice(start);
 for(let n=Math.max(ms(start),ms(end)-(maxDays-1)*DAY);n<=ms(end);n+=DAY){
  const date=day(n),empty={date,quantity:null,valueUsd:null,returnPct:null,targetReturnPct:null};
  const target=targetPrice(date);if(bases.length){const priceMap=new Map(bases.map(b=>[b.symbol,quote(b.symbol,date,start).price]));empty.symbolReturns=originalPricePoint(bases,priceMap,date);}if(positive(targetBase)&&positive(target))empty.targetReturnPct=(target/targetBase-1)*100;
  try{
   const partial={...s,allocations:s.allocations.filter(a=>entries.get(a.entryId)?.date<=date)};
   // The dated subset grows monotonically. Reuse the last successful projection until it changes.
   if(applied!==partial.allocations.length){
    projected=replayDocument({version:1,strategies:[partial]},ledger,tradeSettlement,()=>true,new Map())[0];
    applied=partial.allocations.length;
   }
   const p=projected;
   let insufficient=false;
   if(options.checkAccount){
    if(!account||changes.has(date))account=projectLedger(ledgerAsOf(ledger,date),s.accountId);
    try{validateAllocation([p],new Map([[s.accountId,account]]));}
    catch{insufficient=true;accountGapDays++;gap('계좌 일말 잔고와 전략 배정 불일치');}
   }
   const q=new Map(),tickers=new Set(p.assets.filter(a=>a.kind==='stock').map(a=>a.symbol));if(s.target.kind==='stock')tickers.add(s.target.symbol);
   const purchases=new Map();
   for(const a of partial.allocations){
    const e=entries.get(a.entryId);
    if(e.type==='BUY'&&(!purchases.has(e.symbol)||purchases.get(e.symbol)<e.date))purchases.set(e.symbol,e.date);
   }
   for(const t of tickers){
    const obs=quote(t,date,purchases.get(t));
    if(obs.reason)gap(t+' '+obs.reason);
    else q.set(t,obs);
   }
   const fx=priorObservation(market.get('USDKRW'),date,maxAge)?.close??null;
   const needFx=(s.target.kind==='cash'&&s.target.symbol==='KRW')||p.assets.some(a=>a.kind==='cash'&&a.symbol==='KRW'&&a.quantity>0);
   if(needFx&&!positive(fx))gap(maxAge===0?'당일 환율 미확보':'환율 미확보 또는 7일 초과');
   if(insufficient||q.size!==tickers.size||(needFx&&!positive(fx))){out.push(empty);continue;}
   const r=evaluateStrategy(p,q,fx);const c=liquidationComparison(s,r,target);out.push({...empty,quantity:r.quantity,valueUsd:r.valueUsd,returnPct:r.returnPct,...(c?{holdUsd:c.holdUsd,benchmarkUsd:c.benchmarkUsd,relativeUsd:c.relativeUsd,netFundingUsd:c.netFundingUsd,totalFundingUsd:c.totalFundingUsd}: {})});
  }catch{gap('원장 배정 또는 계산 검토 필요');out.push(empty)}
 }
 return {rows:out,gaps,accountGapDays};
}
