import test from 'node:test';
import assert from 'node:assert/strict';
import {secNportView} from '../src/market/phase15-sec-nport.mjs';
import {spyAnnualView} from '../src/market/phase15-sec-annual.mjs';
import {referenceSecPrices,SEC_SECURITY_PRICE_LINKS,SPY_ANNUAL_TICKER_LINKS} from '../src/market/phase15-sec-price-reference.mjs';
const now=new Date('2026-12-28T09:00:00Z');
const prices=(extra={})=>({source:'Yahoo Finance',series:new Map([['AAPL',[{date:'2026-12-23',close:100},{date:'2026-12-24',close:110}]],['NVDA',[{date:'2026-12-23',close:100},{date:'2026-12-24',close:90}]]]),stale:new Set(),...extra});
test('real newer SOXX public filing supersedes older only in the selected display; old snapshot stays preserved',()=>{
 const d=secNportView('SOXX',{now});
 assert.equal(d.date,'2026-09-30');assert.equal(d.version,'0002071691-26-029080');assert.equal(d.tiles.length,31);assert.equal(d.recordCount,34);
 assert.deepEqual(d.filingDates,['2026-06-30','2026-09-30']);assert.ok(d.total>100);
});
test('SEC identity crosswalk only maps exact CUSIP, existing price dates and same comparison baseline; no aggregate return',()=>{
 assert.equal(SEC_SECURITY_PRICE_LINKS.length,16);
 const d=secNportView('DIA',{now}),r=referenceSecPrices(d,prices(),'1d',{now});
 assert.equal(r.mappedCount,11);assert.equal(r.priceCount,2);
 assert.equal(r.priceDate,'2026-12-24');assert.equal(r.baseline,'2026-12-23');
 assert.ok(Math.abs(r.tiles.find(t=>t.ticker==='AAPL').change-10)<1e-8);
 assert.ok(Math.abs(r.tiles.find(t=>t.ticker==='NVDA').change+10)<1e-8);
 assert.equal(r.breadth,null);assert.equal(r.history.length,0);assert.equal(r.tiles.filter(t=>t.change===null).length,28);
 assert.equal(referenceSecPrices(spyAnnualView({now}),prices(),'1d',{now}).mappedCount,24);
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
 assert.equal(SPY_ANNUAL_TICKER_LINKS.length,24);assert.equal(r.mappedCount,24);assert.equal(r.priceCount,2);
 assert.equal(r.tiles.find(x=>x.line===79).ticker,'GOOGL');assert.equal(r.tiles.find(x=>x.line===80).ticker,null);
 assert.ok(r.tiles.every(t=>t.securityId===null));assert.equal(r.tiles.find(x=>x.line===432).shareClass,'class-a-common');
 for(const patch of [{version:'other'},{date:'2026-09-29'},{sourceUrl:'https://example.org'},{weightBasis:'other'}])
  assert.equal(referenceSecPrices({...d,...patch},prices(),'1d',{now}).mappedCount,0);
 const modified={...d,tiles:d.tiles.map(x=>x.line===99?{...x,shares:x.shares+1}:x)};
 assert.equal(referenceSecPrices(modified,prices(),'1d',{now}).mappedCount,23);
 assert.equal(referenceSecPrices(secNportView('QQQ',{now}),null,'1d',{now}).mappedCount,11);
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
