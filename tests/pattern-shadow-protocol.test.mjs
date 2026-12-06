import test from 'node:test';
import assert from 'node:assert/strict';
import {freezeResearchObservation,matureResearchObservation} from '../scripts/pattern-shadow-protocol.mjs';
const rows=[];let d=new Date('2024-01-01T00:00:00Z');
for(let i=0;i<150;i++){while([0,6].includes(d.getUTCDay()))d.setUTCDate(d.getUTCDate()+1);rows.push({date:d.toISOString().slice(0,10),close:i<120?100:88});d.setUTCDate(d.getUTCDate()+1);}
function data(n){
 const r=rows.slice(0,n);return {format:'INVESTLAB_PATTERN_RESEARCH_V1',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:r.at(-1).date,requestedFrom:r[0].date,database_writes:0,series:{NDX:{status:'ok',ticker:'NDX',source_symbol:'^NDX',priceBasis:'index_close',count:r.length,first:r[0].date,last:r.at(-1).date,rows:r}}};
}
test('frozen scores remain immutable; only completed future 20 sessions can be scored',()=>{
 const a=data(120),date=a.asOf;
 const e={asOf:date,sourceRun:47607409680,notificationsEnabled:false,series:{NDX:{analysis:{observedThrough:date,statistics:{observedCrashFrequencyPct:20}},logistic:{observedThrough:date,statistics:{experimentalScorePct:30}}}}};
 const f=freezeResearchObservation(a,e,{modelCommit:'a'.repeat(40)}),copy=structuredClone(f);
 assert.equal(matureResearchObservation(f,a).series.NDX.status,'PENDING');
 assert.equal(matureResearchObservation(f,data(139)).series.NDX.status,'PENDING');
 const r=matureResearchObservation(f,data(140)).series.NDX;
 assert.equal(r.status,'MATURED');assert.equal(r.lead,1);assert.equal(r.actual,1);assert.equal(r.v3Score,30);
 assert.deepEqual(r,matureResearchObservation(f,data(150)).series.NDX);assert.deepEqual(f,copy);
 const bad=structuredClone(data(140));bad.series.NDX.rows[119].close=99;
 assert.equal(matureResearchObservation(f,bad).series.NDX.status,'SOURCE_REVISION_OR_MISSING_PREFIX');
 assert.throws(()=>freezeResearchObservation(a,{...e,notificationsEnabled:true},{modelCommit:'a'.repeat(40)}));
});
