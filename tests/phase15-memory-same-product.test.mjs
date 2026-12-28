import test from 'node:test';import assert from 'node:assert/strict';
import {MEMORY_NEW_COORDS,MEMORY_RECEIPT,parseMemorySameProduct,sameProductReferences,createMemorySameProductReader} from '../src/market/phase15-memory-same-product-local-report.mjs';
import {PUBLIC_TABLE_EDITIONS} from '../src/market/phase15-contract-public-editions.mjs';
import {renderMemorySameProduct} from '../src/ui/phase15-memory-same-product-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const synth=()=>({format:'INVESTLAB_MEMORY_SAME_PRODUCT_PUBLIC_REFERENCES_V1',retrievedOn:MEMORY_RECEIPT.retrievedOn,recordedAt:MEMORY_RECEIPT.recordedAt,classification:'private-research-public-contract-change-ranges',rows:MEMORY_NEW_COORDS.map((c,i)=>({...c,lowPct:i+1,highPct:i+2}))});
const old=()=>PUBLIC_TABLE_EDITIONS.map((e,i)=>({id:e.series,target:e.quarter,label:e.label,source:e.source,sourceDate:e.sourceDate,dateKind:e.dateKind,url:e.article,asOf:null,unit:'% QoQ',kind:e.kind,values:[i+10,i+11]}));
const ready=()=>({status:'ready',rows:parseMemorySameProduct(JSON.stringify(synth()))});
test('B173 no invented historical source: exactly four local coordinates, strict product, E/F, basis and actual-date checks',()=>{
 assert.equal(parseMemorySameProduct(JSON.stringify(synth())).length,4);
 for(const values of [{quarter:'2027-Q2'},{product:'server_dram'},{kind:'reported',printed:'3Q26'},{lowPct:5,highPct:1},{observationDate:'2026-09-30'},{tableUrl:'https://example.com'},{source:'Other'}]){
  let data=synth();Object.assign(data.rows[2],values);assert.throws(()=>parseMemorySameProduct(JSON.stringify(data)));
 }
 let data=synth();data.rows.push(data.rows[0]);assert.throws(()=>parseMemorySameProduct(JSON.stringify(data)));
});
test('B173 new four + prior seven only, no mixed product or inserted missing Q2 2027, no acceptance',()=>{
 const v=sameProductReferences(old(),ready());assert.equal(v.available,11);assert.equal(v.newAvailable,4);assert.equal(v.existingAvailable,7);assert.equal(v.formalAccepted,0);assert.equal(v.trackerExact,false);
 const [dram,nand]=v.rows;assert.equal(dram.cells[0].origin,'B173');assert.equal(dram.cells[0].kind,'reported');assert.equal(dram.cells[2].kind,'estimate');assert.equal(dram.cells[3].kind,'estimate');assert.equal(dram.cells[4].kind,'forecast');assert.equal(dram.cells[5].lowPct,null);
 assert.equal(nand.cells[0].origin,'B173');assert.equal(nand.cells[0].kind,'estimate');assert.equal(nand.cells[1].kind,'reported');assert.equal(nand.cells[2].kind,'estimate');assert.equal(nand.cells[5].kind,'forecast');
 assert.equal(sameProductReferences([],ready()).available,4);assert.equal(sameProductReferences(old(),{}).available,7);
 const prior=old(),x=prior.find(f=>f.id==='ssd_nand'&&f.target==='2026-Q2');prior.push({...x,values:[90,91]});assert.equal(sameProductReferences(prior,ready()).available,10);
 const s=ready();s.rows.push(s.rows[0]);assert.equal(sameProductReferences(old(),s).newAvailable,3);
});
test('B173 exact receipt required, delayed read cannot resurrect cleared private state',async()=>{
 const r=createMemorySameProductReader(),b=new Uint8Array(MEMORY_RECEIPT.bytes);await r.open(new Blob([b]));assert.equal(r.view().status,'error');assert.equal(r.summary(),null);
 let finish;const wait=r.open({size:b.length,arrayBuffer:()=>new Promise(res=>finish=res)});r.clear();finish(b.buffer);await wait;assert.equal(r.view().status,'idle');
});
test('B173 separate product table and isolated ranges chart distinguish report/estimate, no formal merge or trend lines',()=>{
 const oldDoc=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const reader={view:()=>({...ready(),message:'synthetic',readAt:'test'})},facts=old();
  const table=renderMemorySameProduct(reader,facts),band=renderMemorySameProduct(reader,facts,{band:true});
  assert.match(table.textContent,/11\/11 참고 범위/);assert.match(table.textContent,/기존 B140 복원 7\/7/);assert.match(table.textContent,/보고/);assert.match(table.textContent,/추정\(E\)/);assert.match(table.textContent,/전망\(F\)/);assert.match(table.textContent,/서버 DRAM·기업용 SSD 대체 금지/);
  assert.equal(descendants(table).filter(x=>x.tag==='table').length,2);assert.equal(descendants(band).filter(x=>x.tag==='svg').length,2);assert.equal(descendants(band).filter(x=>x.tag==='polyline'||x.tag==='polygon').length,0);
 }finally{globalThis.document=oldDoc;}
});
