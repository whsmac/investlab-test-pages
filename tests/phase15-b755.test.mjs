import test from 'node:test';
import assert from 'node:assert/strict';
import {collectPairs} from '../scripts/phase15-account-collect.mjs';
import {rateUrls,rateBaseKey,RATE_START} from '../src/market/phase15-account-pairs.mjs';
import {closeDay} from '../src/market/phase15-account-daily.mjs';
import {publicHttpFailure} from '../scripts/phase15-source-gate.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
const now=new Date('2026-12-30T21:00:00.000Z'),end=closeDay(now),completedAt='2026-12-30T21:00:03.000Z';
const reuse=['ndx','spx'],at=['2026-12-30T21:00:01.000Z','2026-12-30T21:00:02.000Z'];
function review(audit){
 const d=prepareDailyReviewDraft({audit,completedAt});
 assert.equal(d.draft.items.find(r=>r.id==='fed_target_range').outcome,'not-checked');
 return parseIntakeAuditPreview(d,Date.parse(completedAt)).items.get('fed_target_range');
}
test('paired rate partial and dual failures keep independent coordinates for full and incremental windows',async()=>{
 for(const seen of [[],[rateBaseKey]]){
  const urls=rateUrls(end,seen.length?'2026-12-29':RATE_START);
  for(const failed of [[0],[1],[0,1]]){
   const calls=[],r=await collectPairs({now,seen,reuse,load:async url=>{
    calls.push(url);const i=urls.indexOf(url);if(failed.includes(i))throw publicHttpFailure(i===0?403:429);
    return {url,retrievedAt:at[i],body:Buffer.from('existing response')};
   }});
   assert.deepEqual(calls,urls);assert.equal(r.documents.length,0);
   const rows=review(r.audit).filter(x=>x.sourceUrl);
   assert.equal(rows.length,failed.length);
   for(const [j,i] of failed.entries()){
    const row=rows[j];assert.deepEqual([row.sourceUrl,row.httpStatus,row.retrievedAt,row.peerSourceUrl,row.peerRetrievedAt,row.observation,row.sourceThrough],
     [urls[i],i===0?403:429,null,urls[1-i],failed.includes(1-i)?null:at[1-i],null,null]);
   }
  }
 }
});
test('both retrieved responses that fail pair validation retain timestamps but no observation',async()=>{
 for(const seen of [[],[rateBaseKey]]){
  const urls=rateUrls(end,seen.length?'2026-12-29':RATE_START);
  const r=await collectPairs({now,seen,reuse,load:async url=>({url,retrievedAt:at[urls.indexOf(url)],body:Buffer.from('invalid pair')})});
  assert.equal(r.documents.length,0);
  const row=review(r.audit).find(x=>x.sourceUrl);
  assert.deepEqual([row.sourceUrl,row.retrievedAt,row.peerSourceUrl,row.peerRetrievedAt,row.observation,row.sourceThrough],[urls[0],at[0],urls[1],at[1],null,null]);
 }
});
