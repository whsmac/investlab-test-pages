import test from 'node:test';import assert from 'node:assert/strict';
import {B177_REPORT_COMPARE_SPECS as S,compareExpandedReportEditions} from '../src/market/phase15-local-edition-compare.mjs';
import {MEMORY_NEW_COORDS,MEMORY_Q3_DIRECTION} from '../src/market/phase15-memory-same-product-local-report.mjs';
import {HBM_VENDOR_COORDS} from '../src/market/phase15-hbm-vendor-per-gb-local-report.mjs';
import {compareLocalReportEditions} from '../src/market/phase15-local-report-compare.mjs';
import {renderLocalReportCompare} from '../src/ui/phase15-local-report-compare-ui.mjs';
import {Node} from './helpers/phase15-dom-fixture.mjs';
// Synthetic numerical examples only; verified receipt readback is separate.
const sample=()=>({
 memorySameProduct:{status:'ready',rows:MEMORY_NEW_COORDS.map(v=>({...v,lowPct:12.3,highPct:23.4}))},
 factsetQuarterly:{status:'ready',data:{reportDate:'2026-10-23',rows:Array.from({length:20},(_,i)=>({quarter:Math.floor((2021*4+3+i)/4)+'-Q'+((2021*4+3+i)%4+1),status:i===19?'blended':'reported',netMarginPct:12.3})),laterMargins:['2025-Q3','2026-Q3'].map(quarter=>({quarter,reportDate:'2026-12-18',source:'dec18',page:22,status:'reported-finality-unverified',netMarginPct:12.3})),revenueForecasts:[['2026-09-30','2026-11-20','nov',22,'retrospective-reference'],['2026-10-23','2026-10-23','oct',null,'report-date'],['2026-11-20','2026-11-20','nov',22,'report-date'],['2026-12-11','2026-12-11','dec11',15,'report-date']].map(([asOf,reportDate,source,page,basis])=>({target:'CY2027',asOf,reportDate,source,page,basis,status:'estimate',revenueGrowthPct:12.3}))}},
 hbmVendor:{status:'ready',data:HBM_VENDOR_COORDS.map(v=>({...v,low:12.3,high:23.4}))}
});
const track=(i,extra={})=>({...S[i],values:i<4||i>=30?[12.3,23.4]:[12.3],...extra});
test('B177 34 distinct report coordinates, exact match, range mismatch, conflict, invalid and no source-value leakage',()=>{
 assert.equal(S.length,34);assert.equal(new Set(S.map(v=>JSON.stringify(v))).size,34);
 const a=sample(),r=compareLocalReportEditions([track(0),track(1,{values:[12.3,24]}),track(2),track(2,{values:[12.3,24]}),track(3,{values:[23.4,12.3]}),track(4),track(30)],a);
 assert.equal(r.sourceRows,34);assert.equal(r.eligibleRows,34);assert.equal(r.numericComparedGroups,3);
 assert.deepEqual(r.groups.map(g=>g.sourceRows),[4,26,4]);assert.deepEqual(r.groups[0].counts,{same:1,different:1,conflict:1,invalid:1,basisGap:0,localOnly:0,withheld:0});
 assert.equal(r.groups[1].counts.same,1);assert.equal(r.groups[2].counts.same,1);
 assert.equal(r.formalAccepted,0);assert.equal(r.formalResult,null);assert.equal(r.merged,false);assert.doesNotMatch(JSON.stringify(r),/"values"|12\.3|23\.4/);
});
test('B177 do not conflate product mix, E/F, different quarter or vintage, vendor, per-GB/stack or unknown contract date',()=>{
 for(const [i,extra] of [[0,{label:'서버 DRAM'}],[2,{kind:'reported-range'}],[4,{target:'2021-Q3'}],[23,{sourceDate:'2026-12-18'}],[26,{asOf:'2026-11-20'}],[30,{unit:'USD/Gb'}],[30,{label:S[31].label+' wrong'}],[32,{asOf:'2026-07-12'}],[33,{url:'https://example.test/source'}]]){
  const g=compareExpandedReportEditions([track(i,extra)],sample());assert.equal(g.reduce((n,r)=>n+r.counts.same+r.counts.different,0),0);
 }
 const a=sample();a.factsetQuarterly.data.rows[19].status='reported';a.hbmVendor.data[0].unit='USD/Gb';a.memorySameProduct.rows[0].kind='estimate';assert.deepEqual(compareExpandedReportEditions([],a),[]);
});
test('B177 missing/cleared files excluded; no actual tracker rows means zero comparison',()=>{
 const a=sample(),r=compareLocalReportEditions([],a);assert.equal(r.numericComparedGroups,0);assert.equal(r.groups.reduce((n,g)=>n+g.counts.localOnly,0),34);
 a.hbmVendor.status='idle';assert.equal(compareLocalReportEditions([],a).sourceRows,30);
 assert.equal(MEMORY_Q3_DIRECTION.lowPct,null);assert.equal(MEMORY_Q3_DIRECTION.highPct,null);
 const prev=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const root=renderLocalReportCompare(r);assert.match(root.textContent,/조건 확인 가능 34건/);assert.match(root.textContent,/상단 기본 대조와 합산하지 않습니다/);assert.doesNotMatch(root.textContent,/12\.3|23\.4/);}finally{globalThis.document=prev;}
});
