import {test} from 'node:test';
import assert from 'node:assert/strict';
import {reportCheck} from '../scripts/phase25-report-check.mjs';
import {trackerReference} from '../src/phase25/tracker-references.mjs';
import {publicReference} from '../scripts/phase25-input-transition.mjs';
import {datedReports} from '../scripts/phase25-replay.mjs';

const day='2026-12-29';
const ref=id=>publicReference(id,trackerReference(id,null,null,day),day);

test('stored reports preserve bounds, EPS vs margin, and forecasts vs actuals',()=>{
 for(const [id,wrong] of [
  ['sox_forward_pe','12배'],['hbm_price','2 USD/Gb'],['sp500_growth_margin','이익 성장률 16.4%'],
  ['nasdaq100_growth_margin','순이익률 40.5%'],['retail_buying','336.4 USD'],
  ['pension_buying','32 USD'],['hy_spread','3.52 bp']
 ]){
  const r=ref(id);
  assert.equal(reportCheck(id,r).display,r.display);
  assert.throws(()=>reportCheck(id,{...r,display:wrong}),/보관 보고서/);
  assert.equal(reportCheck(id,{...r,afterCutoff:true}),undefined);
 }
 assert.equal(reportCheck('sox_forward_pe',ref('sox_forward_pe')).upperExclusive,12);
});

test('a dated report need not establish its observation date',()=>{
 const r=datedReports(day);
 assert.deepEqual(r.hy_spread.map(p=>[p.date,p.published]),[['2026-12-24','2026-12-25']]);
 for(const id of ['retail_buying','hbm_price']){
  const item=ref(id);
  const edition=r[id].find(p=>p.published===item.release.published&&p.url===item.url);
  assert.equal(edition.date,null);
  assert.match(edition.publicationKind,/산정일 미확인/);
 }
});

test('HY spread uses the earlier ALFRED edition only for the prior observation',()=>{
 const r=reportCheck('hy_spread',ref('hy_spread'));
 assert.equal(r.published,undefined);
 const c=r.comparison;
 assert.deepEqual([c.prior,c.from,c.date,c.to,c.delta,c.changeUnit],['2026-12-24',3.53,'2026-12-28',3.52,-1,'bp']);
 assert.match(c.url,/alfred.*2026-12-25/);
 assert.notEqual(c.url,r.path);
});
