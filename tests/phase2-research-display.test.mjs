import test from 'node:test';import assert from 'node:assert/strict';import {researchIndexLabel,researchModelLabel,researchObservationPeriod} from '../src/ui/phase2-research-display.mjs';
test('approved display labels preserve IDs and exact observation count, unknown models not mislabeled',()=>{assert.equal(researchIndexLabel('NDX'),'나스닥100 (NDX)');assert.equal(researchIndexLabel('SPX'),'S&P500 (SPX)');assert.equal(researchIndexLabel('TSLA'),'TSLA');assert.equal(researchModelLabel('A'),'기술적 분석 (A)');assert.equal(researchModelLabel('E'),'파생상품 수급 결합 (E)');assert.equal(researchModelLabel('F'),'종합 확장 분석 (F)');assert.equal(researchModelLabel('v5'),'v5 (명칭 확인 필요)');assert.equal(researchObservationPeriod(5),'1주 (5 관측일)');assert.equal(researchObservationPeriod(240),'1년 (240 관측일)');assert.equal(researchObservationPeriod(63),'63 관측일');assert.equal(researchObservationPeriod(126),'126 관측일');assert.equal(researchObservationPeriod(252),'252 관측일');});
import {researchTradingPeriod,referenceCaption} from '../src/ui/phase2-research-display.mjs';
test('exact trading windows preserve their counts and do not round nonstandard lengths',()=>{
 assert.deepEqual([5,10,20,60,120,240,252].map(researchTradingPeriod),['1주 (5거래일)','2주 (10거래일)','1개월 (20거래일)','3개월 (60거래일)','6개월 (120거래일)','1년 (240거래일)','252거래일']);
});
test('reference captions distinguish old observation windows and separate technical research',()=>{
 const ref={ticker:'NDX',asOf:'2026-12-01',model:'A',horizon:63};
 assert.equal(referenceCaption(ref),'나스닥100 (NDX) / 2026-12-01 / 3개월 연구 (기존 63관측일) / 기술적 분석 (A)');
 assert.equal(referenceCaption({...ref,ticker:'SPX',model:'TECHNICAL',horizon:20}),'S&P500 (SPX) / 2026-12-01 / 1개월 (20 관측일) / 별도 기술적 패턴 연구 (TECHNICAL)');
});
