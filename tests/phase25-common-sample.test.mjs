import test from 'node:test';
import assert from 'node:assert/strict';
import {commonSample} from '../scripts/phase25-common-sample.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {storedCloseReference} from '../src/phase25/reference-history.mjs';
import {inputRoutes} from '../src/phase25/input-routes.mjs';

test('shared evaluation requires identical dates and reported closes, without held windows',()=>{
 const sample={asOf:'2026-11-02',date:'2026-12-01',base:90,predicted:101,actual:100};
 const series=['a','b','c'].map(id=>({id,horizon:20,samples:[{...sample}]}));
 const run=()=>commonSample(series,['a','b','c'],20);
 series[0].samples.push({...sample,asOf:'2026-10-01',date:'2026-10-30',predicted:70});
 assert.equal(run().n,1);
 assert.equal(run().hold,10);
 assert.equal(run().scores[0].error,1);
 series[1].samples[0].actual++;
 assert.throws(run,/종가/);
 series[1].samples=[];
 assert.equal(run().n,0);
});
test('three stored price routes provide reported references without changing model inputs',()=>{
 const date='2026-12-29',ids=['us10y','sp500','wti'];
 const items=new Map(ids.map(id=>[id,{...byId.get(id),estimated:false,rows:[
  {date:'2026-12-28',value:4},{date,value:5},{date:'2026-12-30',value:100}
 ]}]));
 const rows=inputRoutes({used:[],excluded:[]},true,{items},date);
 for(const id of ids){
  const row=rows.find(r=>r.route.id===id);
  assert.equal(row.input,undefined);
  assert.equal(row.reference.kind,'보고');
  assert.equal(row.reference.chart.samples.at(-1).value,5);
  assert.match(row.reference.chart.samples.at(-1).role,/참고/);
  assert.match(row.reference.changeLabel,id==='us10y'?/100 bp/:/\+1 /);
  const item=items.get(id),ref=fields=>storedCloseReference(id,{...item,...fields},date);
  assert.equal(ref({private:true}),undefined);
  assert.equal(ref({estimated:true}),undefined);
  assert.equal(ref({rows:[{date,value:5,ticker:'wrong'}]}),undefined);
  assert.equal(ref({rows:[{date,value:5},{date,value:6}]}),undefined);
  assert.ok(ref({rows:[{date,value:5}]}).comparisonHold);
 }
});

import {withStoredComparison} from '../src/phase25/reference-history.mjs';
test('FX and Nasdaq supplemental changes require matching editions and intact pairs',()=>{
 const date='2026-12-29',before='2026-12-28';
 const quotes=[{date:before,value:101},{date,value:100}];
 const ndx={...byId.get('nasdaq100'),estimated:false,rows:quotes};
 const original={date,display:'100.00 pt',comparisons:[],source:'Nasdaq'};
 const read=ref=>withStoredComparison('nasdaq100',ref,ndx,null,date);
 assert.match(read(original).changeLabel,/Yahoo Finance/);
 assert.equal(read({...original,display:'100.01 pt'}).changeLabel,undefined);
 assert.equal(read({...original,conflict:true}).changeLabel,undefined);
 const source='Yahoo Finance KRW=X',fx={yahooEvidence:quotes.map(r=>({...r,source}))};
 const rate=()=>withStoredComparison('usdkrw',{source,date,display:'100.00 KRW/USD'},null,fx,date);
 assert.match(rate().changeLabel,/-1 KRW/);
 fx.yahooEvidence[1].breakBefore=true;
 assert.equal(rate().changeLabel,undefined);
});
