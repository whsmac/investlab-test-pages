import test from 'node:test';
import assert from 'node:assert/strict';
import * as history from '../src/market/phase15-index-public-history.mjs';
import * as flows from '../src/market/phase15-btc-farside-audit.mjs';
import * as coin from '../src/market/phase15-btc-etf-local-history.mjs';
import {alternativeInput} from '../src/phase25/alternative-editions.mjs';
import {conflictEvidence} from '../scripts/phase25-conflict-audit.mjs';

const day='2026-12-29';
function held(id,reference,a,b){
 return {id,reference:{date:day,conflict:true,...reference},comparison:{hold:true},
  changeAudit:{context:{a,b,afterCutoff:false}}};
}
test('NQ uses shared sessions only and cannot substitute another closing report',()=>{
 const id='nasdaq100_futures',primary=history.publicIndexReference(id,'3y');
 const a={date:day,value:primary.value,url:primary.url,unit:'pt'};
 const b={date:day,value:28201.50,url:history.NQ_RTH_REFERENCE.url,unit:'pt'};
 const d=held(id,{display:'28021.25 pt',url:a.url,kind:'보고/참고'},a,b);
 assert.match(conflictEvidence(d,day,{history})[0],/180.25 pt · 공통 6일 중 6일 차이/);
 b.date='2026-12-30';
 assert.throws(()=>conflictEvidence(d,day,{history}),/불일치/);
});
test('ETF discrepancies are counts, blank days are excluded, receipt must match',()=>{
 const f=flows.FARSIDE_B174,p={date:f.last,url:f.sourceUrl,unit:'일'};
 const d=held('btc_etf',{display:'일별 순유입 미확정',kind:'대조 기록 · 수치 제외'},
  {...p,value:690},{...p,value:717});
 assert.match(conflictEvidence(d,day,{flows,coin})[0],/742일 중 표시 합계 52일 불일치 .*25일 불일치/);
 assert.throws(()=>conflictEvidence(d,day,{flows,coin:{...coin,BTC_ETF_HISTORY_RECEIPT:{...coin.BTC_ETF_HISTORY_RECEIPT,sha:'other'}}}),/불일치/);
 assert.throws(()=>conflictEvidence({...d,used:true},day,{flows,coin}),/불일치/);
});
test('older sparse references remain excluded when only the URL survives import',()=>{
 for(const id of ['btc','nasdaq100_futures']){
  const {sourceUrl}=history.publicIndexReference(id,'3y').points[0];
  assert.equal(alternativeInput({id,rows:[{sourceUrl:sourceUrl+'?utm_source=report'}]}),true);
  assert.equal(alternativeInput({id,rows:[{sourceUrl:'https://example.org/other'}]}),false);
 }
});
