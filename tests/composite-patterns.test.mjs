import test from 'node:test';
import assert from 'node:assert/strict';
import {analyzeComposite,compositeWalkForward,pairedComparison,scoreResearch} from '../src/analysis/composite-patterns.mjs';
import {walkForward} from '../src/analysis/pattern-walkforward.mjs';
const rows=[],market=[];let p=100,m=100,d=new Date('2010-01-01T00:00:00Z');
for(let i=0;i<3400;i++){
 while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);
 p*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];m*=1+[.004,-.003,.008,-.007,.005,-.01,.003,.002,.001,-.004][i%10];
 const date=d.toISOString().slice(0,10);rows.push({date,close:p});market.push({date,close:m});d.setUTCDate(d.getUTCDate()+1);
}
test('V2 cutoff, alignment, scale invariance and nonoverlapping full candidate intervals',()=>{
 const asOf=rows[2800].date,r=analyzeComposite(rows,market,{asOf});
 assert.equal(r.status,'RESEARCH_ONLY');assert.deepEqual(r,analyzeComposite(rows.slice(0,2801),market.slice(0,2801),{asOf}));
 assert.deepEqual(r,analyzeComposite(rows.map((x,i)=>i>2800?{...x,close:NaN}:x),market.map((x,i)=>i>2800?{...x,close:NaN}:x),{asOf}));
 const scaled=analyzeComposite(rows.map(x=>({...x,close:x.close*10})),market.map(x=>({...x,close:x.close*3})),{asOf});
 assert.deepEqual(r.matches.map(x=>x.end),scaled.matches.map(x=>x.end));
 for(const a of r.matches){assert.ok(a.outcomeEnd<rows[2800-59].date);for(const b of r.matches)if(a!==b)assert.ok(a.outcomeEnd<b.start||b.outcomeEnd<a.start);}
 assert.equal(analyzeComposite(rows,market.filter(x=>x.date!==asOf),{asOf}).status,'STALE_OR_UNALIGNED');
 assert.equal(analyzeComposite(rows,market.filter(x=>x.date!==rows[2799].date),{asOf}).statistics,null);
});
test('paired historical evaluation uses identical outcomes, includes two baseline models',()=>{
 const asOf=rows.at(-1).date,v2=compositeWalkForward(rows,market,{asOf}),v1=walkForward(rows,{priceBasis:'split_adjusted_close'});
 const pair=pairedComparison(v1,v2);assert.ok(pair.eligible>0);
 for(const k of ['v1','v2','unconditional','volatility'])assert.equal(pair[k].tp+pair[k].fp+pair[k].tn+pair[k].fn,pair.eligible);
 assert.ok(pair.v2.brier>=0&&pair.v2.brier<=1);
 const cut=rows[3200].date,prior=compositeWalkForward(rows,market,{asOf:cut});
 assert.deepEqual(prior.outcomes,v2.outcomes.filter(x=>x.through<=cut));
 assert.equal(scoreResearch([],'frequency').brier,null);
 assert.throws(()=>pairedComparison({outcomes:[{...v2.outcomes[0],actual:1-v2.outcomes[0].actual}]},v2),/mismatch/);
});

test('expanding logistic model never trains on outcomes in the current observation window',async()=>{
 const {analyzeLogistic,logisticWalkForward,compareLogistic}=await import('../src/analysis/composite-patterns.mjs');
 // Synthetic risk regimes with sufficient examples of both outcomes.
 const r=rows.map((x,i)=>({...x,close:100*Math.exp(.002*i+.13*Math.sin(i/13)+.09*Math.sin(i/41))}));
 const asOf=r[2800].date,a=analyzeLogistic(r,market,{asOf});
 assert.equal(a.status,'RESEARCH_ONLY');assert.ok(a.trainingEvents>=5);assert.ok(a.latestTrainingOutcome<r[2800-59].date);
 assert.deepEqual(a,analyzeLogistic(r.slice(0,2801),market.slice(0,2801),{asOf}));
 assert.deepEqual(a,analyzeLogistic(r.map((x,i)=>i>2800?{...x,close:NaN}:x),market.map((x,i)=>i>2800?{...x,close:NaN}:x),{asOf}));
 const v3=logisticWalkForward(r,market,{asOf:r.at(-1).date}),v2=compositeWalkForward(r,market,{asOf:r.at(-1).date});
 const pair=compareLogistic(v2,v3);assert.ok(pair.eligible>0);assert.ok(pair.v3.brier>=0&&pair.v3.brier<=1);
 for(const x of v3.outcomes)assert.ok(x.latestTrainingOutcome<x.date);
 const prior=logisticWalkForward(r,market,{asOf});assert.deepEqual(prior.outcomes,v3.outcomes.filter(x=>x.through<=asOf));
 assert.equal(analyzeLogistic(r.slice(0,400),market.slice(0,400),{asOf:r[399].date}).statistics,null);
});
