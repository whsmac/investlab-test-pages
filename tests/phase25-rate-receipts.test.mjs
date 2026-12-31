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
 assert.equal(data.reduce((n,r)=>n+r.건수,0),518);
 assert.deepEqual(data.filter(r=>r['시점 구분']==='사후 확인').map(r=>[r['관측 종료'],r['마지막 값']]),
  [['2026-12-29',4.85],['2026-12-30',4.83]]);
});
test('reject missing partitions, duplicated observations, altered yields and weekly averages',()=>{
 assert.throws(()=>run(receipts.filter(q=>q.id!=='us2y'||q.first!=='2026-12-29')),/구간 누락/);
 assert.throws(()=>run(receipts,[...yields,yields.at(-1)]),/수집 범위/);
 assert.throws(()=>run(receipts,yields.map(p=>p.date==='2024-01-02'?{...p,value:0}:p)),/관측값 불일치/);
 assert.throws(()=>run(receipts,yields,{...refs,tga:{...refs.tga,value:900374}}),/수요일 잔액/);
});
