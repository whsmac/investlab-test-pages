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
   assert.ok(f.cases.length>=10);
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
 const history=rows.slice(-61),base=history[0],now=new Date(base.date+'T23:00:00Z');
 for(const model of candidates)for(const horizon of horizons){
  const data={actual:[base],model,estimates:history.slice(1,horizon+1).map(({close})=>({close}))};
  record('NDX',[base],now,data);
  data.estimates[0].close++;
  assert.equal(record('NDX',[base],now,data),'recalculated');
 }
 const {records}=readIssues(store.get(archiveKey));
 assert.equal(records.length,9);
 for(const model of candidates)for(const horizon of horizons){
  const bins=issuedBins(records,history,{symbol:'NDX',model:models[model],horizon});
  assert.equal(bins.length,horizon);
  assert.equal(bins.at(-1)[1].count,1);
  assert.equal(bins.at(-1)[1].error,0);
 }
 const late={...records[0],created:history[10].date+'T20:00:00.000Z'};
 assert.equal(issuedBins([late],history,{symbol:'NDX',model:late.model}).length,0);
 assert.equal(readIssues(JSON.stringify([{...records[0],horizon:60}])).rejected,1);
});
