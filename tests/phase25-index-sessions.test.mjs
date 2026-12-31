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
 const observations=outcomes.map(p=>({...p,ticker:'SPX'}));
 const files=new Map([['market-index-benchmarks',{observations,source:'Yahoo Finance'}]]);
 const verify=()=>verifyOutcomes({files,symbol:'SPX'},'2026-01-02',outcomes);
 verify();
 observations[4].close++;
 assert.throws(verify,/불일치/);
});
