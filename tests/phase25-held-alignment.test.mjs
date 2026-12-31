import test from 'node:test';
import assert from 'node:assert/strict';
import {closingIntervals,heldAlignments,heldAlignment,policyAlignment,valuationDates} from '../src/phase25/held-alignment.mjs';
import {followThrough} from '../src/phase25/rate-events.mjs';

const dates=['2026-09-28','2026-09-29','2026-09-30','2026-10-01'];
const prices=dates.map((date,i)=>({date,close:100+i}));
const market=closingIntervals(new Map([['NDX',prices],['SPX',prices]]));
const item={estimated:false,rows:dates.map((date,i)=>({date,value:4001+i,source:'report'}))};

test('v62 excludes missing index sessions and private values',()=>{
 const result=heldAlignment('sofr',item,market);
 assert.equal(result.up.bothUp,3);
 assert.doesNotMatch(JSON.stringify(result),/4001/);
 const broken=closingIntervals(new Map([['NDX',prices],['SPX',prices.filter((_,i)=>i!==1)]]));
 assert.equal(heldAlignment('sofr',item,broken).count,1);
 assert.equal(heldAlignment('sofr',{...item,archiveCoverage:{complete:false}},market),null);
 assert.equal(heldAlignment('nasdaq100_forward_pe',item,market),null);
});

test('v62 requires a completed month and uses only adjusted inflation levels',()=>{
 const monthly={estimated:false,valueBasis:'monthly-index-level',
  seasonallyAdjustedRows:['2026-08-01','2026-09-01','2026-10-01'].map((date,i)=>({date,source:'SA',value:102-i}))};
 const months=new Map([['2026-08',dates[0]],['2026-09',dates[2]]]);
 const result=heldAlignment('ppi_core',monthly,{...market,months});
 assert.equal(result.down.bothUp,1);
 assert.equal(result.skipped,1);
 assert.equal(heldAlignment('ppi_core',monthly,market),null);
 monthly.seasonallyAdjustedRows[1].footnotes=[{code:'P'}];
 assert.equal(heldAlignment('ppi_core',monthly,{...market,months}),null);
});

test('v63 never borrows another release or a non-adjacent close',()=>{
 const sessions=dates.map(date=>({date,direction:1}));
 const follow=[{previous:dates[0],date:dates[1],direction:1},{previous:dates[3],date:'2026-10-02',direction:1}];
 assert.deepEqual(followThrough(sessions,follow).map(d=>d.follow.confirmed),[false,false,false,true]);
 assert.equal(followThrough(sessions,[...follow,follow[0]]),null);
 assert.equal(followThrough(sessions,[{...follow[1],direction:-1}])[3].follow.confirmed,false);
});

test('v64 rejects unverified windows and v65 counts missing or duplicate dates only',()=>{
 assert.deepEqual(policyAlignment({changes:[],windows:[{date:dates[2]}]},market),[]);
 const rows=[item.rows[0],item.rows[0],item.rows[2]];
 assert.deepEqual(valuationDates({rows},market,'report'),[{from:dates[0],through:dates[2],duplicates:1,missing:1,unique:1}]);
});

test('v68 computes paired return spreads and withholds thin medians',()=>{
 const t=heldAlignment('sofr',item,market);
 assert.deepEqual(t.relative.up,{ndx:0,spx:0,tie:3,median:0});
 const smaller=heldAlignment('sofr',{...item,rows:item.rows.slice(1)},market);
 assert.equal(smaller.relative.up.median,null);
 assert.equal(smaller.relative.up.tie,2);
});

import {jointDrawdown} from '../src/phase25/held-alignment.mjs';
test('v107 measures simultaneous decline from separate running peaks and rejects broken paths',()=>{
 const series=values=>values.map((close,i)=>({date:dates[i],close}));
 const paired=closingIntervals(new Map([['NDX',series([100,80,110,99])],['SPX',series([100,110,90,88])]]));
 assert.ok(Math.abs(jointDrawdown(paired,dates[0],dates[3])-10)<1e-8);
 assert.equal(jointDrawdown(paired,dates[0],dates[2]),0);
 paired.prices.delete(dates[2]);
 assert.equal(jointDrawdown(paired,dates[0],dates[3]),null);
});

