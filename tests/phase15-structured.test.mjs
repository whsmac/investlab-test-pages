import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {byId} from '../src/market/phase15-registry.mjs';
import {adaptPhase1,periodView} from '../src/market/phase15-model.mjs';
import {adaptExistingFomcSamples,loadExistingFomcSamples} from '../src/market/load-existing-fomc-samples.mjs';
import {structuredSnapshotRows,appendSnapshot,latestSnapshot,validateSnapshot} from '../src/market/phase15-snapshots.mjs';
import {structuredChart,structuredValue,structuredChange} from '../src/ui/phase15-structured-ui.mjs';
const today=new Date('2026-12-26T00:00:00Z'),origin='https://whsmac.github.io/investlab-test-pages/market-trends.html';
const sample=JSON.parse(readFileSync(new URL('../docs/phase2/fomc-source-samples-20261215.json',import.meta.url),'utf8'));
test('existing same-path FOMC sample is incomplete and historical, real range never replaced by midpoint/current policy',async()=>{
 const calls=[],result=await loadExistingFomcSamples({origin,today,fetcher:async(url,opts)=>{calls.push([url,opts.credentials,opts.redirect]);return {ok:true,headers:{get:()=> 'application/json'},json:async()=>sample};}});
 assert.deepEqual(calls,[[new URL('./docs/phase2/fomc-source-samples-20261215.json',origin).href,'omit','error']]);
 const x=adaptPhase1({fomc:result,today}).get('fed_target_range');
 assert.equal(x.rows.length,7);assert.equal(x.status,'지연');assert.equal(x.lastAsOf,'2023-09-20');assert.equal(x.effectiveCoverage.complete,false);
 assert.deepEqual(x.rows.at(-1).value,{lower:sample.records.at(-1).lowerPct,upper:sample.records.at(-1).upperPct});
 const v=periodView(x,x.rows,'3y');assert.equal(v.change,null);assert.equal(v.changes,null);assert.equal(v.step,undefined);assert.ok(v.points.length>1);assert.match(v.status,/완전성 미확인/);assert.equal(periodView(x,x.rows,'1d').status,'주기상 선택 불가');
 await assert.rejects(loadExistingFomcSamples({origin:'https://other.invalid/market-trends.html',fetcher:()=>{throw Error('must not fetch');}}),/허용되지/);
 assert.throws(()=>adaptExistingFomcSamples({...sample,historyComplete:true},{today}));
});
test('range upper/lower independent bp changes only with explicit effective coverage; order and bounds guard',()=>{
 const def={...byId.get('fed_target_range'),effectiveCoverage:{start:'2026-01-01',end:'2026-12-15',complete:true}};
 const rows=[{date:'2026-01-01',value:{lower:2,upper:2.25}},{date:'2026-06-15',value:{lower:2.25,upper:2.5}},{date:'2026-12-15',value:{lower:2.5,upper:3}}];
 const v=periodView(def,rows,'6m');
 assert.equal(v.step,true);assert.deepEqual(v.changes,{lower:{value:25,unit:'bp'},upper:{value:50,unit:'bp'}});assert.equal(v.change,null);
 assert.equal(periodView({...def,effectiveCoverage:{complete:false}},rows,'6m').changes,null);
 assert.equal(periodView(def,[rows[1],rows[0]],'6m').latest,null);
 assert.equal(periodView(def,[{date:'2026-01-01',value:{lower:3,upper:1}}],'6m').latest,null);
});
const id='sp500_growth_margin',route='fixture-allowed',routes=new Map([[id,route],['fed_target_range',route]]);
const row=(targetDate,asOf,growth,margin,forecast=false,version='v1',basis='same source quarterly definitions',at=asOf+'T12:00:00Z')=>({itemId:id,route,asOf,targetDate,value:{growth,margin},unit:'%',collectedAt:at,source:'Synthetic fixture',sourceUrl:'https://example.invalid/fixture',estimated:forecast,method:'fixture only',version,forecast,basis});
const options={asOfNow:today};
test('structured snapshot actuals and future-target forecast share a publication date without overwriting; scalar latest cannot choose forecast',()=>{
 const a=row('2026-06-30','2026-08-01',10,15),f1=row('2026-12-31','2026-12-15',11,16,true,'dec'),f2=row('2027-03-31','2026-12-15',12,17,true,'dec');
 let log=[];for(const r of [a,f1,f2])log=appendSnapshot(log,r,routes,options);assert.equal(log.length,3);
 assert.equal(latestSnapshot(log,id,'2026-12-26T00:00:00Z').row,null);
 assert.throws(()=>appendSnapshot(log,{...f1,value:{growth:100,margin:16}},routes,options));
 for(const invalid of [{...f1,estimated:false},{...a,targetDate:'2027-03-31'},{...a,basis:''},{...a,forecast:undefined}])assert.throws(()=>validateSnapshot(invalid,routes,options));
});
test('select only actuals up to cutoff and one latest forecast issue/version; source basis and simultaneous versions fail closed',()=>{
 const a=row('2026-03-31','2026-05-01',10,15),b=row('2026-06-30','2026-08-01',12,16),c=row('2026-09-30','2026-11-01',13,18);
 const old=row('2026-12-31','2026-10-01',99,99,true,'oct'),f1=row('2026-12-31','2026-12-15',14,19,true,'dec'),f2=row('2027-03-31','2026-12-15',15,20,true,'dec');
 const projection=structuredSnapshotRows([a,b,c,old,f1,f2],id,'2026-12-26T00:00:00Z',routes);
 assert.equal(projection.rows.length,5);assert.equal(projection.latestActual.date,'2026-09-30');assert.equal(projection.forecastEdition,'dec');
 const item=byId.get(id),v=periodView(item,projection.rows,'6m');
 assert.equal(v.latest.value.growth,13);assert.equal(v.forecastPoints.length,2);assert.deepEqual(v.changes,{growth:{value:3,unit:'%p'},margin:{value:3,unit:'%p'}});
 assert.equal(v.change,null);assert.equal(periodView(item,projection.rows,'1m').status,'주기상 선택 불가');
 const before=structuredSnapshotRows([a,b,c,old,f1,f2],id,'2026-11-15T00:00:00Z',routes);assert.equal(before.forecastEdition,'oct');
 assert.throws(()=>structuredSnapshotRows([f1,{...f2,version:'other'}],id,'2026-12-26T00:00:00Z',routes));
 assert.throws(()=>structuredSnapshotRows([a,{...f1,basis:'other definitions'}],id,'2026-12-26T00:00:00Z',routes));
});
test('forecast-only, incomplete actual quarter and earlier forecasts do not fabricate current growth value',()=>{
 const f={date:'2026-12-31',asOf:'2026-12-15',value:{growth:15,margin:20},forecast:true,estimated:true,version:'fixture',basis:'basis'};
 const item=byId.get(id),no=periodView(item,[f],'6m');assert.equal(no.latest,null);assert.equal(no.forecastPoints.length,1);assert.equal(no.changes,null);
 const a={date:'2026-03-31',value:{growth:10,margin:15},basis:'basis'},b={date:'2026-09-30',value:{growth:14,margin:16},basis:'basis'};
 const v=periodView(item,[a,b,f],'6m');assert.equal(v.changes,null);assert.equal(v.forecastPoints.length,1);assert.match(v.status,/연속 분기 부족/);
 assert.equal(periodView(item,[a,b,{...f,date:'2026-06-30'}],'6m').forecastPoints.length,0);
});
// Minimal document element test for renderer DOM structure, not browser layout/visual acceptance.
class Node{constructor(tag){this.tag=tag;this.attrs={};this.children=[];}setAttribute(k,v){this.attrs[k]=String(v);}append(...children){this.children.push(...children);}}
const flatten=n=>[n,...n.children.flatMap(flatten)];
test('range samples render distinct upper/lower marks without interpolation and multi forecast shade/dash',()=>{
 const prior=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const r=adaptPhase1({fomc:adaptExistingFomcSamples(sample,{today}),today}).get('fed_target_range'),rv=periodView(r,r.rows,'3y');
  const range=flatten(structuredChart(r,rv));assert.equal(range.filter(n=>n.tag==='polyline'||n.tag==='path').length,0);assert.ok(range.filter(n=>n.tag==='circle').length>=2);assert.match(structuredValue(r,rv.latest),/ ~ /);assert.equal(structuredChange(r,rv),'—');
  const data=[row('2026-03-31','2026-05-01',10,15),row('2026-06-30','2026-08-01',11,16),row('2026-09-30','2026-11-01',12,17),row('2026-12-31','2026-12-15',13,18,true,'dec'),row('2027-03-31','2026-12-15',14,19,true,'dec')];
  const v=periodView(byId.get(id),structuredSnapshotRows(data,id,'2026-12-26T00:00:00Z',routes).rows,'6m'),multi=flatten(structuredChart(byId.get(id),v));
  assert.ok(multi.some(n=>n.tag==='rect'));assert.equal(multi.filter(n=>n.tag==='polyline'&&n.attrs['stroke-dasharray']).length,2);assert.equal(multi.filter(n=>n.tag==='polyline'&&!n.attrs['stroke-dasharray']).length,2);
  for(const n of multi)for(const val of Object.values(n.attrs))assert.doesNotMatch(val,/NaN|Infinity/);
 }finally{globalThis.document=prior;}
});

