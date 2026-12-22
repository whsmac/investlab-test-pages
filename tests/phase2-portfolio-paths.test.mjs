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

test('885 buy fees are self-funded within the same deployment budget; zero matches original',()=>{
 const gross=comparePortfolioPaths(fixture),zero=comparePortfolioPaths({...fixture,feePct:0}),net=comparePortfolioPaths({...fixture,feePct:2});
 for(const path of net.results)for(const s of path.strategies){const g=strat(gross,path.scenario,s.strategy),z=strat(zero,path.scenario,s.strategy);
  approx(z.finalValue,g.finalValue);approx(z.maxDrawdownPct,g.maxDrawdownPct);approx(z.remainingCash,g.remainingCash);
  approx(s.totalFee,s.initialFee+s.rows.reduce((n,r)=>n+r.fee,0));approx(s.initialFee,s.initialPurchase*.02);
  for(const r of s.rows){approx(r.fee,r.purchase*.02);approx(r.value,r.cash+Object.values(r.values).reduce((a,b)=>a+b,0));assert.ok(r.cash>=fixture.reserveFloor);}
 }
 const x=strat(net,'base','staged'),i=strat(net,'base','initial');approx(x.rows[0].purchase,50/1.02);approx(x.totalFee,100-100/1.02);approx(x.remainingCash,100);approx(i.initialPurchase,100/1.02);approx(i.finalValue,1000-i.initialFee);
 assert.equal(net.actualFees,false);assert.equal(net.actualOrders,false);assert.equal(net.intraperiodDrawdownKnown,false);
 for(const feePct of [-1,6,NaN,null])assert.throws(()=>comparePortfolioPaths({...fixture,feePct}));
});

import {pairMarketPaths} from '../src/analysis/phase2-portfolio-paths.mjs';
import {buildLongScenario,LONG_HORIZONS} from '../src/analysis/phase2-long-scenarios.mjs';
const outlook=months=>buildLongScenario({ticker:'NDX',baseDate:fixture.baseDate,months,assumptions:[
 {scenario:'base',indexReturnPct:0,assetReturnPct:null},{scenario:'pessimistic',indexReturnPct:null,assetReturnPct:null},
 {scenario:'optimistic',indexReturnPct:10,assetReturnPct:null}]});
test('1110 separate index context, goal and first breach across all cumulative periods',()=>{
 for(const months of LONG_HORIZONS){
  const paths=comparePortfolioPaths({...fixture,months});
  const market=outlook(months);
  market.rows.reverse();
  const result=pairMarketPaths(market,paths);
  assert.equal(result.rows.length,9);
  const staged=result.rows.find(x=>x.scenario==='base'&&x.strategy==='staged');
  approx(staged.returnPct,6.25);approx(staged.deltaWon,62.5);
  assert.equal(staged.indexReturnPct,0);assert.equal(staged.goalMet,true);
  assert.equal(staged.breachMonth,2*months/3);
  assert.equal(result.rows.find(x=>x.scenario==='pessimistic').indexReturnPct,null);
  assert.equal(result.rows[0].breachMonth,null);
 }
});
test('1110 initial fee breach, incompatible horizons and duplicate cases',()=>{
 const paths=comparePortfolioPaths({...fixture,feePct:2,lossLimitPct:0});
 const market=outlook(3);
 assert.equal(pairMarketPaths(market,paths).rows.find(x=>x.strategy==='initial').breachMonth,0);
 for(const patch of [{ticker:'SPX'},{baseDate:'2024-01-30'},{months:6},{targetDate:'2024-05-01'},{rows:[market.rows[0],...market.rows.slice(0,2)]}])
  assert.throws(()=>pairMarketPaths({...market,...patch},paths));
});

