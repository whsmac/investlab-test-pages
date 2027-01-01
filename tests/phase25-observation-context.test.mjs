import test from 'node:test';
import assert from 'node:assert/strict';
import {observationContext,observationSplit} from '../src/phase25/input-routes.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';

const day='2026-12-29';
const row=id=>({route:{id},reference:trackerReference(id,null,null,day)});

test('later headlines keep conflicting earlier reports visible and outside the forecast',()=>{
 const cnn=row('cnn_fear_greed');
 assert.match(observationContext(cnn,day),/2026-12-24 관측 54점 \/ 52점 · 출처 불일치 · 2026-12-28 보도 · 2026-12-31 대조 확인 \(기준일 이후\) · 보고 · 계산 제외/);
 assert.equal(observationContext(cnn,'2026-12-23'),undefined);
 for(const earlier of ['2026-12-24','2026-12-28']){
  assert.equal(observationContext(cnn,earlier),undefined);
  assert.equal(observationSplit(cnn,earlier).date,undefined);
 }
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

test('offline role snapshots retain the earlier reading, conflicting reports and separate release dates',async()=>{
 const {publicRoles,compareRoles}=await import('../scripts/phase25-input-transition.mjs');
 const {trackerDefinitions}=await import('../src/phase25/tracker-model.mjs');
 const definitions=trackerDefinitions.map(({id})=>({id,role:'미사용',sessions:[],
  reference:['cnn_fear_greed','vix','fear_greed','fed_assets'].includes(id)?row(id).reference:null}));
 const result={definitions,asOf:day,model:'v3'};
 const a=publicRoles({date:'2026-12-31',results:{NDX:result,SPX:result}});
 const b=structuredClone(a);
 const ref=id=>b.results.NDX.rows.find(r=>r.id===id).reference;
 const cnn=ref('cnn_fear_greed').earlier;
 assert.equal(cnn.display,null);
 assert.equal(cnn.links.length,2);
 assert.match(cnn.disagreement[1],/52점.*2026-12-31 확인/);
 assert.equal(ref('fear_greed').earlier.display,'12점');
 assert.equal(ref('fed_assets').release.published,'2026-12-28');
 ref('fed_assets').release.published='2026-12-27';
 ref('vix').earlier.display='15.56점';
 const diff=compareRoles(a,b);
 assert.match(diff,/기준일 이내 참고 근거 변경 1개 · VIX/);
 assert.match(diff,/발표·보도 근거 변경 1개/);
 assert.doesNotMatch(diff,/직접 입력 관측값·단위 변경/);
 cnn.date='2026-12-30';
 assert.throws(()=>compareRoles(a,b),/cnn_fear_greed/);
});

test('archived review receipts cannot move between indicators or become observations',async()=>{
 const {publicRoles,compareRoles}=await import('../scripts/phase25-input-transition.mjs');
 const {trackerDefinitions}=await import('../src/phase25/tracker-model.mjs');
 const asOf='2026-12-28';
 const definitions=trackerDefinitions.map(({id})=>({id,role:'미사용',sessions:[],
  reference:trackerReference(id,null,null,asOf)}));
 const result={definitions,asOf,model:'v3'};
 const a=publicRoles({date:'2026-12-31',results:{NDX:result,SPX:result}});
 const b=structuredClone(a);
 const ref=id=>b.results.NDX.rows.find(r=>r.id===id).reference;
 const btc=ref('btc_etf');
 assert.ok(btc.priorReview);
 compareRoles(a,b);
 btc.earlier=ref('fed_assets').earlier;
 assert.throws(()=>compareRoles(a,b),/btc_etf/);
 btc.earlier=null;
 btc.priorReview=ref('institutional_buying').priorReview;
 assert.throws(()=>compareRoles(a,b),/btc_etf/);
});

test('historical detail keeps the selected observation apart from the last chart point and later headlines',async()=>{
 const {referencePlot,chartTiming}=await import('../src/phase25/reference-history.mjs');
 const cutoff='2026-12-28';
 const read=id=>{
  const reference=trackerReference(id,null,null,cutoff);
  const chart=referencePlot(id,cutoff);
  return {context:observationContext({route:{id},reference},cutoff,chart),
   timing:chartTiming(id,reference,cutoff,chart)};
 };
 for(const id of ['dow','nasdaq']){
  assert.match(read(id).context,/2026-12-24 관측/);
  assert.match(read(id).timing,/2026-12-28.*종가 이후 발표.*2026-12-29/);
  assert.doesNotMatch(chartTiming(id,row(id).reference,day,referencePlot(id,day)),/종가 이후 발표/);
 }
 assert.match(read('btc').context,/2026-12-27.*UTC 일말/);
 assert.match(read('btc').timing,/장 마감 후 UTC 일말/);
 assert.match(read('sofr').context,/2026-12-24 관측 4.22 %/);
 assert.match(read('srf').context,/전체 담보/);
 assert.match(read('gpu_price').context,/12-27 동일 호가 보도.*12-29 재보도/);
 assert.equal(read('institutional_buying').context,undefined);
});

test('심리 자료의 저장·확인일과 관측일 및 발표 시각을 분리한다',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const {moodEvidence}=await import('../src/phase25/sentiment-evidence.mjs');
 const before='2026-12-28';
 const p=referencePlot('fear_greed',before).samples.at(-1);
 assert.match(p.mood.note,/기존 보관값 · 2026-12-29 기준일 이후 확인/);
 assert.doesNotMatch(p.mood.note,/저장 커밋/);
 const today=referencePlot('fear_greed',day).samples.at(-1);
 assert.match(today.mood.note,/12점 · API 보고 .*저장 커밋 .*최초 발표 시각 미확인/);
 assert.equal(moodEvidence(today,before),undefined);
 assert.equal(moodEvidence({...today,value:13},day),undefined);
 assert.equal(moodEvidence({...today,url:'https://example.org'},day),undefined);
 assert.match(observationSplit(row('vix'),day).note,/2026-12-30 후속 자료/);
 assert.match(observationContext(row('fear_greed'),day),/API 보고 · 2026-12-29 확인/);
});
