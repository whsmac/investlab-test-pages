import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyReviewWorklist,validateDailyRun,prepareDailyRun,dailyReviewView,dailyReviewHistory} from '../src/market/phase15-daily-review.mjs';
import {DAILY_REVIEW_LOG} from '../src/market/phase15-daily-review-events.mjs';
import {projectUpdateLedger,filterUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {curatedEditions,curatedReport,validCuratedRow} from '../src/market/phase15-curated-report-policy.mjs';
test('daily exact 47 tracker ids: no redundant gold/reuse, 17 web-review, VIX rights review',()=>{
 const work=dailyReviewWorklist();assert.equal(work.length,47);assert.equal(new Set(work.map(w=>w.id)).size,47);
 const counts=Object.fromEntries(['reuse','recurring','web-review','offline'].map(m=>[m,work.filter(w=>w.mode===m).length]));
 assert.deepEqual(counts,{reuse:6,recurring:24,'web-review':17,offline:0});assert.equal(work.find(w=>w.id==='vix').mode,'web-review');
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
test('V2 actual third edition preserves V1 rights hold and exposes new SOX receipt on selection only',()=>{
 const history=dailyReviewHistory({knownAt:at,log:DAILY_REVIEW_LOG.slice(0,3)});
 assert.equal(history.length,3);assert.equal(history[0].counts['new-observation'],19);assert.equal(history[0].counts['rights-hold'],8);
 assert.equal(history[0].items.get('sox').observedOn,'2026-12-24');assert.equal(history[0].items.get('sox').mode,'web-review');
 assert.equal(history[1].items.get('sox').outcome,'rights-hold');assert.equal(history[1].items.get('sox').observedOn,null);
 const old=dailyReviewView({knownAt:at,log:DAILY_REVIEW_LOG.slice(0,3),completedAt:history[1].completedAt});
 assert.equal(old.items.get('sox').outcome,'rights-hold');assert.equal(old.attention,21);
 assert.equal(dailyReviewView({knownAt:'2026-12-26T00:00:00Z',completedAt:history[0].completedAt}).items.size,0);
 assert.equal(dailyReviewView({knownAt:at,log:DAILY_REVIEW_LOG.slice(0,3)}).attention,20);
 const rows=projectUpdateLedger(new Map(),{knownAt:at,dailyLog:DAILY_REVIEW_LOG.slice(0,3)});
 assert.equal(filterUpdateLedger(rows,{filter:'daily-attention'}).matched.length,20);
 assert.ok(!filterUpdateLedger(rows,{filter:'daily-attention'}).matched.some(r=>['sox','gold','vix'].includes(r.id)));
});
test('historical route snapshot survives future route promotion; invalid current snapshot rejected',()=>{
 const original=DAILY_REVIEW_LOG[1],draft=structuredClone(original);
 // Simulate next day with a previously held route now approved. No actual source or real values used.
 draft.checkedOn='2026-12-28';draft.completedAt='2026-12-28T00:01:00Z';
 for(const e of draft.items)if(e.outcome==='new-observation'){e.outcome='unchanged';e.receiptKey=null;}
 const modes=dailyReviewWorklist().map(w=>w.id==='sox'?{...w,mode:'recurring',route:'future-reviewed-sox'}:w);
 assert.throws(()=>prepareDailyRun(draft,{worklist:modes})); // previous rights hold cannot be claimed under current newly approved route
 Object.assign(draft.items.find(e=>e.id==='sox'),{outcome:'unchanged',observedOn:'2026-12-24',sourceUrl:'https://example.com/fixture'});
 Object.assign(draft.items.find(e=>e.id==='margin_debt'),{outcome:'not-due',observedOn:null,sourceUrl:'https://www.federalreserve.gov/releases/z1/'});
 for(const id of ['retail_buying','pension_buying','institutional_buying'])Object.assign(draft.items.find(e=>e.id===id),{outcome:'not-due',observedOn:null,sourceUrl:'https://www.federalreserve.gov/releases/z1/default.htm'});
 for(const id of ['dram_price','nand_price'])Object.assign(draft.items.find(e=>e.id===id),{outcome:'not-due',observedOn:null,sourceUrl:'https://ecos.bok.or.kr/'});
 Object.assign(draft.items.find(e=>e.id==='vix'),{outcome:'rights-hold',sourceUrl:'https://www.cboe.com/terms/'});
 const v2=prepareDailyRun(draft,{worklist:modes});
 assert.equal(v2.schemaVersion,2);assert.equal(v2.items.find(e=>e.id==='sox').route,'future-reviewed-sox');
 assert.throws(()=>prepareDailyRun(v2)); // writer cannot supply a made-up route
 const history=dailyReviewHistory({knownAt:'2026-12-28T01:00:00Z',log:[original,v2]});
 assert.equal(history[0].items.get('sox').mode,'recurring');assert.equal(history[1].items.get('sox').mode,'web-review');
 assert.equal(history[1].items.get('sox').outcome,'rights-hold');
 assert.throws(()=>validateDailyRun(draft)); // unsnapshotted future record cannot enter historical log
});
test('invalid daily log fails closed without losing independent market row projection',()=>{
 const bad=structuredClone(DAILY_REVIEW_LOG[0]);bad.items[0].sourceUrl='https://example.com/?signature=private';
 assert.throws(()=>dailyReviewHistory({knownAt:at,log:[bad]}));
 const rows=projectUpdateLedger(new Map(),{knownAt:at,dailyLog:[bad]});
 assert.equal(rows.length,60);assert.equal(rows.find(r=>r.id==='dow').dailyReview,null);
 assert.throws(()=>validateDailyRun({...DAILY_REVIEW_LOG[0],completedAt:'2026-12-27T24:00:00Z'}));
});

test('fourth actual same-day record retains past holds and records two exact receipt confirmations',()=>{
 const h=dailyReviewHistory({knownAt:at,log:DAILY_REVIEW_LOG.slice(0,4)});
 assert.equal(h.length,4);assert.equal(h[0].counts['new-observation'],21);assert.equal(h[0].attention,18);assert.equal(h[0].checked,46);
 for(const id of ['cnn_fear_greed','sp500_forward_pe']){const r=CURATED_REPORT_RECEIPTS.find(x=>x.id===id);const e=h[0].items.get(id);assert.equal(e.receiptKey,r.key);assert.equal(e.observedOn,r.last);assert.match(h[1].items.get(id).outcome,/hold/);}
 assert.ok(validCuratedRow('cnn_fear_greed',['2026-12-24','0']));assert.ok(validCuratedRow('cnn_fear_greed',['2026-12-24','100']));
 for(const val of ['101','50.5','-1'])assert.equal(validCuratedRow('cnn_fear_greed',['2026-12-24',val]),false);
 const base=curatedReport('sp500_forward_pe'),next={...base,id:'sp500_forward_pe',observation:'2026-12-28',rightsCheckedOn:'2026-12-28',url:'https://example.invalid/fixture',alternativeDefinition:base.alternativeDefinition.replace('12/23 S&P500','12/28 S&P500')};
 assert.equal(curatedEditions('sp500_forward_pe',[next]).length,2);
 for(const patch of [{alternativeDefinition:'다른 기준'},{alternativeDefinition:base.alternativeDefinition},{estimateReleaseOn:'2026-12-17'},{estimateReleaseOn:'2026-12-29'},{alternativeBasis:'new-basis'}])assert.throws(()=>curatedEditions('sp500_forward_pe',[{...next,...patch}]));
});

test('calendar evidence appends eighth same-day correction, retains preceding 404 failures and all other evidence',()=>{
 const prior=DAILY_REVIEW_LOG[6],corrected=DAILY_REVIEW_LOG[7];
 assert.ok(corrected);validateDailyRun(corrected);
 const four=new Set(['fed_assets','fed_treasuries','bank_reserves','tga']);
 for(const old of prior.items){const next=corrected.items.find(e=>e.id===old.id);if(four.has(old.id)){assert.equal(old.outcome,'failed');assert.equal(next.outcome,'not-due');assert.equal(next.sourceUrl,'https://www.federalreserve.gov/newsevents/2026-december.htm');assert.equal(next.observedOn,null);assert.equal(next.receiptKey,null);}else assert.deepEqual(next,old);}
 const h=dailyReviewHistory({knownAt:corrected.completedAt,log:DAILY_REVIEW_LOG.slice(0,8)});
 assert.equal(h[0].counts.failed,0);assert.equal(h[0].counts['not-due'],5);assert.equal(h[0].attention,9);
 assert.equal(h[1].counts.failed,4);assert.equal(h[1].attention,13);
 assert.equal(h[0].counts['new-observation'],h[1].counts['new-observation']);
});

test('12/28 VIX scope change: current rights review, no unverified values; all 9 historical offline records persist',()=>{
 const log=DAILY_REVIEW_LOG.filter(r=>r.checkedOn==='2026-12-27');
 assert.equal(log.length,9);for(const r of log){validateDailyRun(r);assert.equal(r.items.find(x=>x.id==='vix').outcome,'offline-only');}
 const source='https://www.cboe.com/terms/';
 const items=dailyReviewWorklist().map(w=>({id:w.id,outcome:w.id==='vix'?'rights-hold':'not-checked',observedOn:null,sourceUrl:w.id==='vix'?source:null,receiptKey:null}));
 const draft={checkedOn:'2026-12-28',completedAt:'2026-12-28T00:30:00Z',items};
 const r=prepareDailyRun(draft);const e=r.items.find(x=>x.id==='vix');
 assert.equal(e.mode,'web-review');assert.equal(e.route,null);assert.equal(e.observedOn,null);
 const view=dailyReviewView({knownAt:r.completedAt,log:[...log,r]});
 assert.equal(view.offline,0);assert.equal(view.checked,1);assert.equal(view.counts['rights-hold'],1);
 for(const patch of [{outcome:'offline-only',sourceUrl:null},{outcome:'unchanged',observedOn:'2026-12-24'},{outcome:'new-observation',observedOn:'2026-12-24',receiptKey:'fake'},{outcome:'not-due'},{outcome:'rights-hold',observedOn:'2026-12-24'}]){
  const bad=structuredClone(draft);Object.assign(bad.items.find(x=>x.id==='vix'),patch);assert.throws(()=>prepareDailyRun(bad));
 }
 const {collectionStatus,asOf,detail}=projectUpdateLedger(new Map(),{knownAt:r.completedAt,dailyLog:[...log,r]}).find(x=>x.id==='vix');
 assert.equal(collectionStatus,'이용조건 보류');assert.equal(asOf,null);assert.match(detail,/온라인 개인 연구 승인/);
});
