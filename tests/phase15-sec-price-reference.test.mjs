import test from 'node:test';
import assert from 'node:assert/strict';
import {secNportView} from '../src/market/phase15-sec-nport.mjs';
import {spyAnnualView,secFilingView} from '../src/market/phase15-sec-annual.mjs';
import {referenceSecPrices,SEC_SECURITY_PRICE_LINKS,SPY_ANNUAL_TICKER_LINKS} from '../src/market/phase15-sec-price-reference.mjs';
const now=new Date('2026-12-28T09:00:00Z');
const prices=(extra={})=>({source:'Yahoo Finance',series:new Map([['AAPL',[{date:'2026-12-23',close:100},{date:'2026-12-24',close:110}]],['NVDA',[{date:'2026-12-23',close:100},{date:'2026-12-24',close:90}]]]),stale:new Set(),...extra});
test('real newer SOXX public filing supersedes older only in the selected display; old snapshot stays preserved',()=>{
 const d=secNportView('SOXX',{now});
 assert.equal(d.date,'2026-09-30');assert.equal(d.version,'0002071691-26-029080');assert.equal(d.tiles.length,31);assert.equal(d.recordCount,34);
 assert.deepEqual(d.filingDates,['2026-06-30','2026-09-30']);assert.ok(d.total>100);
});
test('SEC identity crosswalk only maps exact CUSIP, existing price dates and same comparison baseline; no aggregate return',()=>{
 assert.equal(SEC_SECURITY_PRICE_LINKS.length,17);
 const d=secNportView('DIA',{now}),r=referenceSecPrices(d,prices(),'1d',{now});
 assert.equal(r.mappedCount,11);assert.equal(r.priceCount,2);
 assert.equal(r.priceDate,'2026-12-24');assert.equal(r.baseline,'2026-12-23');
 assert.ok(Math.abs(r.tiles.find(t=>t.ticker==='AAPL').change-10)<1e-8);
 assert.ok(Math.abs(r.tiles.find(t=>t.ticker==='NVDA').change+10)<1e-8);
 assert.equal(r.breadth,null);assert.equal(r.history.length,0);assert.equal(r.tiles.filter(t=>t.change===null).length,28);
 assert.equal(referenceSecPrices(spyAnnualView({now}),prices(),'1d',{now}).mappedCount,25);
});
test('prices remain missing for stale, wrong-provider, no shared date or conflicting baseline; unlinked holdings stay grey',()=>{
 const d=secNportView('DIA',{now});
 assert.equal(referenceSecPrices(d,prices({source:'other'}),'1d',{now}).priceCount,0);
 assert.equal(referenceSecPrices(d,prices({stale:new Set(['AAPL','NVDA'])}),'1d',{now}).priceCount,0);
 const s=prices();s.series.set('NVDA',[{date:'2026-12-22',close:100},{date:'2026-12-24',close:90}]);
 assert.equal(referenceSecPrices(d,s,'1d',{now}).priceCount,0);
});

test('annual holdings map only the exact reporting edition and row facts, not similar names or other share classes',()=>{
 const d=spyAnnualView({now}),r=referenceSecPrices(d,prices(),'1d',{now});
 assert.equal(SPY_ANNUAL_TICKER_LINKS.length,25);assert.equal(r.mappedCount,25);assert.equal(r.priceCount,2);
 assert.equal(r.tiles.find(x=>x.line===79).ticker,'GOOGL');assert.equal(r.tiles.find(x=>x.line===80).ticker,null);
 assert.ok(r.tiles.every(t=>t.securityId===null));assert.equal(r.tiles.find(x=>x.line===432).shareClass,'class-a-common');
 for(const patch of [{version:'other'},{date:'2026-09-29'},{sourceUrl:'https://example.org'},{weightBasis:'other'}])
  assert.equal(referenceSecPrices({...d,...patch},prices(),'1d',{now}).mappedCount,0);
 const modified={...d,tiles:d.tiles.map(x=>x.line===99?{...x,shares:x.shares+1}:x)};
 assert.equal(referenceSecPrices(modified,prices(),'1d',{now}).mappedCount,24);
 assert.equal(referenceSecPrices(secNportView('QQQ',{now}),null,'1d',{now}).mappedCount,12);
 assert.equal(referenceSecPrices(secNportView('SOXX',{now}),null,'1d',{now}).mappedCount,2);
});
test('XOM report row excludes price comparisons crossing the documented issuer change',()=>{
 const p=prices();p.series=new Map([['XOM',[{date:'2026-06-24',close:80},{date:'2026-12-23',close:100},{date:'2026-12-24',close:110}]]]);
 const d=spyAnnualView({now}),long=referenceSecPrices(d,p,'6m',{now}),day=referenceSecPrices(d,p,'1d',{now});
 assert.equal(long.priceCount,0);assert.equal(day.priceCount,1);
 const x=day.tiles.find(t=>t.ticker==='XOM');assert.equal(x.notBefore,'2026-07-01');assert.ok(x.transitionSourceUrl.startsWith('https://www.sec.gov/'));
});

test('offline existing price audit uses established parser, reports partial coverage only and never creates acceptance',async()=>{
 const {auditExistingEtfPrices}=await import('../scripts/audit-phase15-etf-existing-prices.mjs');
 const rows=[['AAPL','2026-12-23',100],['AAPL','2026-12-24',110]].map(([ticker,trading_date,close_price])=>({ticker,source_symbol:ticker,trading_date,close_price,currency:'USD',price_basis:'unadjusted_close'}));
 const payload={mode:'MARKET_TRENDS_REVIEW_ONLY',source:'Yahoo Finance',generated_on:'2026-12-26',database_writes:0,writes_performed:0,observations:rows,row_count:rows.length};
 const result=auditExistingEtfPrices(payload,'2026-12-28');
 assert.equal(result.acceptance,false);assert.equal(result.observations,2);
 assert.equal(result.groups.SPY.periods['1d'].priceCount,1);assert.equal(result.groups.DIA.periods['1d'].priceCount,1);
 assert.equal(result.groups.SPY.periods['1y'].priceCount,0);
 assert.throws(()=>auditExistingEtfPrices({...payload,generated_on:'2026-12-29'},'2026-12-28'));
 assert.throws(()=>auditExistingEtfPrices({...payload,database_writes:1},'2026-12-28'));
 const v=referenceSecPrices(spyAnnualView({now}),prices({generatedOn:'2026-12-26'}),'1d',{now});
 assert.equal(v.priceGeneratedOn,'2026-12-26');assert.equal(v.priceBasis,'unadjusted_close');
 assert.equal(referenceSecPrices(spyAnnualView({now}),prices({generatedOn:'2026-12-29'}),'1d',{now}).priceGeneratedOn,null);
});

