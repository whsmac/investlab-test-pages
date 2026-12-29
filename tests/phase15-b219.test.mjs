import test from 'node:test';
import assert from 'node:assert/strict';
import {createAccountSourceGate,guardedLoader} from '../scripts/phase15-source-gate.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {prepareReviewedRecurring,validateRecurringSourceReview,prepareRecurring} from '../scripts/prepare-phase15-recurring.mjs';
import {collectCredit,creditHandoff} from '../scripts/phase15-credit-median.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
const now=new Date('2026-12-30T13:00:00Z'),runDay='2026-12-30';
const y=dailyUrl('yvix','2026-12-29'),c=dailyUrl('comp','2026-12-29'),s=dailyUrl('sox','2026-12-29');
function rule(url,query,decision='eligible'){
 const {origin,pathname:path}=new URL(url);
 return {origin,path,match:'exact',query,decision,termsUrl:'https://example.org/terms',
  automatedAccess:true,privateRetention:true,definitionVerified:true,definition:'synthetic precise definition',reason:'synthetic terms evidence'};
}
const build=(rules)=>createAccountSourceGate({schemaVersion:1,runDay,rules},{now});
test('scheduled account requests require registered route AND reviewed scope, not public accessibility',()=>{
 const missing=createAccountSourceGate(null,{now});
 assert.throws(()=>build([rule(c,{})]).authorize(c),/unreviewed-source/);
 assert.throws(()=>build([rule(y,{})]).authorize(y),/unreviewed-source/);
 assert.throws(()=>missing.authorize(y),/unreviewed-source/);
 const g=build([rule(y,{interval:'1d',includePrePost:'false'}),rule('https://example.org/data',{})]);
 assert.equal(g.authorize(y),y);
 assert.throws(()=>g.authorize(y.replace('VIX','VXN')),/unregistered-source/);
 assert.throws(()=>g.authorize(y.replace('period1=','period1=1')),/unregistered-source/);
 assert.throws(()=>g.authorize('https://example.org/data'),/unregistered-source/);
});
test('independent approved series proceed while held series are bounded and individually attributable',async()=>{
 const g=build([rule(c,{id:'NASDAQCOM'}),rule(s,{id:'NASDAQSOX'},'definition-hold')]);
 const requests=[];
 const load=guardedLoader(g,async url=>{requests.push(url);return {url,body:Buffer.from('example')};});
 const x=await Promise.allSettled([load(c,100),load(s,100),load(c,100)]);
 assert.deepEqual(x.map(r=>r.status),['fulfilled','rejected','fulfilled']);
 assert.deepEqual(requests,[c]);
 assert.deepEqual(g.report().map(({series,status,count})=>[series,status,count]),[['NASDAQCOM','eligible',2],['NASDAQSOX','definition-hold',1]]);
 assert.ok(g.report().every(r=>!JSON.stringify(r).includes('coed')));
});
test('unregistered FRED identifiers are neither requested nor included in audit',()=>{
 const g=build([rule(c,{})]);const unknown=c.replace('NASDAQCOM','private_secret');
 assert.throws(()=>g.authorize(unknown),/unregistered-source/);
 assert.ok(!JSON.stringify(g.report()).includes('private_secret'));
});
function sample(){
 const idx={};for(const [name,model,bp] of [['CDX.NA.HY','price',346],['CDX.NA.IG','field',56]]){
  const exp='2031-12-20',q={n:7,bp,price:110};
  idx[name]={n:9,'5y':{exp,...q,model},levels:{[exp]:{...q,T:4.98}}};
 }
 return {idx};
}
test('scheduled curated handoff must have separate scope-matched review and may not rewrite past rights records',async t=>{
 t.mock.timers.enable({apis:['Date'],now:+now});
 const rows={_meta:{built:'2026-12-30T09:00:00',conventions:'Spread-Leg 1 price R=40% SOFR DTCC cap'},
  '2026-12-28':sample(),'2026-12-24':sample()};
 const {facts}=await collectCredit({now,load:async url=>({url,retrievedAt:now.toISOString(),
  body:Buffer.from(url.endsWith('html')?'Series through 2026-12-28':JSON.stringify(rows))})});
 assert.ok(facts.length>0);
 const {input}=creditHandoff(facts[0]),hash='7'.repeat(64);
 const {id,variant,releaseId,sourceUrl,retrievedOn}=input;
 const keys=CURATED_REPORT_RECEIPTS.filter(r=>r.id===id).map(r=>[r.key,1,r.series,r.variant,hash]);
 const history={protected:true,owner_token:hash,fingerprint:hash,keys,item_id:id,variant,
  window_first:releaseId,window_last:releaseId,row_count:0,rows_fingerprint:hash,rows:[]};
 const sourceReview={id,variant,sourceUrl,checkedOn:retrievedOn,termsUrl:'https://example.org/terms',
  automatedAccess:true,privateRetention:true,definitionVerified:true,basis:'synthetic exact review',definition:'synthetic reported IG median 5Y, basis points'};
 assert.throws(()=>prepareReviewedRecurring({...input,history}));
 for(const p of [{id:'cdx_wrong'},{sourceUrl:'https://example.org/'},{checkedOn:'2026-12-29'},{privateRetention:false},
  {definitionVerified:false},{automatedAccess:false},{basis:''},{definition:''},{termsUrl:'http://example.org/'}])
  assert.throws(()=>prepareReviewedRecurring({...input,history,sourceReview:{...sourceReview,...p}}));
 assert.equal(validateRecurringSourceReview({...input,sourceReview}),true);
 const result=prepareReviewedRecurring({...input,history,sourceReview});
 assert.equal(result.status,'new-content');
 const payload=JSON.parse(Buffer.from(result.insertSQL.match(/decode\('([^']+)'/)[1],'base64').toString());
 assert.equal(payload.rightsCheckedOn,null);
 assert.equal(payload.sourceCheckedOn,retrievedOn);
 assert.ok(!Object.hasOwn(payload,'sourceReview'));
});
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
test('official recurring prep requires independent same-day source review without changing duplicate identity',t=>{
 t.mock.timers.enable({apis:['Date'],now:+now});
 const id='us2y',variant='primary',hash='a'.repeat(64),day='2026-12-29',
  sourceUrl='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612';
 const keys=[...ARCHIVE_KEYS.filter(x=>x.id===id),...OFFICIAL_GAP_KEYS.filter(x=>x.id===id&&x.variant===variant),
  ...RECURRING_RECEIPTS.filter(x=>x.id===id&&x.variant===variant)].map(k=>[k.key,1,k.series,k.variant||null,hash]);
 const p={id,variant,rows:[[day,'3.50']],sourceUrl,sourcePublishedOn:null,releaseId:day,collectedAt:now.toISOString(),
  retrievedOn:runDay,sourceSha256:hash,sourceHashKind:'original-response-bytes',officialReportConfirmed:true,intakeMode:'tracker',
  history:{protected:true,owner_token:hash,fingerprint:hash,keys,rows:[],item_id:id,variant,window_first:day,window_last:day,row_count:0,rows_fingerprint:hash}};
 const review={id,variant,sourceUrl,checkedOn:runDay,termsUrl:'https://example.org/terms',
  automatedAccess:true,privateRetention:true,definitionVerified:true,basis:'synthetic terms',definition:'synthetic daily 2-year Treasury percent'};
 assert.throws(()=>prepareReviewedRecurring(p));
 assert.throws(()=>validateRecurringSourceReview({...p,sourceReview:{...review,variant:'SA'}}));
 assert.deepEqual(prepareReviewedRecurring({...p,sourceReview:review}),prepareRecurring(p));
});
import {dailyReviewWorklist,prepareDailyRun,dailyReviewView} from '../src/market/phase15-daily-review.mjs';
import {auditScheduledReview} from '../src/market/phase15-scheduled-audit.mjs';
const planned='2026-12-29T22:30:00.000Z',completed='2026-12-29T22:33:00.000Z',head='a'.repeat(40);
function dailyItems(){
 return dailyReviewWorklist().map(({id})=>({
  id,outcome:id==='vix'?'rights-hold':id==='us2y'?'definition-hold':'not-due',
  observedOn:null,sourceUrl:'https://example.org/terms',receiptKey:null
 }));
}
test('all 47 daily outcomes remain reportable when a registered official or public route is held',()=>{
 const draft={checkedOn:runDay,completedAt:completed,items:dailyItems()};
 const r=prepareDailyRun(draft);
 assert.equal(r.items.length,47);
 assert.equal(r.items.find(x=>x.id==='vix').outcome,'rights-hold');
 assert.equal(r.items.find(x=>x.id==='us2y').mode,'recurring');
 assert.equal(r.items.find(x=>x.id==='us2y').outcome,'definition-hold');
 const v=dailyReviewView({knownAt:completed,log:[r]});
 assert.equal(v.checked,47);assert.equal(v.attention,2);assert.equal(v.counts['new-observation'],0);
 for(const mutate of [
  items=>items.find(x=>x.id==='us2y').observedOn='2026-12-29',
  items=>items.find(x=>x.id==='us2y').receiptKey='fake',
  items=>items.find(x=>x.id==='us2y').sourceUrl=null,
  items=>items.find(x=>x.id==='sp500').outcome='rights-hold'
 ]){
  const bad=structuredClone(draft);mutate(bad.items);assert.throws(()=>prepareDailyRun(bad));
 }
});
test('scheduled audit explicitly reports rights and definition holds without claiming storage',()=>{
 const ledger=prepareDailyRun({checkedOn:runDay,completedAt:completed,items:dailyItems()});
 const r=auditScheduledReview({knownAt:completed,expectedScheduledFor:planned,reportedLedgerCompletedAt:completed,
  reportedHead:head,checkedHead:head,run:{scheduled_for:planned,started_at:planned,completed_at:completed,recorded_status:'completed'}},
  {log:[ledger],oneTime:[],recurring:[],curated:[],events:[]});
 assert.equal(r.evidenceStatus,'attention');
 assert.ok(r.auditIssues.includes('rights-conditions-unresolved'));
 assert.ok(r.auditIssues.includes('definitions-unresolved'));
 assert.equal(r.ledger.claimedNewItems,0);assert.equal(r.ledger.total,47);
});
