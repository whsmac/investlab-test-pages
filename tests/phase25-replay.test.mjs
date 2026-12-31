import {test} from 'node:test';
import assert from 'node:assert/strict';
import {replay,visibleOn} from '../scripts/phase25-replay.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

test('replay uses disjoint mature windows, same samples and excludes future observations',()=>{
 const rows=Array.from({length:1020},(_,i)=>({date:new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10),close:2000+i*.1}));
 const items=new Map(['sp500','us10y'].map(id=>[id,{...trackerDefinitions.find(d=>d.id===id),
  status:'정상',estimated:false,rows:rows.map(r=>({date:r.date,value:r.close,source:'fixture'}))}]));
 const a=replay(rows,items);
 assert.deepEqual(a.scores.map(s=>s.id),["consensus"]);
 assert.ok(a.windows.every(w=>w.predictions.length===1&&w.predictions[0].id==="consensus"));
 assert.equal(a.windows.length,25);
 assert.ok(a.windows.every((w,i)=>!i||a.windows[i-1].through===w.asOf));
 assert.ok(a.scores.every(s=>s.n===25&&s.hits===25&&Number.isFinite(s.mapePct)));
 assert.ok(a.flatMapePct>0);
 rows.at(-1).close=1;
 items.get('sp500').rows.at(-1).value=NaN;
 const b=replay(rows,items);
 assert.deepEqual(a.windows.at(-1).predictions,b.windows.at(-1).predictions);
 assert.ok(b.scores.every(s=>s.hits===24));
});
test('insufficient history yields no artificial accuracy or baseline',()=>{
 const r=replay([],new Map());
 assert.equal(r.flatMapePct,null);
 assert.ok(r.scores.every(s=>!s.n&&s.mapePct===null));
});

test('v3 audit rejects shifted prices, overlapping cases and changed estimates',async()=>{
 const {verifyConsensusPath}=await import('../scripts/phase25-tracker-audit.mjs');
 const observations=Array.from({length:50},(_,i)=>({
  ticker:'NDX',date:new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10),close:100
 }));
 const files=new Map([['market-index-benchmarks',{source:'fixture',observations}]]);
 const selected={model:'consensus',actual:observations.slice(-20).map(r=>({...r})),
  cases:[{start:observations[0].date,end:observations[19].date,outcomeEnd:observations[29].date,
   historyPathPct:Array(20).fill(0),futurePathPct:Array(10).fill(0)}],
  coverage:{weights:[1],agreement:Array(10).fill(0)},
  estimates:Array.from({length:10},(_,i)=>({session:i+1,close:100}))};
 const check=()=>verifyConsensusPath('NDX',selected,files,observations.at(-1).date);
 assert.equal(check().forecastSessions,10);
 observations[20].close=101;
 assert.throws(check,/과거 수익률/);
 observations[20].close=100;
 selected.estimates[2].close=102;
 assert.throws(check,/전망 불일치 D\+3/);
 selected.estimates[2].close=100;
 selected.cases.push(selected.cases[0]);
 selected.coverage.weights.push(1);
 assert.throws(check,/사례 중복/);
});

test('replay checks publication and verification in UTC before exposing an observation',()=>{
 const asOf='2026-12-29';
 const visible=fields=>visibleOn({date:asOf,...fields},asOf);
 assert.equal(visible({}),true);
 assert.equal(visible({availableOn:'2026-12-30'}),false);
 assert.equal(visible({verifiedAvailableAt:'2026-12-29T20:30:00-05:00'}),false);
 assert.equal(visible({verifiedAvailableAt:'2026-12-30T07:00:00+09:00'}),true);
 assert.equal(visible({publishedAt:'2026-12-29T23:10:00-05:00'}),false);
 assert.equal(visible({sourcePublishedOn:asOf,releaseDate:'2026-12-30'}),false);
});

test('1.5 reference alignment requires both exact index sessions and keeps later Treasury data separate',async()=>{
 const {referenceCoverage,previousSessions}=await import('../scripts/phase25-reference-coverage.mjs');
 const dates=['2026-12-23','2026-12-24','2026-12-25','2026-12-28','2026-12-29','2026-12-30'];
 const sessions=previousSessions(dates.map(date=>({date})));
 const cases=dates.slice(1,4).map(end=>({start:dates[0],end}));
 const rate=referenceCoverage('us2y',sessions,cases,'2026-12-29');
 assert.equal(rate.matchedPairs,1);
 assert.equal(rate.currentPair,true);
 assert.equal(rate.observations,748);
 assert.equal(referenceCoverage('us2y',sessions,cases,'2026-12-30').currentPair,false);
 assert.equal(referenceCoverage('us10y',sessions,cases,'2026-12-29'),null);
});

test('발표일 대조는 같은 관측 기간만 연결하고 장 마감 후에는 다음 종가를 기다린다',async()=>{
 const {releaseLookup}=await import('../scripts/phase25-reference-coverage.mjs');
 const rows=['2026-12-24','2026-12-28','2026-12-29'].map(date=>({date,close:100}));
 const lookup=releaseLookup(rows);
 assert.equal(lookup('sofr','2026-12-28'),null);
 assert.equal(lookup('sofr','2026-12-24').session,'2026-12-28');
 assert.equal(releaseLookup(rows.slice(0,2))('fed_assets','2026-12-23'),null);
 for(const id of ['fed_assets','fed_treasuries','bank_reserves','tga']){
  const event=lookup(id,'2026-12-23');
  assert.equal(event.published,'2026-12-28');
  assert.equal(event.session,'2026-12-29');
 }
});
