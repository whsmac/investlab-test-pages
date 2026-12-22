import test from 'node:test';import assert from 'node:assert/strict';
import {reviewAiInflationPressures} from '../src/analysis/phase2-ai-inflation-pressure-review.mjs';
const qs=['2024-Q1','2024-Q2','2024-Q3','2024-Q4'],ts=['2024-04-15T00:00:00Z','2024-07-15T00:00:00Z','2024-10-15T00:00:00Z','2025-01-15T00:00:00Z'];
const windows=()=>qs.slice(1).map((quarter,i)=>({quarter,anchorAt:ts[i+1]}));
const record=(s,quarter,i,value,extra={})=>({id:s+i,seriesId:s,quarter,publishedAt:ts[i],availableAt:ts[i],value,sourceUrl:'https://example.org/'+s+i,sourceVersion:'v1',...extra});
function packet(){
 const prod=[['a','adoption','percent-of-declared-population'],['p','productivity','output-per-hour-index'],['g','gdp','real-gdp-index']].map(([id,role,unit])=>({id,role,unit,scopeId:id==='g'?'US-national':'scope',definitionId:id+'-v1',seasonalAdjustment:'SA'}));
 const demand=[['capex','data-center-capex','nominal-usd-quarter-flow'],['power','electricity-demand','mwh-quarter-flow'],['demand','ai-service-demand','task-count-quarter-flow'],['price','ai-processing-price','usd-per-task'],['funding','funding-rate','annual-rate-bp'],['chips','semiconductor-price','price-index']].map(([id,role,unit])=>({id,role,unit,scopeId:id==='chips'?'US-national':'scope',definitionId:id+'-v1',qualityProtocolId:id+'-q1',seasonalAdjustment:'SA'}));
 const prices=['core-cpi','core-pce'].map(role=>({id:role,role,definitionId:role+'-v1',unit:'price-index',scopeId:'US-national',seasonalAdjustment:'SA',aggregation:'quarterly-average-declared'}));
 return {format:'INVESTLAB_AI_INFLATION_PRESSURE_LOCAL_V1',productivity:{format:'INVESTLAB_AI_PRODUCTIVITY_ASSOCIATION_LOCAL_V1',classification:'synthetic',design:{scopeId:'scope',lags:[0],windows:windows()},series:prod,records:prod.flatMap((s,j)=>qs.map((q,i)=>record(s.id,q,i,[[10,11,12,13],[100,102,104,106],[100,101,102,103]][j][i])))},demand:{format:'INVESTLAB_AI_DEMAND_COST_INFLATION_LOCAL_V1',classification:'synthetic',design:{scopeId:'scope',lags:[0],windows:windows()},series:demand,records:demand.flatMap((s,j)=>qs.map((q,i)=>record(s.id,q,i,[[100,120,140,160],[100,110,120,130],[10,20,30,40],[10,8,6,4],[400,425,450,475],[100,102,104,106]][j][i],{observationType:'observed-declared',qualityProtocolId:s.qualityProtocolId})))},inflation:{series:prices,records:prices.flatMap((s,j)=>qs.map((q,i)=>record(s.id,q,i,[[100,101,104,105],[100,104,105,106]][j][i])))}};
}
const run=(p=packet(),asOf='2025-02-01T00:00:00Z')=>reviewAiInflationPressures(p,{consent:true,asOf});
test('opposing patterns coexist, common denominators and separate CPI/PCE counterexamples',()=>{const x=run();assert.equal(x.commonCount,2);assert.deepEqual(x.patterns,{both:2,downwardOnly:0,upwardOnly:0,neither:0});assert.equal(x.audit[1].downward.consecutiveQuarters,2);assert.equal(x.priceContext[0].downwardCounterexamples,1);assert.equal(x.priceContext[1].upwardCounterexamples,2);assert.equal(x.netPressureScoreComputed,false);assert.equal(x.causalEffectVerified,false);});
test('missing pressure or inflation evidence never becomes neither or a normal observation',()=>{const p=packet();p.demand.records.find(r=>r.id==='price2').value=null;const x=run(p);assert.equal(x.audit[1].downward.status,'unavailable');assert.equal(x.audit[1].downward.consecutiveQuarters,null);assert.equal(x.commonCount,0);assert.equal(x.patterns.neither,0);});
test('future revision cannot leak and explicit missing latest excluded',()=>{const p=packet(),before=run(p).audit[1];p.inflation.records.push({...p.inflation.records.find(r=>r.id==='core-cpi2'),id:'later',publishedAt:'2024-10-16T00:00:00Z',availableAt:'2024-10-16T00:00:00Z',value:null});const x=run(p);assert.deepEqual(x.audit[1],before);assert.equal(x.audit[2].prices[0].status,'excluded');});
test('gap breaks persistence and pending remains unscored',()=>{const p=packet();p.productivity.design.windows.splice(1,1);p.demand.design.windows.splice(1,1);assert.equal(run(p).audit[1].downward.consecutiveQuarters,1);assert.equal(run(packet(),'2024-11-01T00:00:00Z').audit[2].status,'pending');});
test('reject mismatched anchor, no zero lag, incorrect price unit and no consent',()=>{for(const mutate of [p=>p.demand.design.windows[0].anchorAt='2024-07-16T00:00:00Z',p=>p.demand.design.lags=[1],p=>p.inflation.series[0].unit='percent',p=>p.inflation.series[0].scopeId='scope']){const p=packet();mutate(p);assert.throws(()=>run(p));}assert.throws(()=>reviewAiInflationPressures(packet(),{asOf:'2025-02-01T00:00:00Z'}));});

import {inflationDirectionPairs} from '../src/analysis/phase2-ai-inflation-pressure-review.mjs';
test('counterexamples are paired once and flat acceleration is not a reversal',()=>{
 const x=run(),[both]=inflationDirectionPairs(x);
 assert.equal(both.quarters.length,2);
 assert.equal(both.opposite.length,1);
 assert.equal(both.opposite[0].cpi,'accelerating');
 assert.equal(both.decelerating,1);
 const p=packet();
 for(const r of p.inflation.records)if(r.seriesId==='core-cpi')r.value=100;
 const [flat]=inflationDirectionPairs(run(p));
 assert.equal(flat.oneFlat,2);
 assert.equal(flat.opposite.length,0);
});
