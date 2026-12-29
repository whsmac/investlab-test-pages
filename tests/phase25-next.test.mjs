import test from 'node:test';
import assert from 'node:assert/strict';
import {trackerDefinitions,weigh,weightedMedian} from '../src/phase25/tracker-model.mjs';
import {forecast} from '../src/analysis/phase25-market-forecast.mjs';

const date=i=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10);
const matches=Array.from({length:20},(_,i)=>({end:date(i+1)}));
function sample(){
 return new Map(trackerDefinitions.map(d=>[d.id,{...d,alternativeDefinition:null,modelEligible:true,status:'정상',maxAgeDays:10,estimated:false,
  rows:Array.from({length:30},(_,i)=>({date:date(i),availableOn:date(i),source:'fixture',
   value:d.kind==='multi'?{growth:i,margin:i}:d.kind==='range'?{lower:i,upper:i+1}:i}))}]));
}
test('all 47 eligible fixture series can participate, with no gold or duplicated ids',()=>{
 const result=weigh(sample(),matches,date(26));
 assert.equal(new Set(result.used.map(v=>v.id)).size,47);
 assert.ok(result.used.every(v=>v.id!=='gold'));
 assert.ok(result.weights.every(w=>w===1.5));
});
test('ineligible sources, gaps, future editions and alternatives cannot tilt weights',()=>{
 const items=sample();
 items.get('sofr').modelEligible=false;
 items.get('btc').alternativeDefinition='other';
 items.get('us10y').rows[26].breakBefore=true;
 items.get('vix').private=true;
 items.get('tga').rows.forEach(r=>r.availableOn=date(40));
 const result=weigh(items,matches,date(26));
 assert.deepEqual(result.excluded.map(v=>v.id).sort(),['btc','sofr','tga','us10y','vix']);
 assert.equal(weightedMedian([1,3],[1,1]),2);
 assert.equal(weightedMedian([1,3],[1,1.5]),3);
});
test('a missing tracker model never silently records the baseline',()=>{
 const rows=Array.from({length:1250},(_,i)=>({date:date(i),close:100+i/100}));
 assert.equal(forecast(rows).estimates.length,10);
 assert.equal(forecast(rows,'tracker').estimates.length,0);
});
