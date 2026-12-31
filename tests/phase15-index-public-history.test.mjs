import {test} from 'node:test';
import assert from 'node:assert/strict';
import {DGS2_ROWS,US2Y_PUBLIC_ROWS,publicIndexReference,newerBtcUtcClose,newerNqRthReference} from '../src/market/phase15-index-public-history.mjs';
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
 assert.equal(US2Y_PUBLIC_ROWS.length,749);
 assert.equal(US2Y_PUBLIC_ROWS.at(-1).value,4.83);
 assert.match(US2Y_PUBLIC_ROWS.at(-1).sourceUrl,/home.treasury.gov/);
 for(const {id} of PERIODS){const r=publicIndexReference('us2y',id);assert.ok(r.points.length>=2);assert.equal(r.asOf,'2026-12-30');assert.equal(r.changeUnit,'bp');assert.ok(Number.isFinite(r.change));}
 assert.equal(publicIndexReference('us2y','3y').change,60);
 assert.equal(publicIndexReference('us2y','1d').change,-2);
});
test('public close snapshots remain sparse, separate and source-linked, no long period returns',()=>{
 for(const [id,count] of [['dow',12],['nasdaq',12],['sox',13],['btc',14],['nasdaq100_futures',20]]){
  const r=dashboardReference(make(id),'3y');assert.equal(r.points.length,count);assert.ok(r.sparse);assert.equal(r.change,undefined);
  assert.ok(r.points.every((p,i)=>p.sourceUrl.startsWith('https://')&&(!i||p.date>r.points[i-1].date)));
  assert.equal(r.asOf,['btc','nasdaq100_futures'].includes(id)?'2026-12-29':'2026-12-30');
 }
 assert.equal(publicIndexReference('nasdaq100_futures','1d').change,undefined);
 assert.equal(publicIndexReference('nasdaq100_futures','3y').points[0].date,'2026-10-05');
 assert.equal(publicIndexReference('btc','3y').value,48033.08);
});
test('public reference fills short restored coverage without changing primary rows',()=>{
 const rows=[{date:'2026-12-28',value:25090.63},{date:'2026-12-29',value:24936.33}];
 const r=dashboardReference(make('nasdaq',rows),'3y');
 assert.equal(r.points.length,12);
 assert.equal(dashboardReference(make('nasdaq',rows),'1d').asOf,'2026-12-30');
 const current=[...rows,{date:'2026-12-30',value:24729.82}];
 assert.equal(dashboardReference(make('nasdaq',current),'1d'),null);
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

test('same-basis completed weekly coverage gives exact change; partial or long observations do not',()=>{
 for(const [id,n,from,to] of [['dow',5,50106.46,49962.51],['nasdaq',5,25028.96,24729.82],['sox',5,9831.26,9491.35],['btc',8,47983.52,48033.08]]){
  const x=publicIndexReference(id,'1w');assert.equal(x.points.length,n);assert.ok(Math.abs(x.change-(to/from-1)*100)<1e-9);
  assert.ok(!x.periodNote.includes('연속 시계열 아님'));if(id!=='dow')assert.equal(publicIndexReference(id,'1m').change,undefined);
 }
 assert.equal(publicIndexReference('nasdaq100_futures','1w').change,undefined);
});
test('calendar-edge observations are retained; partial reference never replaces primary or treats intraday BTC as close',()=>{
 for(const id of ['dow','nasdaq','sox','us2y'])assert.equal(publicIndexReference(id,'3y').points[0].date,'2023-12-29');
 for(const id of ['sox','us2y']){
  const primary=[{date:'2026-12-28',value:12},{date:'2026-12-29',value:13}];
  assert.equal(dashboardReference(make(id,primary),'1d').asOf,'2026-12-30');
  assert.deepEqual(primary,[{date:'2026-12-28',value:12},{date:'2026-12-29',value:13}]);
  assert.equal(dashboardReference(make(id,[...primary,{date:'2026-12-30',value:14}]),'1d'),null);
 }
 assert.equal(publicIndexReference('btc','1d').asOf,'2026-12-29');
});

test('NQ RTH public reports expand October to December, missing holiday session remains a break',()=>{
 const r=publicIndexReference('nasdaq100_futures','3y');
 assert.equal(r.points.length,20);
 assert.deepEqual(r.points.find(x=>x.date==='2026-12-23'),{date:'2026-12-23',value:28143.25,sourceUrl:'https://www.profitabul.com/levels/2026-12-23'});
 assert.equal(r.points.find(x=>x.date==='2026-12-28').breakBefore,true);
 assert.ok(!r.points.some(x=>['2026-12-24','2026-12-30'].includes(x.date)));
 for(const {id} of PERIODS)assert.equal(publicIndexReference('nasdaq100_futures',id).change,undefined);
});
test('BTC completed alternative source quote is displayed separately only when newer; no splice',()=>{
 const x=newerBtcUtcClose('btc','2026-12-29','2026-12-29');
 assert.equal(x.value,49962);assert.equal(x.prior,48040);assert.equal(x.asOf,'2026-12-30');assert.match(x.kind,/별도/);
 assert.equal(newerBtcUtcClose('btc','2026-12-30','2026-12-29'),null);
 assert.equal(newerBtcUtcClose('btc',null,'2026-12-30'),null);
 assert.equal(newerBtcUtcClose('sox',null,null),null);
 const r=publicIndexReference('btc','3y');assert.equal(r.asOf,'2026-12-29');assert.equal(r.value,48033.08);assert.ok(!r.points.some(v=>v.date===x.asOf));
});


test('DJIA monthly return uses exact already reported endpoints; interior gaps remain visible',()=>{
 const r=publicIndexReference('dow','1m');
 assert.equal(r.points[0].date,'2026-11-30');assert.equal(r.points[0].value,50823.73);
 assert.equal(r.value,49962.51);assert.equal(r.asOf,'2026-12-30');
 assert.equal(r.change.toFixed(2),'-1.69');assert.equal(r.changeUnit,'%');
 assert.match(r.changeBasis,/1개월/);assert.ok(r.sparse);assert.equal(r.gapDays,7);
 assert.match(r.periodNote,/연속 시계열 아님/);assert.match(r.note,/미확보/);
 for(const id of ['6m','1y','3y'])assert.equal(publicIndexReference('dow',id).change,undefined);
 const primary=[{date:'2026-12-28',value:50481.92},{date:'2026-12-30',value:49962.51}];
 assert.equal(dashboardReference(make('dow',primary),'1m').change,r.change);
 assert.equal(primary.length,2);
});

test('NQ separate RTH reference preserves 15 sparse published observations without splicing or calculating returns',()=>{
 const r=newerNqRthReference('nasdaq100_futures','2026-12-29','2026-12-29');
 assert.equal(r.points.length,15);assert.equal(r.value,28008);assert.equal(r.asOf,'2026-12-30');assert.ok(r.sparse&&r.discrete);
 assert.ok(r.points.every((p,i)=>p.sourceUrl===r.url&&(!i||p.date>r.points[i-1].date)));
 assert.equal(r.points.find(p=>p.date==='2026-12-29').value,28201.5);assert.equal(r.change,undefined);
 assert.ok(!r.points.some(p=>p.date==='2026-12-23'));
 assert.equal(publicIndexReference('nasdaq100_futures','3y').value,28021.25);
 assert.equal(publicIndexReference('nasdaq100_futures','3y').points.length,20);
 assert.equal(newerNqRthReference('nasdaq100_futures','2026-12-30','2026-12-29'),null);
 assert.equal(newerNqRthReference('nasdaq100_futures',null,'2026-12-30'),null);
 assert.equal(newerNqRthReference('btc',null,null),null);
});

test('CME public access change stays in collapsed detail and does not replace restored or sparse NQ prices',async()=>{
 const {NQ_YAHOO_PUBLIC_ACCESS:a}=await import('../src/market/phase15-index-public-history.mjs');
 assert.equal(a.effective,'2026-12-29');assert.equal(a.cmeEffective,'2026-12-12');
 assert.match(a.note,/기존 개인 저장 이력 유지/);assert.match(a.note,/우회 수집하지 않음/);
 assert.match(a.url,/help.yahoo.com/);assert.match(a.cmeUrl,/cmegroup.com/);
 assert.equal(publicIndexReference('nasdaq100_futures','3y').points.length,20);
 assert.equal(publicIndexReference('nasdaq100_futures','3y').change,undefined);
 assert.equal(newerNqRthReference('nasdaq100_futures','2026-12-30','2026-12-29'),null);
 const {readFileSync}=await import('node:fs');
 const ui=readFileSync('src/ui/phase15-overview.mjs','utf8');
 assert.match(ui,/info\.append\(p,cme\)/);assert.match(ui,/info\.hidden=!expanded\.has\(id\)/);
});
