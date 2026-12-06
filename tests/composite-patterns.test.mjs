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
