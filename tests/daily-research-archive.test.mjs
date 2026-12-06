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
 const missing=input(120);missing.series.BITU={status:'unavailable'};assert.throws(()=>advanceResearchArchive(empty,missing,base,opts(120)),/aligned/);
 const a=advanceResearchArchive(empty,input(120),base,opts(120)),revised=structuredClone(input(140));revised.series.NDX.rows[119].close*=.9;
 const b=advanceResearchArchive(a,revised,base,opts(140));assert.equal(b.monitoring.byTicker.NDX.matured,0);
});
