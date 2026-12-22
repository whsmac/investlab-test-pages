import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewLongScenarioRisk} from '../src/analysis/phase2-long-scenarios.mjs';
import {structuralPace} from '../src/analysis/phase2-structural-period-compare.mjs';
const context={ticker:'NDX',baseDate:'2024-12-31',months:6};
const binding={seriesId:'I13',sourceId:'example',unit:'bp',maxAgeDays:10};
const row=(observationDate,value,when=observationDate,versionId='v1')=>({
 seriesId:'I13',sourceId:'example',observationDate,value,versionId,publishedAt:when+'T12:00:00Z',availableAt:when+'T12:00:00Z',evidenceRef:'example',firstAvailableVerified:true
});
function get(records){
 const packet={format:'INVESTLAB_LONG_RISK_LOCAL_V1',kind:'synthetic',ticker:'NDX',asOf:'2024-12-31T18:00:00Z',bindings:[binding],records};
 return structuralPace(reviewLongScenarioRisk(context,packet,{consent:true}).structuralPeriods);
}
const samples=[row('2023-12-31',9),row('2024-06-30',11),row('2024-09-30',13),row('2024-12-31',10)];
test('adjacent changes use distinct historical vintages and actual elapsed calendar days',()=>{
 const [x]=get([...samples,row('2024-09-30',40,'2024-10-10','v2')]);
 assert.equal(x.trend,'reversed');
 assert.equal(x.prior.speed,60/92);
 assert.equal(x.recent.speed,-90/92);
 assert.equal(x.early.days,182);
 assert.equal(x.prior.to,x.recent.from);
});
test('missing endpoint stops both adjoining intervals and preserves earlier one',()=>{
 const [x]=get(samples.filter(r=>r.value!==13));
 assert.equal(x.trend,'missing');
 assert.equal(x.prior,null);assert.equal(x.recent,null);assert.ok(x.early);
 assert.deepEqual(get([]),[]);
});
test('zero is observed, increasing pace and fading pace differ',()=>{
 for(const [value,expected] of [[13,'flat'],[14,'slower'],[15,'steady'],[16,'faster'],[0,'reversed']]){
  assert.equal(get([...samples.slice(0,3),row('2024-12-31',value)])[0].trend,expected);
 }
});
