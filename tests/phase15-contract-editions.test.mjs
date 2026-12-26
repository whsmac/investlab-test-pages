import test from 'node:test';
import assert from 'node:assert/strict';
import {appendContractEdition,contractEditionView} from '../src/market/phase15-contract-editions.mjs';
import {contractLabel} from '../src/market/phase15-contracts.mjs';
const first='2026-12-24',second='2026-12-26',knownAt='2026-12-27T00:00:00Z',opts={route:'fixture-existing',knownAt};
const cell=(series,quarter,other={})=>({series,quarter,label:contractLabel(series,quarter),forecast:quarter.startsWith('2027'),estimated:quarter.startsWith('2027'),lower:5,upper:10,source:'Synthetic fixture',sourceUrl:'https://example.invalid/cell',asOf:first,version:'cell-v1',...other});
const edition=(asOf,version,records,extra={})=>({route:opts.route,asOf,collectedAt:asOf+'T22:00:00Z',version,records,source:'Synthetic fixture',sourceUrl:'https://example.invalid/table',method:'fixture',estimated:records.some(r=>r.estimated),originalTableText:'SYNTHETIC FIXTURE ONLY - no real source text',...extra});
test('contract source edition keeps exact original text, chosen table version and unfilled prior cell',()=>{
 const a=edition(first,'v1',[cell('dram','2026-Q1'),cell('ssd_nand','2026-Q1')]);
 const b=edition(second,'v2',[cell('dram','2026-Q1',{lower:6})]);
 let log=appendContractEdition([],a,opts);log=appendContractEdition(log,b,opts);
 const view=contractEditionView(log,opts);assert.equal(view.edition.version,'v2');assert.equal(view.edition.originalTableText,b.originalTableText);assert.equal(view.history.length,2);
 assert.equal(view.table[0].cells[0].lower,6);assert.equal(view.table[0].cells[1].lower,null);
 assert.equal(contractEditionView(log,{...opts,knownAt:'2026-12-25T00:00:00Z'}).table[0].cells[1].lower,5);
 assert.equal(appendContractEdition(log,b,opts).length,2);assert.throws(()=>appendContractEdition(log,{...b,originalTableText:'different'},opts),/충돌/);
});
test('contract snapshot requires rights-approved route, observation and collection time, raw original, forecast estimate and single-cell integrity',()=>{
 const r=cell('dram','2027-Q1'),a=edition(first,'v1',[r]);
 for(const invalid of [{...a,route:'wrong'},{...a,originalTableText:''},{...a,collectedAt:'bad'},{...a,collectedAt:'2026-12-28T00:00:00Z'},{...a,estimated:false},{...a,records:[{...r,estimated:false}]},{...a,records:[{...r,asOf:second}]},{...a,records:[r,{...r,version:'second'}]}])assert.throws(()=>appendContractEdition([],invalid,opts));
 assert.equal(contractEditionView([a],{knownAt}).edition,null);
 assert.equal(contractEditionView([a,{...a,version:'v2'}],opts).edition,null);
 assert.equal(contractEditionView([],opts).table[5].cells[0].lower,null);
});
