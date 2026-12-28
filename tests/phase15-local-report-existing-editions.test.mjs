import test from 'node:test';import assert from 'node:assert/strict';
import {B181_REPORT_COMPARE_SPECS as S} from '../src/market/phase15-local-report-existing-editions.mjs';
import {compareLocalReportEditions} from '../src/market/phase15-local-report-compare.mjs';
import {DDR5_COORDINATES} from '../src/market/phase15-server-ddr5-contract-local-report.mjs';
import {HBM_RANGE_SOURCES} from '../src/market/phase15-hbm-range-local-report.mjs';
import {SOX_PE_REPORT_SOURCES} from '../src/market/phase15-sox-public-pe-reference.mjs';
import {HY_BOUNDARY_SOURCES} from '../src/market/phase15-hy-boundary-local-report.mjs';
import {B177_REPORT_COMPARE_SPECS} from '../src/market/phase15-local-edition-compare.mjs';
import {FACTSET_GROWTH_PRIOR_COMPARE_SPECS} from '../src/market/phase15-factset-growth-prior-local-report.mjs';
import {CTA_PRIOR_COMPARE_SPECS,CTA_MONTHLY_PRIOR_COMPARE_SPECS} from '../src/market/phase15-local-report-compare.mjs';
import {renderLocalReportCompare} from '../src/ui/phase15-local-report-compare-ui.mjs';
import {Node} from './helpers/phase15-dom-fixture.mjs';
// Synthetic values only: exact private-file reader verification is separate.
const sox=[['corgi','2025-04','month','point',null],['corgi','2026-06-22','day','point',null],['corgi','2026-11','month','point',null],['corgi','2026-12-07','day','point',null],['marketwatch','2022-10-14','day','point',null],['marketwatch','2025-YE','year-end','point',null],['marketwatch','2026-11-05','day','point',null],['alger','2026-11-05','day','point',null],['alger','2026-11-05','day','period-average','2016-11-30']];
const fixture=()=>({
 factsetAnnual:{status:'ready',data:{verified:true,reportDate:'2026-12-18',rows:Array.from({length:12},(_,i)=>({year:2016+i,status:i<10?'reported':'estimate',netMarginPct:12.345,revenueGrowthPct:i<10?null:12.345}))}},
 ddr5Public:{status:'ready',rows:DDR5_COORDINATES.map(v=>({...v,lowPct:12.345,highPct:23.456}))},
 hbmRange:{status:'ready',rows:HBM_RANGE_SOURCES.map((s,i)=>({...s,asOf:null,basis:['업계 전언 제품 가격 수준(계약 체결가 미확인)','공급계약(LTA) 보도 추정 범위(실제 계약일·상대 미확인)'][i],lower:12.345,upper:23.456}))},
 soxPe:{status:'ready',rows:sox.map(([edition,period,precision,kind,start])=>({edition,...SOX_PE_REPORT_SOURCES[edition],period,precision,kind,start,classification:'reported-consensus-forward-pe',unit:'x',value:12.345,note:'synthetic'}))},
 hyBoundary:{status:'ready',data:{rows:HY_BOUNDARY_SOURCES.map(v=>({...v,value:12.34}))}}
});
const tracker=(i,v={})=>({...S[i],values:i>=14&&i<20?[12.345,23.456]:i===24?[12.34]:[12.345],...v});
test('B181 25 exact report coordinates, 31 source facts and six explicit held facts; all 96 schemas unique',()=>{
 assert.equal(S.length,25);const all=[...S,...B177_REPORT_COMPARE_SPECS,...FACTSET_GROWTH_PRIOR_COMPARE_SPECS,...CTA_PRIOR_COMPARE_SPECS,...CTA_MONTHLY_PRIOR_COMPARE_SPECS];assert.equal(all.length,96);assert.equal(new Set(all.map(x=>JSON.stringify(x))).size,96);
 const r=compareLocalReportEditions(S.map((_,i)=>tracker(i)),fixture());assert.equal(r.sourceRows,31);assert.equal(r.eligibleRows,25);assert.equal(r.numericComparedGroups,5);assert.equal(r.groups.reduce((n,g)=>n+g.counts.same,0),25);assert.equal(r.groups.reduce((n,g)=>n+g.counts.withheld,0),6);assert.equal(r.formalAccepted,0);assert.equal(r.merged,false);assert.doesNotMatch(JSON.stringify(r),/"values"|12\.345|23\.456/);
});
test('B181 only same source report: no mixed server DRAM, margin/revenue substitution, currency conversion, month-date inference or HY alternative equivalence',()=>{
 for(const [i,v] of [[0,{kind:'forecast-estimate'}],[12,{target:'CY2028'}],[14,{label:'혼합 서버 DRAM'}],[16,{kind:'reported-range'}],[18,{unit:'USD/Gb'}],[19,{unit:'USD'}],[20,{asOf:'2026-06-23'}],[23,{source:'Alger · FactSet 컨센서스'}],[24,{sourceDate:'2026-12-24'}]]){
  const r=compareLocalReportEditions([tracker(i,v)],fixture());assert.equal(r.numericComparedGroups,0);
 }
 const r=compareLocalReportEditions([tracker(14),tracker(14,{values:[12.345,99]})],fixture());assert.equal(r.groups.find(g=>g.id==='ddr5-public-b170').counts.conflict,1);
});
test('B181 unverified annual file and malformed report metadata never become comparable, release clears all',()=>{
 const a=fixture();a.factsetAnnual.data.verified=false;a.ddr5Public.rows[0].label='server DRAM';a.hbmRange.rows[0].basis='actual';a.soxPe.rows[0].precision='day';a.hyBoundary.data.rows[1].publicationDate='2026-12-24';assert.equal(compareLocalReportEditions([],a).sourceRows,0);
 const b=fixture();for(const v of Object.values(b))v.status='idle';assert.equal(compareLocalReportEditions([],b).sourceRows,0);
 const r=compareLocalReportEditions([],fixture());assert.equal(r.numericComparedGroups,0);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const dom=renderLocalReportCompare(r);assert.match(dom.textContent,/조건 확인 가능 25건/);assert.match(dom.textContent,/보고서 정확 발표일 미확인/);assert.match(dom.textContent,/혼합 서버 DRAM과 품목 다름/);assert.doesNotMatch(dom.textContent,/12\.345|23\.456/);}finally{globalThis.document=old;}
});
