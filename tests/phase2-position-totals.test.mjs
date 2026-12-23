import test from 'node:test';
import assert from 'node:assert/strict';
import {positionTotals} from '../src/analysis/phase2-portfolio-valuation.mjs';
const date='2026-12-01',data='기준일,자산군,구분코드,평가액원\n2026-12-01,성장,A,500\n2026-12-01,성장,B,100\n2026-12-01,현금,C,0';
test('spreadsheet and CSV preserve only aggregate values',()=>{
 for(const s of [data,data.replaceAll(',','\t').replaceAll('\n','\r\n')])
  assert.deepEqual(positionTotals(s,date),{total:600,count:3,totals:{growth:600,defensive:0,leveraged:0,cash:0}});
});
test('reject entire inconsistent input',()=>{
 for(const [key,value] of [['B','a'],['500','1e3'],['500','1000000000000000'],['500','-10'],['500','1,000'],['현금','방어'],['성장','미분류'],[date,'2026-11-30'],['A','=X']])
  assert.throws(()=>positionTotals(data.replace(key,value),date));
 assert.throws(()=>positionTotals(data.replaceAll(date,'2026-02-30'),'2026-02-30'));
});
