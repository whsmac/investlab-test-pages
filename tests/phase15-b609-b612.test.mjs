import test from 'node:test';
import assert from 'node:assert/strict';
import {FINRA_REFERENCE,FINRA_URL,finraClosedMonth} from '../src/market/phase15-finra-reference.mjs';
import {reviewFinra} from '../scripts/phase15-finra-review.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {reviewRetrievalInRun} from '../scripts/phase15-shared-response.mjs';
import {reviewMemorySpot} from '../scripts/phase15-memory-spot-review.mjs';
const months='Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ');
const rows=[['2026-12',1500000],...FINRA_REFERENCE.rows];
const html='<h3>FINRA Statistics (shown in $ millions)</h3><table><tr><th>Month/Year</th><th>Debit Balances in Customers&#39; Securities Margin Accounts</th><th>Free Credit Balances in Customers&#39; Cash Accounts</th><th>Free Credit Balances in Customers&#39; Securities Margin Accounts</th></tr>'+rows.map(([m,v])=>'<tr><td>'+months[Number(m.slice(5))-1]+'-'+m.slice(2,4)+'</td><td>'+v+'</td><td>1</td><td>2</td></tr>').join('')+'</table>';
const at='2027-01-01T04:59:59.000Z',next='2027-01-01T05:00:00.000Z';
const run=(now,retrievedAt=now)=>reviewFinra({now:new Date(now),load:async url=>({url,body:Buffer.from(html),retrievedAt})});
test('FINRA monthly boundary uses New York in both collector and restored review',async()=>{
 assert.equal(finraClosedMonth(at),'2026-11');assert.equal(finraClosedMonth(next),'2026-12');
 const early=await run(at);assert.equal(early.pending,null);assert.equal(early.audit.status,'retry');
 const ready=await run(next);assert.equal(ready.audit.status,'candidate-review');assert.deepEqual(ready.pending.additions,[rows[0]]);
 assert.equal(ready.pending.publication,null);
 assert.deepEqual(parseReviewPreview(ready.pending,'finra',Date.parse(next)).additions,[rows[0]]);
 assert.throws(()=>parseReviewPreview({...ready.pending,retrievedAt:at},'finra',Date.parse(next)));
 // DST boundary uses NY local time, not a fixed UTC offset.
 assert.equal(finraClosedMonth('2027-07-01T03:59:59.000Z'),'2027-05');
 assert.equal(finraClosedMonth('2027-07-01T04:00:00.000Z'),'2027-06');
});
test('review retrieval cannot be attributed to a different KST run day',async()=>{
 const current='2027-01-01T14:59:59.000Z',tomorrow='2027-01-01T15:00:00.000Z';
 assert.equal(reviewRetrievalInRun(tomorrow,new Date(current)),false);
 assert.equal(reviewRetrievalInRun('2026-12-31T15:00:00.000Z',new Date(current)),true);
 assert.equal((await run(current,tomorrow)).pending,null);
 const spot=await reviewMemorySpot({now:new Date(current),load:async url=>({url,body:Buffer.from('fixture'),retrievedAt:tomorrow})});
 assert.equal(spot.pending,null);assert.equal(spot.audit[0].status,'retry');assert.equal(spot.audit[0].retrievedAt,undefined);
});
