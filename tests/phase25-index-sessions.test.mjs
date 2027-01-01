import test from 'node:test';
import assert from 'node:assert/strict';
import {indexGap} from '../src/phase25/index-sessions.mjs';
import {readForecast,forecast,focusModel} from '../src/analysis/phase25-market-forecast.mjs';
import {evaluate} from '../src/phase25/records.mjs';
import {verifyOutcomes} from '../scripts/phase25-replay.mjs';
import {previousSessions} from '../scripts/phase25-reference-coverage.mjs';

test('NYSE closures and early closes are distinct from missing trading days',()=>{
 assert.equal(indexGap('2025-01-08','2025-01-10'),false);
 assert.equal(indexGap('2026-12-24','2026-12-28'),false);
 assert.equal(indexGap('2026-12-23','2026-12-28'),true);
 assert.equal(indexGap('2026-12-28','2026-12-30'),true);
});

test('both indices missing the same close stop matching and issued scoring without filling it',async()=>{
 const observations=[];
 for(let i=0;i<140;i++){
  const day=new Date(Date.UTC(2026,7,12+i)),date=day.toISOString().slice(0,10);
  if(day.getUTCDay()%6===0||['2026-09-07','2026-11-26','2026-12-25','2026-12-28'].includes(date))continue;
  for(const ticker of ['NDX','SPX'])observations.push({ticker,date,close:100+i,
   source_symbol:ticker==='NDX'?'^NDX':'^GSPC',currency:'USD',price_basis:'index_close',
   unit:'index_points',breakBefore:ticker==='SPX'&&date==='2026-12-21'});
 }
 const fetcher=async()=>Response.json({mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',
  database_writes:0,writes_performed:0,row_count:observations.length,observations});
 const {indices,items}=await readForecast({origin:'http://127.0.0.1:8765/market-forecast.html',
  today:new Date('2026-12-31'),fetcher});
 for(const [symbol,rows] of indices){
  const id=symbol==='NDX'?'nasdaq100':'sp500';
  assert.equal(rows.find(r=>r.date==='2026-12-21').breakBefore===true,symbol==='SPX');
  assert.ok(items.get(id).rows.find(r=>r.date==='2026-12-29').breakBefore);
  assert.equal(previousSessions(rows).has('2026-12-29'),false);
  assert.match(forecast(rows,focusModel,items).coverage.hold,/거래일 공백/);
  const issue={symbol,model:'legacy',date:'2026-12-24',created:'2026-12-24T22:00:00.000Z',
   values:[rows.find(r=>r.date==='2026-12-24').close,230,231]};
  assert.deepEqual(evaluate(issue,rows),[]);
 }
});

test('replay checks intermediate observed closes, even when the final price is unchanged',()=>{
 const outcomes=[5,6,7,8,9,12,13,14,15,16].map(n=>({date:'2026-01-'+String(n).padStart(2,'0'),close:100+n}));
 const observations=[{date:'2026-01-02',close:102},...outcomes].map(p=>({...p,ticker:'SPX'}));
 const files=new Map([['market-index-benchmarks',{observations,source:'Yahoo Finance'}]]);
 const verify=()=>verifyOutcomes({files,symbol:'SPX'},'2026-01-02',outcomes,102);
 verify();
 observations.push({...observations[0]});
 assert.throws(verify,/기준 종가 불일치/);
 observations.pop();
 observations[0].close++;
 assert.throws(verify,/기준 종가 불일치/);
 observations[0].close--;
 observations[4].close++;
 assert.throws(verify,/불일치/);
});

