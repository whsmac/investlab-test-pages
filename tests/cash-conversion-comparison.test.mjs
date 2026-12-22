import test from 'node:test';import assert from 'node:assert/strict';import {compareCashConversion} from '../src/analysis/cash-conversion-comparison.mjs';
const a={complete:true,mode:'USD',selected:'ALL',total:1000,rows:[{kind:'security',ticker:'TSLA',quantity:2,amount:600},{kind:'security',ticker:'USD',quantity:3,amount:200},{kind:'cash',ticker:null,amount:200}]};
const opts={target:'ALL_SECURITIES',conversionPct:25,declinePct:-20,reboundPct:15};
test('all securities conversion preserves initial total and compares independent scenarios',()=>{const before=structuredClone(a),r=compareCashConversion(a,opts);assert.equal(r.converted,200);assert.equal(r.afterCash,400);assert.equal(r.remaining,600);assert.equal(r.decline.holdValue,840);assert.equal(r.decline.convertedValue,880);assert.equal(r.decline.lossAvoided,40);assert.equal(r.rebound.holdValue,1120);assert.equal(r.rebound.convertedValue,1090);assert.equal(r.rebound.upsideForgone,30);assert.equal(r.canPost,false);assert.equal(r.executionEnabled,false);assert.deepEqual(a,before);});
test('single selected security incl USD ETF distinct from cash, other assets fixed',()=>{const r=compareCashConversion(a,{...opts,target:'USD',conversionPct:50});assert.equal(r.converted,100);assert.equal(r.afterCash,300);assert.equal(r.decline.holdValue,960);assert.equal(r.decline.convertedValue,980);assert.equal(r.rebound.upsideForgone,15);});
test('zero and full conversion, no negative values on complete loss',()=>{const z=compareCashConversion(a,{...opts,conversionPct:0}),f=compareCashConversion(a,{...opts,conversionPct:100,declinePct:-100});assert.equal(z.decline.holdValue,z.decline.convertedValue);assert.equal(f.decline.holdValue,200);assert.equal(f.decline.convertedValue,1000);assert.equal(f.rebound.convertedValue,1000);});
test('incomplete allocation and invalid target/rates rejected',()=>{for(const d of [{...a,complete:false},{...a,total:999},{...a,rows:[...a.rows,{kind:'cash',amount:1}]}])assert.throws(()=>compareCashConversion(d,opts));for(const x of [{target:'NDX'},{conversionPct:101},{conversionPct:null},{declinePct:1},{declinePct:-101},{reboundPct:-1},{reboundPct:Infinity}])assert.throws(()=>compareCashConversion(a,{...opts,...x}));});
test('cash remains out during rebound, with no compounding on unrelated positions',()=>{
 const r=compareCashConversion(a,{...opts,target:'TSLA'}),s=r.sequential;
 assert.deepEqual([s.holdValue,s.convertedValue,s.difference,s.missedRebound,s.recoveryPct],[952,964,12,18,25]);
 assert.equal(r.decline.lossAvoided-s.missedRebound,s.difference);
 assert.equal(s.convertedValue-s.holdValue,s.difference);
});
test('recovery at par, overshoot and total loss retain signed differences',()=>{
 const run=(declinePct,reboundPct,conversionPct=25)=>compareCashConversion(a,{...opts,declinePct,reboundPct,conversionPct}).sequential;
 assert.equal(run(-20,25).convertedValue,1000);
 assert.equal(run(-20,50).difference,-40);
 const loss=run(-100,1000,100);
 assert.deepEqual([loss.holdValue,loss.convertedValue,loss.recoveryPct,loss.missedRebound],[200,1000,null,0]);
 assert.equal(run(-30,15,0).holdValue,run(-30,15,0).convertedValue);
});
