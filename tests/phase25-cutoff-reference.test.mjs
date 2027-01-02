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

test('FINRA 관측월에는 이전 월말만 사후 참고로 남기며 조회일을 발표일로 쓰지 않는다',()=>{
 for(const day of ['2026-11-01','2026-11-16','2026-11-30']){
  const record=cutoffReference('margin_debt',day);
  assert.equal(record.date,'2026-10-31');
  assert.equal(record.display,'1,448,360 USD 백만');
  assert.equal(record.checked,'2026-12-29');
  assert.equal(record.published,null);
  assert.match(record.timing,/게시일 미확인.*사후 참고/);
 }
 const next=cutoffReference('margin_debt','2026-12-01');
 assert.equal(next.date,'2026-11');
 assert.equal(next.published,null);
 assert.equal(next.checked,'2026-12-29');
});

test('앞선 관측과 최근 관측 모두 1.5 수집 시각과 뉴욕 종가를 구분한다',()=>{
 for(const id of ['on_rrp','srf','sofr']){
  const before=cutoffReference(id,'2026-12-28');
  const current=cutoffReference(id,'2026-12-29');
  for(const r of [before,current]){
   assert.equal(r.collection.afterClose,true);
   assert.ok(r.collection.url.includes(r.date));
   assert.equal(r.published,id==="sofr"&&r===before?"2026-12-28":null);
  }
  assert.notEqual(before.collection.collectedAt,current.collection.collectedAt);
 }
 assert.equal(cutoffReference('sofr','2026-12-28').date,'2026-12-24');
 assert.equal(cutoffReference('cdx_ig','2026-12-28').checked,'2026-12-29');
});

test('NQ 당일 단일 마감 보도는 정산가와 분리하고 이월하지 않는다',()=>{
 const nq=day=>cutoffReference('nasdaq100_futures',day);
 const r=nq('2026-11-20');
 assert.equal(r.display,undefined);
 assert.equal(r.separate.date,'2026-11-20');
 assert.equal(r.separate.facts[0][1],'25133.25 pt');
 assert.match(r.separate.citations[0].url,/profitabul.com\/levels\/2026-11-20/);
 assert.match(r.separate.basis,/정산가 미확인/);
 assert.equal(nq('2026-11-23').separate,undefined);
 assert.equal(nq('2026-12-01').separate.citations.length,2);
});

test('1.5 후속 종가 대조는 원래 참고값을 덮어쓰거나 앞선 날짜에 노출하지 않는다',()=>{
 for(const [id,display,last,delta] of [['hy_spread','3.52 %','3.51 %','-1 bp'],['vix','15.55점','15.55점','+0.12점']]){
  assert.equal(cutoffReference(id,'2026-12-28').closeReview,undefined);
  const r=cutoffReference(id,'2026-12-29');
  assert.equal(r.display,display);
  assert.equal(r.closeReview.checked,'2026-12-31');
  assert.equal(r.closeReview.facts[1][1],last);
  assert.equal(r.closeReview.facts[2][1],delta);
  assert.match(r.closeReview.kind,/보고.*모델 제외/);
 }
});
