import test from 'node:test';
import assert from 'node:assert/strict';
import {discoverMoves} from '../src/analysis/phase2-event-discovery.mjs';

// Independent O(H²) interval graph oracle, not the production sorted sweep.
// Return intervals are (baseDate, endDate]. Boundary-only contact is not overlap.
const key=h=>[h.ticker,h.direction,h.baseDate,h.date,h.window,h.threshold].join('|');
const canonical=groups=>groups.map(g=>g.map(key).sort().join(';')).sort();
function oracle(hits){
 const parent=hits.map((_,i)=>i),find=i=>parent[i]===i?i:parent[i]=find(parent[i]);
 for(let i=0;i<hits.length;i++)for(let j=i+1;j<hits.length;j++){
  const a=hits[i],b=hits[j];
  if(a.ticker===b.ticker&&a.direction===b.direction&&a.baseDate<b.date&&b.baseDate<a.date)parent[find(i)]=find(j);
 }
 const groups=new Map();
 hits.forEach((h,i)=>{const root=find(i);if(!groups.has(root))groups.set(root,[]);groups.get(root).push(h);});
 return [...groups.values()];
}
const dated=prices=>prices.map((close,i)=>({date:new Date(Date.UTC(2024,0,i+1)).toISOString().slice(0,10),close}));
function audit(rows,extra={}){
 const opts={ticker:'NDX',from:rows[0].date,to:rows.at(-1).date,windows:[1,3,5,10,20],thresholds:[3,5],...extra};
 const r=discoverMoves(rows,opts);
 assert.deepEqual(canonical(r.events.map(e=>e.hits)),canonical(oracle(r.hits)));
 assert.equal(r.events.reduce((n,e)=>n+e.hits.length,0),r.hits.length);
 assert.equal(new Set(r.events.map(e=>e.id)).size,r.events.length);
 assert.equal(new Set(r.hits.map(key)).size,r.hits.length);
 for(const e of r.events){
  const dates=e.hits.map(h=>h.date).sort();
  assert.equal(e.date,dates[0]);assert.equal(e.lastDate,dates.at(-1));
  assert.equal(e.from,e.hits.map(h=>h.baseDate).sort()[0]);
  assert.ok(e.hits.every(h=>h.direction===e.direction&&h.ticker===e.ticker));
  assert.ok(e.hits.every(h=>Math.abs(h.returnPct)<=Math.abs(e.strongestReturnPct)));
  assert.equal(e.modelEligible,false);
 }
 assert.equal(r.calendarVerified,false);
 return r;
}
test('611 existing sweep matches independent connected-component oracle on 40 deterministic segmented synthetic series',()=>{
 for(let seed=1;seed<=40;seed++){
  let x=seed,close=100;
  const rows=dated(Array.from({length:50},(_,i)=>{x=(1664525*x+1013904223)>>>0;close*=1+((x%2401)-1200)/10000;return i===25?null:close;}));
  const r=audit(rows,{from:rows[3].date,to:rows[46].date,asOf:rows[49].date});
  assert.ok(r.hits.every(h=>h.date>=rows[3].date&&h.date<=rows[46].date));
  assert.ok(r.events.every(e=>e.hits.every(h=>h.date<rows[25].date)||e.hits.every(h=>h.baseDate>rows[25].date)));
 }
});
test('611 boundary-only contact remains separate; identical threshold hits share one temporal candidate',()=>{
 const r=audit(dated([100,90,81,72.9]),{windows:[1]});
 assert.equal(r.hits.length,6);assert.equal(r.events.length,3);
 assert.ok(r.events.every(e=>e.hits.length===2&&e.direction==='down'));
});
test('611 opposite directions and missing segments never merge; temporal grouping is not causal identity',()=>{
 const rows=dated([100,90,100,null,100,90,100]);
 const r=audit(rows,{windows:[1,3],thresholds:[3,5]});
 assert.equal(r.events.length,4);assert.equal(r.hits.length,8);
 assert.ok(r.events.every(e=>e.hits.length===2));
});
