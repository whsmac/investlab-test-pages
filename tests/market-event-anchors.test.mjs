import test from 'node:test';import assert from 'node:assert/strict';
import {eventAnchorPacket} from '../src/analysis/market-event-anchors.mjs';
const fixture=(vals,weekly=false)=>{const rows=vals.map((close,i)=>({date:new Date(Date.UTC(2020,0,6+i*(weekly?7:1))).toISOString().slice(0,10),close}));return {source:'Yahoo Finance unofficial chart endpoint',calendar:'XNYS exchange_calendars 4.11.1 (US session proxy)',asOf:rows.at(-1).date,series:{NDX:{status:'ok',first:rows[0].date,last:rows.at(-1).date,count:rows.length,rows}}};};
test('decline exchange contains dates only, not retrospective outcome or price',()=>{const p=eventAnchorPacket(fixture([100,90,70,100]),'NDX','decline');assert.equal(p.events.length,1);assert.deepEqual(Object.keys(p.events[0]).sort(),['context_cutoff_date','id','kind','observation_date']);assert.equal(p.events[0].context_cutoff_date,'2020-01-07');assert.equal(p.backtest_eligible,false);});
test('weekly uses next observation confirmation as context cutoff, not crossing day',()=>{const p=eventAnchorPacket(fixture([...Array(199).fill(100),110,80,120,125],true),'NDX','weekly');assert.equal(p.events.length,2);assert.ok(p.events.every(e=>e.context_cutoff_date>e.observation_date));});
test('scope and missing indices rejected',()=>{const d=fixture([100,90]);assert.throws(()=>eventAnchorPacket(d,'TQQQ','decline'));assert.throws(()=>eventAnchorPacket(d,'SPX','decline'));assert.throws(()=>eventAnchorPacket(d,'NDX','bad'));});

test('903 direct anchor export cannot include pre-2000 warmup or counts',()=>{
 const d=fixture([200,180,100,95,100]);const dates=['1999-12-30','1999-12-31','2000-01-03','2000-01-04','2000-01-05'];d.series.NDX.rows.forEach((r,i)=>r.date=dates[i]);d.asOf=dates.at(-1);const p=eventAnchorPacket(d,'NDX','decline');assert.equal(p.first_observation,dates[2]);assert.equal(p.observation_count,3);assert.equal(p.events.length,0);
});
test('904 direct packet does not bridge gaps or create mixed-window anchors',()=>{const d=fixture([100,70,75]);d.series.NDX.rows[1].date='2020-02-01';d.series.NDX.rows[2].date='2020-02-02';d.asOf='2020-02-02';assert.equal(eventAnchorPacket(d,'NDX','decline').events.length,0);});