test('existing public portfolio PLTR and TSLA support exact separately sourced 3-year observations; no split bridge or duplicate ticker',async()=>{
 const {projectExistingPortfolioPrices,PORTFOLIO_PRICE_URL}=await import('../src/market/load-published-portfolio-history.mjs');
 const row=(ticker,date,close,split_factor=1)=>({ticker,date,close,as_traded_close:close*split_factor,split_factor});
 const original=[row('PLTR','2023-12-22',10),row('PLTR','2026-12-23',100),row('PLTR','2026-12-24',120),row('TSLA','2022-01-03',10,3),row('TSLA','2023-12-22',20),row('TSLA','2026-12-23',100),row('TSLA','2026-12-24',99)];
 const pp=projectExistingPortfolioPrices(original,{today:now}),p=prices();p.series.set('TSLA',[{date:'2026-12-23',close:100},{date:'2026-12-24',close:99}]);
 const spy=spyAnnualView({now}),qqq=secNportView('QQQ',{now});
 for(const view of [spy,qqq]){
  const one=referenceSecPrices(view,p,'1d',{now,portfolioPrices:pp});
  assert.equal(one.priceCount,4);assert.equal(one.priceSources.length,2);assert.equal(one.priceSourceUrl,null);
  assert.equal(one.tiles.find(r=>r.ticker==='PLTR').priceSourceUrl,PORTFOLIO_PRICE_URL);
  assert.ok(one.tiles.find(r=>r.ticker==='TSLA').priceSourceUrl.endsWith('market-trends-public-review.json'));
  assert.equal(one.priceSources.find(s=>s.url===PORTFOLIO_PRICE_URL).generatedOn,null);
  const three=referenceSecPrices(view,p,'3y',{now,portfolioPrices:pp});
  assert.equal(three.priceCount,2);assert.equal(three.baseline,'2023-12-22');assert.equal(three.priceSourceUrl,PORTFOLIO_PRICE_URL);
  assert.equal(three.breadth,null);assert.equal(three.tiles.find(r=>r.ticker==='TSLA').change,395);
 }
 // conflicting TSLA overlap doesn't override primary or extend it.
 p.series.get('TSLA')[1].close=98;
 let v=referenceSecPrices(spy,p,'3y',{now,portfolioPrices:pp});
 assert.equal(v.priceCount,1);assert.equal(v.tiles.find(r=>r.ticker==='TSLA').change,null);
 // mismatched split factor within comparison window, stale or bad source only disqualify supplemental data.
 const split=projectExistingPortfolioPrices(original.map(r=>r.ticker==='PLTR'&&r.date==='2023-12-22'?{...r,split_factor:2,as_traded_close:2*r.close}:r),{today:now});
 assert.equal(referenceSecPrices(spy,prices(),'3y',{now,portfolioPrices:split}).priceCount,1);
 assert.equal(referenceSecPrices(spy,p,'3y',{now,portfolioPrices:{...pp,sourceUrl:'https://example.invalid'}}).priceCount,0);
 const older=projectExistingPortfolioPrices(original.filter(r=>r.ticker!=='PLTR'||r.date!=='2026-12-23').concat(row('PLTR','2026-12-22',90)),{today:now});
 assert.equal(referenceSecPrices(spy,p,'1d',{now,portfolioPrices:older}).tiles.find(r=>r.ticker==='PLTR').change,null);
});

test('B120 historic prior filing compares exact filing-date observations separately, not latest, never PIT or aggregate breadth',()=>{
 const older=secNportView('DIA',{now,date:'2026-07-31'}),soxx=secNportView('SOXX',{now,date:'2026-06-30'});
 const p=prices({generatedOn:'2026-12-26',stale:new Set(['AAPL'])});
 p.series.set('AAPL',[{date:'2026-07-30',close:100},{date:'2026-07-31',close:110},{date:'2026-12-23',close:130},{date:'2026-12-24',close:135}]);
 p.series.set('NVDA',[{date:'2026-06-29',close:100},{date:'2026-06-30',close:102},{date:'2026-07-30',close:110},{date:'2026-07-31',close:111},{date:'2026-12-24',close:120}]);
 let v=referenceSecPrices(older,p,'1d',{now,priceAtFilingDate:true});
 assert.equal(v.priceMode,'filing-date');assert.equal(v.priceDate,'2026-07-31');assert.equal(v.baseline,'2026-07-30');
 assert.equal(v.priceCount,2);assert.equal(v.tiles.find(t=>t.ticker==='AAPL').change,10);assert.equal(v.pointInTimeEligible,false);assert.equal(v.breadth,null);assert.equal(v.history.length,0);
 v=referenceSecPrices(soxx,p,'1d',{now,priceAtFilingDate:true});
 assert.equal(v.priceDate,'2026-06-30');assert.equal(v.baseline,'2026-06-29');assert.equal(v.priceCount,1);
 assert.equal(referenceSecPrices(older,p,'1d',{now}).priceMode,'latest-common');
 assert.equal(referenceSecPrices(older,p,'1m',{now,priceAtFilingDate:true}).priceCount,1); // NVDA exact June 30 baseline only
 assert.equal(referenceSecPrices(older,p,'3y',{now,priceAtFilingDate:true}).priceCount,0);
 assert.equal(referenceSecPrices(older,{...p,generatedOn:null},'1d',{now,priceAtFilingDate:true}).priceCount,0);
 assert.equal(referenceSecPrices(older,{...p,generatedOn:'2026-12-29'},'1d',{now,priceAtFilingDate:true}).priceCount,0);
 assert.equal(referenceSecPrices({...older,date:'2026-08-01'},p,'1d',{now,priceAtFilingDate:true}).priceCount,0);
 p.series.get('NVDA').splice(3,1); // no actual same-day price; don't calculate from a stale prior day
 v=referenceSecPrices(older,p,'1d',{now,priceAtFilingDate:true});
 assert.equal(v.priceCount,1);assert.equal(v.tiles.find(t=>t.ticker==='NVDA').change,null);
});

test('annual valuation reconciliation uses exact reporting date only; separate from return coverage and rejects fabricated joins',()=>{
 const p=prices({generatedOn:'2026-12-26'});
 const spy=spyAnnualView({now}),a=spy.tiles.find(x=>x.line===99),d=secFilingView('DIA',{now});
 p.series.set('AAPL',[{date:'2026-09-30',close:a.value/a.shares+0.001},{date:'2026-10-30',close:350}]);
 p.series.set('NVDA',[{date:'2026-09-30',close:1},{date:'2026-10-30',close:2}]);
 let v=referenceSecPrices(spy,p,'1d',{now});
 assert.equal(v.filingQuoteCount,2);assert.equal(v.filingQuoteWithinCent,1);assert.equal(v.priceCount,0);assert.equal(v.breadth,null);
 assert.equal(v.tiles.find(t=>t.ticker==='AAPL').filingQuote.withinCent,true);
 assert.equal(v.tiles.find(t=>t.ticker==='NVDA').filingQuote.withinCent,false);
 assert.equal(v.tiles.find(t=>t.ticker==='AAPL').priceClose,null);
 assert.equal(referenceSecPrices(d,p,'1d',{now}).filingQuoteCount,0);
 assert.equal(referenceSecPrices(spy,{...p,generatedOn:'2026-12-29'},'1d',{now}).filingQuoteCount,0);
 assert.equal(referenceSecPrices(spy,{...p,source:'other'},'1d',{now}).filingQuoteCount,0);
 assert.equal(referenceSecPrices({...spy,version:'wrong'},p,'1d',{now}).filingQuoteCount,0);
 const modified={...spy,tiles:spy.tiles.map(t=>t.line===99?{...t,shares:t.shares+1}:t)};
 assert.equal(referenceSecPrices(modified,p,'1d',{now}).filingQuoteCount,1);
});

