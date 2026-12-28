import test from 'node:test';
import assert from 'node:assert/strict';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
import {indicatorInterpretation,INTERPRETATION_IDS,SECTION_GUIDANCE} from '../src/market/phase15-interpretation.mjs';
import {itemUpdateSummary,projectUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
test('all 47 indicators, gold and 12 sections have distinct, independent descriptive guidance',()=>{
 assert.deepEqual([...INTERPRETATION_IDS].sort(),INDICATORS.map(x=>x.id).sort());
 assert.deepEqual(Object.keys(SECTION_GUIDANCE).sort(),SECTIONS.map(x=>x.id).sort());
 const guides=INDICATORS.map(item=>indicatorInterpretation(item,{latest:null,change:null},'1m'));
 assert.equal(new Set(guides.map(x=>x.explanation)).size,48);
 assert.equal(new Set(Object.values(SECTION_GUIDANCE)).size,12);
 for(const {explanation,observation} of guides){assert.ok(explanation.length>30);assert.ok(observation.length>10);assert.doesNotMatch(explanation,/원천 관측값·기준일 및 실제 변화만 표시/);}
});
test('descriptive direction relies on validated projected period, not an uncomparable latest value, forecast or missing data',()=>{
 const def=id=>INDICATORS.find(x=>x.id===id);
 const view={latest:{date:'2026-12-24',value:12345},baseline:'2026-11-24',change:{value:2,unit:'%'}};
 assert.match(indicatorInterpretation(def('sp500'),view,'1m').observation,/비교 가능 관측 기준 상승/);
 assert.match(indicatorInterpretation({...def('sp500'),archiveCoverage:{complete:false}},view,'1m').observation,/복원 범위 한정/);
 assert.match(indicatorInterpretation(def('sp500'),{latest:view.latest,change:null},'1m').observation,/변화 미확인/);
 assert.match(indicatorInterpretation(def('sp500'),{latest:null,change:null},'1m').observation,/판단 보류/);
 assert.match(indicatorInterpretation(def('algo_buying'),view,'1m').observation,/전망.*실적 변화로 해석하지 않음/);
 assert.match(indicatorInterpretation(def('sp500_growth_margin'),view,'1m').observation,/전망/);
 assert.match(indicatorInterpretation(def('retail_buying'),{flow:{total:-1,estimated:true}},'1y').observation,/순유출·순처분.*추정/);
 assert.doesNotMatch(indicatorInterpretation(def('btc'),view,'1m').observation,/12345/);
});
test('card updates distinguish latest daily check, historic storage, source publication, and owner document save',()=>{
 const base={id:'btc',category:'indicator',readStatus:'부분 자료',asOf:'2026-12-26',sourcePublishedOn:null,collectionStatus:'수집 성공',lastSuccessAt:'2026-12-27T00:00:00Z',collectedAt:null,dailyReview:{checkedOn:'2026-12-28',label:'공표 전/휴장',receiptKey:'private-document-key'}};
 const s=itemUpdateSummary(base,{dailyStale:true});
 assert.match(s.read,/원천 발표일 미확인/);assert.match(s.collection,/이전 성공 2026-12-27.*보관 수집시각 미확인/);
 assert.match(s.check,/일일 점검 2026-12-28.*이전 일자/);assert.doesNotMatch(JSON.stringify(s),/private-document-key/);
 const rows=projectUpdateLedger(new Map(),{knownAt:'2026-12-28T10:00:00Z',sectionViews:new Map([['watchlist',{status:'ready',updatedAt:'2026-12-28T00:00:00+00:00',items:[{ticker:'PRIVATE'}],count:1}]])});
 const watch=rows.find(r=>r.id==='watchlist');
 assert.equal(watch.savedAt,'2026-12-28T00:00:00.000Z');assert.equal(watch.asOf,null);assert.equal(watch.collectedAt,null);assert.equal(watch.lastSuccessAt,null);
 assert.match(itemUpdateSummary(watch).collection,/본인 원장 저장시각/);assert.doesNotMatch(JSON.stringify(watch),/PRIVATE/);
 const closed=projectUpdateLedger(new Map(),{knownAt:'2026-12-28T10:00:00Z',sectionViews:new Map([['watchlist',{status:'inactive',updatedAt:'2026-12-28T00:00:00Z'}]])}).find(r=>r.id==='watchlist');
 assert.equal(closed.savedAt,null);
 assert.equal(rows.length,60);
 for(const row of rows){const summary=itemUpdateSummary(row);assert.ok(summary.check&&summary.read&&summary.collection);assert.doesNotMatch(JSON.stringify(summary),/해당 없음/);}
});


test('B108 guidance prevents equivalence across changed product categories, partial holdings, forecast years and tracker update labels',()=>{
 const def=id=>INDICATORS.find(x=>x.id===id);
 assert.match(SECTION_GUIDANCE.contracts_table,/서버 DRAM과 일반 DRAM, 기업용 SSD와 NAND 전체/);
 assert.match(SECTION_GUIDANCE.heatmap_soxx,/상위 종목만 표시.*전체 구성/);
 assert.match(SECTION_GUIDANCE.update_status,/전체 갱신 시각.*각 지표/);
 assert.match(indicatorInterpretation(def('fear_greed'),{},'1m').explanation,/제공자 표시가 같더라도 UTC 관측일·발표판/);
 assert.match(indicatorInterpretation(def('nasdaq100_growth_margin'),{},'1m').explanation,/대상 연도와 출처 제목의 연도/);
});
