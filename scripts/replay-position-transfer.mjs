import assert from 'node:assert/strict';
import {historicalInputs,positionTotals} from '../src/analysis/phase2-portfolio-valuation.mjs';
import {buildPortfolioAllocation} from '../src/ui/pilot-portfolio-allocation.mjs';
import {makePositionTransfer,readPositionTransfer} from '../src/analysis/phase2-position-transfer.mjs';
import {comparePortfolioPaths} from '../src/analysis/phase2-portfolio-paths.mjs';
const asOf='2024-01-31';
const data={version:1,accounts:[{id:'a',name:'first'},{id:'b',name:'second'}],entries:[
 {id:'1',accountId:'a',type:'OPEN',symbol:'TSLA',qty:300,price:100,date:asOf},
 {id:'2',accountId:'a',type:'DEPOSIT',currency:'KRW',amount:25000000,date:asOf},
 {id:'3',accountId:'b',type:'DEPOSIT',currency:'KRW',amount:5000000,date:asOf},
 {id:'4',accountId:'a',type:'DEPOSIT',currency:'KRW',amount:4000000,date:'2024-02-01'}]};
const before=structuredClone(data);
const history=historicalInputs({data,prices:new Map([['TSLA',{kind:'historical_close',currency:'USD',date:asOf,close:200}]]),fx:1250,fxDate:asOf,asOf});
const all=buildPortfolioAllocation({...history,selected:'ALL'});
assert.equal(all.total,105000000);
const selected=buildPortfolioAllocation({...history,selected:'a'});
const packet=makePositionTransfer(selected,asOf,new Map([['TSLA','growth']]));
const {draft,expected}=readPositionTransfer(packet.text,asOf);
const {totals:{cash,...assets},total}=positionTotals(draft,asOf,expected);
assert.equal(total,100000000);
assert.equal(cash,25000000);
const path=growth=>Array.from({length:3},()=>({growth,defensive:0,leveraged:0}));
const scenarios={optimistic:path(25),base:path(0),pessimistic:path(-25)};
const result=comparePortfolioPaths({ticker:'NDX',baseDate:asOf,months:3,assets,cash,reserveFloor:10000000,
 goalPct:5,lossLimitPct:30,buyAsset:'growth',plan:[50,50,0],scenarios});
for(const {scenario,strategies} of result.results){
 const value=name=>strategies.find(s=>s.strategy===name).finalValue;
 const change=scenarios[scenario][2].growth/100;
 assert.equal(value('hold'),total+75000000*change);
 assert.equal(value('initial'),total+90000000*change);
 console.log(scenario,value('hold'),value('initial'),value('hold')-value('initial'));
}
assert.deepEqual(data,before);
