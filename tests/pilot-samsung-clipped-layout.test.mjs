import test from 'node:test';
import assert from 'node:assert/strict';
import {extractSamsungClippedLayout} from '../src/ledger/pilot-samsung-clipped-layout.mjs';
const make=({start='2025-01-01',end='2025-12-31',footer='1/1',rows=2}={})=>{
 const items=[];const w=(text,x,y,height=9)=>items.push({text,x,y:y+.9*height,width:10,height});
 w('조회일자',458,119,10);w(start+'~'+end,539,120);
 w('거래수량',174,147.4,10);w('외화정산금액',637,147.4,10);w('래일자',34,147.4,10);w(footer,413,563.5);
 for(let k=0;k<rows;k++){
  const y=190.6+k*36.28;
  const add=(text,x,dy)=>w(text,x,y+dy);
  add('/01/02',41,3.5);add(String(k+1),42,11.5);
  add(k===0?'이용료입금':'미국(NASDAQ)주식매',73,-6);
  if(k===1)add('수',73,6);
  add(k===0?'USD':'USD테슬라',73,18);
  for(const [text,x,dy] of [[k===0?'1':'2',200,0],['30',200,12],['0',277,12],[k===0?'200':'0',331,0],[k===0?'-200':'0',404,0],[k===0?'0':'2',404,12],['USD',609,0],[k===0?'1':'60',600,12],[k===0?'1':'60.10',670,0],[k===0?'100':'39.90',670,12]])add(text,x,dy);
 }
 return [{page:1,width:842,height:595,items}];
};
test('clipped year is recovered only from explicit statement period; KRW fields retained',()=>{
 const result=extractSamsungClippedLayout(make());
 assert.deepEqual(result.counts,[2]);assert.equal(result.rows[0]['거래일자'],'2025-01-02');
 assert.equal(result.rows[0]['원화제세금'],'200');assert.equal(result.rows[0]['원화현금잔액'],'-200');
 assert.equal(result.rows[1]['거래명'],'미국(NASDAQ)주식매수');assert.equal(result.rows[1]['종목명'],'USD테슬라');
});
test('multi-year period cannot be inferred',()=>assert.throws(()=>extractSamsungClippedLayout(make({end:'2026-12-31'})),/단일 연도/));
test('missing pages cannot silently pass',()=>assert.throws(()=>extractSamsungClippedLayout(make({footer:'1/2'})),/페이지 번호/));
test('out-of-period date cannot pass',()=>assert.throws(()=>extractSamsungClippedLayout(make({start:'2025-02-01'})),/조회기간/));

test('same shared dispatch selects clipped variant; no unsafe fallback',async()=>{
 const {extractSamsungStatementPdf}=await import('../src/ledger/pilot-samsung-pdf-dispatch.mjs');
 const a=extractSamsungStatementPdf(make());assert.equal(a.layout,'CLIPPED_A4');assert.deepEqual(a.counts,[2]);
 assert.throws(()=>extractSamsungStatementPdf(make({footer:'1/2'})),/페이지 번호/);
});
