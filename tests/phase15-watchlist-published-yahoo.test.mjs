import test from 'node:test';
import assert from 'node:assert/strict';
import {projectPublishedWatchYahoo,loadPublishedWatchYahoo,publishedWatchHistory,retainLatestWatchYahoo,WATCH_YAHOO_REVIEW_URL} from '../src/market/phase15-watchlist-published-yahoo.mjs';
import {publicWatchHistory} from '../src/market/phase15-watchlist-close-history.mjs';
import {projectWatchlistTickers} from '../src/market/phase15-section-editions.mjs';
const ids=['MSFT','GOOGL','AMZN','META','TSLA'],origin='https://whsmac.github.io/investlab-test-pages/market-trends.html';
const now=new Date('2026-12-31T23:00:00Z');
const row=(ticker,date,close)=>({ticker,trading_date:date,close_price:String(close),currency:'USD',price_basis:'unadjusted_close'});
const make=(spcxRows,googlRows=[],publishedAt='2026-12-31T07:00:00Z')=>{
 const observations=ids.flatMap(t=>t==='GOOGL'&&googlRows.length?googlRows.map(r=>row(t,r.date,r.close)):[row(t,'2026-12-30',100)]);
 observations.push(...spcxRows.map(r=>row('SPCX',r.date,r.close)));
 return {mode:'REVIEW_ONLY',source:'Yahoo Finance',database_insert_authorized:false,writes_performed:0,published_at:publishedAt,row_count:observations.length,observations};
};
const base=publicWatchHistory('SPCX'),project=(snapshot,ticker,options={})=>projectWatchlistTickers([ticker],{period:'1m',watchHistory:t=>publishedWatchHistory(snapshot,t,publicWatchHistory(t),{today:now}),...options})[0];
test('reuse exact same-origin Phase-1 published file, gate invalid input and do not invoke provider',async()=>{
 const report=make(base.rows),calls=[];
 const fetcher=async(url,opt)=>{calls.push(url);assert.equal(opt.credentials,'omit');assert.equal(opt.cache,'no-store');assert.equal(opt.redirect,'error');return {ok:true,headers:{get:()=> 'application/json'},json:async()=>structuredClone(report)};};
 const s=await loadPublishedWatchYahoo({origin,today:now,fetcher});
 assert.deepEqual(calls,[WATCH_YAHOO_REVIEW_URL]);assert.equal(s.series.get('SPCX').length,139);
 await assert.rejects(loadPublishedWatchYahoo({origin:'https://other.invalid/market-trends.html',today:now,fetcher}));
 assert.equal(calls.length,1);
 for(const code of [404,429,503]){
  let reads=0;await assert.rejects(loadPublishedWatchYahoo({origin,today:now,fetcher:async()=>{reads++;return {ok:false,status:code};}}));
  assert.equal(reads,1);
 }
 for(const corrupt of [
  r=>r.writes_performed=1,r=>r.database_insert_authorized=true,r=>r.published_at='2027-01-01T07:00:00Z',
  r=>r.observations[0].trading_date='2027-01-02',r=>r.observations[0].price_basis='adjusted_dividend',
  r=>r.observations[0].ticker='SECRET',r=>{r.observations.push({...r.observations[0]});r.row_count++;},
  r=>{r.observations=r.observations.filter(x=>x.ticker!=='GOOGL');r.row_count=r.observations.length;}]){
  const r=structuredClone(report);corrupt(r);assert.throws(()=>projectPublishedWatchYahoo(r,{today:now}));
 }
});
test('SPCX next publication fixture supersedes static backup, recalculates same series endpoint/period; unavailable optional ticker keeps dated archive',async()=>{
 const newer=[...base.rows,{date:'2026-12-31',close:153.21}]; // synthetic future-publication test, not a real market value
 const two=[make(base.rows),make(newer,[],'2026-12-31T22:40:00Z')];
 let n=0;const fetcher=async(url,opt)=>({ok:true,headers:{get:()=> 'application/json'},json:async()=>two[n++]});
 const a=await loadPublishedWatchYahoo({origin,today:now,fetcher}),b=await loadPublishedWatchYahoo({origin,today:now,fetcher});
 const first=project(a,'SPCX'),next=project(b,'SPCX');
 assert.equal(first.latest.date,'2026-12-30');assert.equal(first.latest.value,151);assert.equal(first.source.url,WATCH_YAHOO_REVIEW_URL);
 assert.equal(next.latest.date,'2026-12-31');assert.equal(next.latest.value,153.21);assert.equal(next.points.at(-1).value,next.latest.value);
 assert.equal(next.baseline,'2026-11-30');assert.ok(Math.abs(next.change.value-(153.21/137.92-1)*100)<1e-8);
 assert.equal(project(b,'SPCX',{period:'3y'}).listingDate,'2026-06-12');
 assert.equal(project(b,'SPCX',{period:'3y'}).change,null);
 const missing=projectPublishedWatchYahoo(make([]),{today:now});
 const fallback=project(missing,'SPCX');assert.equal(fallback.latest.value,151);assert.match(fallback.source.label,/보관본/);
 assert.equal(fallback.source.publishedAt,undefined);assert.equal(n,2);
 const retained=retainLatestWatchYahoo(b,missing),after=project(retained,'SPCX');
 assert.equal(after.latest.value,153.21);assert.equal(after.source.publishedAt,b.publishedAt);
 assert.equal(project(retainLatestWatchYahoo(b,a),'SPCX').latest.date,'2026-12-31');
 assert.equal(project(retainLatestWatchYahoo(b,null),'SPCX').latest.value,153.21);
 
 const stale=projectPublishedWatchYahoo(make(base.rows),{today:new Date('2027-01-15T12:00:00Z')});
 assert.equal(publishedWatchHistory(stale,'SPCX',base,{today:new Date('2027-01-15T12:00:00Z')}).stale,true);
});
test('GOOGL longer same-basis publication connects exact 3-year series, primary existing series wins short period, conflicts and rollback rejected',()=>{
 const long=[];for(let d=new Date('2023-12-29'),i=0;d<=new Date('2026-12-30');d.setUTCDate(d.getUTCDate()+1)){if(d.getUTCDay()%6)long.push({date:d.toISOString().slice(0,10),close:100+i++/10});}
 const recent=long.filter(r=>r.date>='2025-12-16');
 const s=projectPublishedWatchYahoo(make(base.rows,long),{today:now});
 const prior={prices:new Map([['GOOGL',recent]]),priceSource:{label:'1단계 단기 시세',url:'https://whsmac.github.io/investlab-test-pages/data/market-trends-public-review.json'}};
 const g=project(s,'GOOGL',{...prior,period:'3y'});assert.equal(g.baseline,'2023-12-29');assert.equal(g.latest.date,'2026-12-30');assert.equal(g.points.length,long.length);assert.ok(g.change);assert.equal(g.source.url,WATCH_YAHOO_REVIEW_URL);
 const short=project(s,'GOOGL',prior);assert.equal(short.source.label,prior.priceSource.label);
 const mismatch=recent.map(r=>({...r}));mismatch[0].close+=1;
 const v=project(s,'GOOGL',{...prior,prices:new Map([['GOOGL',mismatch]]),period:'3y'});assert.equal(v.change,null);assert.equal(v.source.label,prior.priceSource.label);
 const later=[...recent,{date:'2026-12-31',close:180}];
 const newerPrimary=project(s,'GOOGL',{...prior,prices:new Map([['GOOGL',later]]),period:'3y'});assert.equal(newerPrimary.latest.date,'2026-12-31');assert.equal(newerPrimary.change,null);
});
