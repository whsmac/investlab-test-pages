import test from 'node:test';
import assert from 'node:assert/strict';
import {collectAnnual} from '../scripts/phase15-account-collect.mjs';
import {earningsIndex} from '../src/market/phase15-annual-preview.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {intakeRunRecord} from '../scripts/phase15-intake-run-history.mjs';
const now=new Date('2026-12-30T02:00:00.000Z');
const indexAt='2026-12-30T02:00:01.000Z',articleAt='2026-12-30T02:00:02.000Z',completedAt='2026-12-30T02:00:03.000Z';
const article='https://insight.factset.com/sp-500-cy-2027-earnings-preview-b752-fixture';
const index='insight.factset.com Earnings <a href="'+article+'">report</a>';
const body='<link rel="canonical" href="'+article+'"> S&P 500 CY 2027 Earnings Preview Written by John Butters | Dec 29, 2026 estimated (year-over-year) earnings growth rate for CY 2027 is 11% estimated (year-over-year) revenue growth rate for CY 2027 is 8% estimated net profit margin for the S&P 500 for CY 2027 is 12%';
function fixture(content=body,indexBody=index){
 const calls=[];
 const load=async url=>{calls.push(url);return {url,retrievedAt:url===earningsIndex?indexAt:articleAt,body:Buffer.from(url===earningsIndex?indexBody:content)};};
 return {calls,load};
}
function projected(audit){
 const d=prepareDailyReviewDraft({audit,completedAt});
 assert.equal(d.draft.items.find(r=>r.id==='sp500_growth_margin').outcome,'not-checked');
 return {d,rows:parseIntakeAuditPreview(d,Date.parse(completedAt)).items.get('sp500_growth_margin').filter(r=>r.feed==='annual')};
}
test('annual forecast preserves index and report coordinates without promoting a candidate',async()=>{
 const {calls,load}=fixture(),r=await collectAnnual({now,load});
 assert.deepEqual(calls,[earningsIndex,article]);assert.equal(r.documents.length,1);
 const {d,rows}=projected(r.audit);
 assert.deepEqual(rows.map(x=>[x.status,x.sourceUrl,x.retrievedAt,x.publishedOn,x.observation,x.kind]),[
  ['index-checked',earningsIndex,indexAt,null,null,'추정'],
  ['candidate',article,articleAt,'2026-12-29',null,'추정']
 ]);
 assert.equal(intakeRunRecord(d.trackerAudit).items.find(r=>r.id==='sp500_growth_margin').sources,2);
 const retry=fixture();
 const reused=await collectAnnual({now,load:retry.load,seen:[r.documents[0].document_key]});
 assert.deepEqual(retry.calls,[earningsIndex]);assert.equal(reused.documents.length,0);
 const existing=projected(reused.audit).rows.find(x=>x.status==='existing');
 assert.equal(existing.sourceUrl,article);assert.equal(existing.retrievedAt,null);
});
test('annual malformed report or empty link index retains the source check separately from an observation',async()=>{
 for(const [content,indexBody,status,url,at] of [
  ['invalid',index,'source-review',article,articleAt],
  [body,'insight.factset.com Earnings','no-new-preview-link',earningsIndex,indexAt],
  [body,'invalid','index-retry',earningsIndex,indexAt]
 ]){
  const f=fixture(content,indexBody),r=await collectAnnual({now,load:f.load});
  assert.equal(r.documents.length,0);
  const row=projected(r.audit).rows.find(x=>x.status===status);
  assert.deepEqual([row.sourceUrl,row.retrievedAt,row.observation,row.publishedOn],[url,at,null,null]);
 }
});
