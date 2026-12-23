import test from 'node:test';import assert from 'node:assert/strict';import {projectOverviewEvents} from '../src/analysis/overview-event-projection.mjs';
const packet=(ticker='NDX',mode='decline',dates=['2024-01-01','2024-01-02','2024-01-04'])=>({format:'INVESTLAB_EVENT_ANCHORS_V1',ticker,mode,source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',data_as_of:'2024-01-10',first_observation:'2023-01-01',last_observation:'2024-01-10',observation_count:120,calendar_verified:false,first_available_verified:false,backtest_eligible:false,actual_alerts_enabled:false,events:dates.map(date=>({id:(mode==='weekly'?'MA-':'DD-')+date,observation_date:date,context_cutoff_date:mode==='weekly'?'2024-01-04':date,kind:mode==='weekly'?'weekly_below':'decline'}))});
const path={ticker:'NDX',asOf:'2024-01-03',historyCount:3,rows:[{date:'2024-01-01',phase:'observed',observed:95},{date:'2024-01-02',phase:'observed',observed:null},{date:'2024-01-03',phase:'observed',observed:100},{date:'D+1',phase:'scenario',observed:null,A:110}]};
const opt={packets:[packet(),packet('SPX'),packet('NDX','weekly',['2024-01-03'])],asOf:'2024-01-11T00:00:00Z'};
test('835 same-index confirmed observation candidates only; gap list only and never D+n',()=>{const r=projectOverviewEvents(path,opt);assert.deepEqual(r.events.map(e=>e.key),['NDX|DD-2024-01-01','NDX|DD-2024-01-02']);assert.deepEqual(r.markers.map(e=>e.key),['NDX|DD-2024-01-01']);assert.equal(r.events[1].observed,null);assert.ok(r.events.every(e=>!e.causalImpactVerified));});
test('835 existing filter, hide, clear, narrower range and sample gate',()=>{assert.equal(projectOverviewEvents(path,{...opt,show:false}).markers.length,0);assert.equal(projectOverviewEvents(path,{...opt,show:false}).total,2);assert.equal(projectOverviewEvents(path,{...opt,kind:'weekly'}).total,0);assert.deepEqual(projectOverviewEvents(path,opt,true),{events:[],markers:[],total:0,connected:false});assert.equal(projectOverviewEvents(path,{}).connected,false);const short={...path,historyCount:2,rows:path.rows.slice(1)};assert.equal(projectOverviewEvents(short,opt).total,1);assert.equal(projectOverviewEvents(short,opt).markers.length,0);});
import {eventDisplayWindow} from '../src/analysis/phase2-forecast-events.mjs';
test('same-day anchors stay together and later references remain accessible',()=>{
 const events=Array.from({length:102},(_,i)=>({date:new Date(Date.UTC(2024,0,Math.min(i,99)+1)).toISOString().slice(0,10),number:i+1}));
 const page=eventDisplayWindow(events);
 assert.equal(page.events.length,99);
 const next=eventDisplayWindow(events,page.nextDate);
 assert.deepEqual(next.events.map(e=>e.number),[100,101,102]);
 assert.equal(next.nextDate,null);
 assert.throws(()=>eventDisplayWindow(events,'2024-02-31'));
});
test('date filter preserves reference number without creating a price or admitting future events',()=>{
 const result=projectOverviewEvents(path,{...opt,eventStart:'2024-01-02'});
 assert.deepEqual(result.events.map(e=>e.number),[2]);
 assert.equal(result.markers.length,0);
 assert.equal(result.total,1);
});
