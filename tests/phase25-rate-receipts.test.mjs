import test from 'node:test';
import assert from 'node:assert/strict';
import {rateRows} from '../scripts/phase25-rate-receipts.mjs';
import {PUBLIC_GAP_REFS as refs} from '../src/market/phase15-public-gap-followup.mjs';
import {US2Y_PUBLIC_ROWS as yields} from '../src/market/phase15-index-public-history.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';

const receipts=[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS];
const run=(files=receipts,points=yields,data=refs)=>rateRows('2026-12-29',data,points,files,'local');
test('public rates match receipts and separate after-close collections',()=>{
 const [header,...rows]=run();
 const data=rows.map(row=>Object.fromEntries(header.map((key,i)=>[key,row[i]])));
 assert.equal(data.filter(r=>r['정규화 행 대조']==='일치').reduce((n,r)=>n+r.건수,0),518);
 const later=data.filter(r=>r['시점 구분']==='전망 기준일 이후 관측');
 assert.equal(later.length,5);
 assert.ok(later.every(r=>r['마지막 값']===''&&r['정규화 행 대조'].includes('원값 미검증')));
 assert.deepEqual(data.filter(r=>r['시점 구분']==='사후 확인').map(r=>[r['관측 종료'],r['마지막 값']]),
  [['2026-12-29',4.85],['2026-12-30',4.83]]);
});
test('reject missing partitions, duplicated observations, altered yields and weekly averages',()=>{
 assert.throws(()=>run(receipts.filter(q=>q.id!=='us2y'||q.first!=='2026-12-29')),/구간 누락/);
 assert.throws(()=>run(receipts,[...yields,yields.at(-1)]),/수집 범위/);
 assert.throws(()=>run(receipts,yields.map(p=>p.date==='2024-01-02'?{...p,value:0}:p)),/관측값 불일치/);
 assert.throws(()=>run(receipts,yields,{...refs,tga:{...refs.tga,value:900374}}),/수요일 잔액/);
});

test('뉴욕연준 단일 관측일 기록은 공개값 대조와 실제 수집 시각을 분리한다',async()=>{
 const {nyFedRows}=await import('../scripts/phase25-rate-receipts.mjs');
 const {nyFedReceipt}=await import('../src/phase25/scalar-reference.mjs');
 const day='2026-12-29',rows=nyFedRows(day,RECURRING_RECEIPTS,'local');
 assert.equal(rows.length,12);
 assert.deepEqual(rows.filter(r=>r[5]==='').map(r=>r[1]),['ON RRP','전체 담보 레포']);
 assert.equal(rows.find(r=>r[1]==='SOFR'&&r[2]==='2026-12-30')[5],4.2);
 assert.equal(rows.filter(r=>r[14]==='기준 종가 이후 수집').length,7);
 assert.ok(rows.every(r=>r[11]==='미기록'&&r[15].includes('원값 미검증')));
 const file=RECURRING_RECEIPTS.find(r=>r.id==='srf'&&r.first===day);
 const lookup=files=>nyFedReceipt('srf',day,day,files);
 assert.equal(lookup([file]).late,true);
 assert.equal(lookup([file,file]),undefined);
 for(const patch of [{series:'RPONTSYD'},{count:2},{url:'other'},{retrievedOn:day},{collectedAt:'invalid'}])
  assert.equal(lookup([{...file,...patch}]),undefined);
});

test('국채 담보와 전체 담보 레포의 값이 같아도 같은 기준으로 판정하지 않는다',async()=>{
 const {scalarReview}=await import('../scripts/phase25-major-audit.mjs');
 const {scalarReferences}=await import('../src/phase25/scalar-reference.mjs');
 const day='2026-12-29',id='srf';
 const d={id,reference:{comparisons:scalarReferences(id,day)},changeAudit:{
  old:'2026-12-28',before:0,period:day,after:0,valueUnit:'USD 백만'}};
 const detail=scalarReview(d,day,{PUBLIC_GAP_REFS:refs}).at(-1);
 assert.match(detail,/공통 4일 · 동일 기준 일치 집계 제외/);
 assert.doesNotMatch(detail,/4건 일치/);
});
