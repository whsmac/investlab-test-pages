import test from 'node:test';
import assert from 'node:assert/strict';
import {reportTimelines,compareCumulativeReportFacts} from '../src/market/phase15-report-timelines.mjs';
import {renderReportTimelines} from '../src/ui/phase15-report-timelines-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const spot={id:'dram_price',label:'합성 동일규격 현물',source:'합성 시험 제공처',unit:'USD',kind:'reported-spot',target:null,asOf:'2026-12-01',sourceDate:null,dateKind:'발표일 미확인',url:'https://example.test/report',values:[1]};
const next={...spot,asOf:'2026-12-05',values:[2]};
const forecast={...spot,id:'ssd_nand',label:'NAND 전체',unit:'% QoQ',kind:'forecast-range',target:'2026-Q4',asOf:null,sourceDate:'2026-09-30',dateKind:'발표일',values:[3,4]};
const revision={...forecast,sourceDate:'2026-11-19',url:'https://example.test/revision',values:[5,6]};
test('same source/definition/target/unit/kind/date-axis only, no duplicate check dates or conflicting date selection',()=>{
 const conflict={...next,values:[3]},other={...spot,source:'다른 출처'},otherKind={...forecast,kind:'reported-range'},shifted={...forecast,target:'2027-Q1'};
 const list=reportTimelines([spot,{...spot,retrievedOn:'2026-12-27'},next,conflict,other,forecast,revision,otherKind,shifted]);
 assert.equal(list.length,5);
 const s=list.find(t=>t.id==='dram_price'&&t.source===spot.source);
 assert.equal(s.points.length,1);assert.deepEqual(s.conflicts,['2026-12-05']);assert.equal(s.axis,'observation-reference');
 const r=list.find(t=>t.kind==='forecast-range'&&t.target==='2026-Q4');
 assert.equal(r.points.length,2);assert.deepEqual(r.points.map(p=>p.date),['2026-09-30','2026-11-19']);assert.equal(r.axis,'report-edition');assert.equal(r.forecast,true);assert.equal(r.continuous,false);
 assert.equal(reportTimelines([{...spot,asOf:null,sourceDate:null}]).length,0);
});
test('batched comparison reports same values, difference, conflict, unmatched, uncomparable without returning numbers or verdict',()=>{
 const d={...next,values:[4]},differentSource={...spot,source:'다른 원천'},unknown={...spot,asOf:null},direction={...forecast,kind:'forecast-direction',values:[]},differentEdition={...forecast,url:'https://example.test/alternate'};
 const both=compareCumulativeReportFacts([spot,spot,d,forecast,differentEdition,differentSource,unknown,direction],[spot,next,forecast,revision,{...spot,source:'별도 제공처'},{...next,asOf:'2026-12-07',values:[8]},{...next,asOf:'2026-12-07',values:[9]}]);
 assert.deepEqual(both.counts,{'same-value':2,'different-value':1,'same-date-conflict':1,'tracker-only':2,'investlab-only':2});
 assert.equal(both.uncomparable.length,2);assert.equal(both.formalResult,null);assert.equal(both.formalAccepted,0);
 assert.ok(!JSON.stringify(both).includes('"values"'));
 assert.ok(both.results.some(r=>r.kind==='forecast-range'&&r.axis==='report-edition'));
});
test('range revision chart uses announced dates, dots/ranges only and retains source links; gap/conflict never interpolated',()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const target=new Node('div');renderReportTimelines(target,[forecast,revision,spot,next,{...next,values:[999]}]);
  assert.match(target.textContent,/발표판 날짜는 실제 관측일이 아님/);assert.match(target.textContent,/동일 날짜 충돌/);
  const nodes=descendants(target);
  assert.equal(nodes.filter(x=>x.tag==='svg').length,1);assert.equal(nodes.filter(x=>x.tag==='polyline'||x.tag==='polygon').length,0);
  assert.equal(nodes.filter(x=>x.tag==='circle').length,4);
  assert.ok(nodes.filter(x=>x.tag==='a').every(x=>x.target==='_blank'&&x.rel==='noopener noreferrer'));
 }finally{globalThis.document=old;}
});
