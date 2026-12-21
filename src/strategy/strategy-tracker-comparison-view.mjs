import {drawdownRows} from '../market/pilot-visual-performance.mjs?v=20261222-cost';
import {validDay} from '../ledger/pilot-portfolio-history.mjs';
import {withTradeAllocation,allocationLimit} from './strategy-tracker-document.mjs';
import {tradeSettlement,tradeExecutionPrice} from '../ledger/pilot-brokerage-settlement.mjs';
import {verifyActualOpening} from './strategy-tracker-actual-start.mjs';
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>0;
export function strategyExecutionRows(s,ledger){
 if(!s.actualOrigin)return [];
 if(s.status!=='closed')verifyActualOpening(s,ledger);
 const entries=new Map(ledger.entries.map(e=>[e.id,e]));
 return s.actualOrigin.entryIds.map(id=>{
  const e=entries.get(id);
  if(!e||e.accountId!==s.accountId||!['BUY','SELL'].includes(e.type))throw Error('최초 거래 기록 미확인');
  // Only explicit execution-time fields may be used; created is a record timestamp.
  const at=typeof e.executedAt==='string'&&Number.isFinite(Date.parse(e.executedAt))&&/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/.test(e.executedAt)?e.executedAt:null;
  return {id,date:e.date,executedAt:at,type:e.type,symbol:e.symbol,quantity:Number(e.qty),price:tradeExecutionPrice(e),settlement:tradeSettlement(e)};
 }).sort((a,b)=>a.date.localeCompare(b.date)||(a.executedAt&&b.executedAt?a.executedAt.localeCompare(b.executedAt):0)||(a.type===b.type?0:a.type==='SELL'?-1:1));
}
export function executionBases(rows){
 const m=new Map();for(const r of rows){const old=m.get(r.symbol)||{symbol:r.symbol,type:r.type,quantity:0,gross:0,settlement:0};old.quantity+=r.quantity;old.gross+=r.quantity*r.price;old.settlement+=r.settlement;m.set(r.symbol,old)}
 return [...m.values()].map(a=>({...a,price:a.gross/a.quantity}));
}
export function comparisonSymbolRows(s,bases,quotes){
 const current=new Map(s.assets.filter(a=>a.kind==='stock').map(a=>[a.symbol,a.quantity]));
 const symbols=[...new Set([...bases.map(b=>b.symbol),...current.keys()])];
 return symbols.map(symbol=>{const b=bases.find(x=>x.symbol===symbol),q=quotes.get(symbol),price=q?.date>=s.actualOrigin.date&&valid(q.price)?q.price:null,held=current.get(symbol)||0;
 return {symbol,reference: b?.type==='SELL',initialQuantity:b?.quantity??null,initialPrice:b?.price??null,initialSettlement:b?.settlement??null,quantity:held,price,changePct:price!==null&&valid(b?.price)?(price/b.price-1)*100:null,holdValue:b?.type==='SELL'&&price!==null?b.quantity*price:null,value:price!==null?held*price:held===0?0:null,quote:q};});
}
export function comparisonChartRows(history,current,comparison,origin,{currentLabel='현재',bases=[]}={}){
 const points=history.map(r=>({...r,rawDifferenceUsd:Number.isFinite(r.holdUsd)&&Number.isFinite(r.valueUsd)?r.valueUsd-r.holdUsd:null}));
 if(current&&comparison)points.push({date:currentLabel,valueUsd:comparison.convertedUsd,holdUsd:comparison.holdUsd,benchmarkUsd:comparison.benchmarkUsd,relativeUsd:comparison.relativeUsd,rawDifferenceUsd:comparison.rawDifferenceUsd,netFundingUsd:comparison.netFundingUsd,totalFundingUsd:comparison.totalFundingUsd,quantity:current.quantity});
 // At execution, actual acquired gross market value excludes purchase fees.
 // Do not make the strategy and HOLD artificially start at the same value.
 if(origin&&bases.some(b=>b.type==='BUY')){const valueUsd=bases.filter(b=>b.type==='BUY').reduce((n,b)=>n+b.gross,0)+origin.remainingCash;points.unshift({date:'실제 체결',valueUsd,holdUsd:origin.saleGross,benchmarkUsd:origin.saleGross+origin.extraCash,relativeUsd:valueUsd-origin.saleGross-origin.extraCash,rawDifferenceUsd:valueUsd-origin.saleGross,netFundingUsd:0,totalFundingUsd:origin.extraCash})}
 return points;
}
export function originalPricePoint(bases,prices,date){const row={date};for(const b of bases){const p=prices.get(b.symbol);row[b.symbol]=valid(p)&&valid(b.price)?(p/b.price-1)*100:null}return row;}

