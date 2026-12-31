import test from 'node:test';
import assert from 'node:assert/strict';
import {PUBLIC_SCALAR_HISTORY,PUBLIC_HOSTED_RISK,hostedRiskChart} from '../src/market/phase15-public-scalar-history.mjs';
import {overviewModel,atObservation} from '../src/market/phase15-overview-model.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
test('public source projections have valid nonduplicated observations and exact units',()=>{
 const expected={on_rrp:[754,600,250],srf:[754,0,250],sofr:[754,4.2,250],fed_assets:[158,6758063,54],fed_treasuries:[158,4613782,54],bank_reserves:[158,3006153,54],m2:[37,23623.4,13],fear_greed:[125,19,125]};
 for(const [id,[n,last,year]] of Object.entries(expected)){
  const s=PUBLIC_SCALAR_HISTORY[id];assert.equal(s.rows.length,n);assert.equal(s.rows.at(-1).value,last);
  assert.ok(s.rows.every((r,i)=>Number.isFinite(r.value)&&r.estimated===false&&r.sourceUrl===s.url&&(!i||r.date>s.rows[i-1].date)));
  const m=overviewModel({...byId.get(id),rows:[]},'1y');
  assert.equal(m.points.length,year,id);assert.equal(m.view.latest.value,last,id);assert.equal(m.publicHistory,true);assert.equal(m.unit,s.unit);
  if(id!=='fear_greed')assert.ok(m.view.change,id);
 }
 assert.match(PUBLIC_SCALAR_HISTORY.srf.basis,/모든 담보/);
 assert.match(PUBLIC_SCALAR_HISTORY.bank_reserves.basis,/주간 평균 제외/);
 assert.match(PUBLIC_SCALAR_HISTORY.sofr.notice,/DTCC/);
});
test('source edition fills sparse public history without mutating original data',()=>{
 const def=byId.get('fed_assets'),s=PUBLIC_SCALAR_HISTORY.fed_assets;
 const rows=s.rows.slice(-2),original=JSON.stringify(rows);
 const m=overviewModel({...def,rows},'1y');
 assert.equal(m.points.length,54);
 assert.equal(atObservation(m,'2026-10-30').row.date,'2026-10-28');
 assert.equal(JSON.stringify(rows),original);
 const full=overviewModel({...def,rows:s.rows},'1y');
 assert.notEqual(full.publicHistory,true);
});
test('VIX and HY use hosted source graphs without a copied proprietary series',()=>{
 for(const s of Object.values(PUBLIC_HOSTED_RISK)){
  assert.equal(s.rows,undefined);
  const chart=hostedRiskChart(s);assert.match(chart.image,/fredgraph.png/);
  assert.equal(chart.end,s.date);
 }
});
test('sparse non-login VIX and HY cards each show one original graph; F&G shows real observations and attribution',async()=>{
 const {longCard}=await import('../src/ui/phase15-tracker-layout.mjs');
 const {Node}=await import('./helpers/phase15-dom-fixture.mjs');
 const old=Object.getOwnPropertyDescriptor(globalThis,'document');
 Object.defineProperty(globalThis,'document',{value:{createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)},configurable:true});
 try{
  const visible=n=>n.children.flatMap(c=>c.tag==='details'&&!c.open?[c.children[0]]:[c,...visible(c)]);
  for(const [id,key] of [['vix','sentiment'],['hy_spread','credit']]){
   const item={...byId.get(id),rows:[]};
   const card=longCard({model:{item,history:overviewModel(item,'1y')},panel:new Node('article')},key);
   const v=visible(card);assert.equal(v.filter(n=>n.tag==='img').length,1);assert.equal(v.filter(n=>n.tag==='svg').length,0);
   assert.match(card.textContent,/2026-12-29/);
  }
  const item={...byId.get('fear_greed'),rows:[]},card=longCard({model:{item,history:overviewModel(item,'6m')},panel:new Node('article')},'sentiment');
  assert.equal(visible(card).filter(n=>n.tag==='svg').length,1);assert.match(card.textContent,/Alternative\.me/);assert.match(card.textContent,/121개 관측/);
 }finally{if(old)Object.defineProperty(globalThis,'document',old);else delete globalThis.document;}
});
