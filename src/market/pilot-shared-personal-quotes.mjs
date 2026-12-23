import {fetchYahooSessionQuotes} from './pilot-yahoo-session-quotes.mjs?v=20261224-phase1-hotfix';
import {fetchPersonalQuotes,effectivePortfolioPrices,QUOTE_MAX_TICKERS,QUOTE_REFRESH_MS} from './pilot-personal-current-quotes.mjs?v=20261224-phase1-hotfix';
const TABLE='investlab_personal_quote_settings',KEY=/^[A-Za-z0-9_-]{10,128}$/;
async function verified(client,userId){const r=await client.auth.getUser();if(r.error||!userId||r.data?.user?.id!==userId)throw Error('로그인 계정 확인 필요')}
export async function saveSharedQuoteKey(client,userId,key){
 if(typeof key!=='string'||!KEY.test(key))throw Error('개인 API 키 형식 확인 필요');
 await verified(client,userId);
 const r=await client.from(TABLE).upsert({user_id:userId,api_key:key,quote_cache:{},next_at:'-infinity',lease:crypto.randomUUID(),updated_at:new Date().toISOString()},{onConflict:'user_id'});
 if(r.error)throw Error('개인 시세 설정 저장 실패');await verified(client,userId);
}
export async function removeSharedQuoteKey(client,userId){
 await verified(client,userId);const r=await client.from(TABLE).delete().eq('user_id',userId);if(r.error)throw Error('개인 시세 설정 삭제 실패');await verified(client,userId);
}
export function cachedQuotes(raw,now=Date.now()){
 const rows=raw&&typeof raw==='object'&&!Array.isArray(raw)?Object.entries(raw):[];
 return effectivePortfolioPrices(new Map(),new Map(rows.slice(0,100)),now);
}
export async function fetchSharedPersonalQuotes({client,userId,tickers,signal,fetcher=globalThis.fetch,yahooFetcher=globalThis.fetch,now=Date.now}){
 await verified(client,userId);
 const list=[...new Set(tickers)].filter(t=>typeof t==='string'&&/^[A-Z][A-Z0-9.-]{0,15}$/.test(t)).slice(0,QUOTE_MAX_TICKERS);
 let claim;try{claim=await client.rpc('claim_investlab_personal_quotes_v1')}catch{claim=null}
 await verified(client,userId);
 const configurationUnavailable=!!(claim?.error||!claim?.data);
 const d=configurationUnavailable?{connected:false,claimed:false}:claim.data;let cache=cachedQuotes(d.cache,now()),errors=[];
 if(!d.connected){
  // Public Yahoo does not require a personal Finnhub credential.
  // Never create a personal settings row or transmit a credential in this path.
  if(signal?.aborted)throw Error('조회 취소');
  const yahoo=yahooFetcher?await fetchYahooSessionQuotes({tickers:list,fetcher:yahooFetcher,signal,now}):{quotes:new Map(),errors:[]};
  if(signal?.aborted)throw Error('조회 취소');
  await verified(client,userId);
  return {connected:false,configurationUnavailable,quotes:cachedQuotes(Object.fromEntries(yahoo.quotes),now()),errors:yahoo.errors};
 }
 if(d.claimed){
  if(signal?.aborted)throw Error('조회 취소');
  const [yahooTask,finnhubTask]=await Promise.allSettled([
   yahooFetcher?fetchYahooSessionQuotes({tickers:list,fetcher:yahooFetcher,signal,now}):Promise.resolve({quotes:new Map(),states:new Map(),errors:[]}),
   fetchPersonalQuotes({tickers:list,key:d.key,signal,fetcher,now})
  ]);
  if(signal?.aborted)throw Error('조회 취소');
  const yahoo=yahooTask.status==='fulfilled'?yahooTask.value:{quotes:new Map(),states:new Map(),errors:[{error:'Yahoo 조회 실패'}]};
  const result=finnhubTask.status==='fulfilled'?finnhubTask.value:{quotes:new Map(),errors:[{error:'Finnhub 조회 실패'}]};
  await verified(client,userId);errors=[...result.errors,...yahoo.errors];
  for(const t of list)if(cache.get(t)?.kind!=='market_close')cache.delete(t);
  for(const [t,q] of result.quotes)if(yahoo.states.get(t)!=='CLOSED'&&(!cache.has(t)||q.quoteTime>=cache.get(t).quoteTime))cache.set(t,q);
  for(const [t,q] of yahoo.quotes){const other=cache.get(t);if(!other||q.quoteTime>=other.quoteTime||q.kind==='market_close'&&yahoo.states.get(t)==='CLOSED'&&q.date>=other.date)cache.set(t,q);}
  cache=cachedQuotes(Object.fromEntries(cache),now());
  const limited=errors.some(e=>['HTTP 401','HTTP 429'].includes(e.error));
  const patch={quote_cache:Object.fromEntries(cache),...(limited&&!yahoo.quotes.size?{next_at:new Date(now()+5*QUOTE_REFRESH_MS).toISOString()}: {})};
  const saved=await client.from(TABLE).update(patch).eq('user_id',userId).eq('lease',d.lease).select('lease').maybeSingle();
  if(saved.error||!saved.data)throw Error('시세 설정이 변경되었습니다. 다시 조회하세요.');
 }
 await verified(client,userId);
 return {connected:true,quotes:cache,errors};
}

export function sharedQuoteUniverse(holdings=[],extra=[]){return [...new Set([...holdings,...extra,'TSLA','TQQQ','QLD','USD','BITU','SOXL','TSLL','PLTR','MSFT','GOOGL','AMZN','META','NVDA','SPCX'])].filter(t=>typeof t==='string'&&/^[A-Z][A-Z0-9.-]{0,15}$/.test(t)).slice(0,QUOTE_MAX_TICKERS)}
export function quoteStatusText(result,tickers,prices){
 if(!result.connected){const n=tickers.filter(t=>prices.get(t)?.kind==='current_quote'&&prices.get(t)?.source==='YAHOO_SESSION').length;return 'Yahoo 공개 시세 '+n+'/'+tickers.length+'종목 · 미확인 종목은 최근 종가'+(result.errors.length?' · Yahoo 연결/응답 확인 필요':'')+(result.configurationUnavailable?' · 공통 시세 설정 조회 실패':' · Finnhub 추가 연결은 선택');}
 const count=tickers.filter(t=>prices.get(t)?.kind==='current_quote').length;
 return '공통 Yahoo / Finnhub 시세 '+count+'/'+tickers.length+'종목 · Yahoo '+tickers.filter(t=>prices.get(t)?.source==='YAHOO_SESSION'&&prices.get(t)?.kind==='current_quote').length+' · Finnhub '+tickers.filter(t=>prices.get(t)?.source==='FINNHUB_PERSONAL').length+' · 미확인 종목은 종가 · 1분 갱신 · 지연/최근 체결 시각 확인'+(result.errors.some(e=>String(e.error).startsWith('Yahoo'))?' · Yahoo 연결/응답 확인 필요':'')+(result.errors.some(e=>['HTTP 401','HTTP 429'].includes(e.error))?' · Finnhub 인증/호출 제한 확인':'');
}