test('index method changes survive unordered publication without spilling into the other index',async()=>{
 const observations=[];
 for(let i=1;i<=31;i++){
  const day=new Date(Date.UTC(2026,11,i)),date=day.toISOString().slice(0,10);
  if(day.getUTCDay()%6===0||i===25)continue;
  for(const ticker of ['NDX','SPX'])observations.unshift({ticker,date,close:100+i,
   source_symbol:ticker==='NDX'?'^NDX':'^GSPC',currency:'USD',price_basis:'index_close',
   unit:'index_points',quoteModel:ticker==='NDX'&&i>=29?'new':'old'});
 }
 const fetcher=async()=>Response.json({mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',
  database_writes:0,writes_performed:0,row_count:observations.length,observations});
 const {indices,items}=await readForecast({origin:'http://127.0.0.1:8765/market-forecast.html',
  today:new Date('2026-12-31'),fetcher});
 const breaks=rows=>rows.filter(r=>r.breakBefore).map(r=>r.date);
 assert.deepEqual(breaks(indices.get('NDX')),['2026-12-29']);
 assert.deepEqual(breaks(items.get('nasdaq100').rows),['2026-12-29']);
 assert.deepEqual(breaks(indices.get('SPX')),[]);
 assert.ok(indices.get('NDX').every(r=>!('quoteModel' in r)));
});

test('replay detects a method change between the forecast close and the first outcome',()=>{
 const outcomes=[5,6,7,8,9,12,13,14,15,16].map(n=>({date:'2026-01-'+String(n).padStart(2,'0'),close:100+n}));
 const observations=[{date:'2026-01-02',close:102},...outcomes].map(p=>({...p,ticker:'NDX',basis:'close'}));
 const files=new Map([['market-index-benchmarks',{observations,source:'Yahoo Finance'}]]);
 const verify=()=>verifyOutcomes({files,symbol:'NDX'},observations[0].date,outcomes,102);
 verify();
 observations[0].basis='other';
 assert.throws(verify,/불일치/);
 observations[0].basis='close';
 observations[6].quoteModel='other';
 assert.throws(verify,/불일치/);
});

test('a conflicting NDX overview link is rejected before the reader drops the source URL',async()=>{
 const observations=['NDX','SPX'].flatMap(ticker=>Array.from({length:30},(_,i)=>({
  ticker,date:new Date(Date.UTC(2026,11,i+1)).toISOString().slice(0,10),close:100+i,
  source_symbol:ticker==='NDX'?'^NDX':'^GSPC',currency:'USD',price_basis:'index_close',unit:'index_points'
 })));
 const read=()=>readForecast({origin:'http://127.0.0.1:8765/market-forecast.html',today:new Date('2026-12-31'),
  fetcher:async()=>Response.json({mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',
   database_writes:0,writes_performed:0,row_count:observations.length,observations})});
 const row=observations[28];
 row.sourceUrl='https://beta.indexes.nasdaq.com/Index/History/NDX';
 await read();
 row.sourceUrl='https://indexes.nasdaq.com/Index/Overview/NDX?utm_source=tracker#quote';
 await assert.rejects(read,/지수 보고 종가/);
});

test('v3 compares only the method in force at each forecast cutoff after 1.5 projection',async()=>{
 const {weigh}=await import('../src/phase25/tracker-model.mjs');
 const {verifyConsensusWindows}=await import('../scripts/phase25-tracker-audit.mjs');
 const days=Array.from({length:31},(_,i)=>new Date(Date.UTC(2026,11,i+1)))
  .filter(d=>d.getUTCDay()%6!==0&&d.getUTCDate()!==25).map(d=>d.toISOString().slice(0,10));
 const observations=days.flatMap((date,i)=>['NDX','SPX'].map(ticker=>({
  ticker,date,close:100+i,source_symbol:ticker==='NDX'?'^NDX':'^GSPC',currency:'USD',
  price_basis:'index_close',unit:'index_points',basis:'official',
  quoteModel:ticker==='NDX'&&i<6?'old':'current'
 }))).reverse();
 const data={mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,
  writes_performed:0,row_count:observations.length,observations};
 const {items}=await readForecast({origin:'http://127.0.0.1:8765/market-forecast.html',
  today:new Date('2026-12-31'),fetcher:async()=>Response.json(data)});
 const cases=days.slice(1,-1).map(end=>({end}));
 const coverage=weigh(items,cases,days.at(-1),true);
 const ndx=coverage.used.find(d=>d.id==='nasdaq100');
 assert.equal(ndx.comparable,cases.length-6);
 assert.equal(coverage.used.find(d=>d.id==='sp500').comparable,cases.length);
 assert.equal(coverage.weights[0],1.25);
 assert.equal(coverage.weights.at(-1),1.5);
 assert.equal(verifyConsensusWindows({cases,coverage},new Map([['market-index-benchmarks',data]])),cases.length);
 assert.ok(!JSON.stringify(items.get('nasdaq100').rows).includes('quoteModel'));
});