test('group tiles present both structured changes without aggregation, stale/partial/forecast cannot be a current comparison',async()=>{
 const {groupChanges}=await import('../src/market/phase15-analytics.mjs');
 const {renderGroupChanges}=await import('../src/ui/phase15-overview-ui.mjs');
 const range={...byId.get('fed_target_range'),status:'정상',effectiveCoverage:{start:'2026-01-01',end:'2026-12-15',complete:true},rows:[{date:'2026-06-15',value:{lower:2.25,upper:2.5}},{date:'2026-12-15',value:{lower:2.5,upper:3}}]};
 const multi={...byId.get(id),status:'정상',rows:[{date:'2026-03-31',value:{growth:10,margin:15},basis:'fixture'},{date:'2026-06-30',value:{growth:11,margin:16},basis:'fixture'},{date:'2026-09-30',value:{growth:13,margin:14},basis:'fixture'}]};
 const items=new Map([[range.id,range],[multi.id,multi]]);
 const tiles=groupChanges(items,'6m').flatMap(g=>g.tiles);
 assert.deepEqual(tiles.find(t=>t.id===range.id).changes,[{label:'하한',value:25,unit:'bp'},{label:'상한',value:50,unit:'bp'}]);
 assert.deepEqual(tiles.find(t=>t.id===multi.id).changes,[{label:'성장률',value:3,unit:'%p'},{label:'이익률',value:-1,unit:'%p'}]);
 assert.ok(tiles.every(t=>t.direction==='unknown'&&t.change===null));
 const stale={...multi,status:'지연'},incomplete={...range,effectiveCoverage:{complete:false}};
 assert.ok(groupChanges(new Map([[range.id,incomplete],[multi.id,stale]]),'6m').flatMap(g=>g.tiles).every(t=>t.changes===null));
 const prior=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  const root=new Node('root');root.replaceChildren=(...v)=>root.children=v;
  renderGroupChanges(root,items,'6m');const all=flatten(root);
  assert.ok(all.some(n=>n.textContent==='하한 +25 bp · 상한 +50 bp'));
  assert.ok(all.some(n=>n.textContent==='성장률 +3 %p · 이익률 -1 %p'));
 }finally{globalThis.document=prior;}
});

