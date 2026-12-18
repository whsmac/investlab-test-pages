import test from 'node:test';import assert from 'node:assert/strict';
import {buildTechnicalFeatures,compareTechnicalPatterns} from '../src/analysis/technical-patterns.mjs';
import {ADVANCED_PATTERN_FACTORS,compareAdvancedPatternFactors} from '../src/analysis/phase2-advanced-pattern-factors.mjs';
const rows=[];let price=100,d=new Date('2018-01-01T00:00:00Z');
for(let i=0;i<500;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);price*=1+[.01,-.005,.02,-.01,.005,-.04,.02,.01,.003,-.01][i%10];rows.push({date:d.toISOString().slice(0,10),close:price,volume:100+i%13});d.setUTCDate(d.getUTCDate()+1);}
const opt={asOf:rows.at(-1).date,queryEnd:rows.at(-1).date,window:20,horizon:20,priceBasis:'split_adjusted_close',maPeriods:[5,20],maxMatches:5,minMatches:3};
test('strict selected factors govern actual distance and fail closed without required inputs',()=>{
 const features=buildTechnicalFeatures(rows,{maPeriods:opt.maPeriods});assert.equal(ADVANCED_PATTERN_FACTORS.length,8);
 const run=selected=>compareAdvancedPatternFactors(features,selected,opt);
 const price=run(['price']);assert.deepEqual(price.weights,{price:1,gap:0,slope:0,order:0,volume:0});
 const ma=run(['moving-average']);assert.equal(ma.weights.price,0);assert.ok(ma.weights.gap>0&&ma.weights.slope>0&&ma.weights.order>0);assert.equal(ma.weights.volume,0);
 const vol=run(['volume']);assert.equal(vol.weights.volume,1);assert.equal(vol.weights.price,0);assert.ok(price.matches.length&&ma.matches.length&&vol.matches.length);
 for(const res of [price,ma,vol])for(const m of res.matches){assert.ok(m.outcomeEnd<res.queryStart);const expected=Object.entries(res.weights).reduce((sum,[k,w])=>sum+w*(m.components[k]??0),0);assert.ok(Math.abs(m.distancePct-expected)<1e-8);}
 assert.deepEqual(run(['price','macro']).matches,[]);assert.equal(run(['price','macro']).status,'UNCONNECTED_FACTORS');
 assert.equal(compareAdvancedPatternFactors(features,['price','volume'],{...opt,priceBasis:'index_close'}).status,'MISSING_SELECTED_FEATURES');
 const missing=features.map((f,i)=>i===499?{...f,gap:{...f.gap,20:null}}:f);assert.equal(compareAdvancedPatternFactors(missing,['price','moving-average'],opt).status,'MISSING_SELECTED_FEATURES');
 assert.throws(()=>run([]));assert.throws(()=>run(['price','price']));
 const baseline=compareTechnicalPatterns(features,{...opt,method:'price'});assert.deepEqual(price.matches,baseline.matches);
});
