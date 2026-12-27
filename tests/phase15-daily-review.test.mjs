import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyReviewWorklist,validateDailyRun,dailyReviewView} from '../src/market/phase15-daily-review.mjs';
import {DAILY_REVIEW_LOG} from '../src/market/phase15-daily-review-events.mjs';
import {projectUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {curatedEditions,curatedReport,validCuratedRow} from '../src/market/phase15-curated-report-policy.mjs';
test('daily exact 47 tracker ids: no redundant gold/reuse, 22 web-review, VIX offline',()=>{
 const work=dailyReviewWorklist();assert.equal(work.length,47);assert.equal(new Set(work.map(w=>w.id)).size,47);
 const counts=Object.fromEntries(['reuse','recurring','web-review','offline'].map(m=>[m,work.filter(w=>w.mode===m).length]));
 assert.deepEqual(counts,{reuse:6,recurring:18,'web-review':22,offline:1});assert.equal(work.find(w=>w.mode==='offline').id,'vix');
});
const at='2026-12-28T00:00:00Z';
test('partial actual manual run and stale vs no execution, without inventing observations',()=>{
 const v=dailyReviewView({knownAt:at,log:[DAILY_REVIEW_LOG[0]]});assert.equal(v.total,47);assert.equal(v.checked,30);assert.equal(v.offline,1);assert.equal(v.stale,true);assert.equal(v.items.get('dow').observedOn,'2026-12-24');assert.equal(v.items.get('vix').sourceUrl,null);
 assert.equal(v.items.get('m2').outcome,'not-checked');
 assert.equal(dailyReviewView({knownAt:'2026-12-26T00:00:00Z'}).checkedOn,null);
 assert.equal(dailyReviewView({knownAt:at,log:[]}).items.size,0);
 const rows=projectUpdateLedger(new Map(),{knownAt:at,dailyLog:[DAILY_REVIEW_LOG[0]]});assert.equal(rows.find(x=>x.id==='dow').dailyReview.observedOn,'2026-12-24');assert.equal(rows.find(x=>x.id==='dow').asOf,null);assert.equal(rows.find(x=>x.id==='gold').dailyReview,null);
});
test('reject omitted/duplicate item, unverified new observation, raw value, relabeled date, VIX data, future event',()=>{
 const base=DAILY_REVIEW_LOG[0];
 for(const mutate of [
  r=>r.items.pop(),r=>r.items[0]=r.items[1],r=>r.items.find(x=>x.id==='dow').receiptKey='fake',
  r=>r.items.find(x=>x.id==='dow').value=123,r=>r.items.find(x=>x.id==='dow').observedOn=r.checkedOn,
  r=>r.items.find(x=>x.id==='vix').sourceUrl='https://example.com/',r=>r.checkedOn='2026-12-28',
  r=>r.items.find(x=>x.id==='m2').outcome='new-observation',
  r=>r.items.find(x=>x.id==='dow').sourceUrl='https://example.com/?token=secret'
 ]){const r=structuredClone(base);mutate(r);assert.throws(()=>validateDailyRun(r));}
 assert.throws(()=>dailyReviewView({knownAt:at,log:[base,base]}));
 assert.equal(dailyReviewView({knownAt:'2026-12-27T00:00:00Z'}).checked,0);
});
test('future separately reviewed report retains comparable provider, unit, series and actual observation date',()=>{
 const base=curatedReport('dow'),follow={...base,id:'dow',observation:'2026-12-28',published:'2026-12-29',url:'https://example.com/report',rightsCheckedOn:'2026-12-29',reviewMode:'single-independent-public-fact',reviewBasis:'독립 보도 사실 검토 (테스트 fixture)'};
 assert.equal(curatedEditions('dow',[follow]).length,2);assert.equal(curatedReport('dow','2026-12-28',[follow]).url,follow.url);assert.ok(validCuratedRow('dow',['2026-12-28','123'],[follow]));
 for(const patch of [{unit:'USD'},{series:'other'},{provider:'other'},{observation:base.observation},{published:'2026-12-30'},{rightsCheckedOn:'2026-12-27'},{reviewMode:'bulk-scrape'},{url:'https://example.com/?api_key=x'}])assert.throws(()=>curatedEditions('dow',[{...follow,...patch}]));
 assert.equal(curatedReport('dow','2026-12-29',[follow]),null);
});
test('12/27 followup preserves initial run, records 46 actual online outcomes and excludes VIX',()=>{
 const log=DAILY_REVIEW_LOG.slice(0,2),v=dailyReviewView({knownAt:'2026-12-28T00:00:00Z',log});
 assert.equal(log.length,2);assert.equal(v.checked,46);assert.equal(v.offline,1);assert.equal(v.items.get('m2').outcome,'not-due');assert.equal(v.items.get('fed_assets').outcome,'failed');assert.equal(v.items.get('margin_debt').outcome,'rights-hold');assert.equal(v.items.get('vix').outcome,'offline-only');
 assert.equal(v.items.get('fed_target_range').observedOn,'2026-12-10');assert.equal(v.items.get('cnn_fear_greed').observedOn,null);
});
