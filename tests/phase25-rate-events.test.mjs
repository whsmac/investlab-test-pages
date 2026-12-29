import test from 'node:test';
import assert from 'node:assert/strict';
import {rateAdjustment} from '../src/phase25/rate-events.mjs';
import {inputRoutes,routeCsv} from '../src/phase25/input-routes.mjs';
import {trackerDefinitions} from '../src/phase25/tracker-model.mjs';

function fixture(){
 const rows=[7,8,9,10,11,14,15,16,17,18].map((day,i)=>({date:'2026-12-'+String(day).padStart(2,'0'),close:100+i}));
 const item={...trackerDefinitions.find(r=>r.id==='us10y'),status:'정상',estimated:false,
  rows:rows.map(({date},i)=>({date,value:5-i*.01}))};
 const items=new Map([['us10y',item]]);
 const coverage={used:[{id:'us10y',date:rows.at(-1).date,source:'example'}],excluded:[]};
 return {rows,item,items,coverage};
}
test('v16 pairs observed closes and moves the evening release to the next session',()=>{
 const {rows,item,items,coverage}=fixture();
 const compute=()=>rateAdjustment(rows,[-1,0,1],items,coverage);
 assert.deepEqual(compute().factors,[.75,1,1]);
 assert.equal(compute().sessions.at(-1).date,'2026-12-18');
 item.rows.pop();
 assert.equal(compute().sessions.length,3);
 item.rows[6].breakBefore=true;
 assert.equal(compute(),null);
 item.private=true;
 assert.equal(compute(),null);
});
test('47 routes distinguish release-only evidence and never export private fields',()=>{
 const {rows,items,coverage}=fixture();
 coverage.events=rateAdjustment(rows,[1],items,coverage);
 coverage.used[0].privateField='DO_NOT_EXPORT';
 const routes=inputRoutes(coverage,true);
 assert.equal(new Set(routes.map(r=>r.route.id)).size,47);
 assert.equal(routes.find(r=>r.route.id==='fed_assets').role,'발표일만 사용');
 assert.equal(routes.find(r=>r.route.id==='us10y').role,'직접 입력');
 assert.ok(inputRoutes(coverage,false).every(r=>r.role==='미사용'));
 const file=routeCsv(routes,'NDX','2026-12-18','v16');
 assert.equal(file.trim().split('\r\n').length,48);
 assert.doesNotMatch(file,/DO_NOT_EXPORT/);
});
