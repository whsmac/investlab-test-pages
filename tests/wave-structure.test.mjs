import test from 'node:test';
import assert from 'node:assert/strict';
import {researchWaveStructure} from '../src/analysis/wave-structure.mjs';
const dates=Array.from({length:100},(_,i)=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10));
const inp=(v,n=v.length)=>({ticker:'NDX',calendarSessions:dates,asOf:dates[n-1],rows:v.slice(0,n).map((close,i)=>({date:dates[i],close})),thresholdPct:5});
const events=(v,n=v.length)=>researchWaveStructure(inp(v,n)).segments.flatMap(s=>s.events);
test('resistance rejection and failed breakout have separate classifications and causal dates',()=>{
 const a=events([100,120,110,119,115,112]);
 assert.equal(a[0].kind,'REJECTED_BELOW_RESISTANCE');assert.equal(a[0].referenceConfirmedDate,dates[2]);assert.equal(a[0].date,dates[4]);assert.equal(a[0].breakoutDate,null);
 const b=events([100,120,110,121,116,114]);
 assert.equal(b[0].kind,'FAILED_BREAKOUT');assert.equal(b[0].breakoutDate,dates[3]);assert.equal(b[0].date,dates[4]);
});
test('support uses two confirmed rising lows; first observation below differs from crossing',()=>{
 const v=[100,120,110,135,130,115,125,140,110];
 const r=events(v);assert.ok(r.some(e=>e.kind==='RISING_SUPPORT_BREAK'||e.kind==='BELOW_SUPPORT_AT_FIRST_OBSERVATION'));
 assert.ok(r.every(e=>e.date>e.referenceConfirmedDate));
});
test('earlier event log does not change as future closes arrive',()=>{
 const v=[100,120,110,119,115,112,130,120,140,130,100];
 const full=events(v);
 for(let n=1;n<=v.length;n++)assert.deepEqual(events(v,n),full.filter(e=>e.index<n));
});
test('gap clears open resistance and support; no event across gap',()=>{
 const r=researchWaveStructure(inp([100,120,110,119,null,115,110]));
 assert.equal(r.segments.length,2);assert.equal(r.segments[1].events.length,0);
 assert.equal(r.active.openAttempt,null);assert.equal(r.modelEligible,false);
});
test('missing current price is not interpreted as a negative signal',()=>{
 const r=researchWaveStructure(inp([100,120,110,null]));assert.equal(r.active,null);assert.equal(r.alertsEnabled,false);
});
