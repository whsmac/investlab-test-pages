// Read the existing Phase-1 gated, regularly published Yahoo company history.
// No collector invocation, provider query, writes, account identifiers or new feed.
import {validDay} from './phase15-model.mjs';
export const WATCH_YAHOO_REVIEW_URL='https://whsmac.github.io/investlab-test-pages/data/yahoo-public-review.json';
const core=['MSFT','GOOGL','AMZN','META','TSLA'];
const allowed=new Set([...core,'SPCX']);
const DAY=86400000;
export function projectPublishedWatchYahoo(report,{today=new Date()}={}){
 if(!(today instanceof Date)||!Number.isFinite(+today))throw Error('주가 확인일 오류');
 const day=today.toISOString().slice(0,10),published=Date.parse(report?.published_at);
 // Same public REVIEW_ONLY envelope and publication gate as Phase 1.
 if(report?.mode!=='REVIEW_ONLY'||report.source!=='Yahoo Finance'||report.database_insert_authorized!==false||report.writes_performed!==0||
    typeof report.published_at!=='string'||!/^\d{4}-\d{2}-\d{2}T/.test(report.published_at)||!Number.isFinite(published)||published>+today+300000||!Array.isArray(report.observations)||report.row_count!==report.observations.length||report.row_count>10000||report.row_count<5)throw Error('기존 Yahoo 게시 파일 검증 실패');
 const series=new Map(),seen=new Set();
 for(const r of report.observations){
  const n=Number(r?.close_price),d=r?.trading_date,ticker=r?.ticker,key=ticker+'@'+d;
  if(!allowed.has(ticker)||r.currency!=='USD'||r.price_basis!=='unadjusted_close'||!validDay(d)||d>day||d>new Date(published).toISOString().slice(0,10)||
     !['number','string'].includes(typeof r.close_price)||!Number.isFinite(n)||n<=0||seen.has(key))throw Error('기존 Yahoo 종가 거래일·가격·출처 오류');
  seen.add(key);
  if(!series.has(ticker))series.set(ticker,[]);
  series.get(ticker).push({date:d,close:n});
 }
 if(!core.every(t=>series.has(t)))throw Error('기존 Yahoo 필수 종목 누락');
 const stale=new Set();
 for(const [ticker,rows] of series){
  rows.sort((a,b)=>a.date.localeCompare(b.date));
  if(Date.parse(day)-Date.parse(rows.at(-1).date)>7*DAY)stale.add(ticker);
 }
 return {series,stale,source:report.source,sourceUrl:WATCH_YAHOO_REVIEW_URL,publishedAt:report.published_at,publicationByTicker:new Map([...series.keys()].map(t=>[t,report.published_at]))};
}
export async function loadPublishedWatchYahoo({origin,today=new Date(),fetcher=fetch}={}){
 // This Phase-1.5 adapter uses the pre-existing public reader's fixed address
 // and validation envelope; the Phase-1 implementation is not overwritten.
 const base=new URL(origin);
 if(base.protocol!=='https:'||base.hostname!=='whsmac.github.io'||!base.pathname.startsWith('/investlab-test-pages/')||base.username||base.password)throw Error('허용되지 않은 TEST 주가 경로');
 const url=new URL('./data/yahoo-public-review.json',base);
 if(url.href!==WATCH_YAHOO_REVIEW_URL)throw Error('허용되지 않은 TEST 주가 경로');
 const response=await fetcher(url.href,{cache:'no-store',credentials:'omit',redirect:'error'});
 if(!response.ok)throw Error('기존 Yahoo 게시 파일 HTTP '+response.status);
 if(!String(response.headers?.get('content-type')||'').toLowerCase().includes('json'))throw Error('기존 Yahoo 게시 파일 형식 오류');
 return projectPublishedWatchYahoo(await response.json(),{today});
}
// A transient missing optional ticker or older snapshot may not roll back
// the latest verified in-memory history. Retain whole per-ticker series and
// their own publication metadata, never combine observations or persist data.
export function retainLatestWatchYahoo(previous,next){
 if(!next)return previous??null;
 if(!previous)return next;
 const series=new Map(next.series),stale=new Set(next.stale),publicationByTicker=new Map(next.publicationByTicker);
 for(const [ticker,rows] of previous.series){
  const incoming=series.get(ticker);
  if(!incoming||incoming.at(-1).date<rows.at(-1).date||incoming.at(-1).date===rows.at(-1).date&&incoming.length<rows.length){
   series.set(ticker,rows);publicationByTicker.set(ticker,previous.publicationByTicker.get(ticker));
   if(previous.stale.has(ticker))stale.add(ticker);else stale.delete(ticker);
  }
 }
 return {...next,series,stale,publicationByTicker};
}
// Prefer the automatically published canonical history, not the old static
// supplement. Keep the dated backup if the optional ticker is absent/older.
export function publishedWatchHistory(snapshot,ticker,archive=null,{today=new Date()}={}){
 const late=rows=>Date.parse(today.toISOString().slice(0,10))-Date.parse(rows.at(-1).date)>7*DAY;
 const rows=snapshot?.series?.get(ticker);
 if(!Array.isArray(rows)||rows.length<2||archive?.rows?.at(-1)?.date>rows.at(-1).date)return archive?{...archive,stale:late(archive.rows),label:archive.label+' · 확인 보관본'}:null;
 const stale=snapshot.stale.has(ticker)||late(rows);
 return {rows,url:WATCH_YAHOO_REVIEW_URL,publishedAt:snapshot.publicationByTicker?.get(ticker)??snapshot.publishedAt,automatic:true,stale,
  label:'1단계 자동수집 Yahoo 정규장 종가 (분할 반영·배당 제외) · 보고/관측'+(stale?' · 최신 종가 지연':''),
  ...(ticker==='SPCX'&&rows[0].date===archive?.firstTrade?{firstTrade:archive.firstTrade}:{})};
}
