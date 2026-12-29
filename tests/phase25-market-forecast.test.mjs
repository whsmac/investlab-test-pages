import test from 'node:test';
import assert from 'node:assert/strict';
import {forecast,readForecast} from '../src/analysis/phase25-market-forecast.mjs';

const origin='http://127.0.0.1:8765/market-forecast.html';
const today=new Date('2026-12-28');
const rows=Array.from({length:1250},(_,i)=>({
  date:new Date(+today-(1249-i)*86400000).toISOString().slice(0,10),
  close:20000*1.0001**i
}));

test('proposal applies cumulative median returns to the latest raw index level',()=>{
  const {actual,estimates}=forecast(rows);
  assert.deepEqual(actual,rows.slice(-20));
  assert.equal(estimates.length,10);
  estimates.forEach(({session,close},i)=>{
    assert.equal(session,i+1);
    assert.ok(Math.abs(close-rows.at(-1).close*1.0001**session)<1e-7);
  });
});
test('insufficient history retains actual closes without invented estimates',()=>{
  assert.deepEqual(forecast(rows.slice(-20)).estimates,[]);
});
test('one existing benchmark read supplies both indices and the briefing',async()=>{
  const observations=['NDX','SPX'].flatMap(ticker=>rows.map(r=>({...r,ticker,
    source_symbol:ticker==='NDX'?'^NDX':'^GSPC',currency:'USD',unit:'index_points',price_basis:'index_close'})));
  let count=0;
  const fetcher=async(url,opts)=>{
    count++;
    assert.equal(url,'https://whsmac.github.io/investlab-test-pages/data/market-index-benchmarks.json');
    assert.equal(opts.credentials,'omit');
    return Response.json({mode:'BENCHMARK_REVIEW_ONLY',source:'Yahoo Finance',database_writes:0,
      writes_performed:0,row_count:observations.length,observations});
  };
  const {indices,briefing}=await readForecast({origin,today,fetcher});
  assert.equal(count,1);
  assert.deepEqual(indices.get('NDX'),rows);
  assert.equal(briefing.direction,'두 지수 상승');
  await assert.rejects(readForecast({origin,fetcher,today:new Date('2027-01-06')}),/오래/);
});
