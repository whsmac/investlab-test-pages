import test from 'node:test';
import assert from 'node:assert/strict';
import {PUBLIC_GAP_REFS} from '../src/market/phase15-public-gap-followup.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {inflationSpread} from '../src/phase25/inflation-editions.mjs';

const asOf='2026-12-29';
const reference=id=>trackerReference(id,null,null,asOf);

test('both sides cite the companion series and use displayed annual rates',()=>{
 for(const [family,release,formula,comparison] of [
  ['cpi','2026-12-10','3.7% − 근원 2.9% = 0.8%p','전월 격차 비교 보류 · 전체 역사표 판본일 미확인'],
  ['ppi','2026-12-15','5.7% − 근원 4.9% = 0.8%p','2026-10 격차 1.6%p → 2026-11 0.8%p'],
  ['pce','2026-12-23','3.8% − 근원 3.4% = 0.4%p','2026-10 격차 0.6%p → 2026-11 0.4%p']
 ]){
  const ids=[family+'_headline',family+'_core'];
  for(const id of ids){
   const ref=reference(id),other=PUBLIC_GAP_REFS[ids.find(key=>key!==id)];
   const spread=inflationSpread(id,ref,asOf);
   assert.equal(spread.comparisonUrl,other.url);
   assert.equal(spread.comparisonSource,other.source);
   assert.ok(spread.detail.includes(formula)&&spread.detail.includes(comparison));
   assert.equal(inflationSpread(id,ref,release),undefined);
   assert.equal(inflationSpread(id,{...ref,display:ref.display+'p'},asOf),undefined);
  }
 }
});

test('reject ambiguous pairs and do not bridge missing months or editions',()=>{
 const id='ppi_headline',ref=reference(id);
 function compare(change){
  const core=structuredClone(PUBLIC_GAP_REFS.ppi_core);
  change(core);
  return inflationSpread(id,ref,asOf,{...PUBLIC_GAP_REFS,ppi_core:core});
 }
 assert.equal(compare(r=>r.unit='bp'),undefined);
 assert.equal(compare(r=>r.points.push(r.points.at(-1))),undefined);
 assert.equal(compare(r=>r.points.pop()),undefined);
 assert.match(compare(r=>r.points.splice(-2,1)).detail,/전월 격차 비교 보류/);
 assert.match(compare(r=>r.points.at(-2).sourceUrl=r.url.replace('1215','1115')).detail,/전월 격차 비교 보류/);
});
