import test from 'node:test';import assert from 'node:assert/strict';
import {SSD_POSTQUARTER_RECEIPT as r,SSD_POSTQUARTER_SOURCES,parseSsdPostquarterReport,createSsdPostquarterReader} from '../src/market/phase15-ssd-postquarter-local-report.mjs';
import {renderSsdPostquarterReport} from '../src/ui/phase15-ssd-postquarter-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic numeric values only, exact personal receipt tested separately.
const fixture=()=>({format:'INVESTLAB_TRENDFORCE_ENTERPRISE_SSD_POSTQUARTER_V1',retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,source:'TrendForce',product:'Enterprise SSD',classification:'post-quarter-reported-contract-price-change',rows:SSD_POSTQUARTER_SOURCES.map((s,i)=>({...s,actualObservationDate:null,direction:'up',reportedChangePct:i===1?null:1}))});
test('B164 quarter-end SSD reports preserve direction-only and precision and reject product substitution or invented observation date',()=>{
 const rows=parseSsdPostquarterReport(JSON.stringify(fixture()));assert.equal(rows[1].reportedChangePct,null);assert.equal(rows[0].comparisonBasis,'during-quarter-comparator-not-explicit');assert.equal(rows[2].comparisonBasis,'QoQ');
 for(const change of [j=>j.product='NAND Flash',j=>j.rows[1].reportedChangePct=0,j=>j.rows[0].comparisonBasis='QoQ',j=>j.rows[2].precision='exact',j=>j.rows[2].actualObservationDate='2026-09-30',j=>j.rows[0].quarter='2026-Q4']){
  const j=fixture();change(j);assert.throws(()=>parseSsdPostquarterReport(JSON.stringify(j)));
 }
});
test('B164 fixed private report and clear cancels pending selection',async()=>{
 const rd=createSsdPostquarterReader();const b=new Uint8Array(r.bytes);await rd.open({size:b.length,arrayBuffer:async()=>b.buffer});assert.equal(rd.view().status,'error');assert.equal(rd.summary(),null);
 let finish;const run=rd.open({size:b.length,arrayBuffer:()=>new Promise(res=>finish=res)});rd.clear();finish(b.buffer);await run;assert.equal(rd.view().status,'idle');
});
test('B164 reference is separate from contract band, no chart or invented midpoint, two precision labels and missing magnitude',()=>{
 const rows=parseSsdPostquarterReport(JSON.stringify(fixture())),reader={view:()=>({status:'ready',rows,readAt:'test',message:'synthetic'})},old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderSsdPostquarterReport(reader);assert.match(root.textContent,/약 1% 상승 \(분기 중, 비교 기준 명시 없음\)/);assert.match(root.textContent,/거의 1% 상승 \(QoQ, 근사\)/);assert.match(root.textContent,/상승 방향 보고 · 수치 미공개/);assert.match(root.textContent,/Q2·Q3는 기존 NAND 전체 항목과 품목 불일치/);assert.match(root.textContent,/계약 원표\/밴드\/수용\/정기 갱신 반영 없음/);assert.equal(descendants(root).filter(n=>n.tag==='svg').length,0);}
 finally{globalThis.document=old;}
});
