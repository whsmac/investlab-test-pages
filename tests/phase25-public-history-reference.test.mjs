import test from 'node:test';
import assert from 'node:assert/strict';
import * as history from '../src/market/phase15-index-public-history.mjs';
import {historyReferences,historySeries,indexComparison,indexReferences} from '../src/phase25/public-history-reference.mjs';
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

test('지수 종가 대조에서 기준일 이후 관측과 기간별 충돌을 분리한다',()=>{
 for(const id of ['dow','nasdaq','sox']){
  const [late,...holds]=indexReferences(id,'2026-12-29');
  assert.match(late.detail,/2026-12-30 .*전망 기준일 이후.*모델 입력 제외/);
  assert.equal(holds.length,id==='sox'?2:0);
  assert.equal(indexComparison(id,'1d').status,'일치');
  assert.ok(alternativeInput({id,url:late.url}));
 }
 const [,six,year]=indexReferences('sox','2026-12-29');
 assert.match(six.detail,/2026-06-30 14246\.96 .*2026-06-30 14026\.18 .*시작 종가 불일치/);
 assert.match(year.detail,/2025-12-30 .*2025-12-31 .*시작일 다름/);
 assert.equal(indexComparison('sox','3y').status,'일치');
});

test('공개 이력의 0과 전망 이후 관측을 보존하고 날짜 없는 직전값은 대조하지 않는다',async()=>{
 const {scalarReferences}=await import('../src/phase25/scalar-reference.mjs');
 const {scalarReview}=await import('../scripts/phase25-major-audit.mjs');
 const day='2026-12-29';
 const [repo]=scalarReferences('srf',day);
 assert.match(repo.detail,/2026-12-29 0 USD 백만.*2026-12-30 0 USD 백만 .*기준일 이후 관측/);
 assert.ok(alternativeInput({id:'srf',url:repo.url}));
 const id='hy_spread';
 const d={id,reference:{comparisons:scalarReferences(id,day)},
  changeAudit:{old:'2026-12-24',before:3.53,period:'2026-12-28',after:3.52,valueUnit:'%'}};
 assert.match(scalarReview(d,day).at(-1),/동일 관측일 없음/);
 d.changeAudit.period=day;
 assert.throws(()=>scalarReview(d,day),/동일 기간/);
 d.changeAudit.after=3.51;
 assert.match(scalarReview(d,day).at(-1),/1개 관측 일치/);
});

test('HY는 같은 시리즈의 날짜 있는 두 보고값만 사용한다',async()=>{
 const {datedSpread,scalarSources}=await import('../src/phase25/scalar-reference.mjs');
 const {PUBLIC_GAP_REFS:{hy_spread:base}}=await import('../src/market/phase15-public-gap-followup.mjs');
 const latest=scalarSources.get('hy_spread');
 assert.match(datedSpread(),/2026-12-28 3.52% → 2026-12-29 3.51% .* -1 bp/);
 assert.equal(datedSpread(base,{...latest,prior:0}),datedSpread());
 for(const patch of [{unit:'bp'},{kind:'추정'},{url:'other'},{asOf:latest.date}])
  assert.equal(datedSpread({...base,...patch}),undefined);
});

test('보관 이력 중간값, 중복일과 단위 오류를 감지한다',async()=>{
 const {overlapCount}=await import('../scripts/phase25-major-audit.mjs');
 const {PUBLIC_GAP_REFS:{m2}}=await import('../src/market/phase15-public-gap-followup.mjs');
 const {PUBLIC_SCALAR_HISTORY:{m2:series}}=await import('../src/market/phase15-public-scalar-history.mjs');
 assert.equal(overlapCount(series,m2),8);
 assert.throws(()=>overlapCount(series,{...m2,unit:'USD 백만'}));
 for(const p of [m2.points[0],{...m2.points[2],value:0}])
  assert.throws(()=>overlapCount(series,{...m2,points:m2.points.with(2,p)}));
});