test('ECOS November provisional flag survives a flattened 1.5 archive without affecting later releases',async()=>{
 const {BOK_MEMORY_PROVIDER:source,BOK_MEMORY_SOURCE:sourceUrl}=await import('../src/market/phase15-bok-memory-policy.mjs');
 const {pendingReason}=await import('../src/phase25/observation-status.mjs');
 const rows=['09','10','11'].map((m,i)=>({source,sourceUrl,date:'2026-'+m+'-01',value:110+i,sourcePublishedOn:'2026-12-22'}));
 const item={id:'dram_price',unit:'지수 (2020=100)',estimated:false,private:true,modelEligible:false,rows};
 const months=new Map(['09','10','11'].map((m,i)=>['2026-'+m,dates[i]]));
 const prices={...market,months,asOf:'2026-12-29'};
 assert.equal(pendingReason(rows[2]),'잠정값');
 assert.equal(pendingReason({...rows[2],sourcePublishedOn:'2027-01-20'}),null);
 const result=heldAlignment(item.id,item,prices);
 assert.equal(result.count,1);
 assert.equal(result.skipped,1);
 assert.match(result.edition,/보고값.*2026-12-22/);
 assert.equal(heldAlignment(item.id,item,{...prices,asOf:'2026-12-21'}),null);
});

test('quarterly Z.1 estimates require consecutive completed quarters in one edition',async()=>{
 const {Z1_MARGIN_SOURCE}=await import('../src/market/phase15-z1-margin-policy.mjs');
 const rows=['2026-03-31','2026-06-30','2026-09-30'].map((date,i)=>({
  date,value:100+i,source:'Federal Reserve Board',sourceUrl:Z1_MARGIN_SOURCE,sourcePublishedOn:'2026-12-10'
 }));
 const item={id:'margin_debt',private:true,modelEligible:false,unit:'USD 백만',estimated:true,rows};
 const months=new Map(['03','06','09'].map((m,i)=>['2026-'+m,dates[i]]));
 const prices={...market,months,asOf:'2026-12-29'};
 const read=()=>heldAlignment(item.id,item,prices);
 assert.equal(read().count,2);
 assert.match(read().edition,/추정값/);
 rows[0].sourcePublishedOn='2026-06-01';
 assert.equal(read().count,1);
 months.delete('2026-06');
 assert.equal(read(),null);
});

test('H.4.1 TGA and reserves require same-weekday balances with common closes',()=>{
 const prices=['2026-12-16','2026-12-18','2026-12-21','2026-12-23'].map((date,i)=>({date,close:100+i}));
 const market=closingIntervals(new Map([['NDX',prices],['SPX',prices]]));
 const rows=[prices[0],prices[3]].map(({date},i)=>({date,value:100+i,source:'Federal Reserve Board'}));
 const item={rows,estimated:false,unit:'USD 백만'};
 for(const id of ['bank_reserves','tga']){
  assert.equal(heldAlignment(id,item,market).count,1);
  assert.equal(heldAlignment(id,{...item,alternativeDefinition:true},market),null);
 }
});

test('Alternative.me uses UTC calendar neighbours only and never bridges weekends',()=>{
 const rows=['2026-09-25','2026-09-28','2026-09-29'].map((date,i)=>({date,source:'Alternative.me',value:42+i,sourceUrl:'https://api.alternative.me/fng/?limit=3'}));
 const prices=rows.map(({date},i)=>({date,close:100+i}));
 const market=closingIntervals(new Map([['SPX',prices],['NDX',prices]]));
 const item={id:'fear_greed',private:true,modelEligible:false,estimated:false,unit:'포인트',rows};
 const read=()=>heldAlignment(item.id,item,market);
 assert.equal(read().count,1);
 assert.equal(read().skipped,1);
 assert.match(read().edition,/UTC/);
 rows[2].value=101;
 assert.equal(read(),null);
});

