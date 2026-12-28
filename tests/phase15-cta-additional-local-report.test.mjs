import test from 'node:test';import assert from 'node:assert/strict';
import {CTA_ADDITIONAL_RECEIPT as R,CTA_ADDITIONAL_BASIS as B,CTA_ADDITIONAL_SOURCES as S,CTA_ADDITIONAL_COORDS as C,CTA_ADDITIONAL_COMPARE_SPECS as P,parseCtaAdditional,createCtaAdditionalReader} from '../src/market/phase15-cta-additional-local-report.mjs';
import {compareLocalReportEditions} from '../src/market/phase15-local-report-compare.mjs';
import {renderCtaAdditional} from '../src/ui/phase15-cta-additional-local-report-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
const fixture=()=>({...B,retrievedOn:R.retrievedOn,recordedAt:R.recordedAt,sources:S.map(s=>({...s})),rows:C.map((c,i)=>({...c,valueUsdBillion:1234+i}))});
test('B184 seven public facts, three flat-only comparator coordinates and no invented shock or memo dates',()=>{
 const rows=parseCtaAdditional(JSON.stringify(fixture()));assert.equal(rows.length,7);assert.equal(P.length,3);
 assert.ok(P.every(x=>x.asOf===null&&x.label.includes('횡보')));
 for(const edit of [x=>x.market='global',x=>x.sources[1].modelAsOfDate='2026-12-04',x=>x.sources[0].originalMemoDate='2026-11-03',x=>x.rows[1].condition='price-flat',x=>x.rows[1].scenario='flat',x=>x.rows[0].horizon='1m',x=>x.rows[0].valueUsdBillion=null,x=>x.rows[0].valueUsdBillion=1.234]){const v=fixture();edit(v);assert.throws(()=>parseCtaAdditional(JSON.stringify(v)));}
});
test('B184 exact receipt required; clear cancels pending read',async()=>{
 const rd=createCtaAdditionalReader({now:()=>new Date('2026-12-29T01:00:00Z')}),b=new Uint8Array(R.bytes);
 await rd.open(new Blob([b]));assert.equal(rd.view().status,'error');assert.equal(rd.summary(),null);
 let finish;const pending=rd.open({size:R.bytes,arrayBuffer:()=>new Promise(r=>finish=r)});rd.clear();finish(b.buffer);await pending;assert.equal(rd.view().status,'idle');
});
test('B184 same report source and precise condition compare 3 only; 4 unknown withheld, no values exported',()=>{
 const rows=parseCtaAdditional(JSON.stringify(fixture())),s={status:'ready',rows};
 const compare=t=>compareLocalReportEditions(t,{ctaAdditional:s});
 const report=compare([{...P[0],values:[rows[0].valueUsdBillion]},{...P[1],values:[-99]},{...P[2],asOf:'2026-12-04',values:[rows.at(-1).valueUsdBillion]}]);
 assert.equal(report.sourceRows,7);assert.equal(report.eligibleRows,3);assert.equal(report.formalAccepted,0);assert.deepEqual(report.groups[0].counts,{same:1,different:1,conflict:0,invalid:0,basisGap:1,localOnly:0,withheld:4});assert.doesNotMatch(JSON.stringify(report),/1234|"values"/);
 s.rows[1].condition='price-flat';assert.equal(compare([]).sourceRows,0);
});
test('B184 separate report tables expose only supported facts, dates, sources and missing conditions',()=>{
 const rows=parseCtaAdditional(JSON.stringify(fixture())),reader={view:()=>({status:'ready',rows,message:'test',readAt:'synthetic'})};
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const n=renderCtaAdditional(reader);assert.equal(descendants(n).filter(x=>x.tag==='table').length,2);assert.equal(descendants(n).filter(x=>x.tag==='tr').length,9);assert.match(n.textContent,/2026-12-09/);assert.match(n.textContent,/보도상 2026-12-04 종가/);assert.match(n.textContent,/가정 폭 미기재 · 비교 보류/);assert.match(n.textContent,/실측\/정식 갱신\/수용 아님/);}finally{globalThis.document=old;}
});
