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
  assert.ok(!x.periodNote.includes('연속 시계열 아님'));if(!['dow','nasdaq'].includes(id))assert.equal(publicIndexReference(id,'1m').change,undefined);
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
 for(const id of ['dow','nasdaq'])for(const p of ['1m','6m','1y']){const x=publicIndexReference(id,p);assert.ok(x.sparse);assert.equal(x.change,(x.value/x.points[0].value-1)*100);}
 assert.equal(publicIndexReference('dow','3y').change,undefined);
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

test('major cards use one invariant source and closing observation across all six periods (11 indicators × 6)',async()=>{
 const {majorIndexModel,MAJOR_INDEX_IDS,atObservation}=await import('../src/market/phase15-overview-model.mjs');
 const calendar=Array.from({length:1140},(_,i)=>new Date(Date.UTC(2023,11,1+i)).toISOString().slice(0,10)).filter(d=>d<='2026-12-28'&&![0,6].includes(new Date(d).getUTCDay()));
 const long=(id,end='2026-12-28')=>calendar.filter(d=>d<=end).map((date,i)=>({date,value:id.startsWith('us')&&!['usdkrw'].includes(id)?4+i/1000:1000+i,source:id==='usdkrw'?'Federal Reserve H.10 DEXKOUS':'verified fixture',estimated:false}));
 const keys={dow:'fred-dow-b194',nasdaq:'giw-nasdaq-b195',sox:'giw-sox-b195',nasdaq100_futures:'nq-b160'};
 for(const id of MAJOR_INDEX_IDS){
  const full=long(id),hasAlt=id in keys;
  const rows=hasAlt?[{date:'2026-12-29',value:3000},{date:'2026-12-30',value:3001}]:id==='usdkrw'?[...full,{date:'2026-12-29',value:1400,source:'Yahoo Finance KRW=X'}]:id==='us2y'?[]:full;
  const item=make(id,rows);const chunks=hasAlt?[{key:keys[id],proof:'exact-receipt',rows:full}]:[];const snapshot=structuredClone({item,chunks});
  const models=PERIODS.map(({id:p})=>majorIndexModel(item,p,chunks));
  const first=models[0];
  for(const [i,m] of models.entries()){
   const p=PERIODS[i].id;assert.equal(m.view.latest.date,first.view.latest.date,id+' '+p+' date');assert.equal(m.view.latest.value,first.view.latest.value,id+' '+p+' quote');assert.equal(m.source,first.source,id+' '+p+' source');
   assert.equal(m.points.at(-1).date,m.view.latest.date);assert.equal(m.points.at(-1).value,m.view.latest.value);assert.ok(m.points.length>=2,id+' '+p);
   if(m.view.change){const baseline=m.points.find(r=>r.date===m.view.baseline);assert.ok(baseline);const expect=m.kind==='rate'?(m.view.latest.value-baseline.value)*100:(m.view.latest.value-baseline.value)/baseline.value*100;assert.ok(Math.abs(m.view.change.value-expect)<1e-8);assert.equal(atObservation(m,m.view.latest.date).row.value,m.view.latest.value);}
   if(id==='nasdaq100_futures'){assert.ok(m.priceOnly);assert.ok(m.view.change);}
  }
  if(['dow','nasdaq','sox'].includes(id)){assert.equal(first.view.latest.date,'2026-12-30');assert.ok(first.hostedChart);assert.equal(first.separatePrimary.value,3001);assert.notEqual(first.view.latest.value,first.separatePrimary.value);}else if(hasAlt){assert.equal(first.view.latest.date,'2026-12-28');assert.equal(first.separatePrimary.date,'2026-12-30');assert.notEqual(first.view.latest.value,first.separatePrimary.value);}
  if(id==='usdkrw')assert.equal(first.source,'Federal Reserve H.10 DEXKOUS');
  if(id==='us2y')assert.equal(first.view.latest.value,4.83);
  assert.deepEqual({item,chunks},snapshot);
 }
});

test('public-only index fallback remains one source and same end date; missing sessions are not fabricated',async()=>{
 const {majorIndexModel}=await import('../src/market/phase15-overview-model.mjs');
 for(const id of ['dow','nasdaq','sox','btc','nasdaq100_futures','us2y','nasdaq100']){
  const item=make(id);const models=PERIODS.map(({id:p})=>majorIndexModel(item,p));
  assert.ok(models.every(m=>m.publicPrimary&&m.view.latest.date===models[0].view.latest.date&&m.view.latest.value===models[0].view.latest.value));
  for(const m of models)assert.equal(m.points.at(-1).value,m.view.latest.value);
  if(['dow','nasdaq','sox'].includes(id)){assert.ok(models.every(m=>m.hostedChart&&m.view.change));assert.equal(models[4].hostedChart.count,252);}else if(id==='nasdaq100_futures'){assert.ok(models.every(m=>m.sparse));assert.equal(models.at(-1).view.change,null);}
  if(id==='btc'){assert.ok(models.every(m=>!m.sparse&&m.view.change));assert.equal(models.at(-1).points.length,1097);}
 }
 const rows=[{date:'2026-11-30',value:100},{date:'2026-12-21',value:110},{date:'2026-12-30',value:120}];
 const m=majorIndexModel(make('sp500',rows),'1m');assert.equal(m.points.length,3);assert.equal(m.view.change,null);assert.ok(m.points[1].breakBefore&&m.points[2].breakBefore);
});