test('1113 per-purchase contributions with zero, omitted and explicit costs reconcile with hold',()=>{
 const r=comparePortfolioPaths(fixture);
 const [a,b]=strat(r,'base','staged').lots;
 approx(a.delta,12.5);approx(b.delta,50);
 assert.equal(a.fee,null);assert.deepEqual([a.month,b.month],[1,2]);
 for(const feePct of [undefined,0,2,5])for(const months of LONG_HORIZONS)for(const buyAsset of ['growth','defensive','leveraged']){
  const result=comparePortfolioPaths({...fixture,feePct,months,buyAsset,plan:[20,30,50]});
  for(const path of result.results)for(const s of path.strategies){
   approx(s.lots.reduce((sum,x)=>sum+x.delta,0),s.differenceVsHold);
   approx(s.lots.reduce((sum,x)=>sum+x.purchase+(x.fee??0),0),fixture.cash-s.remainingCash);
   if(s.strategy==='staged'){
    const last=s.lots.at(-1);
    assert.equal(last.month,months);
    approx(last.delta,-(last.fee??0));
    if(feePct===0)assert.equal(last.fee,0);
   }
  }
 }
});
test('1113 missing stages fail closed and zero terminal price never creates a fictitious recovery',()=>{
 const zero={...fixture,scenarios:{...fixture.scenarios,base:[p(0),p(-10),p(-100)]}};
 const r=comparePortfolioPaths({...zero,feePct:2});
 for(const lot of strat(r,'base','staged').lots){assert.equal(lot.terminal,0);approx(lot.delta,-50);}
 assert.deepEqual(strat(comparePortfolioPaths({...zero,reserveFloor:200}),'base','initial').lots,[]);
 assert.throws(()=>comparePortfolioPaths({...fixture,plan:[10,,40]}),/투입/);
 assert.throws(()=>comparePortfolioPaths({...fixture,scenarios:{...fixture.scenarios,base:[p(0),,p(0)]}}),/경로/);
});

test('1121 tightest return and drawdown can bind in different paths and ties are retained',()=>{
 const scenarios={optimistic:[p(-50),p(5),p(30)],base:[p(0),p(0),p(10)],pessimistic:[p(0),p(0),p(10)]};
 const r=pairMarketPaths(outlook(3),comparePortfolioPaths({...fixture,goalPct:6,lossLimitPct:30,scenarios}));
 const hold=r.margins.find(x=>x.strategy==='hold');
 assert.equal(hold.both,3);
 assert.deepEqual(hold.goal,{points:0,scenarios:['base','pessimistic']});
 assert.deepEqual(hold.risk,{points:0,scenarios:['optimistic']});
 const other=r.margins.find(x=>x.strategy==='initial');
 approx(other.goal.points,1);approx(other.risk.points,-5);assert.equal(other.both,2);
});
test('1121 fee-only breach counts even if all cumulative endpoints recover',()=>{
 const path=[p(30),p(30),p(30)];
 const r=pairMarketPaths(outlook(3),comparePortfolioPaths({...fixture,feePct:2,lossLimitPct:0,scenarios:{base:path,pessimistic:path,optimistic:path}}));
 const x=r.margins.find(y=>y.strategy==='initial');
 assert.equal(x.both,0);assert.ok(x.goal.points>0);
 approx(x.risk.points,-100*2/1.02/1000);
 assert.deepEqual(x.risk.scenarios,['optimistic','base','pessimistic']);
});
import {compareMarketStrategies} from '../src/analysis/phase2-portfolio-paths.mjs';
test('zero outlook included, absent outlook omitted only for paired comparison',()=>{
 const record=pairMarketPaths(outlook(3),comparePortfolioPaths(fixture));
 const r=compareMarketStrategies(record,'staged','hold');
 assert.deepEqual(r.missing,['pessimistic']);assert.equal(r.cases.length,2);
 assert.equal(r.cases[1].indexReturnPct,0);approx(r.cases[1].deltaWon,62.5);
 assert.equal(record.rows.length,9);
 assert.throws(()=>compareMarketStrategies(record,'hold','hold'));
 const empty=compareMarketStrategies({rows:record.rows.map(x=>({...x,indexReturnPct:null}))},'staged','hold');
 assert.equal(empty.cases.length,0);
});
test('swapping preserves case identities and reverses all differences including fees',()=>{
 for(const months of LONG_HORIZONS){
  const record=pairMarketPaths(outlook(months),comparePortfolioPaths({...fixture,months,feePct:2}));
  const a=compareMarketStrategies(record,'initial','staged');
  record.rows.reverse();
  const b=compareMarketStrategies(record,'staged','initial');
  assert.equal(a.selectedCount,b.referenceCount);
  a.cases.forEach((x,i)=>{
   assert.equal(x.scenario,b.cases[i].scenario);
   for(const key of ['returnGap','relief','cashGap','deltaWon'])approx(x[key],-b.cases[i][key]);
  });
 }
});
import {sharedPathMonths} from '../src/analysis/phase2-portfolio-paths.mjs';
const term=months=>({...fixture,months,targetDate:outlook(months).targetDate,scenarios:structuredClone(fixture.scenarios)});
test('only shared offsets count once, including nonadjacent 12 and 36 month terms',()=>{
 const all=LONG_HORIZONS.map(term).reverse();
 const pairs=sharedPathMonths(all);
 assert.deepEqual(pairs.map(x=>[x.month,x.short,x.long]),[[2,3,6],[4,6,12],[8,12,24],[12,12,36],[24,24,36]]);
 assert.deepEqual(sharedPathMonths([term(3),term(12)]),[]);
 assert.deepEqual(sharedPathMonths(all.reverse()),pairs);
});
test('matching assumptions ignore different plan schedules and expose unrounded changes',()=>{
 const a=term(3),b=term(6);b.plan=[0,0,0];
 for(const k of Object.keys(a.scenarios))b.scenarios[k][0]={...a.scenarios[k][1]};
 b.scenarios.base[0].growth+=.00001;
 const cases=sharedPathMonths([a,b])[0].cases;
 assert.deepEqual(cases.map(x=>x.differences.length),[0,1,0]);
 approx(cases[1].differences[0].gap,.00001);
 assert.throws(()=>sharedPathMonths([a,a]));
 for(const patch of [{ticker:'SPX'},{baseDate:'2024-01-30'},{targetDate:'2024-07-29'}])
  assert.throws(()=>sharedPathMonths([a,{...b,...patch}]));
});

