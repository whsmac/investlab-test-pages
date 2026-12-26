import test from 'node:test';
import assert from 'node:assert/strict';
import {sectorComparison} from '../src/market/phase15-sector-returns.mjs';
import {adaptPhase1} from '../src/market/phase15-model.mjs';
const p=(date,close)=>({date,close}),base='2026-12-23',end='2026-12-24',today=new Date('2026-12-27');
const rows=[p(base,100),p(end,110)],items=adaptPhase1({today,indices:new Map([['SPX',rows]])});
test('existing 11 sector ETF comparison exact common baseline: mismatch/stale/missing never zero',()=>{
 const trends={series:new Map([['XLK',rows],['XLF',[p('2026-12-22',100),p(end,90)]],['XLE',[p(base,10),p(end,10)]],['XLI',rows]]),stale:new Set(['XLI'])};
 const x=sectorComparison(items,trends,'1d');assert.equal(x.rows.length,11);assert.equal(x.known,2);
 assert.equal(x.baseline,base);assert.equal(x.asOf,end);const by=Object.fromEntries(x.rows.map(r=>[r.ticker,r]));
 assert.equal(by.XLK.change,10);assert.equal(by.XLE.change,0);assert.equal(by.XLF.change,null);assert.equal(by.XLI.change,null);assert.equal(by.XLU.change,null);
 assert.equal(sectorComparison(items,trends,'3y').known,0);
 assert.equal(sectorComparison(adaptPhase1({today}),trends,'1d').known,0);
});
