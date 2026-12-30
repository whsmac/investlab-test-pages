// Read the Phase-1 owner's shared quote cache, then query only missing symbols
// via the existing public Yahoo session adapter. No claim RPC, API key, DB write,
// new provider, separate history, or automatic polling.
import {effectivePortfolioPrices,currentQuoteLabel,currentQuoteSource} from './pilot-personal-current-quotes.mjs';
import {fetchYahooSessionQuotes,YAHOO_MAX_TICKERS} from './pilot-yahoo-session-quotes.mjs';
const ticker=x=>typeof x==='string'&&/^[A-Z][A-Z0-9.-]{0,15}$/.test(x);
const verified=async(client,userId,signal)=>{
 if(signal?.aborted)throw Error('cancelled');
 const r=await client.auth.getUser();
 if(r.error||!userId||r.data?.user?.id!==userId||r.data?.user?.is_anonymous||signal?.aborted)throw Error('identity');
};
export async function readMissingWatchQuotes({client,userId,tickers,signal,now=Date.now,fetchQuotes=fetchYahooSessionQuotes}){
 await verified(client,userId,signal);
 const wanted=[...new Set(tickers)].filter(ticker).slice(0,YAHOO_MAX_TICKERS);
 if(!wanted.length)return new Map();
 let cache=null;
 try{
  const r=await client.from('investlab_personal_quote_settings').select('user_id,quote_cache').eq('user_id',userId).maybeSingle();
  if(!r.error&&r.data?.user_id===userId)cache=r.data.quote_cache;
 }catch{/* A missing/inaccessible Phase-1 cache is not a missing ticker. */}
 await verified(client,userId,signal);
 const map=effectivePortfolioPrices(new Map(),new Map(wanted.map(t=>[t,cache?.[t]])),now());
 const missing=wanted.filter(t=>!map.has(t));
 if(missing.length){
  let r;try{r=await fetchQuotes({tickers:missing,signal,now});}catch{/* preserve valid existing cached quotes */}
  await verified(client,userId,signal);
  const fresh=effectivePortfolioPrices(new Map(),new Map(missing.map(t=>[t,r?.quotes?.get(t)])),now());
  for(const [t,q] of fresh)map.set(t,q);
 }
 return map;
}
export function watchQuoteView(ticker,quote,now=Date.now()){
 const q=effectivePortfolioPrices(new Map(),new Map([[ticker,quote]]),now).get(ticker);
 if(!q)return null;
 const source=currentQuoteSource(q);
 return {value:q.close,date:q.date,quoteTime:q.quoteTime,kind:q.kind,source,label:currentQuoteLabel(q,now),url:source==='Yahoo Finance'?'https://finance.yahoo.com/quote/'+encodeURIComponent(ticker)+'/':'https://finnhub.io/'};
}
