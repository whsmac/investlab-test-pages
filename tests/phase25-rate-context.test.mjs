import test from 'node:test';
import assert from 'node:assert/strict';
import {DGS2_ROWS,PUBLIC_RATE_ROWS} from '../src/market/phase15-index-public-history.mjs';
import {publicSnapshot,trackerReference} from '../src/phase25/tracker-references.mjs';
import {rateContext} from '../src/phase25/rate-context.mjs';

const day='2026-12-29',ids=['sofr','us2y','fed_target_range'];
const [sofr,two,policy]=ids.map(id=>publicSnapshot(id,day));

test('match the SOFR observation day across all three drawers, independent of the newest 2y date',()=>{
 assert.equal(two.asOf,day);
 assert.equal(sofr.asOf,'2026-12-28');
 const [rates,target]=rateContext(day,sofr,two,policy);
 assert.match(rates.detail,/2026-12-28 공통 관측일 .*SOFR 4.22% \(-3bp\).*4.85% \(\+60bp\).*SOFR \+63bp.*전망 기준 종가 이후.*모델 입력 제외/);
 assert.match(rates.comparisonUrl,/DGS2$/);
 assert.match(target.url,/DFEDTARL$/);
 assert.match(target.comparisonUrl,/DFEDTARU$/);
 for(const id of ids){
  const details=at=>trackerReference(id,null,null,at).comparisons.filter(c=>c.detail.includes('공통 관측일'));
  assert.deepEqual(details(day),[rates]);
  assert.deepEqual(details(sofr.asOf),[]);
 }
});

test('no fallback to another day, a duplicate, a mismatched unit or a different effective range',()=>{
 const keep=p=>p.date!==sofr.asOf;
 const duplicate=rows=>[...rows,rows.find(p=>!keep(p))];
 for(const args of [
  [{...sofr,unit:'bp'},two,policy],
  [sofr,{...two,kind:'추정'},policy],
  [sofr,{...two,points:two.points.filter(keep)},policy],
  [sofr,two,policy,duplicate(PUBLIC_RATE_ROWS)],
  [sofr,two,policy,PUBLIC_RATE_ROWS.filter(keep)],
  [sofr,two,policy,PUBLIC_RATE_ROWS.map(p=>keep(p)?p:{...p,value:{lower:4,upper:4.5}})],
  [sofr,two,policy,PUBLIC_RATE_ROWS,duplicate(DGS2_ROWS)],
  [sofr,two,policy,PUBLIC_RATE_ROWS,DGS2_ROWS.filter(keep)]
 ])assert.equal(rateContext(day,...args),undefined);
});

test('rate comparison citations stay separate from the original SOFR receipt',async()=>{
 const {alternativeInput}=await import('../src/phase25/alternative-editions.mjs');
 const {nyFedReceipt}=await import('../src/phase25/scalar-reference.mjs');
 const receipt=nyFedReceipt('sofr',sofr.asOf,day);
 const citations=rateContext(day,sofr,two,policy);
 assert.equal(citations[0].url,'https://fred.stlouisfed.org/series/SOFR');
 assert.ok(citations[0].detail.includes(receipt.collectedAt));
 for(const id of ids)for(const sourceUrl of citations.flatMap(c=>[c.url,c.comparisonUrl]))
  assert.ok(alternativeInput({id,rows:[{sourceUrl}]}));
 assert.equal(alternativeInput({id:'sofr',rows:[{sourceUrl:receipt.url}]}),false);
});
