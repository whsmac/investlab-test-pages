import test from 'node:test';
import assert from 'node:assert/strict';
import {FACTSET_GROWTH_PRIOR_RECEIPT as R,FACTSET_GROWTH_PRIOR_COORDS as C,FACTSET_GROWTH_PRIOR_COMPARE_SPECS as S,parseFactSetGrowthPrior,createFactSetGrowthPriorReader} from '../src/market/phase15-factset-growth-prior-local-report.mjs';
import {B177_REPORT_COMPARE_SPECS,compareExpandedReportEditions} from '../src/market/phase15-local-edition-compare.mjs';
import {renderFactSetGrowthPriorReport} from '../src/ui/phase15-factset-growth-prior-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic values only. Actual local private file independently validated.
const f=()=>({format:'INVESTLAB_FACTSET_SP500_CY2027_PRIOR_GROWTH_V1',publisher:'FactSet Research Systems Inc.',index:'S&P 500',unit:'percent',retrievedOn:R.retrievedOn,recordedAt:R.recordedAt,rows:C.map((x,i)=>({...x,valuePct:123.4+i}))});
test('B179 separates date reference and report edition, estimate field, no earlier margin substitution',()=>{
 const rows=parseFactSetGrowthPrior(JSON.stringify(f()),R.retrievedOn);
 assert.equal(rows.length,19);assert.equal(rows.filter(x=>x.metric==='earnings').length,12);assert.equal(rows.filter(x=>x.metric==='revenue').length,7);
 assert.equal(rows.filter(x=>x.basis==='retrospective-reference').length,5);assert.equal(new Set(rows.map(r=>r.reportDate)).size,9);
 assert.equal(rows.filter(r=>r.asOf==='2025-12-31'&&r.metric==='earnings').length,2);assert.equal(rows.filter(r=>r.asOf==='2026-09-30'&&r.metric==='earnings').length,2);
 assert.equal(new Set([...S,...B177_REPORT_COMPARE_SPECS].map(x=>JSON.stringify(x))).size,53);
 for(const change of [j=>j.index='Nasdaq 100',j=>j.unit='USD',j=>j.rows[0].metric='margin',j=>j.rows[0].reportDate=j.rows[0].asOf,j=>j.rows[0].page=30,j=>j.rows[0].valuePct=null,j=>j.rows[0].valuePct=123.45,j=>j.rows[0].status='reported',j=>j.rows.pop()]){
  const j=f();change(j);assert.throws(()=>parseFactSetGrowthPrior(JSON.stringify(j),R.retrievedOn));
 }
 assert.throws(()=>parseFactSetGrowthPrior(JSON.stringify(f()),'2026-12-17'));
});
test('B179 exact report-only matches; differing source vintage remains a distinct coordinate and mismatch is blocked',()=>{
 const rows=parseFactSetGrowthPrior(JSON.stringify(f()),R.retrievedOn),view={status:'ready',rows};
 const t=(i,more={})=>({...S[i],values:[rows[i].valuePct],...more});
 const out=compareExpandedReportEditions([t(0),t(1,{values:[-9]}),t(2),t(2,{values:[-9]}),t(3,{values:[null]}),t(4,{label:'순이익률'}),t(5,{url:'https://example.test/another-report'})],{factsetGrowthPrior:view})[0];
 assert.equal(out.eligibleRows,19);assert.equal(out.counts.same,1);assert.equal(out.counts.different,1);assert.equal(out.counts.conflict,1);assert.equal(out.counts.invalid,1);assert.equal(Object.values(out.counts).reduce((a,b)=>a+b),19);assert.doesNotMatch(JSON.stringify(out),/123\.4|"values"/);
 assert.equal(compareExpandedReportEditions([t(0,{sourceDate:'2025-12-31'})],{factsetGrowthPrior:view})[0].counts.same,0);
 assert.equal(compareExpandedReportEditions([],{factsetGrowthPrior:{status:'idle',rows}}).length,0);
 rows[0].sourceDate='fake';rows[0].reportDate='2025-12-31';assert.equal(compareExpandedReportEditions([],{factsetGrowthPrior:view}).length,0);
});
test('B179 exact file hash gate, clear cancels in-flight; lookup plot excludes all retrospective points and reuses existing revenue',async()=>{
 const reader=createFactSetGrowthPriorReader(),bytes=new Uint8Array(R.bytes);await reader.open({size:bytes.length,arrayBuffer:async()=>bytes.buffer});assert.equal(reader.view().status,'error');assert.equal(reader.summary(),null);
 let finish;const pending=reader.open({size:bytes.length,arrayBuffer:()=>new Promise(r=>finish=r)});reader.clear();finish(bytes.buffer);await pending;assert.equal(reader.view().status,'idle');
 const rows=parseFactSetGrowthPrior(JSON.stringify(f()),R.retrievedOn),previous=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 const local={view:()=>({status:'ready',rows,readAt:'synthetic',message:'synthetic'})};
 const quarterly={view:()=>({status:'ready',data:{revenueForecasts:[{asOf:'2026-10-23',reportDate:'2026-10-23',source:'oct',page:null,basis:'report-date',revenueGrowthPct:77.7}]}})};
 try{const root=renderFactSetGrowthPriorReport(local,quarterly,null);assert.match(root.textContent,/2025-12-31과 2026-09-30/);assert.match(root.textContent,/초기 순이익률 전망은 미확보/);assert.match(root.textContent,/77.7%/);assert.equal(descendants(root).filter(n=>n.tag==='circle').length,15);assert.equal(descendants(root).filter(n=>n.tag==='polyline').length,0);assert.ok(descendants(root).some(n=>n.href===C[0].url+'#page='+C[0].page));}
 finally{globalThis.document=previous;}
});
