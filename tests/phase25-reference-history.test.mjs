import test from 'node:test';
import assert from 'node:assert/strict';
import {referenceHistory} from '../src/phase25/reference-history.mjs';

test('saved display histories split observations and subsequent reports',()=>{
 const day='2026-12-29';
 const cnn=referenceHistory('cnn_fear_greed',day);
 assert.equal(cnn.count,143);
 assert.equal(cnn.after,1);
 assert.equal(cnn.late,0);
 const btc=referenceHistory('btc',day);
 assert.equal(btc.kind,'보고/대안');
 assert.equal(btc.last,day);
 assert.equal(btc.late,1);
 assert.equal(referenceHistory('btc','2020-01-01').last,'');
 assert.equal(referenceHistory('btc','2026-02-30'),null);
 assert.equal(referenceHistory('vix',day),null);
});
test('monthly gaps stay visible only within the observed span',()=>{
 for(const id of ['cpi_headline','cpi_core']){
  const h=referenceHistory(id,'2026-12-29');
  assert.equal(h.count,22);
  assert.match(h.label,/2025-10, 2026-10/);
  assert.doesNotMatch(referenceHistory(id,'2026-09-30').label,/2026-10/);
 }
 assert.doesNotMatch(referenceHistory('pce_core','2026-12-29').label,/누락/);
});

test('CNN representative link precedes cutoff even for same-day and late reports',()=>{
 const h=referenceHistory('cnn_fear_greed','2026-12-29');
 assert.equal(h.sameDay,1);
 assert.equal(h.prior.date,'2026-12-24');
 assert.equal(h.prior.published,'2026-12-28');
 assert.equal(h.prior.value,54);
 assert.equal(h.url,h.prior.url);
 assert.equal(referenceHistory('cnn_fear_greed','2026-06-04').url,undefined);
});

test('daily public references require both actual sessions and keep operation scope',async()=>{
 const {referenceCoverage}=await import('../scripts/phase25-reference-coverage.mjs');
 const end='2026-12-29',start='2026-11-10';
 const previous=new Map([[end,'2026-12-28'],['2026-11-12','2026-11-11']]);
 const at=id=>referenceCoverage(id,previous,[{start,end},{start,end:'2026-11-12'}],end);
 for(const id of ['on_rrp','srf','sofr']){
  const h=at(id);
  assert.equal(h.matchedPairs,1);
  assert.equal(h.gaps.missing,1);
  assert.match(h.alignment,/2026-11-11/);
  assert.deepEqual(h.sessionRows.map(p=>p.date),['2026-12-28',end]);
 }
 assert.match(at('srf').pairBasis,/시험 포함/);
 assert.deepEqual(at('fear_greed').sessionRows.map(p=>p.value),[13,12]);
 assert.equal(at('m2'),null);
});

test('reference charts retain gaps, ranges and report cutoff without changing source values',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 const at=id=>referencePlot(id,'2026-12-29');
 const cpi=at('cpi_headline');
 assert.deepEqual(cpi.labels.filter((_,i)=>cpi.breaks[i]),['2025-11','2026-11']);
 assert.equal(at('cnn_fear_greed').labels.at(-1),'2026-12-24');
 assert.equal(at('btc').labels.at(-1),'2026-12-29');
 assert.deepEqual(Object.values(at('fed_target_range').lines).map(v=>v.at(-1)),[4,4.25]);
 const sofr=at('sofr');
 assert.equal(sofr.breaks[sofr.labels.indexOf('2026-11-12')],true);
 assert.equal(at('vix'),null);
});

test('direct chart pins both H.10 endpoints, ignores fallback and rejects estimates',async()=>{
 const {directPlot}=await import('../src/phase25/reference-history.mjs');
 const input={id:'usdkrw',date:'2026-12-24',previousDate:'2026-12-23',previousValue:1339.2,
  fields:[1333.06],unit:'KRW/USD',estimated:false,publicSourceUrl:'https://www.federalreserve.gov/releases/h10/'};
 const source='Federal Reserve H.10 DEXKOUS';
 const rows=[{date:input.previousDate,value:input.previousValue,source},{date:input.date,value:1333.06,source},
  {date:'2026-12-29',value:1337,source:'Yahoo Finance KRW=X'}];
 const plot=()=>directPlot(input,{id:input.id,unit:input.unit,rows},'2026-12-29');
 assert.deepEqual(plot().labels,['2026-12-23','2026-12-24']);
 rows[0].value++;
 assert.equal(plot(),null);
 rows[0].value--;
 rows[1].estimated=true;
 assert.equal(plot(),null);
});

test('sparse index reports stay within a month and never bridge long gaps',async()=>{
 const {referencePlot}=await import('../src/phase25/reference-history.mjs');
 for(const id of ['dow','nasdaq','sox','nasdaq100_futures']){
  const plot=referencePlot(id,'2026-12-29');
  assert.equal(plot.labels.at(-1),'2026-12-29');
  assert.ok(plot.labels[0]>='2026-11-29');
  assert.ok(plot.breaks.some(Boolean));
 }
});
