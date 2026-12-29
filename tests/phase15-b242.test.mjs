import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {CLOSE_CROSSCHECK,closeEvidence,valuationSourceEvidence} from '../src/market/phase15-close-crosscheck.mjs';
import {evidenceLines} from '../src/market/phase15-public-evidence.mjs';
test('B241 links public valuation research without creating a licensed dataset or new NDX feed',()=>{
 for(const id of ['sp500_forward_pe','nasdaq100_forward_pe','sox_forward_pe']){
  const [r]=valuationSourceEvidence(id);assert.match(r.url,/dollarliquidity\.com\/en\/valuation/);
  assert.match(r.detail,/라이선스 별도, 가격 미확인/);
  assert.doesNotMatch(r.detail,/17\.36|19\.21|13\.49/);
 }
 assert.equal(valuationSourceEvidence('nasdaq').length,0);
});
test('B242 source evidence preserves raw GIW and prior differing headline, uses Yahoo daily not headline',()=>{
 assert.deepEqual(CLOSE_CROSSCHECK,JSON.parse(readFileSync('docs/phase15-b242-close-crosscheck-20261229.json')));
 const [comp,sox,ndx]=CLOSE_CROSSCHECK.rows;
 for(const r of [comp,sox]){assert.equal(Number(r.storedRaw.toFixed(2)),r.fredClose);assert.equal(r.overlap,759);assert.equal(r.sheetMatch,true);}
 assert.equal(sox.yahooClose,sox.fredClose);assert.notEqual(sox.priorHeadline,sox.fredClose);
 assert.equal(ndx.yahooClose,ndx.fredClose);assert.notEqual(ndx.yahooHeadline,ndx.yahooClose);
 assert.match(closeEvidence('sox')[0].detail,/9825\.07.*9634\.51/);
 assert.match(evidenceLines('nasdaq')[0].detail,/25017.48.*25090.63/);
 assert.equal(CLOSE_CROSSCHECK.accountWrites,0);
});
