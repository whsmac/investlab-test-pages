import test from 'node:test';import assert from 'node:assert/strict';
import {MEMORY_PRIOR_BASIS as B,MEMORY_PRIOR_RECEIPT as R,MEMORY_PRIOR_SOURCES as S,MEMORY_PRIOR_COORDS as C,MEMORY_PRIOR_COMPARE_SPECS as SPECS,parseMemoryPrior,createMemoryPriorReader,memoryQ1RevisionRows} from '../src/market/phase15-memory-prior-local-report.mjs';
import {MEMORY_NEW_COORDS} from '../src/market/phase15-memory-same-product-local-report.mjs';
import {compareLocalReportEditions} from '../src/market/phase15-local-report-compare.mjs';
import {renderMemoryPrior} from '../src/ui/phase15-memory-prior-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const fixture=()=>({...B,retrievedOn:R.retrievedOn,recordedAt:R.recordedAt,sources:S,rows:C.map((v,i)=>({...v,lowPct:10+i*5,highPct:12+i*5}))});
const state=()=>({status:'ready',rows:parseMemoryPrior(JSON.stringify(fixture())),readAt:'test'});
const later=()=>({status:'ready',rows:MEMORY_NEW_COORDS.map((v,i)=>({...v,lowPct:40+i,highPct:43+i}))});
test('B187 exact prior edition parser keeps product, date, target, classification and bounds separate',()=>{
 const j=fixture();assert.equal(parseMemoryPrior(JSON.stringify(j)).length,4);
 for(const mutate of [j=>j.target='2026-Q2',j=>j.observationDate='2026-01-05',j=>j.rows[0].product='server_dram',j=>j.rows[0].lowPct=99,j=>j.rows[0].sourceId='feb',j=>j.sources=[],j=>j.classification='reported-range']){const v=fixture();mutate(v);assert.throws(()=>parseMemoryPrior(JSON.stringify(v)));}
});
test('B187 revision compares only same product and preserves missing later file, forecast vs estimate/report and original bounds',()=>{
 let r=memoryQ1RevisionRows(state(),{});assert.equal(r[0].editions[1].lowDelta,10);assert.equal(r[1].editions[1].highDelta,10);assert.equal(r[0].editions[2].lowPct,null);assert.equal(r[0].editions[2].lowDelta,null);
 r=memoryQ1RevisionRows(state(),later());assert.match(r[0].editions[2].kind,/사후/);assert.match(r[1].editions[2].kind,/추정/);assert.equal(r[1].editions[2].lowPct,43);
 assert.equal(memoryQ1RevisionRows({},later())[0].editions[0].lowPct,null);assert.equal(memoryQ1RevisionRows({},later())[0].editions[2].lowDelta,null);
});
test('B187 exact prior coordinates only, not actual or different date, no formal acceptance',()=>{
 const s=state(),[{lowPct,highPct}]=s.rows,c=SPECS[0];const result=compareLocalReportEditions([{...c,values:[lowPct,highPct]},{...SPECS[1],kind:'reported-range',values:[1,2]}],{memoryPrior:s});
 assert.equal(result.sourceRows,4);assert.equal(result.eligibleRows,4);assert.equal(result.groups[0].counts.same,1);assert.equal(result.groups[0].counts.basisGap,1);assert.equal(result.formalAccepted,0);
});
test('B187 file gate rejects tampering and UI shows distinct publication and missing later; clear cannot revive pending file',async()=>{
 const rd=createMemoryPriorReader();await rd.open(new Blob([new Uint8Array(R.bytes)]));assert.equal(rd.view().status,'error');let finish;const p=rd.open({size:R.bytes,arrayBuffer:()=>new Promise(r=>finish=r)});rd.clear();finish(new ArrayBuffer(R.bytes));await p;assert.equal(rd.view().status,'idle');
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const dom=renderMemoryPrior({view:state},{view:()=>({status:'idle'})});assert.match(dom.textContent,/초기 전망/);assert.match(dom.textContent,/수정 전망/);assert.match(dom.textContent,/개인 자료 미복원/);assert.match(dom.textContent,/\+10 \/ \+10 pp/);assert.equal(descendants(dom).filter(x=>x.tag==='table').length,2);}finally{globalThis.document=old;}
});
