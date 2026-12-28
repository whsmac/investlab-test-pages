import test from 'node:test';import assert from 'node:assert/strict';
import {CTA_PRIOR_SOURCES} from '../src/market/phase15-cta-prior-editions-local-report.mjs';
import {CTA_PRIOR_COMPARE_SPECS as S,compareLocalReportEditions} from '../src/market/phase15-local-report-compare.mjs';
import {createLocalCumulativeCompare,CUMULATIVE_COMPARE_FORMAT} from '../src/market/phase15-local-cumulative-compare.mjs';
import {renderLocalReportCompare} from '../src/ui/phase15-local-report-compare-ui.mjs';
import {contractTable,contractCoverage} from '../src/market/phase15-contracts.mjs';
import {contractPostquarterSource} from '../src/market/phase15-contract-source-candidates.mjs';
import {renderContractTable,renderContractBand} from '../src/ui/phase15-contracts-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';
// Numeric examples are synthetic. Actual exact receipts checked separately.
const v=123456,view=()=>({status:'ready',rows:CTA_PRIOR_SOURCES.map((s,i)=>({...s,scenarios:['flat','up','down'].map((scenario,k)=>({scenario,valueUsdBillion:v,reportedDecimalPlaces:i===0&&k===2?3:2}))}))});
const ancillary={status:'ready',rows:[{},{},{}]},track=(i,value=v,extra={})=>({...S[i],values:[value],...extra});
test('B166 CTA known conditions only: exact report equality, difference, conflict, malformed and unmatched; B178 exact SD conditions recovered',()=>{
 const t=[track(0),track(0),track(1,-1),track(2),track(2,-1),track(3,v,{values:[null]})];
 const r=compareLocalReportEditions(t,{ctaPrior:view(),ctaMonthly:ancillary,ssdPostquarter:ancillary});
 assert.equal(S.length,9);assert.equal(r.sourceRows,15);assert.equal(r.eligibleRows,9);assert.equal(r.groups.length,3);
 assert.deepEqual(r.groups[0].counts,{same:1,different:1,conflict:1,invalid:1,basisGap:2,localOnly:3,withheld:0});
 assert.equal(r.numericComparedGroups,1);assert.ok(r.groups.slice(1).every(g=>!g.numericCompared&&g.eligibleRows===0));assert.equal(r.formalAccepted,0);assert.equal(r.merged,false);
 assert.doesNotMatch(JSON.stringify(r),/123456|"values"/);
});
test('B166 same report date alone cannot compare different provider, target, horizon, unit, URL, scenario, date kind or model observation date',()=>{
 for(const bad of [{source:'Goldman Sachs'},{target:'global · 1w'},{target:'US equities · 1m'},{unit:'USD million'},{url:'https://example.test/x'},{label:'미국 주식 1주 · 상승'},{dateKind:'메모 발행일'},{asOf:S[0].sourceDate},{kind:'reported-flow'}]){
  const c=compareLocalReportEditions([track(0,v,bad)],{ctaPrior:view()}).groups[0].counts;
  assert.equal(c.same+c.different,0);assert.equal(c.withheld,0);
 }
 const malformed=view();malformed.rows[0].shockPct=1;assert.equal(compareLocalReportEditions([track(0)],{ctaPrior:malformed}).groups.length,0);
 assert.equal(compareLocalReportEditions([track(0)],{ctaPrior:{status:'idle',rows:view().rows}}).sourceRows,0);
});
test('B166 separate local report results in existing cumulative session; private restore gate, no raw display, epoch and clear kept',async()=>{
 let existing={ready:true,epoch:1,items:new Map(),supplemental:[],localReports:()=>({ctaPrior:view(),ctaMonthly:ancillary,ssdPostquarter:ancillary})};
 const reader=createLocalCumulativeCompare({getExisting:()=>existing,now:()=>new Date('2026-12-29T01:00:00Z')});
 const raw=JSON.stringify({format:CUMULATIVE_COMPARE_FORMAT,rows:[track(0)]});await reader.open({size:raw.length,text:async()=>raw});
 assert.equal(reader.view().result.counts['tracker-only'],1);assert.equal(reader.view().result.localReports.groups[0].counts.same,1);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{const root=renderLocalReportCompare(reader.view().result.localReports);assert.match(root.textContent,/조건 확인 가능 9건/);assert.match(root.textContent,/동일 보도판 수치 일치 1건/);assert.match(root.textContent,/공식 354칸/);assert.doesNotMatch(root.textContent,/123456/);}finally{globalThis.document=old;}
 let finish;const pending=reader.open({size:raw.length,text:()=>new Promise(r=>finish=r)});existing={...existing,epoch:2,localReports:()=>({})};finish(raw);await pending;assert.equal(reader.view().status,'idle');
 existing={...existing,ready:false};await reader.open({size:raw.length,text:async()=>{throw Error('must not read');}});assert.equal(reader.view().status,'error');
});
test('B166 Q3 post-quarter server DRAM direction source is separate from forecast/no contractual range or band',()=>{
 const rows=contractTable(),cells=rows.flatMap(r=>r.cells),post=cells.filter(c=>contractPostquarterSource(c));
 assert.deepEqual(post.map(c=>c.quarter),['2026-Q1','2026-Q3']);assert.ok(post.every(c=>contractPostquarterSource(c).lower===null&&contractPostquarterSource(c).upper===null));assert.equal(contractPostquarterSource(post[0]).kind,'reported-direction');assert.equal(contractPostquarterSource(post[0]).dateKind,'보고서 수정일');
 assert.equal(contractPostquarterSource({...post[0],label:'일반 DRAM'}),null);assert.equal(contractPostquarterSource(post[0]).lower,null);assert.equal(contractPostquarterSource(post[0]).upper,null);
 assert.equal(contractCoverage(rows).connected,0);
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t),createElementNS:(_,t)=>new Node(t)};
 try{const table=new Node('div'),band=new Node('div');renderContractTable(table,rows);renderContractBand(band,rows);assert.match(table.textContent,/분기 종료 후 서버 DRAM 계약가 상승 방향 보고/);assert.ok(post.every(c=>descendants(table).some(n=>n.href===contractPostquarterSource(c).url)));assert.ok(!descendants(band).some(n=>['polyline','polygon','circle'].includes(n.tag)));}finally{globalThis.document=old;}
});
