import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {buildPortfolioResearch} from '../src/analysis/portfolio-research.mjs';
import {buildPortfolioAllocation} from '../src/ui/pilot-portfolio-allocation.mjs';
import {projectLedger} from '../src/ledger/pilot-portfolio-projection.mjs';
const summary=JSON.parse(await readFile('research/research-summary.json','utf8'));
const ledger={version:1,accounts:[{id:'a',name:'Synthetic A'},{id:'b',name:'Synthetic B'}],entries:[{id:'1',accountId:'a',date:'2025-01-01',type:'OPEN',symbol:'USD',qty:2,price:100,currency:'USD'},{id:'2',accountId:'b',date:'2025-01-01',type:'OPEN',symbol:'ZZZ',qty:1,price:100,currency:'USD'},{id:'3',accountId:'a',date:'2025-01-01',type:'DEPOSIT',amount:100,currency:'USD'}]};
const prices=new Map([['USD',{close:100,currency:'USD'}],['ZZZ',{close:100,currency:'USD'}]]);
function build(selected='ALL',extra={}){
 const allocation=buildPortfolioAllocation({data:ledger,prices,fx:1300,selected,displayCurrency:'USD'});
 return buildPortfolioResearch({allocation,holdings:projectLedger(ledger,selected).holdings,summary,today:'2026-12-06',...extra});
}
test('holdings only, USD ETF distinct from cash, selected account coverage includes cash denominator',()=>{
 const a=build();assert.equal(a.rows.length,2);assert.equal(a.rows[0].ticker,'USD');assert.equal(a.rows[0].weight,50);assert.equal(a.rows[1].status,'UNSUPPORTED');assert.equal(a.cashWeight,25);assert.equal(a.coverage,50);assert.equal(a.notificationsEnabled,false);
 const b=build('a');assert.equal(b.rows.length,1);assert.ok(Math.abs(b.coverage-200/3)<1e-9);
 assert.equal(build('b').coverage,0);
});
test('stale, historical and missing valuation fail closed; research data not mutated',()=>{
 const original=structuredClone(summary);const a=build('ALL',{today:'2026-12-20'});assert.ok(a.rows.every(x=>x.v2===null&&x.v3===null&&x.median===null));assert.equal(a.coverage,0);
 assert.equal(build('ALL',{asOf:'2025-01-01'}).rows.length,0);
 assert.equal(build('ALL',{allocation:{complete:false}}).coverage,null);
 assert.equal(build('ALL',{summary:null}).rows.length,0);assert.deepEqual(summary,original);
});