test('source endpoints and descriptive direction counts never include unknown holdings or create breadth',()=>{
 const p=prices(),v=referenceSecPrices(spyAnnualView({now}),p,'1d',{now});
 const a=v.tiles.find(t=>t.ticker==='AAPL'),n=v.tiles.find(t=>t.ticker==='NVDA');
 assert.equal(a.baselineClose,100);assert.equal(a.priceClose,110);
 assert.equal(n.baselineClose,100);assert.equal(n.priceClose,90);
 assert.deepEqual(v.priceDirections,{up:1,down:1,flat:0,missing:502});
 assert.equal(v.breadth,null);assert.ok(v.tiles.filter(t=>t.change===null).every(t=>t.priceClose===null&&t.baselineClose===null));
 p.series.get('NVDA')[1].close=100;
 assert.deepEqual(referenceSecPrices(spyAnnualView({now}),p,'1d',{now}).priceDirections,{up:1,down:0,flat:1,missing:502});
});

test('B124 current filing historical prices on exact reporting date are independent from latest references and require a verified edition',()=>{
 const p=prices({generatedOn:'2026-12-26'});
 for(const [t,close] of [['AAPL',111],['NVDA',90],['AVGO',100]])p.series.set(t,[{date:'2026-09-29',close:100},{date:'2026-09-30',close},{date:'2026-12-23',close:100},{date:'2026-12-24',close:120}]);
 for(const [id,count] of [['SPY',3],['QQQ',3],['SOXX',2]]){
  const f=secFilingView(id,{now}),v=referenceSecPrices(f,p,'1d',{now,priceAtFilingDate:true});
  assert.equal(v.priceCount,count);assert.equal(v.priceDate,'2026-09-30');assert.equal(v.baseline,'2026-09-29');
  assert.equal(v.pointInTimeEligible,false);assert.equal(v.breadth,null);assert.equal(v.history.length,0);
  assert.equal(referenceSecPrices(f,p,'1d',{now}).priceDate,'2026-12-24');
  assert.equal(referenceSecPrices({...f,acceptedAt:null},p,'1d',{now,priceAtFilingDate:true}).priceCount,0);
  assert.equal(referenceSecPrices(f,p,'3y',{now,priceAtFilingDate:true}).priceCount,0);
 }
 const d=secFilingView('DIA',{now});
 assert.equal(referenceSecPrices(d,p,'1d',{now,priceAtFilingDate:true}).priceCount,0);
});

test('B126 DIA exact separate 10/30 observed close is only a fair-value reference, never report-day or return coverage',()=>{
 const f=secFilingView('DIA',{now}),a=f.tiles.find(t=>t.line===68);
 const p=prices({generatedOn:'2026-12-26'});
 p.series.set('AAPL',[{date:'2026-10-29',close:1},{date:'2026-10-30',close:a.value/a.shares+0.001}]);
 const v=referenceSecPrices(f,p,'1d',{now}),t=v.tiles.find(t=>t.ticker==='AAPL');
 assert.equal(v.filingQuoteCount,0);assert.equal(v.filingPriorQuoteCount,1);assert.equal(v.filingPriorQuoteWithinCent,1);
 assert.equal(t.filingPriorQuote.date,'2026-10-30');assert.equal(t.filingPriorQuote.reportDate,'2026-10-31');
 assert.equal(t.filingQuote,null);assert.equal(v.priceCount,0);assert.equal(v.breadth,null);assert.equal(v.priceDate,null);assert.equal(v.acceptedAt,null);
 assert.equal(referenceSecPrices(f,p,'1d',{now,priceAtFilingDate:true}).filingPriorQuoteCount,0);
 assert.equal(referenceSecPrices({...f,version:'other'},p,'1d',{now}).filingPriorQuoteCount,0);
 assert.equal(referenceSecPrices(f,{...p,generatedOn:'2026-12-29'},'1d',{now}).filingPriorQuoteCount,0);
 p.series.set('AAPL',[{date:'2026-10-29',close:1}]);assert.equal(referenceSecPrices(f,p,'1d',{now}).filingPriorQuoteCount,0);
});

