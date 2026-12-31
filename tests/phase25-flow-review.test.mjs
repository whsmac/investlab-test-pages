import test from 'node:test';
import assert from 'node:assert/strict';
import {flowReview,flowColumns} from '../scripts/phase25-flow-review.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import * as follow from '../src/market/phase15-use-followup.mjs';
import * as gap from '../src/market/phase15-public-gap-followup.mjs';

const asOf='2026-12-29';
const route=id=>({id,reference:trackerReference(id,null,null,asOf)});
const review=id=>flowReview(route(id),asOf,follow,gap).map(row=>
 Object.fromEntries(flowColumns.map((key,i)=>[key,row[i]])));

test('client totals preserve reported net flows and identify the discrepancy separately',()=>{
 const [personal]=review('retail_buying'),[institution]=review('institutional_buying');
 assert.equal(personal['공표 순액'],-34.06);
 assert.equal(personal['세부 합계'],-34.05);
 assert.equal(personal['합계−공표액'],0.01);
 assert.equal(institution['합계−공표액'],0);
});

test('ICI weekly estimates retain their own release dates and reject a mismatched vintage',()=>{
 const [, ...rows]=review('institutional_buying');
 assert.deepEqual(rows.filter(r=>r['관측 또는 보고서 기준']==='2026-12-23')
  .map(r=>[r['공표 순액'],r['공개 시점']]),[[50.501,'기준일까지 공개'],[21.117,'전망 기준일 이후 공개']]);
 const changed={...gap,ICI_COMBINED_DOMESTIC:{...gap.ICI_COMBINED_DOMESTIC,published:asOf}};
 assert.throws(()=>flowReview(route('institutional_buying'),asOf,follow,changed),/확인 필요/);
});

import {fundReview} from '../scripts/phase25-flow-review.mjs';
test('Lipper follow-ups stay with the original week and do not replace its first amount',()=>{
 const d=route('institutional_buying'),fund=follow.LIPPER_US_EQUITY;
 const rows=fundReview(d,asOf,fund);
 assert.equal(rows.filter(r=>r[2]==='최초 확인').length,fund.points.length);
 assert.deepEqual(rows.filter(r=>r[0]==='2026-04-01').map(r=>[r[1],r[5],r[7]]),
  [['2026-04-06',7.05,''],['2026-04-10',5.42,-1.63]]);
 assert.equal(rows.filter(r=>r[0]==='2026-01-07').length,3);
 assert.throws(()=>fundReview(d,asOf,{...fund,priorVintage:{...fund.priorVintage,value:0}}),/확인 필요/);
});
test('same-day and later reports do not qualify as prior-day observations',()=>{
 const day='2026-12-18',id='institutional_buying';
 const rows=fundReview({id,reference:trackerReference(id,null,null,day)},day,follow.LIPPER_US_EQUITY);
 assert.equal(rows.find(r=>r[1]===day)[8],'당일 시각 미확인');
 assert.equal(rows.at(-1)[8],'기준일 이후');
});
