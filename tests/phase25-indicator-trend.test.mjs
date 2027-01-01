import test from 'node:test';
import assert from 'node:assert/strict';
import {trendPoints,policyRange,priorQuote} from '../src/phase25/indicator-trend.mjs';

const date='2026-12-29';
const chart={labels:['2026-12-25','2026-12-28',date],lines:{close:[990,1010,1000.124]},breaks:[false,true,false]};
test('trace preserves calendar spacing, breaks and displayed rounding',()=>{
 const points=trendPoints(chart,date,'1,000.12 USD');
 assert.deepEqual(points.map(p=>p.x),[2,149,198]);
 assert.deepEqual(points.map(p=>p.start),[true,true,false]);
 assert.deepEqual(trendPoints({...chart,lines:{rate:[0,0,0]}},date,'0%').map(p=>p.y),[22,22,22]);
});
test('omit unaligned dates, values, multiple series and incomplete observations',()=>{
 assert.equal(trendPoints(chart,'2026-12-30','1,000.12 USD'),undefined);
 assert.equal(trendPoints(chart,date,'1,000.13 USD'),undefined);
 for(const lines of [{a:[1,1000.124]},{a:[1,null,1000.124]},{...chart.lines,b:[1,2,3]}]){
  assert.equal(trendPoints({...chart,lines},date,'1,000.12 USD'),undefined);
 }
});

test('policy limits share a scale and end on the decision effective date',()=>{
 const data={labels:[...chart.labels,'2026-12-30'],lines:{'하한 %':[3.75,3.75,4,4],'상한 %':[4,4,4.25,4.25]}};
 const [lower,upper]=policyRange(data,date,'4.00~4.25%');
 assert.equal(lower.length,3);
 assert.equal(lower[2].y,upper[0].y);
 assert.equal(policyRange(data,date,'4.00~4.50%'),undefined);
});

test('two quotes require the same displayed amount and both dated samples',()=>{
 const labels=['2026-12-22',date],USD=[39247,47811];
 const data={labels,lines:{USD},samples:labels.map((date,i)=>({date,value:USD[i]}))};
 const quote=display=>priorQuote('gpu_price',data,date,display);
 assert.equal(quote('H100 · 47,811 USD/card'),'2026-12-22 호가 39,247 USD/card');
 assert.equal(quote('H100 · 147,811 USD/card'),undefined);
 data.samples[0].comparisonHold='다른 제품';
 assert.equal(quote('H100 · 47,811 USD/card'),undefined);
});