test('B128 selected filing reference supplements exact dates only, no baseline shift or standalone historical anchor',async()=>{
 const {projectExistingPortfolioPrices,PORTFOLIO_PRICE_URL}=await import('../src/market/load-published-portfolio-history.mjs');
 const row=(ticker,date,close,split_factor=1)=>({ticker,date,close,as_traded_close:close*split_factor,split_factor});
 const observations=[row('PLTR','2026-09-29',50),row('PLTR','2026-09-30',51),row('PLTR','2026-12-24',60)];
 const pp=(rows=observations)=>projectExistingPortfolioPrices(rows,{today:now});
 const p=prices({generatedOn:'2026-12-26'});p.series=new Map([['AAPL',[{date:'2026-09-29',close:100},{date:'2026-09-30',close:110}]]]);
 const call=(view,trends=p,portfolioPrices=pp())=>referenceSecPrices(view,trends,'1d',{now,portfolioPrices,priceAtFilingDate:true});
 for(const id of ['SPY','QQQ']){
  const view=secFilingView(id,{now}),v=call(view),pltr=v.tiles.find(t=>t.ticker==='PLTR');
  assert.equal(v.priceCount,2);assert.equal(v.priceDate,'2026-09-30');assert.equal(v.baseline,'2026-09-29');
  assert.equal(pltr.priceClose,51);assert.equal(pltr.baselineClose,50);assert.equal(pltr.priceSourceUrl,PORTFOLIO_PRICE_URL);assert.equal(pltr.priceGeneratedOn,null);
  assert.equal(v.breadth,null);assert.equal(v.pointInTimeEligible,false);
  assert.equal(call(view,{...p,series:new Map()}).priceCount,0);
  assert.equal(call(view,{...p,series:new Map([['AAPL',[{date:'2026-09-30',close:110},{date:'2026-12-24',close:120}]]])}).priceCount,0);
  assert.equal(call(view,p,pp(observations.map(r=>r.date==='2026-09-29'?row('PLTR','2026-09-28',50):r))).priceCount,1);
  assert.equal(call(view,p,pp(observations.map(r=>r.date==='2026-09-29'?row('PLTR',r.date,50,2):r))).priceCount,1);
  assert.equal(call(view,p,pp(observations.filter(r=>r.date!=='2026-09-30'))).priceCount,1);
  assert.equal(call(view,p,{...pp(),stale:new Set(['PLTR'])}).priceCount,1);
  assert.equal(call(view,p,pp([...observations,row('PLTR','2026-12-29',999)])).priceCount,1);
  assert.equal(call({...view,acceptedAt:null}).priceCount,0);
  assert.equal(call(view,{...p,generatedOn:null}).priceCount,0);
  const conflict={...p,series:new Map([...p.series,['PLTR',[{date:'2026-09-30',close:52},{date:'2026-12-24',close:60}]]])};
  assert.equal(call(view,conflict).tiles.find(t=>t.ticker==='PLTR').change,null);
 }
});
test('B128 SPY additional valuation quote has separate unknown-generation provenance and cannot cover bad primary data',async()=>{
 const {projectExistingPortfolioPrices,PORTFOLIO_PRICE_URL}=await import('../src/market/load-published-portfolio-history.mjs');
 const s=spyAnnualView({now}),pltr=s.tiles.find(t=>t.line===492),q=pltr.value/pltr.shares;
 const rows=[{ticker:'PLTR',date:'2026-09-30',close:q,as_traded_close:q,split_factor:1},{ticker:'PLTR',date:'2026-12-24',close:60,as_traded_close:60,split_factor:1}];
 const p=prices({generatedOn:'2026-12-26'}),call=(view=s,trends=p,portfolioPrices=projectExistingPortfolioPrices(rows,{today:now}))=>referenceSecPrices(view,trends,'1d',{now,portfolioPrices});
 const v=call(),quote=v.tiles.find(t=>t.ticker==='PLTR').filingQuote;
 assert.equal(v.filingQuoteCount,1);assert.equal(v.filingQuoteWithinCent,1);
 assert.equal(quote.sourceUrl,PORTFOLIO_PRICE_URL);assert.equal(quote.generatedOn,null);assert.equal(quote.date,'2026-09-30');
 assert.equal(call({...s,acceptedAt:null}).filingQuoteCount,0);
 assert.equal(call(s,{...p,series:new Map([...p.series,['PLTR',[]]])}).filingQuoteCount,0);
 assert.equal(call(s,p,projectExistingPortfolioPrices(rows.map((r,i)=>i?r:{...r,as_traded_close:2*q,split_factor:2}),{today:now})).filingQuoteCount,0);
 assert.equal(call(s,p,projectExistingPortfolioPrices(rows.map((r,i)=>i?r:{...r,date:'2026-09-29'}),{today:now})).filingQuoteCount,0);
 assert.equal(call({...s,tiles:s.tiles.map(t=>t.line===492?{...t,shares:t.shares+1}:t)}).filingQuoteCount,0);
});

test('B129–B130 exact NPORT share balances are 39 original positions; unknown and modified rows never receive inferred valuations',async()=>{
 const {NPORT_SHARE_FACTS}=await import('../src/market/phase15-sec-nport-shares.mjs');
 assert.equal(NPORT_SHARE_FACTS.length,39);
 for(const [id,date,count] of [['DIA','2026-07-31',11],['QQQ','2026-09-30',12],['QQQ','2026-06-30',12],['SOXX','2026-06-30',2],['SOXX','2026-09-30',2]]){
  const f=secNportView(id,{now,date}),v=referenceSecPrices(f,null,'1d',{now});
  assert.equal(v.filingValuationCount,count);assert.equal(v.filingQuoteCount,0);assert.equal(v.priceCount,0);
  const valued=v.tiles.filter(t=>Number.isFinite(t.filingValuationPerShare));
  assert.ok(valued.every(t=>t.shares>0&&t.filingValuationPerShare===t.value/t.shares));
  assert.ok(v.tiles.filter(t=>!Number.isFinite(t.filingValuationPerShare)).every(t=>t.shares===null));
  const first=valued[0],altered={...f,tiles:f.tiles.map(t=>t.line===first.line?{...t,value:t.value+1,shares:999}:t)};
  assert.equal(referenceSecPrices(altered,null,'1d',{now}).filingValuationCount,count-1);
  assert.equal(referenceSecPrices({...f,acceptedAt:null},null,'1d',{now}).filingValuationCount,0);
  assert.equal(referenceSecPrices({...f,sourceUrl:'https://example.invalid'},null,'1d',{now}).filingValuationCount,0);
 }
});
test('B129 NPORT valuation comparison exact filing date, not movement, with separately sourced QQQ PLTR',async()=>{
 const {projectExistingPortfolioPrices,PORTFOLIO_PRICE_URL}=await import('../src/market/load-published-portfolio-history.mjs');
 const f=secNportView('QQQ',{now}),q=referenceSecPrices(f,null,'1d',{now}),a=q.tiles.find(t=>t.ticker==='AAPL'),p=q.tiles.find(t=>t.ticker==='PLTR');
 const price=prices({generatedOn:'2026-12-26',series:new Map([['AAPL',[{date:'2026-09-29',close:100},{date:'2026-09-30',close:a.filingValuationPerShare}]]])});
 const pp=projectExistingPortfolioPrices([{ticker:'PLTR',date:'2026-09-30',close:p.filingValuationPerShare,as_traded_close:p.filingValuationPerShare,split_factor:1},{ticker:'PLTR',date:'2026-12-24',close:100,as_traded_close:100,split_factor:1}],{today:now});
 for(const priceAtFilingDate of [false,true]){
  const v=referenceSecPrices(f,price,'1d',{now,portfolioPrices:pp,priceAtFilingDate});
  assert.equal(v.filingValuationCount,12);assert.equal(v.filingQuoteCount,2);assert.equal(v.filingQuoteWithinCent,2);
  assert.equal(v.tiles.find(t=>t.ticker==='PLTR').filingQuote.sourceUrl,PORTFOLIO_PRICE_URL);assert.equal(v.tiles.find(t=>t.ticker==='PLTR').filingQuote.generatedOn,null);
  assert.equal(v.breadth,null);assert.equal(v.pointInTimeEligible,false);
  assert.equal(v.priceCount,priceAtFilingDate?1:0); // PLTR has no paired baseline; valuation alone never increments priceCount.
 }
 assert.equal(referenceSecPrices(f,{...price,generatedOn:'2026-12-29'},'1d',{now,portfolioPrices:pp}).filingQuoteCount,0);
 assert.equal(referenceSecPrices({...f,version:'wrong'},price,'1d',{now,portfolioPrices:pp}).filingQuoteCount,0);
 price.series.set('AAPL',[{date:'2026-09-29',close:100}]);
 assert.equal(referenceSecPrices(f,price,'1d',{now,portfolioPrices:pp}).filingQuoteCount,1);
});

