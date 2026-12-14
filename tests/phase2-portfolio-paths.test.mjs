import test from 'node:test';import assert from 'node:assert/strict';
import {comparePortfolioPaths,portfolioPathMonths} from '../src/analysis/phase2-portfolio-paths.mjs';
const p=(growth,defensive=0,leveraged=0)=>({growth,defensive,leveraged});
const fixture={ticker:'NDX',baseDate:'2024-01-31',months:3,assets:p(600,100,100),cash:200,reserveFloor:100,goalPct:5,lossLimitPct:30,buyAsset:'growth',plan:[50,50,0],scenarios:{optimistic:[p(20,0,10),p(30,5,20),p(40,10,30)],base:[p(-20),p(-50),p(0)],pessimistic:[p(-20,-5,-40),p(-50,-10,-80),p(-60,-20,-90)]}};
const strat=(r,k,s)=>r.results.find(x=>x.scenario===k).strategies.find(x=>x.strategy===s);
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' != '+b);
test('staged buys preserve reserve; differing path results and no-purchase control',()=>{
 const r=comparePortfolioPaths(fixture);assert.equal(r.targetDate,'2024-04-30');assert.equal(r.deployable,100);assert.equal(r.results.length,3);const b=strat(r,'base','staged');approx(b.finalValue,1062.5);approx(b.finalReturnPct,6.25);approx(b.remainingCash,100);approx(b.availableToBuy,0);approx(b.rows[0].value,880);approx(b.rows[1].value,681.25);approx(b.maxDrawdownPct,-31.875);assert.equal(b.goalMet,true);assert.equal(b.lossLimitExceeded,true);approx(strat(r,'base','hold').finalValue,1000);approx(strat(r,'base','initial').finalValue,1000);
 assert.ok(strat(r,'optimistic','initial').finalValue>strat(r,'optimistic','staged').finalValue);assert.ok(strat(r,'pessimistic','staged').finalValue<strat(r,'pessimistic','hold').finalValue);assert.equal(r.actualHoldings,false);assert.equal(r.actualOrders,false);assert.equal(r.intraperiodDrawdownKnown,false);
});
test('horizons and zero cash; no automatic leverage, reserve or actual account input',()=>{
 for(const m of [3,6,12,24,36])assert.deepEqual(portfolioPathMonths(m),[m/3,m*2/3,m]);assert.throws(()=>portfolioPathMonths(9));
 const r=comparePortfolioPaths({...fixture,cash:0,reserveFloor:0});assert.equal(strat(r,'base','staged').finalValue,strat(r,'base','hold').finalValue);
 assert.throws(()=>comparePortfolioPaths({...fixture,reserveFloor:201}));assert.throws(()=>comparePortfolioPaths({...fixture,plan:[51,50,0]}));assert.throws(()=>comparePortfolioPaths({...fixture,assets:{...fixture.assets,account:1}}));
 assert.throws(()=>comparePortfolioPaths({...fixture,scenarios:{...fixture.scenarios,base:[p(-100),p(-100),p(-100)]}}));
 assert.throws(()=>comparePortfolioPaths({...fixture,scenarios:{...fixture.scenarios,base:[p(0,0,-100),p(0),p(0)]}}));
 const zero=comparePortfolioPaths({...fixture,scenarios:{...fixture.scenarios,base:[p(0,0,-100),p(0,0,-100),p(0,0,-100)]}});assert.equal(strat(zero,'base','hold').finalValue,900);
});

test('all five horizons preserve asset conservation and the cash reserve under the same assumed path',()=>{
 for(const months of [3,6,12,24,36]){
  const r=comparePortfolioPaths({...fixture,months});
  for(const s of r.results)for(const x of s.strategies)for(const a of x.rows){
   approx(a.value,a.cash+Object.values(a.values).reduce((v,n)=>v+n,0));
   assert.ok(a.cash>=fixture.reserveFloor-1e-8);assert.ok(a.availableToBuy>=0);
   approx(a.returnPct,100*(a.value/r.total-1));
   assert.ok(a.drawdownPct<=1e-8);
  }
  assert.equal(r.intraperiodDrawdownKnown,false);
  assert.equal(r.actualOrders,false);
 }
});