// Display only. Keep strategyExecutionRows and executionBases restricted to
// the original conversion, so the initial benchmark cannot be changed.
export function strategyFollowupRows(s,ledger,savedAllocations=s.allocations){
 const entries=new Map(ledger.entries.map(e=>[e.id,e]));
 const saved=new Map(savedAllocations.map(a=>[a.entryId,a]));
 const rows=[],issues=[];
 for(const a of s.allocations){
  const e=entries.get(a.entryId);
  try{
   if(!e||e.accountId!==s.accountId)throw Error('거래 미확인');
   const checked=withTradeAllocation({...s,status:'active'},ledger,a.entryId,a.quantity,tradeSettlement,a.fundingFx).allocations.at(-1);
   if(checked.signature!==a.signature)throw Error('거래 변경');
   const stock=['BUY','SELL'].includes(e.type);
   const at=typeof e.executedAt==='string'&&Number.isFinite(Date.parse(e.executedAt))&&/T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/.test(e.executedAt)?e.executedAt:null;
   const previous=saved.get(a.entryId);
   const pending=!previous||previous.quantity!==a.quantity||previous.signature!==a.signature||previous.fundingFx!==a.fundingFx;
   const settlement=stock?tradeSettlement(e)*a.quantity/allocationLimit(e):a.quantity;
   const toAmount=e.type==='FX'?Number(e.toAmount)*a.quantity/allocationLimit(e):null;
   if(!Number.isFinite(settlement)||settlement<0||(e.type==='FX'&&(!Number.isFinite(toAmount)||toAmount<=0)))throw Error('정산 미확인');
   rows.push({id:e.id,date:e.date,executedAt:at,type:e.type,symbol:stock?e.symbol:e.currency,quantity:a.quantity,price:stock?tradeExecutionPrice(e):null,settlement,currency:e.currency,toCurrency:e.toCurrency??null,toAmount,pending,stock,created:Number(e.created||0)});
  }catch{issues.push({id:a.entryId,date:e?.date??null});}
 }
 rows.sort((a,b)=>a.date.localeCompare(b.date)||a.created-b.created||a.id.localeCompare(b.id));
 return {rows,issues,pendingRemoval:savedAllocations.filter(a=>!s.allocations.some(x=>x.entryId===a.entryId)).length};
}

// Settlement has already changed the cash balance. These costs are explanatory
// only and must not be subtracted from the strategy value again.
export function allocatedTradingCost(entry,quantity){
 if(!entry||entry.currency!=='USD'||!['BUY','SELL'].includes(entry.type))return null;
 const units=Number(entry.qty),gross=units*tradeExecutionPrice(entry);
 if(!valid(units)||!valid(quantity)||quantity>units||!valid(gross))return null;
 const settlement=tradeSettlement(entry);
 if(!valid(settlement))return null;
 const delta=(settlement-gross)*(entry.type==='BUY'?1:-1);
 const stated=entry.feeUsd??entry.commissionUsd;
 if(stated!=null){
  if(!Number.isFinite(stated)||stated<0)return null;
  // Some older ledgers have the net price and commission only.
  if((entry.executionPrice!=null||entry.feeUsd!=null)&&Math.abs(delta-stated)>0.00500001)return null;
  return stated*(quantity/units);
 }
 if(entry.settlementAmount==null&&entry.executionPrice==null)return null;
 if(delta< -1e-7)return null;
 return Math.max(0,delta)*(quantity/units);
}

