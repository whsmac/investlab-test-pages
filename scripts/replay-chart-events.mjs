// Offline only. Feed research/history.json via stdin. Emit aggregate counts only.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const raw=readFileSync(0);
const audit=JSON.parse(readFileSync(new URL('../docs/phase2/recovered-index-evidence-20261215.json',import.meta.url)));
assert.equal(createHash('sha256').update(raw).digest('hex'),audit.archive.historySha256);
const data=JSON.parse(raw);
import {eventAnchorPacket} from '../src/analysis/market-event-anchors.mjs';
import {forecastEventContext,eventDisplayWindow,screenForecastEvents} from '../src/analysis/phase2-forecast-events.mjs';
import {filterMarkerEvents} from '../src/analysis/phase2-display-range.mjs';
const indices=['NDX','SPX'];
const packets=indices.flatMap(ticker=>['decline','surge','weekly'].map(mode=>eventAnchorPacket(data,ticker,mode)));
for(const ticker of indices){
 const {rows}=data.series[ticker];
 const observed=rows.map(r=>({date:r.date,value:r.close}));
 const prices=new Map(rows.map(r=>[r.date,r.close]));
 const context=(from,to,points)=>forecastEventContext(packets,{observed:points,series:[]},
  {ticker,from,to,asOf:'2026-12-23T00:00:00Z',confirmation:'confirmed'});
 for(const [from,to] of [[rows[0].date,rows.at(-1).date],['2024-01-01',rows.at(-1).date],['2024-01-01','2025-12-31']]){
  const view=context(from,to,observed);
  const expected=packets.filter(p=>p.ticker===ticker).flatMap(p=>p.events)
    .filter(e=>e.observation_date>=from&&e.observation_date<=to&&e.context_cutoff_date<=to);
  assert.deepEqual(view.events.map(e=>e.id).sort(),expected.map(e=>e.id).sort());
  for(const e of view.events)assert.equal(e.observed,prices.get(e.date));
  const displayed=[];
  let start='',pages=0;
  do{
   const page=eventDisplayWindow(view.events,start);
   const markers=filterMarkerEvents(page.events.filter(e=>e.observed!==null),new Set());
   assert.deepEqual(markers,page.events);
   displayed.push(...markers);
   assert.ok(!page.nextDate||page.nextDate>start);
   pages++;
   start=page.nextDate;
  }while(start);
  assert.deepEqual(displayed,view.events);
  const missing=new Set(view.events.filter((_,i)=>i%3===0).map(e=>e.date));
  const sparse=context(from,to,observed.filter(p=>!missing.has(p.date)));
  assert.deepEqual(sparse.events.map(e=>e.key),view.events.map(e=>e.key));
  for(const e of sparse.events)assert.equal(e.observed,missing.has(e.date)?null:prices.get(e.date));
  const major=screenForecastEvents(view,ticker,'major');
  console.log({ticker,from,to,pages,events:displayed.length,...major.importanceCounts,
   listOnlyAfterMask:sparse.events.filter(e=>e.observed===null).length});
 }
}