test('B130 historical QQQ uses exact report date and separate PLTR portfolio source, and audit enumerates previous filings',async()=>{
 const {projectExistingPortfolioPrices}=await import('../src/market/load-published-portfolio-history.mjs');
 const {auditExistingEtfPrices}=await import('../scripts/audit-phase15-etf-existing-prices.mjs');
 const f=secFilingView('QQQ',{now}),older=f.previousFilings[0],q=referenceSecPrices(older,null,'1d',{now});
 const a=q.tiles.find(t=>t.ticker==='AAPL'),b=q.tiles.find(t=>t.ticker==='PLTR');
 const p={source:'Yahoo Finance',generatedOn:'2026-12-26',stale:new Set(),series:new Map([['AAPL',[{date:'2026-06-29',close:100},{date:'2026-06-30',close:a.filingValuationPerShare}]]])};
 const portfolioRows=[['2026-06-29',100],['2026-06-30',b.filingValuationPerShare],['2026-12-24',105]].map(([date,close])=>({ticker:'PLTR',date,close,as_traded_close:close,split_factor:1}));
 const portfolioPrices=projectExistingPortfolioPrices(portfolioRows,{today:now});
 const r=referenceSecPrices(older,p,'1d',{now,portfolioPrices,priceAtFilingDate:true});
 assert.equal(r.mappedCount,12);assert.equal(r.priceCount,2);assert.equal(r.filingValuationCount,12);
 assert.equal(r.filingQuoteCount,2);assert.equal(r.filingQuoteWithinCent,2);
 assert.equal(r.priceDate,'2026-06-30');assert.equal(r.baseline,'2026-06-29');
 assert.equal(r.priceSources.length,2);assert.equal(r.breadth,null);assert.equal(r.pointInTimeEligible,false);
 assert.equal(r.priceDirections.missing,100);
 assert.equal(referenceSecPrices(f,p,'1d',{now,portfolioPrices,priceAtFilingDate:true}).priceCount,0);
 assert.equal(referenceSecPrices({...older,acceptedAt:null},p,'1d',{now,portfolioPrices,priceAtFilingDate:true}).priceCount,0);
 const observations=p.series.get('AAPL').map(x=>({ticker:'AAPL',source_symbol:'AAPL',trading_date:x.date,close_price:x.close,currency:'USD',price_basis:'unadjusted_close'}));
 const audit=auditExistingEtfPrices({mode:'MARKET_TRENDS_REVIEW_ONLY',source:'Yahoo Finance',generated_on:'2026-12-26',database_writes:0,writes_performed:0,observations,row_count:observations.length},'2026-12-28');
 assert.equal(audit.groups.QQQ.filingDatePeriods['1d'].priceCount,0);
 assert.equal(audit.groups.QQQ.previousFilings[0].periods['1d'].priceCount,1);
 assert.equal(audit.groups.QQQ.previousFilings[0].periods['1d'].filingQuoteWithinCent,1);
 assert.equal(audit.acceptance,false);
});

test('existing company Yahoo history supplies long comparison only when exact overlap and endpoint agree',async()=>{
 const {projectPublishedWatchYahoo,WATCH_YAHOO_REVIEW_URL}=await import('../src/market/phase15-watchlist-published-yahoo.mjs');
 const today=new Date('2027-01-02T00:00:00Z'),f=secFilingView('SPY',{now:today});
 const recent=[{date:'2025-12-31',close:90},{date:'2026-12-31',close:120}];
 const primary={source:'Yahoo Finance',series:new Map([['GOOGL',recent]]),stale:new Set(),generatedOn:'2027-01-01'};
 const rows=['MSFT','GOOGL','AMZN','META','TSLA'].flatMap(t=>(t==='GOOGL'?[{date:'2023-12-29',close:60},...recent]:[recent[1]]).map(r=>({ticker:t,trading_date:r.date,close_price:r.close,currency:'USD',price_basis:'unadjusted_close'})));
 const w=projectPublishedWatchYahoo({mode:'REVIEW_ONLY',source:'Yahoo Finance',database_insert_authorized:false,writes_performed:0,published_at:'2027-01-01T00:00:00Z',row_count:rows.length,observations:rows},{today});
 const view=(period,watchPrices=w,trends=primary)=>referenceSecPrices(f,trends,period,{now:today,watchPrices});
 const long=view('3y'),g=long.tiles.find(x=>x.ticker==='GOOGL');
 assert.equal(g.priceSourceUrl,WATCH_YAHOO_REVIEW_URL);assert.equal(g.baselineClose,60);assert.equal(g.priceClose,120);assert.equal(g.change,100);assert.equal(long.baseline,'2023-12-29');
 assert.notEqual(view('1y').tiles.find(x=>x.ticker==='GOOGL').priceSourceUrl,WATCH_YAHOO_REVIEW_URL);
 assert.equal(view('3y',{...w,source:'other'}).priceCount,0);
 assert.equal(view('3y',{...w,stale:new Set(['GOOGL'])}).priceCount,0);
 const conflicting={...primary,series:new Map([['GOOGL',[{...recent[0],close:91},recent[1]]]])};
 assert.equal(view('3y',w,conflicting).priceCount,0);
});

test('exact long-date cross-fund reuse and listing exclusions; wrong edition, date or security cannot unlock comparisons',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const today=new Date('2027-01-02T00:00:00Z');
 const view=(id,period,baseline)=>referenceSecPrices(secFilingView(id,{now:today}),null,period,{now:today,storedComparison:{date:'2026-12-31',baseline}});
 const june=view('SOXX','6m','2026-06-30'),r=supplementFilingPrices(june);
 assert.equal(r.priceCount,28); // two mapped primary-only listings absent in this fixture
 const asml=r.tiles.find(t=>t.ticker==='ASML');assert.equal(asml.baselineClose,1989.44);assert.equal(asml.priceClose,1354.29);assert.match(asml.baselinePriceSourceUrl,/yahoo/);
 assert.equal(r.tiles.find(t=>t.ticker==='SKHY').change,null);assert.match(r.tiles.find(t=>t.ticker==='SKHY').priceUnavailableReason,/2026-07-10/);
 const bad={...june,tiles:june.tiles.map(t=>t.securityId==='ISIN:USN070592100'?{...t,value:t.value+1}:t)};
 assert.equal(supplementFilingPrices(bad).tiles.find(t=>t.securityId==='ISIN:USN070592100').change,null);
 assert.equal(supplementFilingPrices({...june,baseline:'2026-06-29'}).priceCount,0);
 const dia=supplementFilingPrices(view('DIA','6m','2026-06-30'));assert.equal(dia.tiles.find(x=>x.ticker==='GS').baselineClose,1011.37);
 const spy=supplementFilingPrices(view('SPY','1y','2025-12-31'));assert.equal(spy.tiles.find(x=>x.ticker==='MU').baselineClose,285.41);
 const qqq=supplementFilingPrices(view('QQQ','1y','2025-12-31'));assert.match(qqq.tiles.find(x=>x.ticker==='SPCX').priceUnavailableReason,/2026-06-12/);
 assert.equal(qqq.tiles.find(x=>x.ticker==='MU').baselineClose,285.41);
});

