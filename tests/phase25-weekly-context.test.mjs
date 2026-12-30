import test from 'node:test';
import assert from 'node:assert/strict';
import {weeklyContext} from '../src/phase25/weekly-context.mjs';

function fixture(){
 const days=Array.from({length:22},(_,i)=>new Date(Date.UTC(2026,11,2+i)).toISOString().slice(0,10));
 const indices=new Map(['NDX','SPX'].map(symbol=>[symbol,days.map((date,i)=>({date,close:100+i}))]));
 const held=['on_rrp','srf','sofr','fed_treasuries','btc','fed_target_range'].map((id,i)=>({
  id,source:i<3?'Federal Reserve Bank of New York':i===4?'Coin Metrics':'Federal Reserve Board',classification:'보고'
 }));
 const items=new Map(held.map(({id,source},i)=>[id,{unit:['USD 백만','USD 백만','%','USD 백만','USD/BTC','%'][i],estimated:false,
  rows:(i===5?days.slice(0,1):days.filter((_,k)=>k%7===0)).map((date,k)=>({date,source,value:i===5?{lower:3,upper:4}:100+k}))}]));
 return {items,indices,run:()=>weeklyContext(items,indices)};
}
test('weekly comparison excludes the reference week and exposes aggregates only',()=>{
 const {run,items}=fixture();
 const study=run();
 assert.equal(study.n,2);
 assert.equal(study.groups[0].matches,6);
 assert.equal(study.groups[0].up,2);
 assert.equal(study.through,study.start);
 assert.ok(!JSON.stringify(study).includes('signs'));
 items.get('sofr').rows.at(-1).value=10;
 assert.equal(run().groups[0].matches,5);
});
test('no forward fill across gaps, duplicate rows or invalid sources',()=>{
 const {run,items,indices}=fixture();
 indices.get('SPX')[4].breakBefore=true;
 assert.equal(run().n,1);
 items.get('btc').rows[1].source='unknown';
 assert.equal(run(),null);
 const other=fixture();
 const rows=other.items.get('srf').rows;
 rows.push(rows[0]);
 assert.equal(other.run(),null);
});

import {weeklyScenarios} from '../src/phase25/weekly-scenarios.mjs';
const ids=['on_rrp','srf','sofr','fed_treasuries','btc','fed_target_range','nasdaq100_forward_pe'];
function paired(){
 return ['NDX','SPX'].map((symbol,index)=>({
  version:'v132',symbol,date:'2026-12-28',base:100,unset:7,
  unresolved:ids.map((id,i)=>({id,widths:Array(10).fill([1,1,1,1,2,1,3][i])})),
  ranges:Array.from({length:10},()=>index?{value:80,low:80,high:90}:{value:120,low:110,high:120})
 }));
}
test('paired weekly scenarios preserve simultaneous directions, flats, multiplicities and both rate alternatives',()=>{
 const weekly={start:'2026-12-16',end:'2026-12-23',through:'2026-12-16',n:4,
  profiles:[{up:1,down:2,btc:-1,policy:1,n:3},{up:3,down:1,btc:1,policy:0,n:1}]};
 const [a,b]=weeklyScenarios(weekly,paired()).indices;
 assert.deepEqual(a.horizons[2].sets[0],{flag:null,n:4,mean:116.75,q1:116,median:116,q3:116,low:112,high:119});
 assert.deepEqual(b.horizons[0].sets[0],{flag:null,n:4,mean:82,q1:81,median:81,q3:81,low:81,high:89});
 assert.equal(a.horizons[1].sets[2].n,3);
 assert.equal(weeklyScenarios({...weekly,n:5},paired()),null);
 const duplicate=paired();
 duplicate[0].unresolved[0].id='btc';
 assert.equal(weeklyScenarios(weekly,duplicate),null);
 const bad=paired();
 bad[1].unresolved[0].widths[4]=2;
 assert.equal(weeklyScenarios(weekly,bad),null);
});

