import test from 'node:test';import assert from 'node:assert/strict';
import {projectLedger} from '../src/ledger/pilot-portfolio-projection.mjs';
import {buildPortfolioAllocation} from '../src/ui/pilot-portfolio-allocation.mjs';
import {portfolioStress,compareStressBudget} from '../src/analysis/portfolio-stress.mjs';
import {compareScenarios} from '../src/simulator/scenario-comparison.mjs';
import {compareTerminalStress} from '../src/analysis/simulator-terminal-stress.mjs';
import {buildPortfolioResearch} from '../src/analysis/portfolio-research.mjs';
import {readFile} from 'node:fs/promises';
const summary=JSON.parse(await readFile('research/research-summary.json','utf8'));
const ledger={version:1,accounts:[{id:'a',name:'Synthetic A'},{id:'b',name:'Synthetic B'}],entries:[
{id:'1',accountId:'a',date:'2026-01-02',type:'OPEN',symbol:'TSLA',qty:10,price:100,currency:'USD'},
{id:'2',accountId:'a',date:'2026-01-02',type:'DEPOSIT',amount:500,currency:'USD'},
{id:'3',accountId:'b',date:'2026-01-02',type:'OPEN',symbol:'USD',qty:2,price:100,currency:'USD'},
{id:'4',accountId:'b',date:'2026-01-02',type:'DEPOSIT',amount:300,currency:'USD'}]};
const prices=new Map([['TSLA',{close:200,currency:'USD'}],['USD',{close:50,currency:'USD'}]]);
test('same ledger, no-trade baseline and same valuation agree across portfolio and simulator risk',()=>{
 const before=structuredClone(ledger);
 for(const selected of ['ALL','a','b']){
  const p=projectLedger(ledger,selected),allocation=buildPortfolioAllocation({data:ledger,prices,fx:1300,selected,displayCurrency:'USD'});
  assert.equal(allocation.complete,true);
  const input={cash:p.cash.USD,positions:Object.fromEntries(p.holdings.map(h=>[h.symbol,{quantity:h.qty,averageCost:h.averageCost}]))};
  const scenarios=compareScenarios(input,[{name:'No trade',trades:[]}],Object.fromEntries([...prices].map(([t,q])=>[t,q.close])));
  for(const shock of [-5,-10,-20,-30,-100]){
   const stress=portfolioStress(allocation,{common:shock}),comp=compareTerminalStress(scenarios,{shock,limit:30})[0];
   for(const r of [comp.hold,comp.strategy]){assert.ok(Math.abs(r.initial-stress.initial)<1e-8);assert.ok(Math.abs(r.after-stress.after)<1e-8);assert.ok(Math.abs(r.changePct-stress.changePct)<1e-8);assert.equal(r.budget.status,compareStressBudget(stress,30).status);}
   const krw=portfolioStress(buildPortfolioAllocation({data:ledger,prices,fx:1300,selected,displayCurrency:'KRW'}),{common:shock});assert.ok(Math.abs(krw.after-stress.after*1300)<1e-7);
  }
  const research=buildPortfolioResearch({allocation,holdings:p.holdings,summary,today:'2026-12-06'});assert.deepEqual(research.rows.map(r=>r.ticker).sort(),p.holdings.map(h=>h.symbol).sort());assert.equal(research.notificationsEnabled,false);
 }
 assert.deepEqual(ledger,before);
});
test('missing stock quote blocks stress without silently dropping a holding',()=>{
 const a=buildPortfolioAllocation({data:ledger,prices:new Map([['TSLA',prices.get('TSLA')]]),fx:1300,selected:'ALL',displayCurrency:'USD'});assert.equal(a.complete,false);assert.equal(portfolioStress(a).status,'UNAVAILABLE');
});