test('long-date endpoint supplement reuses Yahoo close, never overrides a recorded start or a different reporting row',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const today=new Date('2027-01-02T00:00:00Z');
 const view=id=>referenceSecPrices(secFilingView(id,{now:today}),null,'3y',{now:today,storedComparison:{date:'2026-12-31',baseline:'2023-12-29'}});
 const trends=prices({generatedOn:'2027-01-01',series:new Map([['NVDA',[{date:'2026-12-31',close:134.85}]]])});
 const original=view('SPY'),r=supplementFilingPrices(original,trends),nvda=r.tiles.find(t=>t.ticker==='NVDA');
 assert.equal(nvda.baselineClose,49.52);assert.equal(nvda.priceClose,134.85);assert.match(nvda.baselinePriceSourceUrl,/finance.yahoo.com/);
 assert.ok(Math.abs(nvda.change-(134.85/49.52-1)*100)<1e-8);
 assert.equal(trends.series.get('NVDA').length,1);
 const changed={...original,tiles:original.tiles.map(t=>t.ticker==='NVDA'?{...t,shares:t.shares+1}:t)};
 assert.equal(supplementFilingPrices(changed,trends).tiles.find(t=>t.ticker==='NVDA').change,null);
 const withStart=prices({generatedOn:'2027-01-01',series:new Map([['NVDA',[{date:'2023-12-29',close:50},{date:'2026-12-31',close:134.85}]]])});
 const existing=supplementFilingPrices(original,withStart).tiles.find(t=>t.ticker==='NVDA');
 assert.equal(existing.baselineClose,50);assert.equal(existing.baselinePriceSourceUrl,null);
 assert.equal(supplementFilingPrices(original,{...trends,source:'other'}).tiles.find(t=>t.ticker==='NVDA').change,null);
 const q=supplementFilingPrices(view('QQQ'),trends);assert.equal(q.tiles.find(t=>t.ticker==='NVDA').baselineClose,49.52);
 const soxx=supplementFilingPrices(view('SOXX'));
 for(const [ticker,date] of [['ALAB','2024-03-20'],['SNDK','2025-02-24'],['CBRS','2026-05-14']]){
  const t=(ticker==='SNDK'?q:soxx).tiles.find(t=>t.ticker===ticker);assert.ok(t);assert.equal(t.change,null);assert.ok(t.priceUnavailableReason.startsWith(date));
 }
 assert.equal(soxx.tiles.find(t=>t.ticker==='MU').baselineClose,85.34);
});

test('additional 6m and annual exact-date quotes preserve identities, split basis and known input closes',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const today=new Date('2027-01-02T00:00:00Z');
 const view=(id,period,baseline)=>referenceSecPrices(secFilingView(id,{now:today}),null,period,{now:today,storedComparison:{date:'2026-12-31',baseline}});
 const spy=supplementFilingPrices(view('SPY','6m','2026-06-30'));
 for(const [ticker,start,end] of [['BRK.B',500.39,587.01],['PM',180.91,183.75],['ABBV',251.64,290.78]]){
  const t=spy.tiles.find(x=>x.ticker===ticker);assert.equal(t.baselineClose,start);assert.equal(t.priceClose,end);assert.ok(Math.abs(t.change-(end/start-1)*100)<1e-8);assert.ok(t.baselinePriceSourceUrl);assert.equal(t.priceCheckedOn,'2027-01-02');
 }
 const q=supplementFilingPrices(view('QQQ','1y','2025-12-31'));
 const bk=q.tiles.find(x=>x.ticker==='BKNG');assert.equal(bk.baselineClose,214.21);assert.equal(bk.priceClose,145.33);assert.match(bk.priceCrossCheck.note,/25:1/);
 const cr=q.tiles.find(x=>x.ticker==='CRWD');assert.equal(cr.baselineClose,117.19);assert.match(cr.priceCrossCheck.note,/4:1/);
 const asml=q.tiles.find(x=>x.ticker==='ASML');assert.equal(asml.baselineClose,1069.86);assert.equal(asml.priceClose,1354.29);
 const nx=q.tiles.find(x=>x.ticker==='NXPI');assert.equal(nx.baselineClose,217.06);
 const bad=view('QQQ','1y','2025-12-31');bad.tiles=bad.tiles.map(t=>t.securityId===bk.securityId?{...t,weight:t.weight+1}:t);
 assert.equal(supplementFilingPrices(bad).tiles.find(x=>x.securityId===bk.securityId).change,null);
});
test('split-only year-end close may supplement primary endpoint only when source identity and current close agree',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const today=new Date('2027-01-02T00:00:00Z');
 const f=referenceSecPrices(secFilingView('SPY',{now:today}),null,'3y',{now:today,storedComparison:{date:'2026-12-31',baseline:'2023-12-29'}});
 const p=prices({generatedOn:'2027-01-01',series:new Map([['JNJ',[{date:'2026-12-31',close:257.09}]],['COST',[{date:'2026-12-31',close:1051.37}]],['CVX',[{date:'2026-12-31',close:215.87}]]])});
 for(const [ticker,start,end] of [['JNJ',156.74,257.09],['COST',660.08,1051.37],['CVX',149.16,215.87]]){
  const t=supplementFilingPrices(f,p).tiles.find(x=>x.ticker===ticker);assert.equal(t.baselineClose,start);assert.equal(t.priceClose,end);assert.ok(Math.abs(t.change-(end/start-1)*100)<1e-8);
 }
 p.series.set('JNJ',[{date:'2026-12-31',close:257.10}]);
 assert.equal(supplementFilingPrices(f,p).tiles.find(x=>x.ticker==='JNJ').change,null);
 p.series.set('JNJ',[{date:'2023-12-29',close:156},{date:'2026-12-31',close:257.09}]);
 assert.equal(supplementFilingPrices(f,p).tiles.find(x=>x.ticker==='JNJ').baselineClose,156);
});
test('expanded long-period snapshots preserve split basis and exclude incompatible corporate actions',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const today=new Date('2027-01-02T00:00:00Z');
 const view=(id,period,baseline)=>supplementFilingPrices(referenceSecPrices(secFilingView(id,{now:today}),null,period,{now:today,storedComparison:{date:'2026-12-31',baseline}}));
 const long=view('DIA','3y','2023-12-29'),v=long.tiles.find(t=>t.ticker==='V');
 assert.equal(v.baselineClose,260.35);assert.equal(v.priceClose,434.24);assert.match(v.baselinePriceSourceUrl,/macrotrends/);
 for(const ticker of ['MMM','HON']){
  const t=long.tiles.find(t=>t.ticker===ticker);assert.equal(t.change,null);assert.match(t.priceUnavailableReason,/분할/);
 }
 const one=view('DIA','1y','2025-12-31');assert.equal(one.tiles.find(t=>t.ticker==='MMM').baselineClose,160.10);
 const soxx=view('SOXX','3y','2023-12-29'),klac=soxx.tiles.find(t=>t.ticker==='KLAC');
 assert.equal(klac.baselineClose,58.13);assert.equal(klac.priceClose,134.24);assert.match(klac.priceCrossCheck.note,/10:1/);
 const q=view('QQQ','3y','2023-12-29');assert.equal(q.tiles.find(t=>t.ticker==='NBIS').change,null);assert.match(q.tiles.find(t=>t.ticker==='NBIS').priceUnavailableReason,/거래중단/);
 const spy=view('SPY','3y','2023-12-29');assert.match(spy.tiles.find(t=>t.ticker==='XOM').priceUnavailableReason,/지주회사 전환/);
});

