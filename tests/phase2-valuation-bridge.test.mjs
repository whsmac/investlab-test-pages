import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewSecurityPaths,SECURITY_PATH_FORMAT} from '../src/analysis/phase2-security-paths.mjs';
import {connectValuations} from '../src/analysis/phase2-valuation-bridge.mjs';
import {compareAllocationStrategies,compareAllocationFeePaths} from '../src/analysis/phase2-allocation-strategies.mjs';
const basis={ticker:'NDX',baseDate:'2024-01-01',months:3};
const all=f=>Object.fromEntries(['optimistic','base','pessimistic'].map((s,i)=>[s,f(i)]));
const packet={format:SECURITY_PATH_FORMAT,...basis,fxKrwPerUsd:1000,cashKrw:200,cashUsd:0,
 instruments:[{id:'A',currency:'KRW',quantity:8,price:100,mode:'direct',leverage:null}],
 scenarios:all(()=>[{date:'2024-04-01',fxKrwPerUsd:1000,returnsPct:{A:75}}]),
 history:[{date:'2023-12-01',valueKrw:750,externalNetFlowKrw:null},{date:'2024-01-01',valueKrw:1000,externalNetFlowKrw:200}]};
const input={...basis,assets:{growth:600,defensive:100,leveraged:100},cash:200,reserveFloor:50,
 goalPct:10,lossLimitPct:30,buyAsset:'growth',plan:[0,0,0],scenarios:all(i=>[1,2,3].map(()=>({growth:20-i*20,defensive:0,leveraged:0})))};
const config={fixedCashPct:20,riskCashPct:{low:10,neutral:20,high:40},dipThresholds:[10,20],mixWeights:{growth:40,defensive:30,leveraged:10,cash:20},rebalanceEvery:1,riskStates:all(()=>['low','neutral','high'])};
const review=p=>reviewSecurityPaths(p,{...basis,consent:true});
const r=review(packet),a=compareAllocationStrategies(input,config);
test('separates net contributions from past change and uses only the common allocation paths',()=>{
 const b=connectValuations(r,a,true);
 assert.deepEqual([b.opening,b.net,b.past,b.closing,b.pastReturnPct],[750,200,50,1000,null]);
 assert.equal(b.rows.length,18);assert.equal(b.feePct,null);
 assert.deepEqual(b.rows.filter(x=>x.strategy==='hold').map(x=>x.future),[120,0,-120]);
 assert.equal(b.rows.every(x=>x.path.length===3&&x.final===x.path[2].value),true);
});
test('explicit zero and withdrawals stay distinct, transaction costs already deducted once',()=>{
 const net=compareAllocationFeePaths(input,config,{feePct:1,consent:true});
 for(const flow of [0,-150]){
  const h=review({...packet,history:[packet.history[0],{...packet.history[1],externalNetFlowKrw:flow}]});
  const b=connectValuations(h,net,true);
  assert.equal(b.net,flow);assert.equal(b.past,250-flow);
  assert.equal(b.rows[1].future,net.results[0].strategies[1].finalValue-1000);
 }
});
test('refuse stale, unconsented, mismatched and baseline-only inputs',()=>{
 for(const patch of [{ticker:'SPX'},{total:900},{months:6},{baseDate:'2024-01-02'},{targetDate:'2024-04-02'}])
  assert.throws(()=>connectValuations(r,{...a,...patch},true));
 assert.throws(()=>connectValuations(r,a,false));
 assert.throws(()=>connectValuations(r,null,true));
 assert.throws(()=>connectValuations(review({...packet,history:[{...packet.history[1],externalNetFlowKrw:null}]}),a,true));
});
