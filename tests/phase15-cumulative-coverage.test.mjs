import test from 'node:test';
import assert from 'node:assert/strict';
import {cumulativeCoverage} from '../src/market/phase15-cumulative-coverage.mjs';
import {CUMULATIVE_PRIORITY_IDS,CUMULATIVE_COMPARE_FORMAT,createLocalCumulativeCompare} from '../src/market/phase15-local-cumulative-compare.mjs';
import {PUBLIC_TABLE_EDITIONS} from '../src/market/phase15-contract-public-editions.mjs';
import {renderLocalCumulativeCompare} from '../src/ui/phase15-local-cumulative-compare-ui.mjs';
import {Node,descendants} from './helpers/phase15-dom-fixture.mjs';

const day='2026-12-28',now=()=>new Date(day+'T00:00:00Z');
const t={id:'nasdaq',label:'합성 종가',source:'합성 자료',unit:'지수 포인트',kind:'reported-close',target:null,asOf:'2025-12-01',sourceDate:null,dateKind:'발표일 미확인',url:'https://example.test/a',values:[1234567]};
const a={...t,asOf:'2026-06-01'},b={...t,asOf:'2026-12-01'};
const pub=e=>({id:e.series,target:e.quarter,label:e.label,kind:e.kind,values:[12,34],unit:'% QoQ',asOf:null,sourceDate:e.sourceDate,dateKind:e.dateKind,source:e.source,url:e.article});
const p=PUBLIC_TABLE_EDITIONS.map(pub);
const fixture=rows=>{const s=JSON.stringify({format:CUMULATIVE_COMPARE_FORMAT,rows});return {size:s.length,text:async()=>s};};

test('priority spans separate definitions, dates, report editions, duplicate and conflicting records without retaining raw values',()=>{
 const tracker=[t,t,a,b,{...a,values:[9876543]},{...b,source:'다른 제공자'},{...t,asOf:null,sourceDate:t.asOf},{...b,asOf:null,sourceDate:b.asOf}];
 const existing=[t,a,{...b,asOf:'2026-12-02'}];
 const r=cumulativeCoverage(tracker,existing,CUMULATIVE_PRIORITY_IDS),s=r.priority.find(x=>x.id==='nasdaq');
 assert.equal(r.priority.length,15);assert.equal(r.trackerMultiIds,1);assert.equal(r.investlabMultiIds,1);assert.equal(r.bothMultiIds,1);
 assert.equal(s.trackerMulti,2);assert.equal(s.investlabMulti,1);assert.equal(s.bothMulti,1);assert.equal(s.commonDateCoordinates,1);assert.equal(s.trackerConflicts,1);
 const g=s.groups.find(x=>x.axis==='observation-reference'&&x.source===t.source);
 assert.deepEqual(g.tracker,{count:2,first:'2025-12-01',last:'2026-12-01',conflicts:1});assert.equal(g.investlab.count,3);
 assert.equal(s.groups.find(x=>x.axis==='report-edition').tracker.count,2);assert.equal(s.groups.find(x=>x.axis==='report-edition').investlab.count,0);
 assert.equal(r.formalResult,null);assert.ok(!JSON.stringify(r).includes('1234567'));assert.ok(!JSON.stringify(r).includes('9876543'));assert.ok(!JSON.stringify(r).includes('"values"'));
});
test('11 public contract coordinates distinguish equal, different, conflict, incompatible, missing and missing reference',()=>{
 const tracker=[p[0],{...p[1],values:[13,34]},p[2],{...p[2],values:[13,34]},{...p[3],sourceDate:'2026-12-23'}, {...p[4],kind:'forecast-direction',values:[]},p[10]];
 const r=cumulativeCoverage(tracker,p.slice(0,10),CUMULATIVE_PRIORITY_IDS);
 assert.equal(r.contracts.length,11);assert.deepEqual(r.contracts.slice(0,6).map(x=>x.status),['same-value','different-value','conflict','basis-difference','basis-difference','tracker-missing']);assert.equal(r.contracts[10].status,'reference-unavailable');
 assert.ok(!r.contracts.some(x=>Object.hasOwn(x,'fact')||Object.hasOwn(x,'values')));assert.equal(r.contracts.filter(x=>x.kind==='reported-range').length,2);
 assert.equal(r.contracts.filter(x=>x.kind==='forecast-range').length,9);
});
test('local file result displays actual date span, alternate edition and 11 coordinates, excludes future values and clears on release',async()=>{
 const state={ready:true,epoch:1,items:new Map(),supplemental:[t,a,...p]};
 const reader=createLocalCumulativeCompare({getExisting:()=>state,now});
 const old=globalThis.document;globalThis.document={createElement:t=>new Node(t)};
 try{
  const target=new Node('div');await reader.open(fixture([t,b,...p,{...t,asOf:'2026-12-29'}]));renderLocalCumulativeCompare(target,reader,{ready:true});
  assert.match(target.textContent,/트래커 1\/15 · InvestLab 1\/15/);
  assert.match(target.textContent,/2025-12-01 ~ 2026-12-01/);
  assert.match(target.textContent,/동일 공개 발표판 값 일치 11\/11/);
  assert.ok(!target.textContent.includes('1234567'));assert.ok(!target.textContent.includes('2026-12-29'));
  const select=descendants(target).filter(x=>x.tag==='select').at(-1);select.value='sox';select.onchange();assert.match(target.textContent,/양쪽에서 비교 가능한 수치 기록 없음/);
  reader.clear();renderLocalCumulativeCompare(target,reader,{ready:true});
  assert.doesNotMatch(target.textContent,/공개 계약가격 발표표 판본별 대조/);assert.equal(reader.view().result,null);
 }finally{globalThis.document=old;}
});