test('second long-period gap pass verifies exact price pairs and preserves unknown corporate-action boundaries',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const today=new Date('2027-01-02T00:00:00Z');
 const view=(id,period,baseline,series=null)=>supplementFilingPrices(referenceSecPrices(secFilingView(id,{now:today}),null,period,{now:today,storedComparison:{date:'2026-12-31',baseline}}),series);
 const spy=view('SPY','6m','2026-06-30');
 for(const [ticker,start,end] of [['GD',354.24,380.81],['FDX',313.13,308.42],['BDX',151.33,undefined]]){
  const t=spy.tiles.find(x=>x.ticker===ticker);assert.equal(t.baselineClose,start);if(end!==undefined)assert.equal(t.priceClose,end);assert.match(t.baselinePriceSourceUrl,/finance\.yahoo\.com/);assert.equal(t.priceCheckedOn,'2027-01-02');
 }
 const one=view('SPY','1y','2025-12-31'),three=view('SPY','3y','2023-12-29');
 for(const ticker of ['FDX','BDX']){const t=one.tiles.find(x=>x.ticker===ticker);assert.equal(t.change,null);assert.match(t.priceUnavailableReason,/분사/);}
 assert.match(three.tiles.find(x=>x.ticker==='CMI').priceUnavailableReason,/Atmus/);
 const mrsh=three.tiles.find(x=>x.ticker==='MRSH');assert.equal(mrsh.baselineClose,189.47);assert.match(mrsh.priceCrossCheck.note,/MMC/);
 const cvna=three.tiles.find(x=>x.ticker==='CVNA');assert.equal(cvna.baselineClose,10.588);assert.match(cvna.priceCrossCheck.note,/5:1/);
 const soxx=view('SOXX','3y','2023-12-29');
 for(const [ticker,start,end] of [['ENTG',119.82,139.45],['NVMI',137.39,278.42]]){const t=soxx.tiles.find(x=>x.ticker===ticker);assert.equal(t.baselineClose,start);assert.equal(t.priceClose,end);assert.equal(t.change,(end/start-1)*100);}
 const p=prices({generatedOn:'2027-01-01',series:new Map([['NEE',[{date:'2026-12-31',close:82.25}]]])});
 const nee=view('SPY','3y','2023-12-29',p).tiles.find(x=>x.ticker==='NEE');assert.equal(nee.baselineClose,60.74);
 p.series.set('NEE',[{date:'2026-12-31',close:82.26}]);assert.equal(view('SPY','3y','2023-12-29',p).tiles.find(x=>x.ticker==='NEE').change,null);
});

test('ARM exact ADS period-end SEC report resolves the cent conflict; late listing exclusions remain',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2027-01-02T00:00:00Z');
 const view=(id,period,baseline)=>supplementFilingPrices(referenceSecPrices(secFilingView(id,{now}),null,period,{now,storedComparison:{date:'2026-12-31',baseline}}));
 for(const id of ['SOXX','QQQ']){
  const t=view(id,'3y','2023-12-29').tiles.find(t=>t.ticker==='ARM');
  assert.equal(t.baselineClose,75.15);assert.equal(t.priceClose,171.56);assert.match(t.baselinePriceSourceUrl,/sec\.gov/);assert.match(t.priceCrossCheck.note,/75\.14/);
 }
 const soxx=view('SOXX','3y','2023-12-29');
 for(const ticker of ['SKHY','ALAB','CBRS'])assert.equal(soxx.tiles.find(t=>t.ticker===ticker).change,null);
 const q=view('QQQ','1y','2025-12-31');
 for(const [ticker,start,end] of [['WDAY',214.78,167.44],['CRWV',71.61,51.57],['TRI',131.89,101.15]]){const t=q.tiles.find(x=>x.ticker===ticker);assert.equal(t.baselineClose,start);assert.equal(t.priceClose,end);}
 const three=view('QQQ','3y','2023-12-29');
 for(const [ticker,start,end] of [['SNPS',514.91,405.27],['TMUS',160.33,168.82]]){const t=three.tiles.find(x=>x.ticker===ticker);assert.equal(t.baselineClose,start);assert.equal(t.priceClose,end);}
 assert.equal(view('SPY','3y','2023-12-29').tiles.find(t=>t.ticker==='IBKR').baselineClose,20.725);
});

test('verified XOM one-to-one holding-company transition permits exact primary close reuse only',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const today=new Date('2027-01-02T00:00:00Z');
 const rows=[{date:'2025-12-31',close:120.34},{date:'2026-06-30',close:136.72},{date:'2026-07-01',close:136.28},{date:'2026-12-31',close:163.73}];
 const p=prices({generatedOn:'2027-01-01',series:new Map([['XOM',rows]])});
 const d=secFilingView('SPY',{now:today});
 const view=(period,baseline,source=p,filing=d)=>supplementFilingPrices(referenceSecPrices(filing,null,period,{now:today,storedComparison:{date:'2026-12-31',baseline}}),source);
 for(const [period,date,start] of [['6m','2026-06-30',136.72],['1y','2025-12-31',120.34],['3y','2023-12-29',99.98]]){
  const t=view(period,date).tiles.find(t=>t.ticker==='XOM');
  assert.equal(t.baselineClose,start);assert.equal(t.priceClose,163.73);assert.equal(t.change,(163.73/start-1)*100);assert.match(t.priceCrossCheck.note,/1:1/);
 }
 for(const patch of [{source:'other'},{generatedOn:'2026-12-30'},{stale:new Set(['XOM'])},{stale:undefined},{series:new Map([['XOM',[...rows.slice(0,-1),{date:'2026-12-31',close:163.74}]]])}]){
  assert.equal(view('3y','2023-12-29',{...p,...patch}).tiles.find(t=>t.ticker==='XOM').change,null);
 }
 const xomLine=view('6m','2026-06-30').tiles.find(t=>t.ticker==='XOM').line;
 assert.equal(view('6m','2026-06-30',p,{...d,version:'other'}).tiles.find(t=>t.line===xomLine).change,null);
 const flex=view('1m','2026-11-30',null).tiles.find(t=>t.ticker==='FLEX');
 assert.equal(flex.baselineClose,75.27);assert.equal(flex.priceClose,85.97);
});

