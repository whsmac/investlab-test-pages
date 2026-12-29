import test from 'node:test';
import assert from 'node:assert/strict';
import {trackerCumulativeWorklist} from '../src/market/phase15-tracker-cumulative-worklist.mjs';
import {publishedSpecs} from '../src/market/phase15-automatic-history.mjs';
import {renderTrackerCumulativeWorklist} from '../src/ui/phase15-tracker-cumulative-worklist-ui.mjs';
import {Node} from './helpers/phase15-dom-fixture.mjs';
const day='2026-12-30',fact={...publishedSpecs.yvix,asOf:'2026-12-28',values:[42]};
const forecast={...fact,id:'hbm_price',label:'같은 규격',kind:'forecast-estimate',target:'CY2027',asOf:null,sourceDate:'2026-12-28',dateKind:'보도일'};
test('47 tracker rows include missing inputs, distinct dates and source-report editions without copying values',()=>{
 const rate={...publishedSpecs.us10y,asOf:'2026-12-28',values:[4]};
 const rows=[fact,fact,{...fact,asOf:'2026-12-29'},forecast,rate,{...fact,asOf:'2026-12-31'},{...fact,values:[null]}, {...fact,id:'inventory'}];
 const p=trackerCumulativeWorklist(rows,{checkedOn:day});
 assert.equal(p.total,47);assert.equal(p.withInput,3);assert.equal(p.withDated,3);assert.equal(p.otherRows,1);
 const v=p.items.find(x=>x.id==='vix');assert.equal(v.inputRows,5);assert.equal(v.datedRows,3);assert.equal(v.unclassifiedRows,2);assert.equal(v.observation.days,2);
 const h=p.items.find(x=>x.id==='hbm_price');assert.equal(h.edition.days,1);assert.equal(h.observation.days,0);
 assert.equal(p.items.find(x=>x.id==='us10y').observation.days,1);
 assert.equal(p.items.find(x=>x.id==='cdx_ig').next,'tracker-input-missing');
 assert.equal(p.collectionExecuted,false);assert.equal(p.formalResult,null);assert.ok(!JSON.stringify(p).includes('"values"'));
});
test('report/native exceptions remain separate worklist counters; no same-day parity inferred',()=>{
 const p=trackerCumulativeWorklist([fact],{checkedOn:day,reportComparison:{results:[{id:'vix',status:'same-value'}],basisGaps:[]},historyComparison:{groups:[{id:'vix',numericCompared:true,counts:{different:1}},{id:'vix',numericCompared:false}]}});
 const r=p.items.find(x=>x.id==='vix');assert.equal(r.reportMatches,1);assert.equal(r.historyComparedGroups,1);assert.equal(r.historyExceptionGroups,1);assert.equal(r.next,'review-exceptions');
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const d=renderTrackerCumulativeWorklist(p);assert.match(d.textContent,/47개 지표별/);assert.match(d.textContent,/선택 파일에 해당 지표 없음/);assert.match(d.textContent,/예외 1그룹/);}finally{globalThis.document=old;}
});
