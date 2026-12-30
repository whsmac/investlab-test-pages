import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeHistoricalPatterns as analyze} from '../src/analysis/historical-patterns.mjs';
const rows=[];let price=100,d=new Date('2020-01-01T00:00:00Z');
for(let i=0;i<700;i++){
 while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);
 price*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];
 rows.push({date:d.toISOString().slice(0,10),close:price});d.setUTCDate(d.getUTCDate()+1);
}
const opts={asOf:rows[599].date,priceBasis:'split_adjusted_close',window:10,horizon:5,minMatches:10,maxMatches:30,maxDistancePct:2};
test('no lookahead, no overlapping full candidate windows, deterministic historical frequency',()=>{
 const r=analyze(rows,opts);assert.equal(r.status,'RESEARCH_ONLY');assert.ok(r.matchCount>=10);assert.deepEqual(r,analyze(rows.slice(0,600),opts));
 assert.deepEqual(r,analyze(rows.map((x,i)=>i>599?{...x,close:1e99}:x),opts));
 for(const a of r.matches){assert.ok(a.outcomeEnd<rows[590].date);for(const b of r.matches)if(a!==b)assert.ok(a.outcomeEnd<b.start||b.outcomeEnd<a.start);}
 assert.equal(r.statistics.observedCrashFrequencyPct,100*r.matches.filter(m=>m.crashObserved).length/r.matchCount);
 assert.equal(r.statistics.medianPathPct.length,5);
 assert.ok(r.statistics.p10ReturnPct<=r.statistics.medianReturnPct&&r.statistics.medianReturnPct<=r.statistics.p90ReturnPct);
});
test('relative price scale does not affect match distances or returns',()=>{
 const a=analyze(rows,opts),b=analyze(rows.map(x=>({...x,close:x.close*10})),opts);
 assert.equal(a.matchCount,b.matchCount);assert.ok(Math.abs(a.statistics.medianReturnPct-b.statistics.medianReturnPct)<1e-8);
});
test('insufficient history, stale data and scarce matches suppress statistics',()=>{
 assert.equal(analyze(rows,{...opts,asOf:rows[10].date}).status,'INSUFFICIENT_HISTORY');
 assert.equal(analyze(rows,{...opts,asOf:'2030-01-01'}).status,'STALE_HISTORY');
 const r=analyze(rows,{...opts,window:120,horizon:60,minMatches:20});assert.equal(r.status,'INSUFFICIENT_MATCHES');assert.equal(r.statistics,null);
});
test('invalid basis, missing prices, duplicate and unsorted dates are rejected',()=>{
 assert.throws(()=>analyze(rows,{...opts,priceBasis:'unadjusted_close'}));
 assert.throws(()=>analyze([{...rows[0],close:0},...rows.slice(1)],opts));
 assert.throws(()=>analyze([rows[0],...rows],opts));
 assert.throws(()=>analyze(rows,{...opts,minMatches:31}));
});
test('a fall from the query-end equivalent is separate from peak-to-trough drawdown',()=>{
 const r=analyze(rows,{...opts,crashThresholdPct:1});for(const m of r.matches){assert.ok(m.maxDrawdownPct<=m.worstFromStartPct+1e-9);assert.equal(m.crashObserved,m.worstFromStartPct<=-1);}
});

test('index basis supported and normalized paths end at zero',()=>{
 const r=analyze(rows,{...opts,priceBasis:'index_close'});assert.equal(r.queryPathPct.at(-1),0);assert.ok(r.matches.every(m=>m.historyPathPct.at(-1)===0));
});
test('walk-forward reports only mature disjoint outcomes and scores both baselines',async()=>{
 const {walkForward}=await import('../src/analysis/pattern-walkforward.mjs');
 const r=walkForward(rows,{...opts,startDate:rows[350].date,alertThresholdPct:30});
 assert.ok(r.eligible>0);assert.equal(r.pattern.tp+r.pattern.fp+r.pattern.tn+r.pattern.fn,r.eligible);
 assert.equal(r.baseline.tp+r.baseline.fp+r.baseline.tn+r.baseline.fn,r.eligible);
 assert.ok(r.pattern.brier>=0&&r.pattern.brier<=1);
 for(let i=1;i<r.outcomes.length;i++)assert.ok(r.outcomes[i].date>=r.outcomes[i-1].through);
 const truncated=walkForward(rows.slice(0,600),{...opts,startDate:rows[350].date});
 assert.deepEqual(truncated.outcomes,r.outcomes.filter(o=>o.through<=rows[599].date));
});

test('explicit session breaks invalidate only windows crossing the gap',()=>{
 const gap=i=>rows.map((r,k)=>k===i?{...r,breakBefore:true}:r);
 assert.equal(analyze(gap(599),opts).status,'MISSING_QUERY_SESSIONS');
 assert.equal(analyze(gap(590),opts).status,'RESEARCH_ONLY');
 const {matches}=analyze(gap(300),opts);
 assert.ok(matches.length);
 assert.ok(matches.every(m=>m.start>=rows[300].date||m.outcomeEnd<rows[300].date));
});
