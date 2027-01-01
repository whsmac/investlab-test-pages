import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cutoffReference} from '../scripts/phase25-cutoff-reference.mjs';

test('저장 차트에서 전망 기준일에 맞는 이전 표본과 실제 단위를 보존한다',()=>{
 const day='2026-11-16';
 const range=cutoffReference('fed_target_range',day);
 assert.equal(range.display,'3.75~4%');
 assert.notEqual(range.url,range.upperUrl);
 assert.ok(cutoffReference('fear_greed',day).date<day);
 const sox=cutoffReference('sox_forward_pe',day);
 assert.equal(sox.kind,'추정');
 assert.equal(sox.published,'2026-11-13');
 assert.equal(sox.display,'21.89 배');
 assert.match(cutoffReference('algo_buying',day).basis,/CTA/);
 const nand=cutoffReference('nand_price',day);
 assert.match(nand.basis,/512Gb TLC/);
 assert.ok(nand.published<=day&&nand.date<nand.published);
});

test('발표 일정, 기준일 이후 물가 판본과 상충하는 종가에는 수치를 붙이지 않는다',()=>{
 const m2=cutoffReference('m2','2026-12-01');
 assert.equal(m2.releaseOnly.published,'2026-11-24');
 assert.equal(m2.later.published,'2026-12-22');
 assert.equal(m2.display,undefined);
 assert.equal(cutoffReference('m2','2026-11-23').releaseOnly,undefined);
 assert.equal(cutoffReference('cpi_core','2026-11-16').display,undefined);
 const cnn=cutoffReference('cnn_fear_greed','2026-12-29');
 assert.equal(cnn.published,'2026-12-28');
 assert.equal(cnn.alternate.checked,'2026-12-31');
 assert.equal(cnn.display,undefined);
 for(const id of ['nasdaq100_futures','btc_etf'])
  assert.equal(cutoffReference(id,'2026-12-29').display,undefined);
});
