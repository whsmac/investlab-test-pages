import test from 'node:test';
import assert from 'node:assert/strict';
import {reviewHeld} from '../src/phase25/observation-review.mjs';
const entry={id:'x',label:'테스트',classification:'보고',source:'example',usage:'양쪽 보류'};
const groups=[{entries:[entry]},{entries:[entry]}];
function review(rows,extra={},session=groups){
 return reviewHeld(session,{items:new Map([['x',{private:true,rows,...extra}]])});
}
test('monthly publication stays separate from UTC collection and observation',()=>{
 const [r]=review([{date:'2026-10-01'},{date:'2026-11-01',releaseDate:'2026-12-22',
  collectedAt:'2026-12-28T22:31:00Z',retrievedOn:'2026-12-29',value:123456,version:'secret'}],{datePrecision:'month'});
 assert.deepEqual(r.latest,{period:'2026-11',published:'2026-12-22',collectedUtc:'2026-12-28',retrieved:'2026-12-29'});
 assert.deepEqual(r.issues,['조회 전용']);
 assert.doesNotMatch(JSON.stringify(r),/123456|secret/);
});
test('missing timestamp, broken history and no observations remain distinct',()=>{
 const [r]=review([{date:'2026-12-23'},{date:'2026-12-24',collectedAt:'2026-12-28T01:00:00Z',breakBefore:true}]);
 assert.equal(r.latest.published,null);
 assert.deepEqual(r.issues,['이력 단절','발표일 미확인','조회 전용']);
 assert.deepEqual(review([])[0].issues,['관측 없음','조회 전용']);
 assert.deepEqual(review([],{},[groups[0],{entries:[{...entry,usage:'개인 비교 전용'}]}]),[]);
 assert.deepEqual(reviewHeld([],null),[]);
});