test('method identity survives a temporary change and is independent of contract expiry',async()=>{
 const {publicBreaks,sameQuoteMethod}=await import('../src/phase25/public-breaks.mjs');
 const breaks=publicBreaks();
 const observations=['a','b','a','a'].map((basis,i)=>({ticker:'CL=F',basis,
  expiration:i===3?'next':'front',trading_date:'2026-12-0'+(i+1)}));
 breaks.accept(()=>true)({mode:'MARKET_TRENDS_REVIEW_ONLY',observations});
 const rows=observations.map(r=>({date:r.trading_date}));
 breaks.apply('CL=F',rows);
 assert.equal(sameQuoteMethod(rows[0],rows[1]),false);
 assert.equal(sameQuoteMethod(rows[0],rows[2]),true);
 assert.equal(sameQuoteMethod(rows[2],rows[3]),true);
 assert.ok(rows[3].breakBefore);
});

test('직접 입력 차트는 휴장일을 건너뛰고 실제 거래일 누락은 연결하지 않는다',async()=>{
 const {directPlot}=await import('../src/phase25/reference-history.mjs');
 const {byId}=await import('../src/market/phase15-registry.mjs');
 for(const id of ['sp500','nasdaq100']){
  const {unit,binding}=byId.get(id);
  const plot=days=>{
   const rows=days.map((d,i)=>({date:'2026-12-'+d,value:100+i,ticker:binding.symbol}));
   return directPlot({id,unit,estimated:false,source:binding.source,publicSourceUrl:binding.sourceUrl,
    date:rows[2].date,previousDate:rows[1].date,previousValue:101,fields:[102],signs:[1]},
    {id,unit,rows},rows[2].date);
  };
  const chart=plot([22,24,28]);
  assert.deepEqual(chart.breaks,[false,true,false]);
  assert.ok(chart.samples[1].comparisonHold);
  assert.equal(chart.samples[2].daily.gap,false);
  assert.equal(plot([23,24,29]),null);
 }
});

test('publication and issued outcomes cannot bridge a missing or explicitly broken session',async()=>{
 const {releaseSessions}=await import('../src/phase25/release-calendar.mjs');
 const {releaseOutcomes}=await import('../src/phase25/release-outcomes.mjs');
 const rows=[24,28,29,30].map((d,i)=>({date:'2026-12-'+d,close:100+i}));
 const calendar=[[['fed_assets'],'2026-12-23',rows[0].date,'Board','https://www.federalreserve.gov/',true]];
 const [event]=releaseSessions(rows,20,calendar);
 assert.equal(event.date,rows[1].date);
 event.direction=1;
 const issue={symbol:'NDX',model:'legacy',created:'2026-12-28T21:30:00.000Z',date:rows[1].date,values:[101,102,103]};
 const gap=[rows[0],rows[1],rows[3]];
 assert.deepEqual(evaluate(issue,gap),[]);
 assert.deepEqual(releaseOutcomes([event],gap,rows[3].date)[0].outcomes,[]);
 assert.deepEqual(releaseSessions(gap.slice(1),20,[[['fed_assets'],'2026-12-23',rows[1].date,'Board','',true]]),[]);
 rows[1].breakBefore=true;
 assert.deepEqual(releaseSessions(rows,20,calendar),[]);
 assert.deepEqual(releaseOutcomes([event],rows,rows[3].date),[]);
 assert.equal(evaluate(issue,rows).length,2);
});
