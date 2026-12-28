import test from 'node:test';
import assert from 'node:assert/strict';
import {QUARTERS,contractTable,contractLabel,bandSegments} from '../src/market/phase15-contracts.mjs';
import {appendSnapshot,latestSnapshot,appendCollectionEvent,collectionState,validateSnapshot} from '../src/market/phase15-snapshots.mjs';
const date='2026-12-26',now=new Date(date+'T12:00:00Z'),route=new Map([['us10y','test-existing'],['vix','test-existing'],['retail_buying','test-existing']]);
const cell=(series,quarter,other={})=>({series,quarter,label:contractLabel(series,quarter),forecast:quarter.startsWith('2027'),lower:-5,upper:10,source:'synthetic fixture',sourceUrl:'https://example.invalid/fixture',asOf:date,version:'fixture-v1',estimated:quarter.startsWith('2027'),...other});
test('design horizon/label transitions and blank cells; no invented original ranges',()=>{
 const rows=contractTable();
 assert.deepEqual(rows.map(r=>r.quarter),QUARTERS);
 assert.equal(rows[0].cells[1].label,'기업용 SSD');assert.equal(rows[1].cells[1].label,'NAND 전체');
 assert.equal(rows[2].cells[0].label,'서버 DRAM');assert.equal(rows[3].cells[0].label,'일반 DRAM');
 assert.equal(rows[4].forecast,true);assert.equal(rows[5].cells[0].lower,null);
 assert.match(rows[5].cells[0].status,/발표된 범위 없음/);
 assert.equal(rows.flatMap(r=>r.cells).filter(c=>c.lower!==null).length,0);
});
test('contract ranges require source and version; reject swapped bounds label and forecast',()=>{
 const c=cell('dram','2026-Q1');assert.equal(contractTable([c])[0].cells[0].midpoint,2.5);
 for(const invalid of [{upper:-10},{label:'일반 DRAM'},{forecast:true},{asOf:'2026-02-30'},{sourceUrl:'javascript:bad'},{version:''},{estimated:undefined}]){
  assert.throws(()=>contractTable([{...c,...invalid}]));
 }
 assert.throws(()=>contractTable([cell('dram','2027-Q2')]));
 assert.throws(()=>contractTable([c,{...c,version:'fixture-v2'}]),/복수 판본/);
});
test('bands do not connect missing dates, different series labels, or forecasts',()=>{
 const rows=contractTable([cell('dram','2026-Q1'),cell('dram','2026-Q2'),cell('dram','2026-Q4'),cell('dram','2027-Q1'),cell('ssd_nand','2026-Q1'),cell('ssd_nand','2026-Q2')]);
 assert.deepEqual(bandSegments(rows,'dram').map(s=>[s.label,s.forecast,s.points.length]),[['서버 DRAM',false,2],['일반 DRAM',false,1],['일반 DRAM',true,1]]);
 assert.deepEqual(bandSegments(rows,'ssd_nand').map(s=>s.label),['기업용 SSD','NAND 전체']);
});
const record={itemId:'us10y',route:'test-existing',value:4.2,unit:'%',asOf:'2026-12-23',collectedAt:'2026-12-24T01:00:00Z',source:'synthetic fixture',sourceUrl:'https://example.invalid/fixture',method:'fixture',estimated:false,version:'v1'};
test('append-only observations retain corrections, reject same-version conflict',()=>{
 const log=appendSnapshot([],record,route,{asOfNow:now});
 const next=appendSnapshot(log,{...record,value:4.3,version:'v2',collectedAt:'2026-12-25T01:00:00Z'},route,{asOfNow:now});
 assert.equal(log.length,1);assert.equal(log[0].value,4.2);assert.equal(next.length,2);
 assert.equal(appendSnapshot(log,record,route,{asOfNow:now}).length,1);
 assert.throws(()=>appendSnapshot(log,{...record,value:4.5},route,{asOfNow:now}),/판본 충돌/);
 assert.equal(latestSnapshot(next,'us10y','2026-12-24T10:00:00Z').row.value,4.2);
 assert.equal(latestSnapshot(next,'us10y','2026-12-26T10:00:00Z').row.value,4.3);
});
test('canonical route, source, actual observation and version guards',()=>{
 for(const invalid of [{route:'second'},{itemId:'vix'},{sourceUrl:'https://user:password@example.invalid'},{collectedAt:'2026-12-27T00:00:00Z'},{asOf:'2026-12-25'},{version:''},{asOf:'2026-02-30'},{unit:'bp'},{itemId:'retail_buying',unit:'금액'}]){
  assert.throws(()=>validateSnapshot({...record,...invalid},route,{asOfNow:now}));
 }
 assert.equal(latestSnapshot([],record.itemId,'2026-12-26T10:00:00Z').status,'자료 없음');
 const log=appendSnapshot([],record,route,{asOfNow:now});
 const ambiguous=appendSnapshot(log,{...record,version:'v2',value:4.3},route,{asOfNow:now});
 assert.equal(latestSnapshot(ambiguous,record.itemId,'2026-12-26T10:00:00Z').status,'판본 충돌');
});
test('failure and delayed event leaves last successful time; only status event fields stored',()=>{
 let events=appendCollectionEvent([],{itemId:'us10y',route:'test-existing',at:'2026-12-24T01:00:00.500Z',status:'success',extra:'do not persist'},route,{asOfNow:now});
 assert.equal(events[0].extra,undefined);
 events=appendCollectionEvent(events,{itemId:'us10y',route:'test-existing',at:'2026-12-25T01:00:00Z',status:'failed',reasonCode:'NO_DATA'},route,{asOfNow:now});
 assert.equal(collectionState(events,'us10y','2026-12-26T10:00:00Z').latest.status,'failed');
 assert.equal(collectionState(events,'us10y','2026-12-26T10:00:00Z').lastSuccessAt,'2026-12-24T01:00:00.500Z');
 assert.equal(collectionState(events,'us10y','2026-12-24T01:00:00Z').latest,null);
 assert.throws(()=>appendCollectionEvent(events,{itemId:'us10y',route:'test-existing',at:'2026-12-25T01:00:00Z',status:'delayed'},route,{asOfNow:now}));
});

test('scalar legacy projection refuses hidden old identity conflicts, malformed known-at and restricted source',()=>{
 const at='2026-12-26T10:00:00Z',later={...record,version:'v2',value:4.3,collectedAt:'2026-12-25T01:00:00Z'};
 for(const invalid of [{...record,value:9},{...record,collectedAt:'2026-12-24T02:00:00Z',value:9},{...record,version:'other'},{...record,collectedAt:'invalid'},{...record,route:'second'}]){
  assert.equal(latestSnapshot([record,later,invalid],record.itemId,at).row,null);
 }
 assert.equal(latestSnapshot([{...record,itemId:'vix'}],'vix',at).row,null);
 assert.equal(latestSnapshot([record,later],record.itemId,'2026-12-24T10:00:00Z').row.value,4.2);
});

