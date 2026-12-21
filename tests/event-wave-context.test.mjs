import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewEventWaveContext} from '../src/analysis/event-wave-context.mjs';
const dates=Array.from({length:220},(_,i)=>new Date(Date.UTC(2024,0,1+i)).toISOString().slice(0,10)).filter(d=>![0,6].includes(new Date(d).getUTCDay())).slice(0,140);
const vals=dates.map((_,i)=>100+Math.floor(i/8)*2+[0,6,12,8,3,-3,0,4][i%8]);
const inp=()=>({ticker:'NDX',calendarSessions:dates,asOf:dates.at(-1),rows:vals.map((close,i)=>({date:dates[i],close}))});
function packet(input,weekly=false,idx=100){
 const observation_date=dates[idx],context_cutoff_date=dates[idx+(weekly?3:0)],obs=input.rows.filter(r=>r.close!==null);
 const event={id:(weekly?'MA-':'DD-')+observation_date,observation_date,context_cutoff_date,kind:weekly?'weekly_below':'decline'};
 return {format:'INVESTLAB_EVENT_ANCHORS_V1',ticker:'NDX',mode:weekly?'weekly':'decline',source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:input.asOf,first_observation:obs[0].date,last_observation:obs.at(-1).date,observation_count:obs.length,events:[event],calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false};
}
const review=(input,weekly=false,idx=100)=>{const p=packet(input,weekly,idx);return reviewEventWaveContext(p,p.events[0].id,input)};
test('prior context excludes event close and all later prices',()=>{
 const x=inp(),a=review(x);x.rows=x.rows.map((r,i)=>i>=100?{...r,close:r.close*.7}:r);
 const b=review(x);assert.deepEqual(a.prior,b.prior);assert.equal(a.prior.asOf,dates[99]);assert.equal(a.confirmationContext.asOf,dates[100]);assert.notDeepEqual(a.confirmationContext,b.confirmationContext);
 assert.equal(a.prior.windows[0].expectedCount,20);assert.equal(a.prior.windows[2].complete,false);assert.equal(a.riskScore,null);
});
test('weekly confirmation date cannot move the prior snapshot forward',()=>{
 const a=review(inp(),true);assert.equal(a.prior.asOf,dates[99]);assert.equal(a.confirmationContext.asOf,dates[103]);assert.equal(a.confirmationLagSessions,3);
 for(const w of a.prior.windows)for(const s of w.scales)assert.ok(s.observedEvents.every(e=>e.date<dates[100]));
 assert.equal(a.modelEligible,false);
});
test('missing preceding session remains missing; no fallback to an earlier close',()=>{
 const x=inp();x.rows[99].close=null;const a=review(x);
 assert.equal(a.prior.status,'MISSING_CUTOFF_PRICE');assert.equal(a.prior.asOf,dates[99]);assert.equal(a.prior.windows[0].missingCount,1);assert.equal(a.prior.windows[0].complete,false);
 assert.ok(a.prior.structure.every(s=>s.active===null));assert.ok(a.prior.windows[0].scales.every(s=>s.absenceEstablished===false));
});
test('event scope mismatch, missing event price, and unknown event rejected',()=>{
 const x=inp(),p=packet(x);assert.throws(()=>reviewEventWaveContext({...p,observation_count:p.observation_count-1},p.events[0].id,x));
 assert.throws(()=>reviewEventWaveContext(p,'wrong',x));assert.throws(()=>reviewEventWaveContext(p,p.events[0].id,{...x,ticker:'SPX'}));
 x.rows[100].close=null;assert.throws(()=>review(x));
});
test('no prior expected session is explicit; no real source or approval claims',()=>{
 const a=review(inp(),false,0);assert.equal(a.prior.status,'NO_PRIOR_EXPECTED_SESSION');assert.equal(a.prior.asOf,null);assert.equal(a.firstAvailableVerified,false);assert.equal(a.backtestEligible,false);assert.equal(a.requests,0);assert.equal(a.databaseWrites,0);
});

test('918 research floor excludes old prices from event contexts without changing source identity',()=>{
 const ds=Array.from({length:140},(_,i)=>new Date(Date.UTC(1999,11,1+i)).toISOString().slice(0,10));
 const x={ticker:'NDX',calendarSessions:ds,asOf:ds.at(-1),rows:ds.map((date,i)=>({date,close:100+i%11}))};
 const p={...packet(inp()),first_observation:ds[0],last_observation:ds.at(-1),data_as_of:ds.at(-1),observation_count:ds.length,events:[{id:'DD-2000-01-05',observation_date:'2000-01-05',context_cutoff_date:'2000-01-05',kind:'decline'}]};
 const a=reviewEventWaveContext(p,p.events[0].id,x),y={...x,rows:x.rows.map(r=>r.date<'2000-01-01'?{...r,close:r.close*100}:r)};
 assert.deepEqual(a,reviewEventWaveContext(p,p.events[0].id,y));assert.equal(a.prior.windows[0].expectedCount,4);assert.equal(a.prior.windows[0].start,'2000-01-01');
 const old={...p,events:[{id:'DD-1999-12-31',observation_date:'1999-12-31',context_cutoff_date:'1999-12-31',kind:'decline'}]};assert.throws(()=>reviewEventWaveContext(old,old.events[0].id,x));
 const boundary={...p,events:[{id:'DD-2000-01-01',observation_date:'2000-01-01',context_cutoff_date:'2000-01-01',kind:'decline'}]};assert.equal(reviewEventWaveContext(boundary,boundary.events[0].id,x).prior.status,'NO_PRIOR_EXPECTED_SESSION');
 const bad={...x,rows:x.rows.map((r,i)=>i===0?{...r,close:-1}:r)};assert.throws(()=>reviewEventWaveContext(p,p.events[0].id,bad));
});
