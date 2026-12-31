import test from 'node:test';
import assert from 'node:assert/strict';
import {trendPoints} from '../src/phase25/indicator-trend.mjs';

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