test('a positive valuation difference can conceal a drawdown breach while the control misses the goal',()=>{
 const record=pairMarketPaths(outlook(3),comparePortfolioPaths(fixture));
 const r=compareMarketStrategies(record,'staged','hold');
 const x=r.cases.find(x=>x.scenario==='base');
 assert.ok(x.deltaWon>0);
 assert.deepEqual(x.left,{goalMet:true,breachMonth:2,met:false});
 assert.deepEqual(x.right,{goalMet:false,breachMonth:null,met:false});
 assert.deepEqual(r.joint,{both:1,selectedOnly:0,referenceOnly:0,neither:1});
});
test('different successful strategies on the same paths remain distinguishable after swapping',()=>{
 const record=pairMarketPaths(outlook(3),comparePortfolioPaths({...fixture,lossLimitPct:32}));
 const a=compareMarketStrategies(record,'staged','hold'),b=compareMarketStrategies(record,'hold','staged');
 assert.equal(a.joint.selectedOnly,1);assert.equal(b.joint.referenceOnly,1);
 assert.deepEqual(a.cases[1].left,b.cases[1].right);
 assert.equal(Object.values(a.joint).reduce((s,n)=>s+n,0),2);
});

test('terminal differences by purchase time reconcile when strategies share or skip offsets',()=>{
 for(const feePct of [undefined,0,2]){
  const record=pairMarketPaths(outlook(3),comparePortfolioPaths({...fixture,feePct,plan:[50,30,20]}));
  for(const [left,right] of [['initial','staged'],['staged','hold'],['initial','hold']]){
   const a=compareMarketStrategies(record,left,right),b=compareMarketStrategies(record,right,left);
   for(const [i,x] of a.cases.entries()){
    const c=x.contributions,d=b.cases[i].contributions;
    approx(c.reduce((sum,r)=>sum+r.net,0),x.deltaWon);
    assert.deepEqual(c.map(r=>r.month),left==='staged'?[1,2,3]:right==='hold'?[0]:[0,1,2,3]);
    c.forEach((r,j)=>{
     approx(r.net,-d[j].net);
     if(feePct===undefined)assert.equal(r.fee,null);
     else approx(r.fee,-d[j].fee);
    });
    if(feePct===2&&left==='staged'){
     approx(c[2].net,-20*0.02/1.02);
     approx(c[2].fee,20*0.02/1.02);
    }
   }
  }
 }
});
test('no investable cash leaves no fictitious lot and a zero index remains comparable',()=>{
 const r=pairMarketPaths(outlook(3),comparePortfolioPaths({...fixture,reserveFloor:200}));
 const x=compareMarketStrategies(r,'initial','staged');
 assert.equal(x.cases.length,2);
 for(const c of x.cases)assert.deepEqual(c.contributions,[]);
});