test('major index card keeps alternate references collapsed and labels the actual endpoint',async()=>{
 const {readFileSync}=await import('node:fs');
 const ui=readFileSync('src/ui/phase15-overview.mjs','utf8');
 const css=readFileSync('src/ui/phase15-mobile.css','utf8');
 assert.match(ui,/if\(m\.major\)info\.append\(line\);else dateLabel\.after\(line\)/);
 assert.match(ui,/detail\.append\(make\('summary','별도 공개 관측 · 원자료'\),referenceBlock\(publicRef,m\.kind==='flow',id\)\);info\.append\(detail\)/);
 assert.match(ui,/info\.hidden=!expanded\.has\(id\)/);
 assert.match(ui,/il-last-axis/);
 assert.match(css,/#tracker-grid-indices\{align-items:stretch\}/);
});

test('Hansuk mobile long-history repair: government and permitted BTC fallback, every date real and all six periods',async()=>{
 const {PUBLIC_TGA_ROWS,PUBLIC_RATE_ROWS,PUBLIC_BTC_ROWS,PUBLIC_BTC_NOTICE}=await import('../src/market/phase15-index-public-history.mjs');
 const {majorIndexModel,atObservation}=await import('../src/market/phase15-overview-model.mjs');
 assert.equal(PUBLIC_TGA_ROWS.length,158);
 assert.equal(PUBLIC_TGA_ROWS.at(-1).value,872525);
 assert.equal(PUBLIC_RATE_ROWS.length,1097);
 assert.deepEqual(PUBLIC_RATE_ROWS.at(-1).value,{lower:4,upper:4.25});
 assert.equal(PUBLIC_BTC_ROWS.length,1097);assert.equal(PUBLIC_BTC_ROWS.at(-1).value,49853.6489930684);
 assert.match(PUBLIC_BTC_NOTICE,/CC BY-NC 4.0/);
 for(const rows of [PUBLIC_TGA_ROWS,PUBLIC_RATE_ROWS,PUBLIC_BTC_ROWS])assert.ok(rows.every((r,i)=>!i||Date.parse(r.date)-Date.parse(rows[i-1].date)===(rows===PUBLIC_TGA_ROWS?7:1)*86400000));
 for(const {id:p} of PERIODS){
  const btc=majorIndexModel(make('btc'),p),tga=overviewModel(make('tga'),p),rate=overviewModel(make('fed_target_range'),p);
  assert.ok(btc.view.change&&btc.points.length>=2);assert.equal(btc.view.latest.date,'2026-12-30');
  assert.equal(tga.view.latest.date,'2026-12-23');assert.ok(p==='1d'?tga.points.length===1&&tga.view.change===null:tga.points.length>=2&&tga.view.change);
  assert.ok(rate.view.step);assert.equal(rate.view.latest.date,'2026-12-30');
  assert.deepEqual(rate.view.latest.value,{lower:4,upper:4.25});
 }
 const tga=overviewModel(make('tga'),'1y'),rate=overviewModel(make('fed_target_range'),'1y'),btc=majorIndexModel(make('btc'),'1y');
 assert.equal(tga.points.length,54);assert.equal(rate.dailyPair.length,366);assert.equal(btc.points.length,366);
 const picked=atObservation(tga,'2026-10-30');assert.equal(picked.row.date,'2026-10-28');assert.ok(picked.nearest&&picked.change);
 assert.deepEqual(atObservation(rate,'2026-10-30').row.value,{lower:3.75,upper:4});
 assert.equal(atObservation(rate,'2026-10-30').rangeChange.value,25);
 assert.equal(atObservation(btc,'2026-10-30').row.date,'2026-10-30');
});

test('sparse latest does not erase an older verified daily archive; missing date reports actual nearest with earlier tie',async()=>{
 const {majorIndexModel,atObservation}=await import('../src/market/phase15-overview-model.mjs');
 const rows=Array.from({length:370},(_,i)=>({date:new Date(Date.UTC(2025,11,10+i)).toISOString().slice(0,10),value:100+i})).filter(r=>![0,6].includes(new Date(r.date).getUTCDay()));
 const m=majorIndexModel(make('dow',[{date:'2026-12-30',value:99999},{date:'2026-12-31',value:99998}]),'1y',[{key:'fred-dow-b194',proof:'exact-receipt',rows}]);
 assert.equal(m.view.latest.date,'2026-12-30');assert.equal(m.hostedChart.count,252);assert.ok(m.points.length<20);assert.equal(m.separatePrimary.value,99998);
 const date='2026-10-31',picked=atObservation(m,date);assert.equal(picked.row.date,'2026-10-30');assert.equal(picked.nearest,true);assert.ok(picked.change);
});

test('public hosted exact-baseline charts across six periods, no account dependency or raw dataset publication',async()=>{
 const {hostedIndexReference}=await import('../src/market/phase15-index-public-history.mjs');
 const {majorIndexModel}=await import('../src/market/phase15-overview-model.mjs');
 for(const [id,series,last] of [['dow','DJIA',49962.51],['nasdaq','NASDAQCOM',24729.82],['sox','NASDAQSOX',9491.35]]){
  for(const [i,{id:p}] of PERIODS.entries()){
   const ref=hostedIndexReference(id,p),m=majorIndexModel(make(id),p);
   assert.equal(ref.value,last);assert.equal(ref.asOf,'2026-12-30');
   assert.equal(ref.chart.count,[2,5,22,128,252,753][i]);
   assert.equal(m.view.change.value,(last/ref.points[0].value-1)*100);
   assert.equal(m.view.baseline,ref.chart.start);assert.equal(m.hostedChart.end,m.view.latest.date);
   const u=new URL(m.hostedChart.image);assert.equal(u.hostname,'fred.stlouisfed.org');assert.equal(u.searchParams.get('id'),series);assert.equal(u.searchParams.get('cosd'),ref.chart.start);assert.equal(u.searchParams.get('coed'),ref.asOf);
  }
 }
 assert.equal(hostedIndexReference('sox','6m').points[0].value,14246.96);
 assert.equal(hostedIndexReference('sox','1y').points[0].value,7169.10);
});