test('CDX retrospective pairs exclude contract rolls, rounded reports and incomplete transaction metadata',async()=>{
 const {IRATES_CDX_SOURCE:sourceUrl,IRATES_CDX_PROVIDER:source}=await import('../src/market/phase15-irates-cdx-policy.mjs');
 for(const [id,quoteModel] of [['cdx_ig','field'],['cdx_hy','price']]){
  const rows=dates.slice(0,3).map((date,i)=>({date,source,sourceUrl,estimated:true,quoteModel,
   value:50+i,expiration:i?'2031-12-20':'2031-06-20',printCount:6}));
  rows.push({date:dates[3],sourceUrl:'https://irates.today/credit.html',value:53});
  const item={id,rows,private:true,modelEligible:false,curatedReport:true,unit:'bp'};
  const read=()=>heldAlignment(id,item,market);
  assert.equal(read().count,1);
  assert.equal(read().skipped,1);
  assert.equal(read().last,dates[2]);
  assert.equal(read().estimated,true);
  delete rows[1].printCount;
  assert.equal(read(),null);
 }
});

test('owner CDX comparison joins both accepted endpoints and maturities, independent of input order',async()=>{
 const {IRATES_CDX_SOURCE:sourceUrl,IRATES_CDX_PROVIDER:source}=await import('../src/market/phase15-irates-cdx-policy.mjs');
 const held=[{id:'cdx_hy'},{id:'cdx_ig'}];
 const items=new Map(held.map(({id})=>[id,{id,private:true,curatedReport:true,modelEligible:false,unit:'bp',
  rows:dates.map((date,i)=>({date,source,sourceUrl,estimated:true,quoteModel:id==='cdx_ig'?'field':'price',
   value:200+[0,1,0,id==='cdx_ig'?1:-1][i],expiration:'2031-12-20',printCount:6}))}]));
 const run=()=>heldAlignments(held,items,market).get('cdx_hy');
 assert.deepEqual(run().paired,{count:3,wider:1,narrower:1,other:1});
 const ig=items.get('cdx_ig');
 ig.rows[0].expiration='2031-06-20';
 assert.equal(heldAlignments(held,items,market).get('cdx_ig').exclusions.roll,1);
 assert.equal(run().paired.count,2);
 ig.rows[2].breakBefore=true;
 assert.equal(run().paired.count,1);
 for(const r of ig.rows)r.expiration='2031-06-20';
 assert.equal(run().paired,undefined);
 assert.equal(run().count,3);
 assert.doesNotMatch(JSON.stringify(run()),/2031|printCount|quoteModel/);
});

import {historyDirections} from '../src/phase25/owner-history-directions.mjs';
import {alternativeInput} from '../src/phase25/alternative-editions.mjs';
import {NDX_PE_PROVIDER as provider,NDX_PE_CANONICAL as api,NDX_PE_SERIES as series} from '../src/market/phase15-dollarliquidity-ndx-policy.mjs';

test('independent NDX estimates stay descriptive across archive and API forms',()=>{
 const id='nasdaq100_forward_pe';
 for(const identity of [{sourceUrl:api},{url:api+'?days=1096'},{seriesId:series},{source:provider}]){
  assert.ok(alternativeInput({id,rows:[identity]}));
  assert.ok(alternativeInput({id:'sp500_forward_pe',binding:identity}));
 }
 const rows=[26,27].map(day=>({source:provider,sourceUrl:api,date:'2026-12-'+day,value:day,estimated:true,breakBefore:false}));
 rows[1].sourceUrl+='?days=1096';
 const items=new Map([[id,{id,rows,private:true,modelEligible:false,unit:'배'}]]);
 const [record]=historyDirections(items);
 assert.ok(record.history.alternative);
 assert.deepEqual(record.history.publications,[null,null]);
 for(const patch of [{estimated:false},{sourceUrl:api+'?days=9999'},{value:0},{series:'SOX'},{unit:'%'},{state:'revision'},{releaseDate:'2026-12-29'}]){
  rows[1]={...rows[0],date:'2026-12-27',...patch};
  assert.deepEqual(historyDirections(items),[]);
 }
});

test('valuation calendar omits unresolved or later editions without filling the gap',()=>{
 const rows=dates.map(date=>({date,value:21,source:provider,sourceUrl:api,estimated:true}));
 rows[1].releaseDate='2026-10-02';
 rows[2].state='revision';
 assert.deepEqual(valuationDates({rows},market,provider).map(m=>[m.unique,m.missing]),[[1,2],[1,0]]);
});