test('third long-period gap pass retains existing close and exact corporate-action exclusions',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const today=new Date('2027-01-02T00:00:00Z');
 const view=(period,baseline)=>supplementFilingPrices(referenceSecPrices(secFilingView('SPY',{now:today}),null,period,{now:today,storedComparison:{date:'2026-12-31',baseline}}));
 const six=view('6m','2026-06-30');
 for(const [ticker,start] of [['APD',293.18],['A',132.83],['F',13.90],['P',78.79]]){
  const t=six.tiles.find(t=>t.ticker===ticker);assert.equal(t.baselineClose,start);assert.ok(Number.isFinite(t.change));assert.ok(t.baselinePriceSourceUrl.startsWith('https://'));
 }
 const one=view('1y','2025-12-31'),three=view('3y','2023-12-29');
 for(const [v,ticker,reason] of [[one,'CMCSA',/Versant/],[three,'WDC',/Sandisk/],[three,'ILMN',/GRAIL/],[six,'VMRK',/합병/]]){
  const t=v.tiles.find(t=>t.ticker===ticker);assert.equal(t.change,null);assert.match(t.priceUnavailableReason,reason);
 }
});

test('additional SPY exact close references preserve listing boundaries and corporate-action evidence',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2027-01-02T00:00:00Z');
 const view=(period,baseline)=>supplementFilingPrices(referenceSecPrices(secFilingView('SPY',{now}),null,period,{now,storedComparison:{date:'2026-12-31',baseline}}));
 for(const [period,baseline,expected] of [
  ['6m','2026-06-30',[['NTRS',173.84],['FLEX',162.07]]],
  ['1y','2025-12-31',[['NTRS',136.59],['SW',38.67],['RDDT',229.87]]],
  ['3y','2023-12-29',[['NTRS',84.38],['FLEX',30.46],['FERG',193.07],['CPAY',282.61],['EXE',76.94],['FISV',132.84],['SMCI',28.426],['WSM',100.89]]]
 ]){
  const v=view(period,baseline);
  for(const [ticker,start] of expected){const t=v.tiles.find(t=>t.ticker===ticker);assert.equal(t.baselineClose,start,ticker);assert.equal(t.change,(t.priceClose/start-1)*100);assert.ok(t.baselinePriceSourceUrl.startsWith('https://'));}
 }
 const three=view('3y','2023-12-29');
 for(const ticker of ['SW','RDDT','Q']){const t=three.tiles.find(t=>t.ticker===ticker);assert.equal(t.change,null,ticker);assert.match(t.priceUnavailableReason,/첫 거래/);}
 for(const [ticker,note] of [['FLEX',/권리락/],['FERG',/1:1/],['CPAY',/FLT/],['EXE',/CHK/],['FISV',/FI →/],['SMCI',/10:1/],['WSM',/2:1/]])assert.match(three.tiles.find(t=>t.ticker===ticker).priceCrossCheck.note,note);
});

test('SPY final long endpoint gap pass keeps exact prices, same-share identity and distribution boundaries',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2027-01-02T00:00:00Z');
 const view=(period,baseline)=>supplementFilingPrices(referenceSecPrices(secFilingView('SPY',{now}),null,period,{now,storedComparison:{date:'2026-12-31',baseline}}));
 const six=view('6m','2026-06-30'),one=view('1y','2025-12-31'),three=view('3y','2023-12-29'),month=view('1m','2026-11-30'),week=view('1w','2026-12-24');
 for(const [v,ticker,start,end] of [[six,'ACGL',97.06,103.16],[six,'FDXF',151,119.76],[six,'SOLV',77.15,88.35],[one,'FTV',55.21,63.3],[one,'ECHO',108.7,98.9],[three,'ECHO',16.57,98.9],[three,'TPL',174.7167,275.18],[three,'COO',94.61,58.12]]){
  const t=v.tiles.find(t=>t.ticker===ticker);
  assert.equal(t.baselineClose,start,ticker);assert.equal(t.priceClose,end,ticker);assert.equal(t.change,(end/start-1)*100);assert.ok(t.baselinePriceSourceUrl.startsWith('https://'));
 }
 for(const [v,ticker,reason] of [[month,'IP',/DS Smith/],[six,'SKYD',/WBD/],[one,'APTV',/Versigent/],[one,'FDXF',/첫 거래/],[three,'SOLV',/첫 거래/],[three,'DD',/Qnity/],[three,'FTV',/Ralliant/],[three,'J',/Amentum/],[three,'LEN',/Millrose/],[three,'DOC',/PEAK/]]){
  const t=v.tiles.find(t=>t.ticker===ticker);assert.equal(t.change,null,ticker);assert.match(t.priceUnavailableReason,reason);assert.ok(t.priceUnavailableSourceUrl.startsWith('https://'));
 }
 assert.ok(Number.isFinite(week.tiles.find(t=>t.ticker==='IP').change));
 assert.match(three.tiles.find(t=>t.ticker==='ECHO').priceCrossCheck.note,/동일 CUSIP/);
 assert.match(three.tiles.find(t=>t.ticker==='TPL').priceCrossCheck.note,/3:1/);
});

test('remaining SPY comparable start closes are exact-date, split-only and preserve all exclusion boundaries',async()=>{
 const {supplementFilingPrices}=await import('../src/market/phase15-heatmap-followup.mjs');
 const now=new Date('2027-01-02T00:00:00Z');
 const view=(id,period,baseline)=>supplementFilingPrices(referenceSecPrices(secFilingView(id,{now}),null,period,{now,storedComparison:{date:'2026-12-31',baseline}}));
 const six=view('SPY','6m','2026-06-30'),one=view('SPY','1y','2025-12-31'),three=view('SPY','3y','2023-12-29');
 for(const [v,ticker,start,end] of [[six,'PCG',16.82,14.49],[six,'PKG',238.28,225.01],[six,'BF.B',26.65,26.98],[six,'FICO',1194.78,599.32],[one,'Q',81.65,105.47],[one,'AMCR',41.70,40.10],[one,'DD',120.60,150.28],[one,'LEN',102.80,60.54],[one,'SOLV',79.24,88.35],[one,'PNW',88.70,98.25],[three,'AMCR',48.20,40.10],[three,'PNW',71.84,98.25],[three,'PPG',149.55,113.74],[three,'SBAC',253.69,183.42]]){
  const t=v.tiles.find(t=>t.ticker===ticker);
  assert.equal(t.baselineClose,start,ticker);assert.equal(t.priceClose,end,ticker);assert.equal(t.change,(end/start-1)*100);assert.match(t.baselinePriceSourceUrl,/^https:\/\//);
 }
 assert.match(one.tiles.find(t=>t.ticker==='AMCR').priceCrossCheck.note,/1:5 역분할/);
 assert.match(one.tiles.find(t=>t.ticker==='DD').priceCrossCheck.note,/1:3 역분할/);
 for(const [v,ticker,reason] of [[six,'SPGI',/Mobility/],[six,'VMRK',/합병/],[one,'HON',/분할/],[one,'FDXF',/첫 거래/],[three,'DD',/Qnity/],[three,'Q',/첫 거래/],[three,'SOLV',/첫 거래/],[three,'GE',/Vernova/]]){
  const t=v.tiles.find(t=>t.ticker===ticker);assert.equal(t.change,null,ticker);assert.match(t.priceUnavailableReason,reason);
 }
});
