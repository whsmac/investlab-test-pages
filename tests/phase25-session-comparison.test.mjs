import {periodDates} from './phase25-period-fixture.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sessionComparison} from '../src/phase25/session-comparison.mjs';
import {LOCAL_HISTORY_SPECS} from '../src/market/phase15-local-history-compare.mjs';
import {trackerDefinitions,weigh} from '../src/phase25/tracker-model.mjs';

function fixture(){
 const dates=[];
 for(let t=Date.parse('2026-12-28');dates.length<760;t-=86400000){
  const date=new Date(t);
  if([0,6].includes(date.getUTCDay())||(date.getUTCDate()===1&&date.getUTCMonth()<11))continue;
  dates.unshift(date.toISOString().slice(0,10));
 }
 dates[0]='2023-12-15';
 const rows=dates.map((date,i)=>({date,close:2000+i*.1}));
 const items=new Map(['us10y','sp500','nasdaq100'].map(id=>[id,{
  ...trackerDefinitions.find(d=>d.id===id),status:'정상',estimated:false,
  rows:rows.map(r=>({date:r.date,value:r.close,source:'test'}))
 }]));
 const chunks=['giw-nasdaq-b195','giw-sox-b195','fred-dow-b194'].map(key=>{
  const {source,url}=LOCAL_HISTORY_SPECS[key];
  return {key,proof:key.startsWith('giw')?'giw-sheet':'exact-receipt',
   rows:dates.map((date,i)=>({date,value:i===759?1:100+i,source,sourceUrl:url}))};
 });
 return {market:{indices:new Map([['NDX',rows],['SPX',structuredClone(rows)]]),items},chunks};
}
test('personal comparison changes case weights without exposing prices or mutating market',()=>{
 const {market,chunks}=fixture();
 const original=structuredClone(market);
 const result=sessionComparison(market,chunks);
 assert.equal(result.length,2);
 for(const r of result){
  assert.equal(r.total,6);assert.equal(r.original,3);assert.ok(r.changed>0);
  assert.ok(r.added.every(a=>!('fields' in a)&&!('rows' in a)));
 }
 assert.deepEqual(market,original);
});
test('duplicate editions, gaps, invalid sources and mismatching sessions are withheld',()=>{
 const {market,chunks}=fixture();
 chunks[0].rows[500].source='wrong';
 chunks[1].rows.splice(100,1);
 assert.equal(sessionComparison(market,chunks)[0].total,4);
 assert.equal(sessionComparison(market,[...chunks,chunks[2]]),null);
 chunks[2].rows[300].modelEligible=false;
 assert.equal(sessionComparison(market,chunks),null);
 const clean=fixture();
 clean.market.indices.get('SPX').pop();
 assert.equal(sessionComparison(clean.market,clean.chunks),null);
});
test('all 47 definitions in 8 axes support eligible synthetic observations only',()=>{
 const dates=Array.from({length:30},(_,i)=>new Date(Date.UTC(2026,0,i+1)).toISOString().slice(0,10));
 const matches=dates.slice(1,21).map(end=>({end}));
 const items=new Map(trackerDefinitions.map(d=>[d.id,{...d,alternativeDefinition:null,
  estimated:false,status:'정상',modelEligible:true,maxAgeDays:10,
  rows:periodDates(d.cadence,dates).map((date,i)=>({date,availableOn:date,source:d.id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':'fixture',
   value:d.kind==='range'?{lower:i,upper:i+1}:d.kind==='multi'?{growth:i,margin:i}:i}))}]));
 const coverage=weigh(items,matches,dates.at(-1),true);
 assert.equal(coverage.groups,8);assert.equal(coverage.used.length,47);
 assert.ok(coverage.weights.every(w=>Math.abs(w-1.5)<1e-10));
 for(const item of items.values())item.modelEligible=false;
 assert.equal(weigh(items,matches,dates.at(-1),true).used.length,0);
});
