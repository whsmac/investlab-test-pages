import test from 'node:test';
import assert from 'node:assert/strict';
import {portfolioStress,STRESS_PRESETS} from '../src/analysis/portfolio-stress.mjs';
const a={complete:true,mode:'USD',total:1000,rows:[{kind:'security',ticker:'USD',amount:400},{kind:'security',ticker:'TSLA',amount:300},{kind:'cash',amount:300}]};
test('cash unchanged and shocks applied directly to position values, all presets',()=>{
 const original=structuredClone(a);
 for(const p of STRESS_PRESETS){const x=portfolioStress(a,{common:p});assert.equal(x.after,1000+700*p/100);assert.equal(x.change,700*p/100);assert.ok(Math.abs(x.changePct-.7*p)<1e-10);assert.equal(x.rows[2].after,300);}
 const x=portfolioStress(a,{common:-10,overrides:{USD:-50,TSLA:20}});assert.equal(x.after,860);assert.equal(x.change,-140);
 assert.deepEqual(a,original);
});
test('incomplete valuations, invalid shocks and unknown tickers fail closed',()=>{
 assert.equal(portfolioStress({...a,complete:false}).status,'UNAVAILABLE');
 assert.equal(portfolioStress({...a,total:0}).after,null);
 assert.equal(portfolioStress(a,{common:-100}).after,300);
 assert.throws(()=>portfolioStress(a,{common:-101}));assert.throws(()=>portfolioStress(a,{overrides:{ZZZ:-10}}));assert.throws(()=>portfolioStress({...a,total:999}));
 const krw={...a,mode:'KRW',total:1300000,rows:a.rows.map(r=>({...r,amount:r.amount*1300}))};assert.equal(portfolioStress(krw).after,1209000);
});
