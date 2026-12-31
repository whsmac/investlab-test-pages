import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DGS2_ROWS,publicIndexReference} from '../src/market/phase15-index-public-history.mjs';
import {dashboardReference} from '../src/market/phase15-dashboard-reference.mjs';
import {byId,PERIODS} from '../src/market/phase15-registry.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
const make=(id,rows=[])=>({...byId.get(id),rows});
test('DGS2 public H.15 daily observations have unique actual dates, no interpolation',()=>{
 assert.equal(DGS2_ROWS.length,748);
 assert.deepEqual(DGS2_ROWS[0],{date:'2023-12-29',value:4.23});
 assert.deepEqual(DGS2_ROWS.at(-1),{date:'2026-12-29',value:4.85});
 assert.ok(DGS2_ROWS.every((r,i)=>Number.isFinite(r.value)&&(!i||r.date>DGS2_ROWS[i-1].date)));
 assert.ok(DGS2_ROWS.every((r,i)=>!i||Date.parse(r.date)-Date.parse(DGS2_ROWS[i-1].date)<=7*86400000));
 for(const {id} of PERIODS){const r=publicIndexReference('us2y',id);assert.ok(r.points.length>=2);assert.equal(r.asOf,'2026-12-29');assert.equal(r.changeUnit,'bp');assert.ok(Number.isFinite(r.change));}
 assert.equal(publicIndexReference('us2y','3y').change,62);
 assert.equal(publicIndexReference('us2y','1d').change,0);
});
test('public close snapshots remain sparse, separate and source-linked, no long period returns',()=>{
 for(const [id,count] of [['dow',8],['nasdaq',8],['sox',11],['btc',11],['nasdaq100_futures',4]]){
  const r=dashboardReference(make(id),'3y');assert.equal(r.points.length,count);assert.ok(r.sparse);assert.equal(r.change,undefined);
  assert.ok(r.points.every((p,i)=>p.sourceUrl.startsWith('https://')&&(!i||p.date>r.points[i-1].date)));
  assert.equal(r.asOf,'2026-12-29');
 }
 assert.equal(publicIndexReference('nasdaq100_futures','1d').change,undefined);
 assert.equal(publicIndexReference('nasdaq100_futures','3y').points[0].date,'2026-11-30');
 assert.equal(publicIndexReference('btc','3y').value,48033.08);
});
test('public reference fills short restored coverage without changing primary rows',()=>{
 const rows=[{date:'2026-12-28',value:25090.63},{date:'2026-12-29',value:24936.33}];
 const r=dashboardReference(make('nasdaq',rows),'3y');
 assert.equal(r.points.length,8);
 assert.equal(dashboardReference(make('nasdaq',rows),'1d'),null);
 assert.equal(rows.length,2);
});
test('short private primary does not hide longer independent restored history',()=>{
 const primary=[{date:'2026-12-29',value:25000},{date:'2026-12-30',value:25100}];
 const rows=[{date:'2026-11-28',value:24000},{date:'2026-11-30',value:24100},{date:'2026-12-06',value:24200},{date:'2026-12-12',value:24300},{date:'2026-12-18',value:24400},{date:'2026-12-24',value:24500},{date:'2026-12-28',value:24600}];
 const chunks=[{key:'giw-nasdaq-b195',proof:'giw-sheet',rows}];
 const m=overviewModel(make('nasdaq',primary),'1m',chunks);
 assert.equal(m.reference,true);assert.equal(m.view.latest.value,24600);assert.equal(m.separatePrimary.value,25100);assert.equal(m.points.length,7);
 assert.equal(overviewModel(make('nasdaq',primary),'1d',chunks).reference,false);
 const nq=overviewModel(make('nasdaq100_futures',primary),'1m',[{key:'nq-b160',proof:'exact-receipt',rows}]);
 assert.equal(nq.reference,true);assert.equal(nq.view.change,null);assert.equal(nq.separatePrimary.value,25100);
});
