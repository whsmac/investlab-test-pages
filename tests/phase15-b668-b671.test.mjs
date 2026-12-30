import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyReviewView,dailyReviewMissingLabel,dailyRunUnattempted,dailyReviewWorklist,prepareDailyRun} from '../src/market/phase15-daily-review.mjs';
import {DAILY_REVIEW_LOG} from '../src/market/phase15-daily-review-events.mjs';
import {prepareDailyRouteCoverage} from '../src/market/phase15-daily-route-coverage.mjs';
import {auditScheduledReview} from '../src/market/phase15-scheduled-audit.mjs';
import {projectUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
const at='2026-12-30T01:00:00.000Z';
test('retained 12/30 07:36 KST record independently identifies three not-checked ids without rewriting historical outcomes',()=>{
 const before=JSON.stringify(DAILY_REVIEW_LOG),d=dailyReviewView({knownAt:at});
 assert.equal(d.completedAt,'2026-12-29T22:36:05.415Z');assert.equal(d.checked,44);assert.equal(d.total,47);
 assert.deepEqual(d.notCheckedIds,['hy_spread','vix','fear_greed']);assert.deepEqual(d.offlineIds,[]);
 assert.match(dailyReviewMissingLabel(d),/하이일드 스프레드, VIX, 가상자산 공포·탐욕/);
 for(const id of d.notCheckedIds){const r=d.items.get(id);assert.equal(r.sourceUrl,null);assert.equal(r.observedOn,null);assert.equal(r.receiptKey,null);}
 assert.equal(JSON.stringify(DAILY_REVIEW_LOG),before);
});
test('older or absent ledger keeps offline vs unattempted apart',()=>{
 const historical=dailyReviewView({knownAt:at,completedAt:DAILY_REVIEW_LOG[0].completedAt});
 assert.deepEqual(historical.offlineIds,['vix']);assert.ok(!historical.notCheckedIds.includes('vix'));
 assert.deepEqual(dailyRunUnattempted([{id:'a',outcome:'failed'},{id:'b',outcome:'not-checked'},{id:'c',outcome:'offline-only'}]),{notCheckedIds:['b'],offlineIds:['c']});
 const absent=dailyReviewView({knownAt:at,log:[]});assert.equal(absent.checkedOn,null);assert.equal(dailyReviewMissingLabel(absent),'');
});
test('existing daily coverage has exact routes for the three; preparation never upgrades actual results',()=>{
 const plan=prepareDailyRouteCoverage({preparedAt:at}),rows=plan.items.filter(r=>['hy_spread','vix','fear_greed'].includes(r.id));
 assert.equal(plan.tracked,47);assert.equal(plan.collectionExecuted,false);assert.equal(plan.stored,false);
 assert.equal(rows.length,3);assert.ok(rows.every(r=>r.todayRecorded.outcome==='not-checked'));
 assert.deepEqual(rows.find(r=>r.id==='hy_spread').accountFeeds,['hy']);
 assert.deepEqual(rows.find(r=>r.id==='vix').accountFeeds,['yvix']);
 assert.equal(rows.find(r=>r.id==='fear_greed').recurringRoute,'crypto-fng');
});
test('watchlist overall status records missing price independently of restored list and period history',()=>{
 const sectionViews=new Map([['watchlist',{status:'ready',count:2,items:[{ticker:'SPCX',latest:null,quoteCheck:'not-found'},{ticker:'ABC',latest:null,quotePending:true}],quotePending:true}]]);
 const row=projectUpdateLedger(new Map(),{knownAt:at,sectionViews}).find(x=>x.id==='watchlist');
 assert.match(row.detail,/기존 종가 확인 0\/2/);assert.match(row.detail,/가격 미확인 2개 \(확인 중\)/);assert.doesNotMatch(row.detail,/공통 시세 별도 보완/);
});

test('synthetic scheduled result names unattempted items without making an incomplete run consistent',()=>{
 const missing=['hy_spread','vix','fear_greed'],completedAt='2026-12-29T22:36:05.415Z';
 const items=dailyReviewWorklist().map(w=>({id:w.id,outcome:missing.includes(w.id)?'not-checked':'not-due',observedOn:null,sourceUrl:missing.includes(w.id)?null:'https://example.invalid/fixture',receiptKey:null}));
 const ledger=prepareDailyRun({checkedOn:'2026-12-30',completedAt,items},{manifest:[]});
 const scheduled='2026-12-29T22:30:00Z',head='a'.repeat(40);
 const a=auditScheduledReview({knownAt:at,expectedScheduledFor:scheduled,run:{scheduled_for:scheduled,started_at:scheduled,recorded_status:'completed',completed_at:'2026-12-29T22:40:00Z'},reportedLedgerCompletedAt:completedAt,reportedHead:head,checkedHead:head},{log:[ledger],oneTime:[],recurring:[],curated:[],events:[]});
 assert.deepEqual(a.ledger.notCheckedIds,missing);assert.equal(a.ledger.checked,44);
 assert.equal(a.evidenceStatus,'attention');assert.ok(a.auditIssues.includes('online-items-not-checked'));
});
