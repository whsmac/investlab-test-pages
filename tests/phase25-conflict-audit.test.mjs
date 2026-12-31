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

import {heldReview} from '../scripts/phase25-held-review.mjs';
import * as follow from '../src/market/phase15-use-followup.mjs';
import {preview2027} from '../src/market/phase15-annual-preview.mjs';

test('CNN correction describes the prior close but was published after the forecast date',()=>{
 const c=follow.CNN_CLOSE_CORROBORATION;
 const prior=follow.CNN_BENZINGA_HISTORY.points.findLast(p=>p.date<c.asOf);
 const d=held('cnn_fear_greed',{}, {...prior,unit:'점'},
  {date:prior.date,published:c.published,url:c.url,value:c.prior,unit:'점'});
 assert.throws(()=>heldReview(d,day,{follow}),/확인 필요/);
 d.changeAudit.context.afterCutoff=true;
 assert.match(heldReview(d,day,{follow}).at(-1),/사후 확인/);
 d.changeAudit.context.b.published=day;
 d.changeAudit.context.afterCutoff=false;
 assert.throws(()=>heldReview(d,day,{follow}),/확인 필요/);
});

test('equal FactSet estimates are distinct metrics, not an unchanged time series',()=>{
 const {published,url,earningsGrowth,netMargin}=preview2027;
 const p={date:published,published,url,unit:'%'};
 const d=held('sp500_growth_margin',{}, {...p,label:'이익 성장률',value:earningsGrowth},
  {...p,label:'순이익률',value:netMargin});
 assert.match(heldReview(d,day,{preview2027})[4],/순이익률/);
 d.changeAudit.context.b.label='이익 성장률';
 assert.throws(()=>heldReview(d,day,{preview2027}),/확인 필요/);
});
