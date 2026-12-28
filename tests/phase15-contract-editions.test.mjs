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

test('exact prior contract edition switches whole original, cells, band and status without filling gaps',async()=>{
 const {editionKey}=await import('../src/market/phase15-edition-selection.mjs');
 const {renderContractArchive}=await import('../src/ui/phase15-contracts-ui.mjs');
 const {projectUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');
 const {adaptPhase1}=await import('../src/market/phase15-model.mjs');
 const a=edition(first,'v1',[cell('dram','2026-Q1'),cell('ssd_nand','2026-Q1')],{originalTableText:'SYNTHETIC old table'});
 const b=edition(second,'v2',[cell('dram','2026-Q1',{lower:6})],{originalTableText:'SYNTHETIC new table'});
 const log=[a,b],old=contractEditionView(log,{...opts,selection:editionKey(a)});
 assert.equal(old.historical,true);assert.equal(old.table[0].cells[1].lower,5);
 assert.equal(contractEditionView(log,{...opts,selection:editionKey(b),knownAt:'2026-12-25T00:00:00Z'}).edition,null);
 assert.equal(contractEditionView([a,{...a,version:'conflict'},b],opts).edition,null);
 const ledger=projectUpdateLedger(adaptPhase1({today:new Date(knownAt)}),{knownAt,sectionViews:new Map([['contracts_table',old],['contracts_band',old]])});
 for(const id of ['contracts_table','contracts_band']){const r=ledger.find(x=>x.id===id);assert.equal(r.readStatus,'과거 보존판 조회');assert.equal(r.version,'v1');assert.equal(r.collectionStatus,'수집 기록 미확인');}
 class Node{constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.textContent='';}append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}setAttribute(k,v){this.attrs[k]=String(v);}}
 const before=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{
  const table=new Node('div'),band=new Node('div'),flat=n=>[n,...n.children.flatMap(flat)],archive={log,...opts};
  let chosen='latest';const render=()=>renderContractArchive(table,band,archive,{selection:chosen,onSelect:key=>{chosen=key;render();}});
  render();assert.ok(flat(table).some(n=>n.textContent==='SYNTHETIC new table'));assert.ok(flat(band).some(n=>String(n.textContent).includes('v2')));
  const select=flat(table).find(n=>n.tag==='select');select.value=editionKey(a);select.onchange();
  assert.ok(flat(table).some(n=>n.textContent==='SYNTHETIC old table'));assert.ok(flat(band).some(n=>String(n.textContent).includes('과거 보존판')&&String(n.textContent).includes('v1')));
  assert.ok(!flat(table).some(n=>n.textContent==='SYNTHETIC new table'));
 }finally{globalThis.document=before;}
});


test('current-year publication forecasts remain forecasts and cannot be treated as actual contract prices',()=>{
 const r=cell('dram','2026-Q2',{forecast:true,estimated:true,publicationKind:'forecast-range'});
 const e=edition(first,'current-year-forecast',[r]);
 const v=contractEditionView([e],opts);
 assert.equal(v.table[1].cells[0].forecast,true);
 assert.equal(v.table[1].cells[0].status,'발표 전망 범위');
 assert.equal(v.table[1].cells[0].publicationKind,'forecast-range');
 assert.equal(contractEditionView([{...e,records:[{...r,forecast:false}]}],opts).edition,null);
 assert.equal(contractEditionView([{...e,records:[{...r,estimated:false}]}],opts).edition,null);
});

test('official source candidates add navigation only: no numerical range is created from a forecast or unverified source',async()=>{
 const {CONTRACT_SOURCE_CANDIDATES}=await import('../src/market/phase15-contract-source-candidates.mjs');
 assert.equal(CONTRACT_SOURCE_CANDIDATES.length,6);
 assert.ok(CONTRACT_SOURCE_CANDIDATES.every(r=>r.url.startsWith('https://www.trendforce.com/')&&!Object.hasOwn(r,'lower')&&!Object.hasOwn(r,'upper')));
 assert.equal(contractEditionView([]).table.flatMap(r=>r.cells).filter(c=>c.lower!==null).length,0);
});

test('B133 table and band share selected-edition coverage; missing 11 and structural 1 never imply accepted values',async()=>{
 const {contractCoverage,contractCoverageLabel}=await import('../src/market/phase15-contracts.mjs');
 const {projectUpdateLedger}=await import('../src/market/phase15-update-ledger.mjs');
 const {renderContractArchive}=await import('../src/ui/phase15-contracts-ui.mjs');
 const {Node,descendants}=await import('./helpers/phase15-dom-fixture.mjs');
 const empty=contractEditionView([]);
 assert.deepEqual(contractCoverage(empty.table),{expected:11,connected:0,reported:0,forecast:0,missing:11,unannounced:1});
 const forecast=cell('ssd_nand','2026-Q1',{forecast:true,estimated:true,publicationKind:'forecast-range'});
 const mixed=contractEditionView([edition(first,'mixed',[cell('dram','2026-Q1'),forecast])],opts);
 assert.deepEqual(contractCoverage(mixed.table),{expected:11,connected:2,reported:1,forecast:1,missing:9,unannounced:1});
 for(const view of [empty,mixed]){
  const rows=projectUpdateLedger(new Map(),{knownAt,sectionViews:new Map([['contracts_table',view],['contracts_band',view]])});
  const expected=contractCoverageLabel(contractCoverage(view.table));
  for(const id of ['contracts_table','contracts_band']){const r=rows.find(x=>x.id===id);assert.ok(r.detail.includes(expected));assert.equal(r.lastSuccessAt,null);}
 }
 const before=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const table=new Node('div'),band=new Node('div');renderContractArchive(table,band,null);
  const expected=contractCoverageLabel(contractCoverage(empty.table));
  assert.ok(table.textContent.includes(expected));assert.ok(band.textContent.includes(expected));
  assert.ok(!descendants(band).some(n=>['polygon','polyline','circle'].includes(n.tag)));
 }finally{globalThis.document=before}
});
