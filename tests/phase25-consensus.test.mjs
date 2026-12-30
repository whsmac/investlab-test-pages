import {periodDates} from './phase25-period-fixture.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {agreement,forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';
import {quarterlyAudit} from '../scripts/phase25-quarterly-audit.mjs';

test('a tied direction vote cancels the move, flat outcomes do not vote and weights matter',()=>{
 assert.equal(agreement([10,-1],[1,1]),0);
 assert.equal(agreement([-1,-2],[1,1.5]),1);
 assert.equal(agreement([0,2,-1],[1,2,1]),.25);
 assert.throws(()=>agreement([],[]));
 assert.throws(()=>agreement([1],[0]));
 assert.throws(()=>agreement([NaN],[1]));
});

test('v3 on all 47 synthetic series never amplifies v2 and respects model exclusions',()=>{
 const rows=Array.from({length:1250},(_,i)=>({date:new Date(Date.UTC(2023,0,1+i)).toISOString().slice(0,10),
  close:2000+30*Math.sin(i*.32)+70*Math.cos(i*.19)}));
 const dates=rows.map(r=>r.date);
 const items=new Map(trackerDefinitions.map(d=>[d.id,{...d,alternativeDefinition:null,
  estimated:false,status:'정상',modelEligible:true,maxAgeDays:10,
  rows:periodDates(d.cadence,dates).map((date,i)=>({date,close:rows[i%rows.length].close})).map(({date,close:v})=>({date,availableOn:date,source:d.id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':'test',
   value:d.kind==='range'?{lower:v,upper:v+1}:d.kind==='multi'?{growth:v,margin:v}:v}))}]));
 const v2=forecast(rows,'balanced',items),v3=forecast(rows,'consensus',items);
 assert.equal(v3.coverage.used.length,47);
 assert.equal(v3.coverage.groups,8);
 assert.equal(v3.estimates.length,10);
 assert.deepEqual(v2.coverage.weights,v3.coverage.weights);
 const base=rows.at(-1).close;
 assert.ok(v3.coverage.agreement.some(v=>v<1));
 for(const [i,{close}] of v3.estimates.entries()){
  assert.ok(Math.abs((close-base)-(v2.estimates[i].close-base)*v3.coverage.agreement[i])<1e-8);
 }
 for(const item of items.values())item.modelEligible=false;
 assert.deepEqual(forecast(rows,'consensus',items).estimates,[]);
});
test('quarterly review distinguishes MSFT calendar dates, missing values, incompatible periods and revisions',async()=>{
 const row={ticker:'MSFT',period_end:'2021-03-31',fiscal_period:'2021-Q1',source_url:'https://api.quotelinks.com/v1/financials/MSFT',
  revenue_usd_bn:'41.706',capex_usd_bn:null,operating_income_usd_bn:17,operating_margin_pct:40.877};
 const a=await quarterlyAudit([row]);
 assert.equal(a.results[0].secPeriod,'2021-Q3');
 assert.equal(a.results[0].calendarLabel,true);
 assert.deepEqual(a.counts,{'표시 정밀도 일치':2,'결측':1,'차이':1});
 await assert.rejects(quarterlyAudit([row,row]),/중복/);
 assert.equal((await quarterlyAudit([{...row,fiscal_period:'2020-Q4'}])).counts['회계분기 불일치'],4);
});
