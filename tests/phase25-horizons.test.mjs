import test from 'node:test';
import assert from 'node:assert/strict';
import {candidates,horizons,models,forecast} from '../src/analysis/phase25-market-forecast.mjs';
import {isKnownIndexSession} from '../src/phase25/index-sessions.mjs';
import {record,archiveKey,issuedBins,readIssues} from '../src/phase25/records.mjs';

const rows=[];
for(let t=Date.UTC(2021,0,1);rows.length<1600;t+=86400000){
 const date=new Date(t).toISOString().slice(0,10),i=rows.length;
 if(isKnownIndexSession(date))rows.push({date,close:100+Math.sin(i/7)+2*Math.cos(i/13)+i/100});
}
test('each horizon selects complete disjoint cases independently of the query and future',()=>{
 for(const id of candidates){
  const runs=horizons.map(h=>forecast(rows,id,new Map(),true,h));
  for(const [j,f] of runs.entries()){
   const h=horizons[j];
   assert.ok(f.cases.length>=2);
   if(id!=='consensus')assert.equal(f.estimates.length,h);
   const cases=[...f.cases].sort((a,b)=>a.start.localeCompare(b.start));
   for(const [i,c] of cases.entries()){
    assert.equal(c.futurePathPct.length,h);
    assert.ok(c.outcomeEnd<f.actual[0].date);
    if(i)assert.ok(cases[i-1].outcomeEnd<c.start);
   }
  }
  assert.notDeepEqual(runs[0].cases.map(c=>c.end),runs[2].cases.map(c=>c.end));
 }
 assert.notDeepEqual(forecast(rows,'risk').estimates,forecast(rows,'trend').estimates);
 assert.throws(()=>forecast(rows,'risk',new Map(),true,45));
});

test('different horizons can coexist and only dated, mature forecasts enter their own bin',t=>{
 const store=new Map();
 t.after(()=>{delete globalThis.localStorage;});
 globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 const history=rows.slice(-241),base=history[0],now=new Date(base.date+'T23:00:00Z');
 for(const model of candidates)for(const horizon of horizons){
  const data={actual:[base],model,estimates:history.slice(1,horizon+1).map(({close})=>({close}))};
  record('NDX',[base],now,data);
  data.estimates[0].close++;
  assert.equal(record('NDX',[base],now,data),'recalculated');
 }
 const {records}=readIssues(store.get(archiveKey));
 assert.equal(records.length,12);
 for(const model of candidates)for(const horizon of horizons){
  const bins=issuedBins(records,history,{symbol:'NDX',model:models[model],horizon});
  assert.equal(bins.length,horizon);
  assert.equal(bins.at(-1)[1].count,1);
  assert.equal(bins.at(-1)[1].error,0);
 }
 const late={...records[0],created:history[10].date+'T20:00:00.000Z'};
 assert.equal(issuedBins([late],history,{symbol:'NDX',model:late.model,horizon:late.horizon}).length,0);
 assert.equal(readIssues(JSON.stringify([{...records[0],horizon:240}])).rejected,1);
});

import {study} from '../src/analysis/forecast-study.mjs';
import {factorVector,distanceLimit} from '../src/analysis/forecast-periods.mjs';
import {research} from '../src/phase25/09.mjs';
test('rank snapshot keeps every proposal, period and symbol separate from issue records',()=>{
 assert.deepEqual(horizons,[20,60,120,240]);
 assert.deepEqual(candidates,study.ranking.slice(0,3).map(r=>r.id));
 assert.equal(new Set(study.ranking.map(r=>r.id)).size,10);
 for(const [i,r] of study.ranking.entries()){
  assert.ok(models[r.id]&&(!i||r.score<=study.ranking[i-1].score));
  for(const sym of ['NDX','SPX']){
   assert.deepEqual(r.stats[sym].map(x=>x.h),horizons);
   for(const x of r.stats[sym]){
    assert.ok(x.hits<=x.n&&x.n<=720/x.h);
    if(!x.n)assert.equal(x.error,null);
   }
  }
 }
});
test('all comparison lengths exclude outcomes overlapping each other and the query',()=>{
 for(const months of [1,3,6])for(const h of horizons){
  const cases=research(rows,months,h).sort((a,b)=>a.start.localeCompare(b.start));
  assert.ok(cases.length);
  for(const [i,c] of cases.entries()){
   assert.ok(c.distancePct<=distanceLimit[months*20]);
   assert.ok(c.outcomeEnd<rows.at(-months*20).date);
   assert.equal(c.futurePathPct.length,h);
   if(i)assert.ok(cases[i-1].outcomeEnd<c.start);
  }
 }
 assert.throws(()=>research(rows,12,20));
});
test('market features exclude same-day and later releases',()=>{
 const sample=[{date:'2026-01-02',value:1},{date:'2026-01-05',value:2},{date:'2026-01-06',value:999}];
 const f=factorVector(new Map(['us10y','gold','wti'].map(id=>[id,{rows:sample}])),'indicator');
 const read=()=>f('2026-01-03','2026-01-06',0)[0];
 assert.equal(read(),Math.log(2)/Math.sqrt(3));
 sample[1].availableOn='2026-01-06';
 assert.ok(Number.isNaN(read()));
 delete sample[1].availableOn;
 sample[1].publishedAt='2026-01-07T12:00:00Z';
 assert.ok(Number.isNaN(read()));
});
test('new forecasts cannot freeze an intraday quote as the base close',t=>{
 const store=new Map();
 t.after(()=>{delete globalThis.localStorage;});
 globalThis.localStorage={getItem:k=>store.get(k),setItem:(k,v)=>store.set(k,v)};
 for(const [date,time] of [['2026-07-06','20'],['2026-11-27','18'],['2026-11-30','21']]){
  const base={date,close:100},close=Date.parse(date+'T'+time+':00:00Z');
  const data={actual:[base],model:'trend',estimates:Array(20).fill({close:105})};
  const before=store.get(archiveKey);
  assert.equal(record('NDX',[base],new Date(close-1),data),'beforeClose');
  assert.equal(store.get(archiveKey),before);
  record('NDX',[base],new Date(close),data);
  assert.equal(readIssues(store.get(archiveKey)).records.at(-1).date,date);
 }
});
