import {test} from 'node:test';
import assert from 'node:assert/strict';
import {cutoffReference,indexBoundary} from '../scripts/phase25-cutoff-reference.mjs';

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

test('월말 지수는 관측일과 판본을 분리하고 당일이나 오래된 종가로 채우지 않는다',()=>{
 for(const id of ['dow','nasdaq','sox']){
  const r=cutoffReference(id,'2026-12-01');
  assert.equal(r.display,undefined);
  assert.equal(r.separate.date,'2026-11-30');
  assert.equal(r.separate.edition,'2026-12-30');
  assert.equal(r.separate.status,'마감 보도 일치');
  assert.equal(r.separate.citations.length,2);
  assert.notEqual(indexBoundary(id,'2026-11-30')?.date,'2026-11-30');
  assert.equal(indexBoundary(id,'2026-10-01'),undefined);
 }
 const mismatch=indexBoundary('dow','2026-12-01',undefined,{unit:'pt',source:'fixture',
  points:[{date:'2026-11-30',value:1,sourceUrl:'https://example.org/'}]});
 assert.equal(mismatch.facts,undefined);
 assert.match(mismatch.status,/불일치/);
});

test('기관·GPU 대안은 모델과 분리하고 출처 충돌은 차이만 보고한다',()=>{
 const day='2026-12-01';
 assert.match(cutoffReference('institutional_buying',day).separate.kind,/기관 순매매와 별도/);
 assert.match(cutoffReference('gpu_price',day).separate.kind,/호가와 별도/);
 for(const [id,expected] of [['cnn_fear_greed','2점'],['nasdaq100_futures','180.25 pt'],['btc_etf','690일']]){
  const r=cutoffReference(id,'2026-12-29');
  assert.equal(r.display,undefined);
  assert.equal(r.separate.citations.length,2);
  assert.equal(r.separate.facts[0][1],expected);
 }
});

test('월간 판본의 관측월과 최초 발표일을 구분하고 이후 판본 값은 보류한다',()=>{
 const day='2026-11-16';
 const ppi=cutoffReference('ppi_core',day);
 assert.equal(ppi.display,undefined);
 assert.equal(ppi.archive.month,'2026-10');
 assert.equal(ppi.archive.edition,'2026-12-15');
 assert.deepEqual(ppi.archive.firstReleases.reports.map(p=>[p.month,p.published,p.value]),[
  ['2026-04','2026-05-13',5.2],['2026-05','2026-06-11',4.9],['2026-06','2026-07-15',4.7]
 ]);
 for(const id of ['cpi_core','cpi_headline','ppi_headline','pce_core','pce_headline','m2']){
  const r=cutoffReference(id,day);
  assert.ok(r.archive.url.startsWith('https://'));
  assert.equal(r.archive.firstReleases,undefined);
  assert.equal(r.display,undefined);
 }
 assert.equal(cutoffReference('m2',day).archive.edition,null);
});
