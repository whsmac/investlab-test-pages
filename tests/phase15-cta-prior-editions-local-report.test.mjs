import test from 'node:test';import assert from 'node:assert/strict';
import {CTA_PRIOR_RECEIPT as r,CTA_PRIOR_SOURCES,parseCtaPriorReport,createCtaPriorReader} from '../src/market/phase15-cta-prior-editions-local-report.mjs';
import {renderCtaPriorReport} from '../src/ui/phase15-cta-prior-editions-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic values only. Exact receipt verified independently with actual file.
const fixture=()=>({format:'INVESTLAB_CTA_US_WEEKLY_PRIOR_REPORTS_V1',retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,source:'Tickmill',author:'Patrick Munnelly',modelProvider:'Goldman Sachs',classification:'reported-model-conditional-forecast',market:'US equities',horizon:'1w',unit:'USD billion',rows:CTA_PRIOR_SOURCES.map((s,i)=>({...s,scenarios:['flat','up','down'].map((scenario,k)=>({scenario,valueUsdBillion:k===2?-1:1,reportedDecimalPlaces:i===0&&k===2?3:2}))}))});
test('B165 weekly US CTA estimates keep report date, known shock, unknown memo and scenario order; no cross-target or horizon mixing',()=>{
 const rows=parseCtaPriorReport(JSON.stringify(fixture()));assert.deepEqual(rows.map(x=>x.originalMemoDate),[null,null,null]);assert.deepEqual(rows.map(x=>x.shockPct),[null,null,CTA_PRIOR_SOURCES[2].shockPct]);assert.equal(rows.flatMap(x=>x.scenarios).length,9);
 for(const change of [j=>j.market='global',j=>j.horizon='1m',j=>j.unit='USD million',j=>j.classification='actual-flow',j=>j.modelProvider='Nomura',j=>j.rows[0].originalMemoDate=j.rows[0].publishedOn,j=>j.rows[0].modelAsOfDate=j.rows[0].publishedOn,j=>j.rows[0].shockPct=1,j=>j.rows[2].scenarioBasis='magnitude-not-stated',j=>j.rows[0].scenarios[1].scenario='flat',j=>j.rows[1].scenarios[0].valueUsdBillion=null,j=>j.rows[1].scenarios[0].valueUsdBillion=1.234,j=>j.rows[0].scenarios[2].reportedDecimalPlaces=2]){
  const j=fixture();change(j);assert.throws(()=>parseCtaPriorReport(JSON.stringify(j)));
 }
});
test('B165 exact private report required and clear cancels pending file selection',async()=>{
 const rd=createCtaPriorReader();const b=new Uint8Array(r.bytes);await rd.open({size:b.length,arrayBuffer:async()=>b.buffer});assert.equal(rd.view().status,'error');assert.equal(rd.summary(),null);
 let finish;const run=rd.open({size:b.length,arrayBuffer:()=>new Promise(res=>finish=res)});rd.clear();finish(b.buffer);await run;assert.equal(rd.view().status,'idle');
});
test('B165 display preserves US 1w, signed amount precision, report vs model dates and no daily line graph',()=>{
 const rows=parseCtaPriorReport(JSON.stringify(fixture())),reader={view:()=>({status:'ready',rows,readAt:'test',message:'synthetic'})},old=globalThis.document;
 globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const root=renderCtaPriorReport(reader);assert.match(root.textContent,/미국 주식 전체, 1주/);assert.match(root.textContent,/하락 -1\.000 십억 USD/);assert.match(root.textContent,/상승 \+2 표준편차 \/ 하락 -2.5 표준편차 \(% 미기재\)/);assert.match(root.textContent,/1 표준편차/);assert.match(root.textContent,/원메모\/기준 관측일 미확인/);assert.match(root.textContent,/연속선\/실제 순매수\/공식 갱신\/수용 반영 없음/);assert.equal(descendants(root).filter(n=>n.tag==='svg').length,0);}
 finally{globalThis.document=old;}
});
