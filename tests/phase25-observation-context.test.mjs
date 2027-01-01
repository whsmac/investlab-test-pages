import test from 'node:test';
import assert from 'node:assert/strict';
import {observationContext} from '../src/phase25/input-routes.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';

const day='2026-12-29';
const row=id=>({route:{id},reference:trackerReference(id,null,null,day)});

test('later headlines keep conflicting earlier reports visible and outside the forecast',()=>{
 const cnn=row('cnn_fear_greed');
 assert.match(observationContext(cnn,day),/2026-12-24 관측 54점 \/ 52점 · 출처 불일치 · 보고 · 계산 제외/);
 assert.equal(observationContext(cnn,'2026-12-23'),undefined);
 assert.equal(observationContext({...cnn,input:{}},day),undefined);
 assert.match(observationContext(row('vix'),day),/15.55점/);
 assert.match(observationContext(row('fear_greed'),day),/12점/);
});

test('prior quotes retain their actual basis and do not override holds',()=>{
 const spread=row('hy_spread');
 assert.equal(observationContext(spread,day),'2026-12-24 보고 3.53%');
 assert.match(observationContext(row('algo_buying'),day),/12-01 보도 추정 -3.54 .*12-22 보도/);
 assert.match(observationContext(row('sox'),day),/보고 종가 9825.07 pt/);
 assert.equal(observationContext({...spread,reference:{...spread.reference,comparisonHold:'보류'}},day),undefined);
});