export function withStrategyCosts(points,s,ledger){
 // Do not reconstruct a frozen result from a subsequently edited ledger.
 if(!s.actualOrigin||s.status!=='active')return points;
 const entries=new Map(ledger.entries.map(e=>[e.id,e]));
 const seen=new Set(),events=[];
 let known=0,missing=0;
 function include(id,quantity){
  const e=entries.get(id);
  if(!e||seen.has(id)||e.accountId!==s.accountId)throw Error('전략 거래 연결 확인 필요');
  seen.add(id);
  if(!['BUY','SELL'].includes(e.type))return;
  const cost=allocatedTradingCost(e,quantity);
  if(cost===null)missing++;else known+=cost;
 }
 for(const id of s.actualOrigin.entryIds)include(id,Number(entries.get(id)?.qty));
 for(const a of s.allocations)events.push({date:entries.get(a.entryId)?.date,id:a.entryId,qty:a.quantity});
 events.sort((a,b)=>String(a.date).localeCompare(String(b.date)));
 let i=0;
 return points.map((point,index)=>{
  const opening=index===0&&point.date==='실제 체결';
  const current=point.date==='현재'||point.date==='현재(종가)';
  while(!opening&&i<events.length&&(current||events[i].date<=point.date)){
   include(events[i].id,events[i].qty);i++;
  }
  const costUsd=missing?null:known;
  return {...point,costUsd,unpricedTrades:missing,
   beforeCostUsd:costUsd!==null&&Number.isFinite(point.relativeUsd)?point.relativeUsd+costUsd:null};
 });
}

// Both paths begin immediately before conversion at the same gross value.
// Post-opening external funding enters at day end, as in portfolioHistory.
// Keep live quotes separate. A missed day or a truncated start breaks the chain.
export function withStrategyRisk(points,openingDate){
 if(points[0]?.date!=='실제 체결'||!validDay(openingDate)||!valid(points[0].benchmarkUsd))return points;
 const base=points[0].benchmarkUsd;
 const series=[{date:'시작 전',strategy:100,hold:100}];
 let previous={valueUsd:base,benchmarkUsd:base,netFundingUsd:0};
 let expected=Date.parse(openingDate),interrupted=false;
 for(const [i,row] of points.entries()){
  if(i>0&&!validDay(row.date))break;
  if(i>0){
   if(Date.parse(row.date)!==expected)interrupted=true;
   expected+=86400000;
  }
  const flow=row.netFundingUsd-previous.netFundingUsd;
  const next={date:row.date};
  if(!Number.isFinite(row.netFundingUsd)||!Number.isFinite(flow))interrupted=true;
  for(const [key,field] of [['strategy','valueUsd'],['hold','benchmarkUsd']]){
   const closing=row[field];
   if(!Number.isFinite(closing)||closing<0||!valid(previous[field])||closing-flow<0)interrupted=true;
   if(!interrupted){
    next[key]=series.at(-1)[key]*((closing-flow)/previous[field]);
    if(!Number.isFinite(next[key]))interrupted=true;
   }
  }
  if(interrupted)next.strategy=next.hold=null;
  series.push(next);previous=row;
 }
 const dd=drawdownRows(series,[['strategy','strategy'],['hold','hold']]);
 let strategyMdd=0,holdMdd=0;
 return points.map((row,i)=>{
  const level=series[i+1],loss=dd[i+1];
  if(!level)return row;
  if(level.strategy===null)return {...row,risk:null};
  strategyMdd=Math.min(strategyMdd,loss.strategy);
  holdMdd=Math.min(holdMdd,loss.hold);
  return {...row,risk:{strategyReturn:level.strategy-100,holdReturn:level.hold-100,
   excess:level.strategy-level.hold,strategyMdd,holdMdd}};
 });
}
