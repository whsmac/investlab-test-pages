import test from 'node:test';
import assert from 'node:assert/strict';
import {valuationSignal,valuationAvailableAt,valuationExpiresAt} from '../src/phase25/valuation-signal.mjs';
import {inflationBreadth} from '../src/phase25/inflation-breadth.mjs';
import {readIssues} from '../src/phase25/records.mjs';
import {models} from '../src/analysis/phase25-market-forecast.mjs';

test('only dated XTB comparisons after receipt and before the next close',()=>{
 const signal=at=>valuationSignal('2026-12-28','2026-12-29',new Date(at));
 assert.equal(signal(Date.parse(valuationAvailableAt)-1),null);
 assert.equal(signal(valuationExpiresAt),null);
 const s=signal(valuationAvailableAt);
 assert.deepEqual(s.fields,[16.8,18.2]);
 assert.equal(s.sign,-1);
 assert.equal(s.estimated,true);
 assert.equal(valuationSignal('2026-12-29','2026-12-29',new Date(valuationAvailableAt)),null);
});

test('reject stale valuation issues even when reloaded after the review day',()=>{
 const r={date:'2026-12-28',model:models.datedValuation,symbol:'NDX',inputs:['nasdaq100_forward_pe'],
  values:[100,101],availableAt:valuationAvailableAt,created:valuationAvailableAt};
 const read=patch=>readIssues(JSON.stringify([{...r,...patch}])).records.length;
 assert.equal(read({}),1);
 assert.equal(read({created:valuationExpiresAt}),0);
 assert.equal(read({availableAt:null}),0);
 assert.equal(read({inputs:[]}),0);
});

test('six inflation series must agree on a complete month with contiguous market data',()=>{
 const held=['cpi','ppi','pce'].flatMap(f=>['headline','core'].map(k=>({id:f+'_'+k,source:f,classification:'보고',
  priceHistory:[{period:'2026-11',mom:'상승',annual:null}]})));
 const market={months:new Map([['2026-10','a'],['2026-11','b']]),prices:new Map([['a',{block:1,ndx:1,spx:1}],['b',{block:1,ndx:2,spx:3}]])};
 const run=()=>inflationBreadth(held,market);
 assert.equal(run().results.length,1);
 assert.equal(run().results[0].counts[0].up,1);
 market.prices.get('b').block=2;assert.equal(run(),null);
 market.prices.get('b').block=1;
 held[0].priceHistory.push(held[0].priceHistory[0]);assert.equal(run(),null);
 held.shift();assert.equal(run(),null);
});

test('expiry uses one local callback even when a suspended tab returns twice',async()=>{
 const {watchModel}=await import('../src/phase25/model-window.mjs');
 const host=new EventTarget(),view=new EventTarget();
 let now=Date.parse(valuationExpiresAt)-100,calls=0,task;
 host.setTimeout=(f,ms)=>{task=f;assert.equal(ms,100);return 1;};
 host.clearTimeout=()=>{};
 watchModel('datedValuation',()=>calls++,view,host,{now:()=>now});
 assert.equal(calls,0);
 now+=100;
 host.dispatchEvent(new Event('pageshow'));
 view.dispatchEvent(new Event('visibilitychange'));
 task();
 assert.equal(calls,1);
});
