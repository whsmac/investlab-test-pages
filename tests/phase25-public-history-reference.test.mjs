import test from 'node:test';
import assert from 'node:assert/strict';
import * as history from '../src/market/phase15-index-public-history.mjs';
import {historyReferences,historySeries} from '../src/phase25/public-history-reference.mjs';
import {alternativeInput} from '../src/phase25/alternative-editions.mjs';
import {verifyHistory} from '../scripts/phase25-major-audit.mjs';

test('UTC 기준가의 전망 기준일과 이후 관측을 분리한다',()=>{
 const [pair,late]=historyReferences('btc','2026-12-29');
 assert.match(pair.detail,/2026-12-29 48051\.74 USD\/BTC/);
 assert.doesNotMatch(pair.detail,/2026-12-30/);
 assert.match(late.detail,/2026-12-30 49853\.65 USD\/BTC.*기준일 이후 관측/);
 assert.equal(historyReferences('btc','2026-12-30').length,1);
 assert.match(historyReferences('tga','2026-12-29')[0].detail,/수요일 잔액/);
});

test('보관본 링크는 추적 인자가 붙어도 직접 입력에서 제외한다',()=>{
 for(const [id,rows] of historySeries){
  const {sourceUrl,upperUrl}=rows[0];
  for(const url of [sourceUrl,upperUrl].filter(Boolean)){
   const link=new URL(url);
   link.searchParams.set('utm_source','test');
   assert.ok(alternativeInput({id,rows:[{sourceUrl:link.href}]}));
  }
  assert.equal(alternativeInput({id,source:'independent observation'}),false);
 }
});

test('중간 관측 누락도 판본 차이로 감지한다',()=>{
 verifyHistory(history);
 const rows=history.PUBLIC_TGA_ROWS.filter((_,i)=>i!==40);
 assert.throws(()=>verifyHistory({...history,PUBLIC_TGA_ROWS:rows}),/tga 1.5/);
});
