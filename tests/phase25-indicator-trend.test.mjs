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

test('prior display follows the selected edition, units and verified comparison edge',async()=>{
 const {inputRoutes,displayComparisonContext}=await import('../src/phase25/input-routes.mjs');
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const rows=inputRoutes({used:[],excluded:[]},true,{},date);
 const read=(id,plot=referencePlot(id,date))=>displayComparisonContext(rows.find(r=>r.route.id===id),date,plot);
 assert.match(read('sofr'),/2026-12-24 4.22 % · 전일 대비 아님/);
 assert.match(read('institutional_buying'),/추정 · 2026-12-16 28.192/);
 assert.match(read('nand_price'),/2026-12-14 9.375 USD\/wafer/);
 assert.equal(read('cpi_core'),undefined);
 assert.equal(read('dram_price'),undefined);
 const plot=structuredClone(referencePlot('sofr',date));
 const last=plot.samples.at(-1);
 assert.equal(read('sofr',{...plot,lines:{bp:plot.lines['%']}}),undefined);
 last.release={day:'2026-12-30'};
 assert.equal(read('sofr',plot),undefined);
 last.release=null;
 last.value=plot.lines['%'][plot.labels.length-1]=4.27;
 assert.equal(read('sofr',plot),undefined);
});

test('카드 축약 그래프의 단위와 전체 관측값이 상세 이력과 일치해야 한다',()=>{
 const values=chart.lines.close;
 const samples=chart.labels.map((date,i)=>({date,value:values[i]}));
 const trace=(unit,id,shown,points=samples)=>trendPoints({...chart,lines:{[unit]:values},samples:points},date,'1,000.12 '+shown,id);
 assert.ok(trace('%','us10y','%'));
 assert.equal(trace('bp','us10y','%'),undefined);
 assert.equal(trace('%','us10y','%',[samples[0],samples[2],samples[2]]),undefined);
 assert.equal(trace('%','us10y','%',[{...samples[0],value:980},...samples.slice(1)]),undefined);
 assert.ok(trace('USD 십억','m2','십억 USD'));
 const quote='USD (공개 호가 세션 평균)';
 assert.ok(trace('USD/칩','dram_price',quote));
 assert.ok(trace('USD/wafer','nand_price',quote));
 assert.equal(trace('USD/wafer','dram_price',quote),undefined);
 assert.equal(trace('USD/칩','nand_price',quote),undefined);
});
