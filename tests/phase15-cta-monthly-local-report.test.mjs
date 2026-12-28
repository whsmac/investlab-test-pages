import test from 'node:test';
import assert from 'node:assert/strict';
import {CTA_MONTHLY_PRIOR_RECEIPT as r,CTA_MONTHLY_PRIOR_SOURCES as sources,parseCtaMonthlyPriorReport,createCtaMonthlyPriorReader,ctaConditionLabel} from '../src/market/phase15-cta-monthly-local-report.mjs';
import {CTA_PRIOR_SOURCES} from '../src/market/phase15-cta-prior-editions-local-report.mjs';
import {CTA_MONTHLY_PRIOR_COMPARE_SPECS as M,CTA_PRIOR_COMPARE_SPECS as W,compareLocalReportEditions} from '../src/market/phase15-local-report-compare.mjs';
import {renderCtaPriorReport} from '../src/ui/phase15-cta-prior-editions-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Synthetic values only; real file is private and checked independently.
const fixture=()=>({format:'INVESTLAB_CTA_US_MONTHLY_PRIOR_REPORTS_V1',retrievedOn:r.retrievedOn,recordedAt:r.recordedAt,source:'Tickmill',author:'Patrick Munnelly',modelProvider:'Goldman Sachs',classification:'reported-model-conditional-forecast',market:'US equities',horizon:'1m',unit:'USD billion',rows:sources.map(s=>({...s,scenarios:['flat','up','down'].map((scenario,k)=>({scenario,valueUsdBillion:k===2?-123456:123456,reportedDecimalPlaces:2}))}))});
test('B178 monthly reports preserve asymmetric SD, percentage unknown, publisher date distinct from model dates and period',()=>{
 const rows=parseCtaMonthlyPriorReport(JSON.stringify(fixture()));assert.equal(rows.flatMap(x=>x.scenarios).length,9);
 assert.deepEqual(rows.map(x=>x.shockPct),[null,null,3.78]);assert.deepEqual(rows.map(x=>x.modelAsOfDate),[null,null,null]);
 assert.equal(rows[2].reportAsOfDate,'2026-11-30');
 assert.match(ctaConditionLabel(CTA_PRIOR_SOURCES[2],'1w'),/1.62%/);assert.match(ctaConditionLabel(rows[2],'1m'),/3.78%/);
 for(const change of [j=>j.horizon='1w',j=>j.modelProvider='Nomura',j=>j.rows[0].shockPct=2,j=>j.rows[0].downSd=2,j=>j.rows[2].modelAsOfDate='2026-11-30',j=>j.rows[0].conditionEvidenceUrl='https://example.test',j=>j.rows[2].scenarios[0].valueUsdBillion=null,j=>j.rows[0].scenarios[1].reportedDecimalPlaces=3]){const j=fixture();change(j);assert.throws(()=>parseCtaMonthlyPriorReport(JSON.stringify(j)));}
});
test('B178 report comparison separates both horizons, unknown percent from SD and model dates; no formal promotion or values',()=>{
 const rows=parseCtaMonthlyPriorReport(JSON.stringify(fixture())),view={status:'ready',rows};
 assert.equal(M.length,9);assert.equal(W.length,9);assert.equal(new Set([...M,...W].map(x=>JSON.stringify(x))).size,18);
 assert.match(M[1].label,/\+2 표준편차, % 미기재/);assert.match(M[2].label,/-2.5 표준편차/);assert.match(M[7].label,/3.78%/);assert.match(W[7].label,/1.62%/);
 const v=123456,track=(c,extra={})=>({...c,values:[v],...extra});
 const t=[track(M[0]),track(M[1],{values:[-v]}),track(M[2],{values:[-v]}),track(M[2]),track(M[3],{values:[null]}),track(W[4]),track(M[5],{label:'미국 주식 1개월 · 하락 (-2.5%)'}),track(M[6],{asOf:'2026-11-30'})];
 const out=compareLocalReportEditions(t,{ctaMonthlyPrior:view});
 assert.equal(out.eligibleRows,9);assert.deepEqual(out.groups[0].counts,{same:1,different:1,conflict:1,invalid:1,basisGap:2,localOnly:3,withheld:0});
 assert.equal(out.formalAccepted,0);assert.equal(out.merged,false);assert.doesNotMatch(JSON.stringify(out),/123456|"values"/);
 assert.equal(compareLocalReportEditions([],{ctaMonthlyPrior:{status:'idle',rows}}).sourceRows,0);
 rows[0].upSd=1;assert.equal(compareLocalReportEditions(t,{ctaMonthlyPrior:view}).sourceRows,0);
});
test('B178 monthly fixed hash gate and cancellation; separate display and source links',async()=>{
 const reader=createCtaMonthlyPriorReader(),bytes=new Uint8Array(r.bytes);await reader.open({size:bytes.length,arrayBuffer:async()=>bytes.buffer});assert.equal(reader.view().status,'error');assert.equal(reader.summary(),null);
 let finish;const pending=reader.open({size:bytes.length,arrayBuffer:()=>new Promise(res=>finish=res)});reader.clear();finish(bytes.buffer);await pending;assert.equal(reader.view().status,'idle');
 const rows=parseCtaMonthlyPriorReport(JSON.stringify(fixture())),prior=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const root=renderCtaPriorReport({view:()=>({status:'ready',rows,readAt:'test',message:'synthetic'})},false,'1m');assert.equal(root.dataset.detailKey,'cta-monthly-prior-local');assert.match(root.textContent,/미국 주식 전체, 1개월/);assert.match(root.textContent,/게시자 그림 기준 2026-11-30 종가/);assert.match(root.textContent,/원메모 기준일 미확인/);assert.ok(descendants(root).some(n=>n.href===sources[0].conditionEvidenceUrl));assert.equal(descendants(root).filter(n=>n.tag==='svg').length,0);}
 finally{globalThis.document=prior;}
});
