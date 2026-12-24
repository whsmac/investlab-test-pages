import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceResearchArchive} from '../scripts/daily-research-archive.mjs';
import {TICKERS} from '../src/analysis/research-dashboard.mjs';
const metric={n:80,recall:.7,precision:.4,falsePositiveRate:.5,brier:.2,baselineBrier:.21};
const rows=[];let d=new Date('2024-01-01T00:00:00Z'),p=100;
for(let i=0;i<180;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);p*=1+[.01,-.005,.02,-.01][i%4];rows.push({date:d.toISOString().slice(0,10),close:p});d.setUTCDate(d.getUTCDate()+1);}
const input=n=>({format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows[n-1].date,requestedFrom:rows[0].date,nextSession:rows[n].date,database_writes:0,series:Object.fromEntries(TICKERS.map(k=>[k,{status:'ok',ticker:k,source_symbol:k==='NDX'?'^NDX':k==='SPX'?'^GSPC':k,priceBasis:['NDX','SPX'].includes(k)?'index_close':'split_adjusted_close',count:n,first:rows[0].date,last:rows[n-1].date,rows:rows.slice(0,n)}]))});
const s={observedThrough:rows[119].date,v2:20,v3:40,matches:30,training:100,v2Status:'RESEARCH_BLOCKED',v3Status:'RESEARCH_BLOCKED',issues:['LOW_PRECISION'],v2Metrics:metric,v3Metrics:metric};
const base={format:'INVESTLAB_RESEARCH_DASHBOARD_V1',asOf:rows[119].date,observedThrough:rows[119].date,sourceRun:47607409680,modelCommit:'a'.repeat(40),notificationsEnabled:false,retrospective:true,series:Object.fromEntries(TICKERS.map(k=>[k,{...s}]))};
const opts=n=>({modelCommit:'a'.repeat(40),runId:n,recordedAt:rows[n].date+'T11:00:00Z'});
test('append-only daily snapshots, duplicate run preserves scores, maturity and original outcomes',()=>{
 const empty={records:{},outcomes:{},summary:null},a=advanceResearchArchive(empty,input(120),base,opts(120)),copy=structuredClone(a);
 assert.equal(a.appended,true);assert.equal(a.monitoring.recordCount,1);assert.equal(a.summary.notificationsEnabled,false);
 const again=advanceResearchArchive(a,input(120),base,{...opts(120),runId:999});
 assert.equal(again.appended,false);assert.deepEqual(again.records,a.records);assert.deepEqual(again.summary,a.summary);
 const b=advanceResearchArchive(a,input(140),base,opts(140)),key=rows[119].date;
 assert.equal(b.monitoring.byTicker.NDX.matured,1);assert.equal(b.outcomes[key].NDX.status,'MATURED');assert.equal(b.outcomes[key].NDX.scoredRun,140);
 const c=advanceResearchArchive(b,input(141),base,opts(141));assert.deepEqual(c.outcomes[key],b.outcomes[key]);assert.deepEqual(a,copy);
});
test('blocks late capture, missing ticker, and revised source before maturity',()=>{
 const empty={records:{},outcomes:{},summary:null};
 assert.throws(()=>advanceResearchArchive(empty,input(120),base,{...opts(120),recordedAt:rows[120].date+'T18:00:00Z'}),/before next/);
 const missing=input(120);missing.series.SPX={status:'unavailable'};assert.throws(()=>advanceResearchArchive(empty,missing,base,opts(120)),/aligned/);
 const a=advanceResearchArchive(empty,input(120),base,opts(120)),revised=structuredClone(input(140));revised.series.NDX.rows[119].close*=.9;
 const b=advanceResearchArchive(a,revised,base,opts(140));assert.equal(b.monitoring.byTicker.NDX.matured,0);
});

test('new return records are prospective and old observations remain unchanged',()=>{
 const metric={n:80,mae:6,intervalCoverage:.7,positiveBrier:.25,upsideBrier:.2};
 const dist={n:30,median:5,p10:-10,p90:20,positiveFrequency:60,upsideTouchFrequency:40,downsideTouchFrequency:20};
 const b={...base,returnResearch:{format:'INVESTLAB_RETURN_RESEARCH_V1',asOf:base.asOf,observedThrough:base.observedThrough,performanceAsOf:base.observedThrough,sourceRun:47607409680,notificationsEnabled:false,retrospective:true,series:Object.fromEntries(TICKERS.map(k=>[k,{status:'RESEARCH_ONLY',observedThrough:base.observedThrough,matches:30,notificationsEnabled:false,horizons:{5:dist,10:dist,20:dist},performance:Object.fromEntries([5,10,20].map(h=>[h,{eligible:80,similar:metric,baseline:metric}]))}]))}};
 const a=advanceResearchArchive({records:{},outcomes:{},summary:null},input(120),base,opts(120)),old=structuredClone(a.records);
 const duplicate=advanceResearchArchive(a,input(120),b,opts(120));assert.deepEqual(duplicate.records,old);assert.equal(duplicate.summary.returnResearch,undefined);
 const next=advanceResearchArchive(a,input(121),b,opts(121));assert.ok(next.summary.returnResearch);assert.equal(next.summary.returnResearch.observedThrough,rows[120].date);
 const record=next.records[rows[120].date];assert.ok(Object.hasOwn(record.series.NDX,'returnHorizons'));
 const mature=advanceResearchArchive(next,input(141),b,opts(141));assert.equal(mature.outcomes[rows[120].date].NDX.returnOutcomes[5].outcomeEnd,rows[125].date);assert.equal(mature.outcomes[rows[120].date].NDX.returnOutcomes[20].outcomeEnd,rows[140].date);
 assert.equal(mature.outcomes[rows[119].date].NDX.returnOutcomes,undefined);assert.deepEqual(mature.records[rows[119].date],old[rows[119].date]);
});

