import test from 'node:test';
import assert from 'node:assert/strict';
import {referencePlot} from '../src/phase25/reference-history.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {referenceRelease} from '../src/phase25/receipt-calendar.mjs';
import {balanceBreakdown} from '../src/phase25/balance-comparison.mjs';

const day='2026-12-29';
function detail(id,change=()=>{},asOf=day){
 const ref=trackerReference(id,null,null,day);
 return balanceBreakdown(id,ref,referenceRelease(id,ref),asOf,key=>{
  const plot=structuredClone(referencePlot(key,day));
  if(key!==id)change(plot);
  return plot;
 });
}

test('pair only released Wednesday balances and preserve the table 1 average distinction',()=>{
 for(const id of ['fed_assets','fed_treasuries','bank_reserves','tga']){
  const result=detail(id);
  assert.equal(result.comparisonUrl,'https://www.federalreserve.gov/releases/h41/20261217/');
  assert.match(result.detail,id.startsWith('fed_')?
   /총자산 \+8,384 .*보유 국채 \+7,147 · 국채 외 자산 \+1,237/:
   /지급준비금 \+86,680 · 미 재무부 계좌 -51,874 .*두 항목 모두 주간 평균과 증감 방향 반대/);
  assert.equal(detail(id,undefined,'2026-12-28'),undefined);
 }
});

test('drop the breakdown on an incompatible or missing companion',()=>{
 for(const change of [
  p=>p.samples.pop(),p=>p.breaks[p.breaks.length-1]=true,
  p=>p.samples.at(-1).balance.unit='USD 십억',p=>p.samples.at(-1).value++,
  p=>p.samples.at(-1).url='https://fred.stlouisfed.org/series/WALCL',
  p=>p.samples.at(-2).release.link=p.samples.at(-1).release.link
 ])assert.equal(detail('fed_assets',change),undefined);
 assert.equal(detail('tga',p=>{
  const b=p.samples.at(-1);
  b.value=b.balance.week.average;
  b.balance.delta=b.value-p.samples.at(-2).value;
 }),undefined);
});
