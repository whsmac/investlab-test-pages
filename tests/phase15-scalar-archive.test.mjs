import test from 'node:test';
import assert from 'node:assert/strict';
import {APPROVED_SCALAR_READ_SPECS,scalarArchiveView,applyScalarArchive} from '../src/market/phase15-scalar-archive.mjs';
import {adaptPhase1,loadPhase15,periodView} from '../src/market/phase15-model.mjs';
import {prepareIndicatorDisplay} from '../src/market/phase15-presentation.mjs';
import {projectUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
import {renderScalarRevisions} from '../src/ui/phase15-scalar-revision-ui.mjs';
const knownAt='2026-12-27T00:00:00Z',today=new Date(knownAt);
const spec={id:'pce_headline',route:'fixture-existing',unit:'지수 포인트',source:'Synthetic',sourceUrl:'https://example.invalid/fixture',method:'fixture methodology',basis:'monthly-index-level',receipt:'https://github.com/whsmac/investlab-test-pages/blob/1234567/docs/fixture.md',scope:'approved-existing-shared-read',cadence:'월간',datePrecision:'month'};
const row=(date,value,version='v1',collectedAt=date+'T12:00:00Z')=>({itemId:spec.id,route:spec.route,unit:spec.unit,source:spec.source,sourceUrl:spec.sourceUrl,method:spec.method,basis:spec.basis,scope:spec.scope,datePrecision:'month',asOf:date,value,version,collectedAt,estimated:false});
const a=row('2026-10-01',100),b=row('2026-11-01',101),c=row('2026-11-01',102,'v2','2026-12-24T12:00:00Z');
test('same-date corrections retain every original; earlier cutoff selects correct vintage; raw inflation levels separate from percent',()=>{
 const log=[a,b,c],before=scalarArchiveView(log,spec,'2026-11-25T12:00:00Z'),after=scalarArchiveView(log,spec,knownAt);
 assert.deepEqual(before.rows.map(r=>r.value),[100,101]);assert.deepEqual(after.rows.map(r=>r.value),[100,102]);assert.deepEqual(after.revisions.map(r=>r.value),[100,101,102]);
 assert.equal(after.rows[1].sourceUrl,spec.sourceUrl);assert.equal(log[1].value,101);
 const items=applyScalarArchive(adaptPhase1({today}),{log,knownAt,specs:[spec]});const x=items.get(spec.id);
 assert.equal(x.status,'보존 자료 조회');assert.equal(x.unit,'지수 포인트');assert.equal(x.lastAsOf,'2026-11');assert.equal(x.valueBasis,'monthly-index-level');assert.equal(x.lastSuccessAt,null);
 const d=prepareIndicatorDisplay(x,'1m');assert.equal(d.rows.length,0);assert.equal(d.status,'부분 자료');assert.equal(x.rows.length,2); // no 12-month level comparison
 const ledger=projectUpdateLedger(items,{knownAt}).find(r=>r.id===spec.id);assert.equal(ledger.collectionStatus,'수집 기록 미확인');assert.equal(ledger.version,'v2');
});
test('consumer refuses unapproved unit, second route, private scope, ambiguous history or placeholder definition; canonical existing items untouched',()=>{
 for(const invalid of [{...c,route:'new'},{...c,source:'different'},{...c,basis:'yoy-percent'},{...c,scope:'private-descriptive-only'},{...c,collectedAt:'bad'},{...c,datePrecision:'day'},{...c,forecast:true}]){
  assert.equal(scalarArchiveView([a,b,invalid],spec,knownAt).rows.length,0);
 }
 assert.equal(scalarArchiveView([a,b,c,{...b,value:900}],spec,knownAt).rows.length,0);
 assert.equal(scalarArchiveView([a,b,c,{...b,version:'ambiguous'}],spec,knownAt).rows.length,0);
 for(const invalid of [{...spec,unit:'금액'},{...spec,receipt:'https://example.invalid/'},{...spec,id:'us10y'},{...spec,id:'vix'},{...spec,id:'m2'},{...spec,id:'dram_price'},{...spec,id:'nand_price'}])assert.equal(scalarArchiveView([a],invalid,knownAt).rows.length,0);
 const baseline=adaptPhase1({today,indices:new Map([['SPX',[{date:'2026-12-23',close:100}]]])});
 assert.equal(applyScalarArchive(baseline,{log:[a,b],knownAt,specs:[spec,spec]}).get(spec.id),baseline.get(spec.id));
 assert.equal(applyScalarArchive(baseline,{log:[a,b],knownAt,specs:[{...spec,id:'sp500'}]}).get('sp500'),baseline.get('sp500'));
 assert.equal(APPROVED_SCALAR_READ_SPECS.length,0);
});
test('production load does not activate payload supplied approvals, no extra loader; synthetic versions visible with original units only',async()=>{
 const calls=[],loaded=await loadPhase15({today,existingScalarArchive:{log:[a,b,c],specs:[spec]},loadTrends:async()=>{calls.push('trends');return null;},loadIndices:async()=>{calls.push('indices');return new Map();},loadFx:async()=>{calls.push('fx');return {rows:[]};},loadFomc:async()=>{calls.push('fomc');return null;}});
 assert.equal(loaded.items.get(spec.id).rows.length,0);assert.equal(calls.length,4);
 const raw=applyScalarArchive(adaptPhase1({today}),{log:[a,b,c],knownAt,specs:[spec]}).get(spec.id);
 class Node{constructor(tag){this.tag=tag;this.children=[];this.textContent='';}append(...n){this.children.push(...n);}replaceChildren(...n){this.children=n;}focus(){}}
 const before=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  const root=new Node('div'),flat=n=>[n,...n.children.flatMap(flat)],chosen=[];
  renderScalarRevisions(root,raw,undefined,d=>chosen.push(d));
  assert.ok(flat(root).some(n=>String(n.textContent).includes('102 지수 포인트 · v2')));
  assert.ok(flat(root).some(n=>String(n.textContent).includes('101 지수 포인트 · v1')));
  const select=flat(root).find(n=>n.tag==='select');select.value='2026-10-01';select.onchange();
  assert.deepEqual(chosen,['2026-10-01']);assert.ok(flat(root).some(n=>String(n.textContent).includes('100 지수 포인트')));
  assert.ok(!flat(root).some(n=>String(n.textContent).includes('102 지수 포인트')));
 }finally{globalThis.document=before;}
});
test('complete synthetic monthly archive derives year-over-year percent without changing original level or revisions',()=>{
 const log=Array.from({length:13},(_,i)=>row(new Date(Date.UTC(2025,10+i,1)).toISOString().slice(0,10),100+i));
 const raw=applyScalarArchive(adaptPhase1({today}),{log,knownAt,specs:[spec]}).get(spec.id);
 const d=prepareIndicatorDisplay(raw,'1y');
 assert.equal(raw.unit,'지수 포인트');assert.equal(raw.rows.length,13);assert.equal(raw.revisions.at(-1).value,112);
 assert.equal(d.unit,'%');assert.equal(d.rows.length,1);assert.ok(Math.abs(d.rows[0].value-12)<1e-9);
 assert.equal(raw.revisions[0].value,100);
});
