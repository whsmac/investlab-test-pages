import test from 'node:test';
import assert from 'node:assert/strict';
import {readForecast} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {verifyPublishedPair} from '../scripts/phase25-tracker-audit.mjs';
import {yieldPairReader} from '../src/phase25/tracker-model.mjs';

const day=i=>new Date(Date.UTC(2026,11,i)).toISOString().slice(0,10);
const source='Federal Reserve H.10 DEXKOUS';
async function fixture(){
 const common={source:'Yahoo Finance',generated_on:day(30),database_writes:0,writes_performed:0};
 const data=new Map();
 function prices(file,mode,observations){
  data.set(file,{...common,mode,observations,row_count:observations.length});
 }
 prices('market-index-benchmarks','BENCHMARK_REVIEW_ONLY',
  ['SPX','NDX'].flatMap(ticker=>Array.from({length:29},(_,i)=>({ticker,date:day(i+1),close:100+i,
   source_symbol:ticker==='SPX'?'^GSPC':'^NDX',unit:'index_points',currency:'USD',price_basis:'index_close'}))));
 prices('market-trends-public-review','MARKET_TRENDS_REVIEW_ONLY',
  ['CL=F','^TNX'].flatMap(ticker=>[30,29,28,24,23].map(i=>({ticker,trading_date:day(i),close_price:i,
   source_symbol:ticker,currency:'USD',price_basis:'unadjusted_close',
   ...(ticker==='CL=F'?{expiration:i<29?'2027-01-20':'2027-02-22'}:{breakBefore:i===28})}))));
 const fx=i=>({date:day(i),ticker:'USDKRW',close:1300+i});
 data.set('portfolio-public-history',{format:'PILOT_PUBLIC_HISTORY_V1',source:'Yahoo Finance / '+source,
  database_writes:0,rows:[fx(29),fx(28),{...fx(24),basis:'prior'}]});
 data.set('recent-usdkrw-history',{format:'PILOT_RECENT_FX_V1',source:'Yahoo Finance KRW=X',
  database_writes:0,rows:[fx(28),{...fx(29),breakBefore:true}]});
 const read=new Set();
 const market=await readForecast({context:true,today:new Date(day(30)),origin:'http://127.0.0.1:8765/market-forecast.html',
  fetcher:async url=>{
   const file=url.split('/').at(-1).replace('.json','');
   assert.ok(!read.has(file));read.add(file);
   return Response.json(data.get(file));
  }});
 assert.equal(read.size,4);
 return {...market,data};
}

test('a contract roll or explicit break survives sorting, pending-session exclusion and projection',async()=>{
 const {items,quotes,data}=await fixture();
 const oil=items.get('wti');
 assert.equal(oil.rows.at(-1).date,day(29));
 assert.equal(oil.rows.at(-1).breakBefore,true);
 assert.equal(oil.rows.at(-1).expiration,undefined);
 assert.equal(quotes.series.get('^TNX').find(p=>p.date===day(28)).breakBefore,true);
 assert.equal(yieldPairReader(items)(day(24),day(28)),null);
 const pair={id:'wti',source:oil.binding.source,previousDate:day(28),date:day(29),estimated:false,fields:[29],signs:[1]};
 assert.throws(()=>verifyPublishedPair(pair,data,day(29),new Date(day(30))),/입력 제한/);
});
test('a Yahoo discontinuity cannot flag the same H.10 date or imply a comparison direction',async()=>{
 const {items,fx}=await fixture();
 const rows=items.get('usdkrw').rows;
 assert.equal(rows.at(-2).breakBefore,true);
 assert.equal(rows.at(-1).breakBefore,undefined);
 const input={source,previousDate:day(28),previousValue:1328,date:day(29),fields:[1329],publicSourceUrl:'https://www.federalreserve.gov/'};
 const ref=trackerReference('usdkrw',input,fx,day(29));
 assert.match(ref.note,/같은 날짜 보고값/);
 assert.doesNotMatch(ref.note,/반올림 전 기준/);
});

test('FX audit does not bridge a provider gap or fill missing H.10 closes',async()=>{
 const {fxOverlap}=await import('../scripts/phase25-fx-overlap.mjs');
 const {fx}=await fixture();
 const rows=fxOverlap(fx,day(29));
 assert.equal(rows.at(-1)[7],'이력 단절');
 fx.yahooEvidence.push({date:day(30),value:1400,source:'Yahoo Finance KRW=X'});
 assert.equal(fxOverlap(fx,day(29)).length,rows.length);
 assert.equal(fxOverlap(fx,day(30)).at(-1)[7],'연준 관측 없음');
});

test('FX cards, charts and audit reject private, estimated or mismatched public quotes',async()=>{
 const {directPlot}=await import('../src/phase25/reference-history.mjs');
 const {fxOverlap}=await import('../scripts/phase25-fx-overlap.mjs');
 const {fx,items}=await fixture();
 const item=items.get('usdkrw');
 const input={id:'usdkrw',source,unit:'KRW/USD',estimated:false,previousDate:day(28),
  previousValue:1328,date:day(29),fields:[1329],signs:[1],publicSourceUrl:'https://www.federalreserve.gov/releases/h10/'};
 const plot=data=>directPlot(input,item,day(29),data);
 const read=data=>trackerReference(input.id,input,data,day(29));
 assert.ok(plot(fx).samples.at(-1).crossCheck);
 assert.ok(read(fx));
 const rejected=data=>{
  assert.equal(read(data),null);
  assert.equal(plot(data).samples.at(-1).crossCheck,undefined);
  assert.throws(()=>fxOverlap(data,day(29)),/확인 필요/);
 };
 rejected({...fx,private:true});
 for(const patch of [{private:true},{estimated:true},{ticker:'SPX'},{unit:'USD/KRW'},
  {currency:'USD'},{source_symbol:'DEXKOUS'},{close:999},{availableOn:day(30)}]){
  const yahooEvidence=fx.yahooEvidence.map(q=>q.date===day(29)?{...q,...patch}:q);
  rejected({...fx,yahooEvidence});
 }
 rejected({...fx,yahooEvidence:[...fx.yahooEvidence,fx.yahooEvidence.at(-1)]});
});
