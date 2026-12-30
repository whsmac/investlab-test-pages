// Read the Phase-1 owner's shared quote cache, then query only missing symbols
// via the existing public Yahoo session adapter. No claim RPC, API key, DB write,
// new provider, separate history, or automatic polling.
import {effectivePortfolioPrices,currentQuoteLabel,currentQuoteSource} from './pilot-personal-current-quotes.mjs';
import {fetchYahooSessionQuotes,YAHOO_MAX_TICKERS} from './pilot-yahoo-session-quotes.mjs';
import {readIdentity,readPage} from './phase15-account-read.mjs';
export class WatchQuoteIdentityError extends Error{constructor(){super('watch-quote-identity');}}
export const watchQuoteTicker=x=>typeof x==='string'&&/^[A-Z][A-Z0-9.-]{0,15}$/.test(x);
// A malformed timestamp in one cache entry must not prevent the other
// symbols from using their valid existing quotes. Keep the Phase-1 validator
// unchanged and apply it independently to each requested identity.
function validatedWatchQuotes(entries,now){
 const result=new Map();
 for(const [t,q] of entries){
  try{
   const quote=effectivePortfolioPrices(new Map(),new Map([[t,q]]),now).get(t);
   if(quote)result.set(t,quote);
  }catch{/* Unusable single-symbol entry; do not fabricate a price. */}
 }
 return result;
}
const verified=async(client,userId,signal)=>{
 const current=()=>!signal?.aborted;
 try{
  const r=await readIdentity(client,current);
  if(r.error||!userId||r.data?.user?.id!==userId||r.data?.user?.is_anonymous||!current())throw new WatchQuoteIdentityError();
 }catch{throw new WatchQuoteIdentityError();}
};
export async function readMissingWatchQuoteResult({client,userId,tickers,signal,now=Date.now,fetchQuotes=fetchYahooSessionQuotes}){
 await verified(client,userId,signal);
 const wanted=[...new Set(tickers)].filter(watchQuoteTicker).slice(0,YAHOO_MAX_TICKERS);
 if(!wanted.length)return {quotes:new Map(),checks:new Map(),limited:false};
 let cache=null;
 try{
  const r=await readPage(()=>client.from('investlab_personal_quote_settings').select('user_id,quote_cache').eq('user_id',userId).maybeSingle(),()=>!signal?.aborted);
  if(!r.error&&r.data!=null){
   if(r.data.user_id!==userId)throw new WatchQuoteIdentityError();
   cache=r.data.quote_cache;
  }
 }catch(error){
  if(error instanceof WatchQuoteIdentityError)throw error;
  // A missing/inaccessible Phase-1 cache is not a missing ticker.
 }
 await verified(client,userId,signal);
 const map=validatedWatchQuotes(wanted.map(t=>[t,cache?.[t]]),now());
 const checks=new Map([...map.keys()].map(t=>[t,'cache-reused']));
 const missing=wanted.filter(t=>!map.has(t));
 let limited=false;
 if(missing.length){
  let r;try{r=await fetchQuotes({tickers:missing,signal,now});}catch{/* preserve valid existing cached quotes */}
  await verified(client,userId,signal);
  const returned=r?.quotes instanceof Map?r.quotes:new Map();
  const fresh=validatedWatchQuotes(missing.map(t=>[t,returned.get(t)]),now());
  for(const [t,q] of fresh){map.set(t,q);checks.set(t,'yahoo-checked');}
  const errors=new Map((Array.isArray(r?.errors)?r.errors:[]).filter(e=>missing.includes(e?.ticker)).map(e=>[e.ticker,e.error]));
  limited=[...errors.values()].includes('Yahoo HTTP 429');
  for(const t of missing)if(!fresh.has(t)){
   const e=errors.get(t),http=typeof e==='string'&&/^Yahoo HTTP [45]\d\d$/.test(e)?e.slice(-3):null;
   checks.set(t,http==='429'?'rate-limited':http==='402'?'payment-required':http==='401'||http==='403'?'access-limited':http==='404'?'not-found':http?'http-failure':
    e==='Yahoo 유효 세션 시세 미확인'?'no-valid-quote':e==='Yahoo 최신 시세 조회 실패'?'request-failed':
    returned.has(t)?'no-valid-quote':!r?'request-failed':limited?'not-checked-rate-limit':'unconfirmed');
  }
 }
 return {quotes:map,checks,limited};
}
// Preserve the original read-only price projection API for existing callers.
export async function readMissingWatchQuotes(options){
 return (await readMissingWatchQuoteResult(options)).quotes;
}
export const WATCH_QUOTE_CHECK_LABELS=Object.freeze({
 'cache-reused':'기존 공통 시세 재사용','yahoo-checked':'Yahoo 시세 확인','rate-limited':'Yahoo 경로 요청 제한 (HTTP 429)',
 'payment-required':'Yahoo 경로 결제 요구 (HTTP 402) · 구매하지 않음','access-limited':'Yahoo 경로 접근 제한 (HTTP 401/403)',
 'not-found':'Yahoo 경로 페이지 미확인 (HTTP 404) · 종목 상장 여부 미확정','http-failure':'Yahoo 경로 HTTP 오류',
 'no-valid-quote':'Yahoo 유효 시세 미확인','request-failed':'Yahoo 조회/응답 처리 실패',
 'not-checked-rate-limit':'요청 제한으로 이번 조회 미실행',
 'unsupported-symbol':'기존 공통 시세 경로의 종목 형식 범위 밖 · 별도 가격 확인 필요','unconfirmed':'공통 시세 유효 응답 미확인',
 'expired':'기존 보완 시세 유효 기간 경과 · 다시 조회 필요','pending':'기존 공통 시세 확인 중'
});
export function watchQuoteView(ticker,quote,now=Date.now()){
 const q=validatedWatchQuotes([[ticker,quote]],now).get(ticker);
 if(!q)return null;
 const source=currentQuoteSource(q);
 return {value:q.close,date:q.date,quoteTime:q.quoteTime,kind:q.kind,source,label:currentQuoteLabel(q,now),url:source==='Yahoo Finance'?'https://finance.yahoo.com/quote/'+encodeURIComponent(ticker)+'/':'https://finnhub.io/'};
}

// Known public closing reference for SPCX only; a regular-day price, never a
// live session quote or a Phase-1 cache entry. The existing refresh still runs.
export function reportedWatchClose(ticker,now=Date.now()){
 if(ticker!=='SPCX'||now<Date.parse('2026-12-29T21:00:00Z'))return null;
 return {value:154.50,date:'2026-12-29',quoteTime:Date.parse('2026-12-29T21:00:00Z'),
  label:'공개 정규장 종가(12/30 확인) · 최신 시세 확인 전 참고',source:'Yahoo Finance · 보고',url:'https://finance.yahoo.com/quote/SPCX/'};
}