test('known-at history rejects hidden older conflicts, source-definition changes and split forecast editions; returns original revisions',()=>{
 const at='2026-12-26T00:00:00Z';
 const a=row('2026-06-30','2026-08-01',10,15),b={...a,value:{growth:11,margin:16},version:'corrected',collectedAt:'2026-08-02T12:00:00Z'};
 const f1=row('2026-12-31','2026-12-15',14,19,true,'dec'),f2=row('2027-03-31','2026-12-15',15,20,true,'dec');
 const rekey={...f1,value:{margin:19,growth:14}};
 const view=structuredSnapshotRows([a,b,f1,f2,rekey],id,at,routes);
 assert.equal(view.revisions.length,4);assert.equal(view.latestActual.value.growth,11);assert.equal(view.revisions[0].value.growth,10);
 assert.equal(view.revisions[0].method,'fixture only');assert.equal(view.forecastEdition,'dec');
 assert.equal(appendSnapshot([f1],rekey,routes,options).length,1);
 assert.equal(structuredSnapshotRows([a,b,f1,f2],id,'2026-08-01T13:00:00Z',routes).latestActual.value.growth,10);
 const invalids=[
  [a,b,{...a,collectedAt:'2026-08-03T12:00:00Z',value:{growth:99,margin:15}}],
  [a,b,{...a,version:'ambiguous'}],
  [a,b,{...f1,method:'different method'}],
  [a,b,{...f1,source:'unconfirmed source'}],
  [a,b,{...a,collectedAt:'invalid'}],
  [a,b,f1,{...f2,collectedAt:'2026-12-16T12:00:00Z'}],
  [a,b,f1,{...f2,version:'other'}],
  [a,b,f1,f2,{...f1,value:{growth:99,margin:19},collectedAt:'2026-12-17T12:00:00Z'}]
 ];
 for(const log of invalids)assert.throws(()=>structuredSnapshotRows(log,id,at,routes));
});
