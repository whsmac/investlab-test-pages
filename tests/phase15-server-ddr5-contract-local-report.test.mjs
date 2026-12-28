import test from 'node:test';import assert from 'node:assert/strict';
import {DDR5_RECEIPT as r,DDR5_SOURCE,DDR5_COORDINATES,parseServerDdr5Report,createServerDdr5Reader} from '../src/market/phase15-server-ddr5-contract-local-report.mjs';
import {renderServerDdr5Report} from '../src/ui/phase15-server-ddr5-contract-local-report-ui.mjs';
import {compareLocalReportEditions} from '../src/market/phase15-local-report-compare.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic numeric values only, exact private file tested outside repository.
const fixture=()=>({format:'INVESTLAB_TRENDFORCE_SERVER_DDR5_CONTRACT_PUBLIC_V1',retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,...DDR5_SOURCE,rows:DDR5_COORDINATES.map((s,i)=>({...s,lowPct:i+1,highPct:i+2}))});
test('B170 server DDR5 original table preserves 2 reported, E and F periods and range bounds',()=>{
 const rows=parseServerDdr5Report(JSON.stringify(fixture()));assert.deepEqual(rows.map(x=>x.kind),['reported','reported','estimate','forecast']);
 assert.deepEqual(rows.map(x=>[x.lowPct,x.highPct]),[[1,2],[2,3],[3,4],[4,5]]);
 for(const change of [j=>j.product='server DRAM',j=>j.unit='USD',j=>j.rows[2].kind='reported',j=>j.rows[3].label='4Q26',j=>j.tablePublicationTimestamp='2026-08-27',j=>j.actualObservationDate='2026-03-31',j=>j.rows[0].highPct=0,j=>j.rows[1].lowPct=null]){
  const j=fixture();change(j);assert.throws(()=>parseServerDdr5Report(JSON.stringify(j)));
 }
});
test('B170 fixed report refuses wrong bytes and cancelled open cannot revive selection',async()=>{
 const rd=createServerDdr5Reader();const b=new Uint8Array(r.bytes);await rd.open({size:b.length,arrayBuffer:async()=>b.buffer});assert.equal(rd.view().status,'error');assert.equal(rd.summary(),null);
 let finish;const run=rd.open({size:b.length,arrayBuffer:()=>new Promise(res=>finish=res)});rd.clear();finish(b.buffer);await run;assert.equal(rd.view().status,'idle');
});
test('B170 separate original range rows on both panels retain report and forecast distinction without duplicate picker',()=>{
 const rows=parseServerDdr5Report(JSON.stringify(fixture())),reader={view:()=>({status:'ready',rows,readAt:'test',message:'synthetic'})},old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t)};
 try{for(const band of [false,true]){const root=renderServerDdr5Report(reader,{band});assert.match(root.textContent,/1Q26.*보고 \(분기 종료\).*\+1~\+2%/);assert.match(root.textContent,/3Q26E.*추정\(E\)/);assert.match(root.textContent,/4Q26F.*전망\(F\)/);assert.match(root.textContent,/혼합 서버 DRAM 및 기존 11칸과 대체\/합산 금지/);assert.equal(descendants(root).filter(n=>n.tag==='input').length,band?0:1);}}
 finally{globalThis.document=old;}
});
test('B181 narrower SKU ranges eligible only for separate exact DDR5 report, not same-definition tracker contract',()=>{
 const rows=parseServerDdr5Report(JSON.stringify(fixture()));const result=compareLocalReportEditions([],{ddr5Public:{status:'ready',rows}});
 assert.equal(result.sourceRows,4);assert.equal(result.eligibleRows,4);assert.equal(result.formalAccepted,0);assert.equal(result.groups[0].numericCompared,false);assert.match(result.groups[0].label,/혼합 서버 DRAM과 품목 다름/);assert.equal(result.groups[0].counts.localOnly,4);
});
