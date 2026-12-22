import {previewHoldingValuation} from './holding-valuation-preview.mjs';
// Preserve typed decimal strings. Numeric snapshots must also meet the
// holding calculator's eight-place contract, without rounding into range.
function decimalInput(v){
 if(typeof v!=='number')return v;
 if(!Number.isFinite(v)||v<0||v>Number.MAX_SAFE_INTEGER)throw Error('invalid numeric valuation input');
 if(v>0&&v<1e-6){
  const exact=v.toFixed(8);
  if(Number(exact)!==v)throw Error('valuation precision exceeds eight places');
  return exact;
 }
 return String(v);
}
export function previewPortfolioValuation({holdings=[],prices={},accounts=[]}={}){
 if(!Array.isArray(holdings)||!Array.isArray(accounts)||!prices||typeof prices!=='object'||Array.isArray(prices))throw Error('invalid portfolio input');
 const seen=new Set();
 const rows=holdings.map(h=>{
  if(!h||typeof h.ticker!=='string'||seen.has(h.ticker))throw Error('invalid or duplicate ticker');
  seen.add(h.ticker);
  const assumedPriceUsd=decimalInput(prices[h.ticker]);
  if(assumedPriceUsd===undefined||assumedPriceUsd==='')return {ticker:h.ticker,status:'PRICE_MISSING',marketValueUsd:null,unrealizedPnlUsd:null,unrealizedPnlRatePct:null};
  const relevant=accounts.flatMap(a=>(a.holdings||[]).filter(x=>x.ticker===h.ticker).map(x=>({accountId:a.accountId,accountName:a.name,quantityDisplay:decimalInput(x.quantityDisplay),averageCostUsd:decimalInput(x.averageCostUsd??null)})));
  const value=previewHoldingValuation({ticker:h.ticker,accounts:relevant,assumedPriceUsd});
  const basis=value.costComplete?value.rows.reduce((sum,r)=>sum+r.costBasisUsd,0):null;
  return {ticker:h.ticker,status:value.costComplete?'COMPLETE_HYPOTHETICAL':'COST_MISSING',marketValueUsd:value.totalMarketValueUsd,unrealizedPnlUsd:value.totalUnrealizedPnlUsd,unrealizedPnlRatePct:basis!==null&&basis>0?value.totalUnrealizedPnlUsd/basis*100:null};
 });
 const complete=rows.length>0&&rows.every(r=>r.status==='COMPLETE_HYPOTHETICAL');
 const totalMarketValueUsd=rows.every(r=>r.marketValueUsd!==null)?rows.reduce((s,r)=>s+r.marketValueUsd,0):null;
 const totalUnrealizedPnlUsd=complete?rows.reduce((s,r)=>s+r.unrealizedPnlUsd,0):null;
 const totalBasis=complete?totalMarketValueUsd-totalUnrealizedPnlUsd:null;
 return {status:complete?'COMPLETE_HYPOTHETICAL':'PARTIAL_NOT_TOTALABLE',rows,totalMarketValueUsd,totalUnrealizedPnlUsd,totalUnrealizedPnlRatePct:totalBasis!==null&&totalBasis>0?totalUnrealizedPnlUsd/totalBasis*100:null,priceSource:'USER_ASSUMPTION_NOT_LIVE',canPersist:false,serverVerified:false};
}