test('excluded instruments remain in compatibility schema but never receive new model scores',()=>{const d=input(120);d.series.TQQQ={status:'unavailable'};d.series.BITU={status:'unavailable'};d.series.USD={status:'unavailable'};const a=advanceResearchArchive({records:{},outcomes:{}},d,base,opts(120)),r=Object.values(a.records)[0];for(const k of ['TQQQ','BITU','USD']){assert.equal(r.series[k].status,'UNAVAILABLE');assert.equal(a.summary.series[k].v2,null);assert.equal(a.summary.series[k].v3,null);}assert.equal(r.series.NDX.status,'FROZEN');assert.equal(r.series.SPX.status,'FROZEN');});

test('15 a duplicate run cannot pair the latest frozen record with the previous summary',()=>{
 const a=advanceResearchArchive({records:{},outcomes:{},summary:null},input(120),base,opts(120));
 const b=advanceResearchArchive(a,input(121),base,opts(121));
 for(const summary of [a.summary,{...b.summary,sourceRun:999},{...b.summary,modelCommit:'b'.repeat(40)}]){
  assert.throws(()=>advanceResearchArchive({...b,summary},input(121),base,opts(121)),/summary mismatch/);
 }
});

import fs from 'node:fs/promises';
import path from 'node:path';
import {tmpdir} from 'node:os';
import {runDailyArchive,retryDailyWrite} from '../scripts/daily-research-store.mjs';

async function archiveFixture(t){
 const dir=await fs.mkdtemp(path.join(tmpdir(),'daily-research-'));
 t.after(()=>fs.rm(dir,{recursive:true,force:true}));
 return dir;
}

test('15 interrupted first or later daily summary publication recovers the frozen run without recomputing its scores',async t=>{
 for(const n of [120,140]){
  const dir=await archiveFixture(t);
  if(n>120)await runDailyArchive(dir,input(120),base,opts(120));
  const file=path.join(dir,'research-summary.json');
  const rename=fs.rename;
  const failure=t.mock.method(fs,'rename',async(tmp,dest)=>{
   if(dest===file)throw Object.assign(Error('simulated interruption'),{code:'EIO'});
   return rename(tmp,dest);
  });
  try{await assert.rejects(runDailyArchive(dir,input(n),base,opts(n)),{code:'EIO'});}
  finally{failure.mock.restore();}
  const record=path.join(dir,'records',rows[n-1].date+'.json');
  const before=await fs.readFile(record,'utf8');
  const retry=await runDailyArchive(dir,input(n),base,{...opts(n),runId:999});
  assert.equal(retry.appended,false);
  assert.equal(retry.summary.sourceRun,n);
  assert.equal(retry.summary.observedThrough,rows[n-1].date);
  assert.equal(await fs.readFile(record,'utf8'),before);
  assert.deepEqual(JSON.parse(await fs.readFile(file,'utf8')),retry.summary);
  assert.equal((await fs.readdir(dir)).some(x=>x.startsWith('.')),false);
  if(n>120)assert.equal(retry.outcomes[rows[119].date].NDX.scoredRun,n);
 }
});
test('15 recoverable I/O retries stop after three attempts, permanent failure stops immediately, logs omit data',async()=>{
 for(const [code,expected] of [['EBUSY',3],['EACCES',1]]){
  const logs=[];
  await assert.rejects(retryDailyWrite('record',async()=>{throw Object.assign(Error('private data'),{code});},s=>logs.push(JSON.parse(s))),{code});
  assert.equal(logs.length,expected);
  assert.equal(logs.at(-1).retry,false);
  assert.doesNotMatch(JSON.stringify(logs),/private data/);
 }
 let tries=0;
 const value=await retryDailyWrite('summary',async()=>{
  if(++tries===1)throw Object.assign(Error(),{code:'EAGAIN'});
  return 7;
 },()=>{});
 assert.equal(value,7);
 assert.equal(tries,2);
});

test('15 a conflicting summary is preserved and recovery refuses to publish over it',async t=>{
 const dir=await archiveFixture(t);
 const file=path.join(dir,'research-summary.json');
 const rename=fs.rename;
 const failure=t.mock.method(fs,'rename',async(tmp,dest)=>{
  if(dest.endsWith('monitoring.json'))throw Object.assign(Error(),{code:'EIO'});
  return rename(tmp,dest);
 });
 try{await assert.rejects(runDailyArchive(dir,input(120),base,opts(120)),{code:'EIO'});}
 finally{failure.mock.restore();}
 const original=await fs.readFile(file,'utf8');
 const conflict=JSON.stringify({...JSON.parse(original),sourceRun:998});
 await fs.writeFile(file,conflict);
 await assert.rejects(runDailyArchive(dir,input(120),base,opts(120)),/conflicting daily summary/);
 assert.equal(await fs.readFile(file,'utf8'),conflict);
 await fs.writeFile(file,original);
 const retry=await runDailyArchive(dir,input(120),base,opts(120));
 assert.deepEqual(JSON.parse(await fs.readFile(path.join(dir,'monitoring.json'),'utf8')),retry.monitoring);
 assert.equal(retry.monitoring.recordCount,1);
});
