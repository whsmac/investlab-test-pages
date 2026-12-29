import test from 'node:test';
import assert from 'node:assert/strict';
import {valuationSignals} from '../src/phase25/session-valuation.mjs';
import {FED_PE_REPORT_URL} from '../src/market/phase15-account-fsr.mjs';
import {SOX_PE_REPORT_SOURCES} from '../src/market/phase15-sox-public-pe-reference.mjs';
import {GPU_POET_MONTHLY_COORDS} from '../src/market/phase15-gpu-poet-monthly-local-report.mjs';

function fixture(){
 const fed={status:'ready',summary:{verified:true,first:'1990-01-01',last:'2026-10-01',count:442,
  declaredMedian:15.96,dataClose:'2026-10-28'},view:{latest:{date:'2026-10-01',sourceUrl:FED_PE_REPORT_URL,value:18}}};
 const sox={status:'ready',rows:['2026-06-22','2026-12-07'].map((period,i)=>({
  ...SOX_PE_REPORT_SOURCES.corgi,edition:'corgi',precision:'day',period,unit:'x',kind:'point',
  classification:'reported-consensus-forward-pe',value:20-i
 })).concat(Array.from({length:7},()=>({edition:'other'})))};
 const gpu={status:'ready',rows:GPU_POET_MONTHLY_COORDS.map((r,i)=>({...r,summaryUsd:100+i,minDayUsd:90,maxDayUsd:130}))};
 return {fed,sox,gpu};
}
const read=r=>valuationSignals(r,new Date('2026-12-29T12:00Z'));
test('three distinct owner-only assumptions project directions without prices or month interpolation',()=>{
 const f=fixture(),signals=read(f);
 assert.deepEqual(signals.map(s=>[s.id,s.date,s.sign]),[
  ['sp500_forward_pe','2026-10-28',-1],['sox_forward_pe','2026-12-07',1],['gpu_price','2026-11',1]]);
 assert.ok(signals.every(s=>!('value' in s)&&!('rows' in s)));
 f.gpu.rows.at(-1).summaryUsd=91;
 assert.deepEqual(read(f),signals);
 assert.deepEqual(valuationSignals(f,new Date('2026-12-30')),[]);
});
test('missing or unverifiable evidence only drops the affected signal',()=>{
 for(const edit of [r=>r.fed.summary.verified=false,r=>r.fed.view.latest.value=NaN,r=>r.fed.summary.count--,
  r=>r.sox.rows[0].precision='month',r=>r.sox.rows[1].kind='period-average',r=>r.sox.rows[1].url='wrong',
  r=>r.gpu.rows.at(-2).status='partial-month',r=>r.gpu.rows.reverse(),r=>r.gpu.rows.at(-2).summaryUsd=0,
  r=>delete r.sox]){
  const f=fixture();edit(f);assert.equal(read(f).length,2);
 }
});
