import test from 'node:test';
import assert from 'node:assert/strict';
import {createLocalCumulativeCompare,CUMULATIVE_COMPARE_FORMAT} from '../src/market/phase15-local-cumulative-compare.mjs';
import {trackerCumulativeWorklist} from '../src/market/phase15-tracker-cumulative-worklist.mjs';
import {CTA_PRIOR_SOURCES} from '../src/market/phase15-cta-prior-editions-local-report.mjs';
import {CTA_PRIOR_COMPARE_SPECS} from '../src/market/phase15-local-report-compare.mjs';
import {B177_REPORT_COMPARE_SPECS} from '../src/market/phase15-local-edition-compare.mjs';
import {MEMORY_NEW_COORDS} from '../src/market/phase15-memory-same-product-local-report.mjs';
import {renderLocalCumulativeCompare} from '../src/ui/phase15-local-cumulative-compare-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const clock=()=>new Date('2026-12-30T01:00:00Z');
const day='2026-12-30',file=rows=>{const s=JSON.stringify({format:CUMULATIVE_COMPARE_FORMAT,rows});return {size:s.length,text:async()=>s};};
const cta={...CTA_PRIOR_COMPARE_SPECS[0],values:[123456]};
const reports=()=>({ctaPrior:{status:'ready',rows:CTA_PRIOR_SOURCES.map((s,i)=>({...s,scenarios:['flat','up','down'].map((scenario,k)=>({scenario,valueUsdBillion:123456,reportedDecimalPlaces:i===0&&k===2?3:2}))}))},
 memorySameProduct:{status:'ready',rows:MEMORY_NEW_COORDS.map(v=>({...v,lowPct:12.3,highPct:23.4}))},ssdPostquarter:{status:'ready',rows:[{},{},{}]}});
const existing=()=>({ready:true,epoch:1,items:new Map(),supplemental:[],localReports:reports});
test('private report exact/difference/hold worklist linked and contract sections not spot prices',async()=>{
 const reader=createLocalCumulativeCompare({getExisting:existing,now:clock});
 const memory={...B177_REPORT_COMPARE_SPECS[0],values:[12.3,23.4]};
 await reader.open(file([{...cta,values:[-1]},memory]));
 const r=reader.view().result,w=r.worklist,a=w.items.find(x=>x.id==='algo_buying');
 assert.equal(w.total,47);assert.equal(w.formalResult,null);assert.equal(a.localReportCounts.different,1);assert.equal(a.next,'review-exceptions');
 assert.equal(w.sections.find(x=>x.id==='dram').localReportCounts.same,1);
 assert.equal(w.sections.find(x=>x.id==='ssd_nand').localReportCounts.withheld,3);
 assert.equal(w.items.find(x=>x.id==='dram_price').localReportGroups,0);
 assert.equal(w.items.find(x=>x.id==='nand_price').localReportGroups,0);
 assert.equal(w.items.find(x=>x.id==='dram_price').next,'tracker-input-missing');
 assert.doesNotMatch(JSON.stringify(w),/"values"|123456/);
});
test('multiple cumulative files dedup identical evidence, preserve conflicts and distinct dates',async()=>{
 const reader=createLocalCumulativeCompare({getExisting:existing,now:clock});
 let reads=0;
 const f1=file([cta]),f2=file([{...cta},{...cta,values:[-1]},{...cta,sourceDate:'2026-12-29'}]);
 const wrap=f=>({...f,text:async()=>{reads++;return f.text();}});
 await reader.openMany([wrap(f1),wrap(f2)]);assert.equal(reads,2);
 const r=reader.view().result;assert.equal(r.selectedFiles,2);assert.equal(r.rawTrackerRows,4);assert.equal(r.duplicateTrackerRows,1);assert.equal(r.trackerTotal,3);
 assert.equal(r.counts['same-date-conflict'],1);assert.equal(r.worklist.items.find(x=>x.id==='algo_buying').localReportCounts.conflict,1);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const target=new Node('div');renderLocalCumulativeCompare(target,reader,{ready:true});assert.match(target.textContent,/동일 근거 중복 1행 제외/);assert.match(target.textContent,/DRAM 계약표 \(47개 현물 지표와 별도\)/);assert.equal(descendants(target).find(x=>x.type==='file').multiple,true);assert.doesNotMatch(target.textContent,/123456/);}finally{globalThis.document=old;}
});
test('bad multi-file clears previous result; mid-selection session change stops further reads',async()=>{
 let state=existing(),finish,secondReads=0;
 const reader=createLocalCumulativeCompare({getExisting:()=>state,now:clock});
 await reader.open(file([cta]));assert.equal(reader.view().status,'ready');
 await reader.openMany([file([cta]),{size:2,text:async()=>'{}'}]);assert.equal(reader.view().status,'error');assert.equal(reader.view().result,null);
 const pending=reader.openMany([{size:99,text:()=>new Promise(r=>finish=r)},{size:99,text:async()=>{secondReads++;return '{}';}}]);
 state={...state,epoch:2};finish(await file([cta]).text());await pending;
 assert.equal(reader.view().status,'idle');assert.equal(secondReads,0);
});
test('native history held and malformed mixed rows visible as followup, not formal failures',()=>{
 const result=trackerCumulativeWorklist([cta,{...cta,values:[null]}],{checkedOn:day,historyComparison:{groups:[{id:'algo_buying',numericEligible:false,numericCompared:false}]}});
 const r=result.items.find(x=>x.id==='algo_buying');
 assert.equal(r.historyHeldGroups,1);assert.equal(r.unclassifiedRows,1);assert.equal(r.next,'review-exceptions');assert.equal(result.formalResult,null);
});