import {valuationHistory,valuationAlternatives} from '../src/phase25/valuation-history.mjs';
test('only unresolved macro slots use matching archive weeks, with monthly direction fixed',()=>{
 const weekly={start:'2026-12-16',end:'2026-12-23',through:'2026-12-16',n:4,
  m2:{sign:1},profiles:[{up:1,down:2,btc:-1,policy:1,n:3,fed_assets:-1,us2y:1},{up:3,down:1,btc:1,policy:0,n:1,fed_assets:null,us2y:-1}]};
 const both=paired();
 for(const r of both){
  r.unset+=3;
  for(const id of ['fed_assets','us2y','m2'])r.unresolved.push({id,widths:Array(10).fill(1)});
  for(const v of r.ranges)if(r.symbol==='NDX')v.low-=3;else v.high+=3;
 }
 const result=weeklyScenarios(weekly,both);
 assert.equal(result.n,3);
 assert.equal(result.excluded,1);
 assert.equal(result.indices[0].horizons[0].sets[0].mean,115);
 assert.equal(result.indices[1].horizons[0].sets[0].mean,83);
 assert.equal(weeklyScenarios({...weekly,m2:null},both),null);
 assert.equal(weeklyScenarios({...weekly,m2:null},paired()).n,4);
 const now=new Date('2026-12-29T21:19Z');
 assert.equal(valuationHistory(new Date('2026-12-29T21:00Z')),null);
 assert.equal(valuationHistory(now).rows.length,5);
 const [easing,pressure]=valuationAlternatives(result,now);
 assert.equal(easing.indices[0].horizons[0].neutral,115);
 assert.equal(pressure.indices[0].horizons[0].neutral,112);
 assert.equal(pressure.indices[0].horizons[0].adverse,111);
 assert.equal(easing.indices[1].horizons[0].adverse,87);
});

test('paired spreads use one common signed rate and valuation scenario across opposite paths',()=>{
 const weekly={start:'2026-12-16',end:'2026-12-23',through:'2026-12-16',n:4,
  profiles:[{up:1,down:2,btc:-1,policy:1,n:3},{up:3,down:1,btc:1,policy:0,n:1}]};
 const study=weeklyScenarios(weekly,paired().reverse());
 for(const {variants} of study.spreads){
  assert.deepEqual(variants.map(v=>Math.round(v.median)),[35,31,31,31,31]);
  assert.ok(variants.every(v=>v.ndx===4&&v.spx===0&&v.tied===0));
 }
});
test('B573 evidence is gated by review time and keeps publication and observation dates separate',async()=>{
 const {valuationReferences}=await import('../src/phase25/valuation-history.mjs');
 assert.equal(valuationReferences(new Date('2026-12-29T21:25Z')).length,0);
 const rows=valuationReferences(new Date('2026-12-29T21:26Z'));
 assert.equal(rows.length,4);
 assert.match(rows[1].text,/기준일 미확인.*12\/18 발표/);
 assert.match(rows[3].text,/수치 제외/);
});

test('balance comparison derives the residual only from compatible weekly reports',()=>{
 const {items,indices}=fixture();
 const copy=id=>structuredClone(items.get(id));
 const assets=copy('fed_treasuries'),rates=copy('sofr');
 rates.rows.forEach(r=>r.source='U.S. Department of the Treasury');
 assets.rows.forEach((r,i)=>r.value=[200,200,199,202][i]);
 items.set('fed_assets',assets);
 items.set('us2y',rates);
 const read=()=>{
  const signs=[];
  weeklyContext(items,indices,w=>signs.push(w.remainder));
  return signs;
 };
 assert.deepEqual(read(),[-1,-1]);
 assets.rows[0].value=10;
 assert.deepEqual(read(),[null,-1]);
 assets.rows[2].estimated=true;
 assert.deepEqual(read(),[null,null]);
});

test('the verified FOMC opening level does not replace or invalidate weekly Board events',()=>{
 const {items,run}=fixture(),before=run();
 const policy=items.get('fed_target_range');
 const start='2023-07-27';
 policy.effectiveCoverage={complete:true,start};
 policy.rows.unshift({date:start,effectiveDate:start,source:'Federal Reserve FOMC',value:{lower:5.25,upper:5.5}});
 assert.deepEqual(run(),before);
 policy.rows[0].date='2023-07-28';
 assert.equal(run(),null);
});
