import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,privateSql,pendingYahoo,yahooReceipt} from '../scripts/phase15-account-collect.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {readExactDocuments} from '../src/market/phase15-account-read.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {automaticHistory} from '../src/market/phase15-automatic-history.mjs';
import {dailyReviewWorklist,prepareDailyRun} from '../src/market/phase15-daily-review.mjs';
import {yahooDisplay} from '../src/market/phase15-yahoo-vix.mjs';
import {adaptPhase1} from '../src/market/phase15-model.mjs';
import {CHIP_INDEX,collectChips} from '../scripts/phase15-chip-intake.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
const base='2026-12-28',day='2026-12-29',next='2026-12-30';
const at=d=>new Date(d+'T22:30:00Z');
async function sample(dates,close,seen=[]){
 const now=at(dates.at(-1));
 const data={chart:{error:null,result:[{
  meta:{symbol:'^VIX',instrumentType:'INDEX',dataGranularity:'1d',exchangeTimezoneName:'America/New_York',priceHint:2},
  timestamp:dates.map(d=>Date.parse(d+'T14:30Z')/1000),indicators:{quote:[{close}]}}]}};
 const {documents}=await collect({now,feeds:['yvix'],seen,load:async(k,e,_,s)=>{
  assert.equal(s,dates[0]);return {url:dailyUrl(k,e,s),retrievedAt:now.toISOString(),body:Buffer.from(JSON.stringify(data))};
 }});
 return documents;
}
const owner='test';
function db(docs,calls=[],failTail=false){
 const entries=docs.map(d=>({...d,user_id:owner,revision:1,module:'research_reference'}))
  .sort((a,b)=>a.document_key<b.document_key?1:-1);
 return {auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>({
  select(){return this},eq(){return this},order(){return this},like(){return this},
  lt(_,key){this.limitKey=key;return this},
  range(){
   calls.push(this.limitKey);
   if(failTail&&this.limitKey)return {error:{},status:503};
   return {count:null,data:entries.filter(d=>!this.limitKey||d.document_key<this.limitKey).slice(0,1)};
  }
 })};
}
const opts={now:+at(next),only:['p15obs'],expectedOwner:owner};
test('baseline revisions are private, partial corrections cannot claim a Yahoo daily success',async()=>{
 const docs=await sample([base,day],[16,17]);
 const revision=docs.find(d=>d.payload.asOf===base);
 assert.throws(()=>yahooReceipt(revision));
 const {receipts,review}=pendingYahoo(docs,[]);
 assert.deepEqual(review,[base]);assert.deepEqual(receipts.map(r=>r.last),[day]);
 assert.match(privateSql(docs).verify,/yahoo_review_days/);
 assert.match(privateSql(docs).verify,/other.user_id=o.user_id/);
 assert.deepEqual(pendingYahoo(docs,docs),{receipts:[],review:[]});
});
test('a revised cursor stays out of success metadata, account graph and cumulative comparisons',async()=>{
 const prior=await sample([base,day],[15.43,17]);
 const changes=await sample([day,next],[18,19],prior);
 const all=[...prior,...changes],{receipts,review}=pendingYahoo(changes,prior);
 assert.deepEqual(review,[day]);assert.deepEqual(receipts.map(r=>r.last),[next]);
 assert.deepEqual(pendingYahoo(all.reverse(),[]),{receipts,review});
 const calls=[],rows=await readReleases(db(all,calls),()=>true,opts);
 assert.equal(calls.length,4);assert.equal(rows.length,3);
 assert.equal(rows.filter(r=>r.state==='revision').length,2);
 assert.deepEqual(yahooDisplay({id:'vix'},rows,opts.now).rows.map(r=>r.date),[next]);
 const a=automaticHistory(null,rows,{},next,opts.now);
 assert.deepEqual([...a.heldFor(null,'yvix')],[day]);
 const unavailable=[];
 const partial=await readReleases(db(all,[],true),()=>true,{...opts,onUnavailable:k=>unavailable.push(k)});
 assert.deepEqual(partial,[]);assert.deepEqual(unavailable,['p15obs']);
});
test('a later correction cannot turn an earlier confirmed receipt into a new observation',async()=>{
 const [a]=await sample([base,day],[15.43,17]),[b]=await sample([base,day],[15.43,18]);
 const receipt=yahooReceipt(a),second={...yahooReceipt(b),collectedAt:at(next).toISOString()};
 const items=dailyReviewWorklist().map(({id})=>({id,outcome:'not-checked',observedOn:null,sourceUrl:null,receiptKey:null}));
 const v=items.find(x=>x.id==='vix'),options={manifest:[receipt,second]};
 Object.assign(v,{outcome:'new-observation',observedOn:day,sourceUrl:receipt.url,receiptKey:receipt.key});
 assert.equal(prepareDailyRun({items,checkedOn:next,completedAt:at(day).toISOString()},options).items.length,47);
 v.receiptKey=second.key;
 assert.throws(()=>prepareDailyRun({items,checkedOn:'2026-12-31',completedAt:at(next).toISOString()},options));
});
test('exact lookups with unknown totals retry only remaining keys including a final absent key',async()=>{
 const calls=[];
 const c={from:()=>({select(){return this},eq(){return this},in(_,q){calls.push(q);return this},
  limit(){return {count:null,data:calls.at(-1).slice(0,1).filter(k=>k!=='missing').map(document_key=>({user_id:owner,module:'research_reference',document_key}))}}})};
 const rows=await readExactDocuments(c,owner,['a','b','missing'],()=>true);
 assert.deepEqual(rows.map(r=>r.document_key),['a','b']);
 assert.deepEqual(calls,[['a','b','missing'],['b','missing'],['missing']]);
});
test('source evidence cutoffs agree at midnight and multiple unconfirmed futures rows are excluded',()=>{
 const known=Date.parse(day);
 assert.equal(automaticHistory(null,[],{},day,known-1).chunks.length,0);
 assert.equal(automaticHistory(null,[],{},day,known).chunks.length,1);
 const rows=[base,day,next].map((date,i)=>({date,close:80+i}));
 const wti=adaptPhase1({today:at(next),trends:{generatedOn:day,series:new Map([['CL=F',rows]])}}).get('wti');
 assert.equal(wti.lastAsOf,base);assert.equal(wti.pendingSession.date,next);assert.equal(rows.length,3);
});
const table='<table><caption>TrendForce: Global supplier quarter-end inventory</caption>'+
 '<tr><th>Product</th><th>Unit</th><th>Basis</th><th>3Q26</th><th>4Q26</th><th>Q1 2027</th></tr>'+
 '<tr><td>Server DRAM</td><td>PB</td><td>Estimated</td><td>2</td><td>—</td><td>4 to 5</td></tr>'+
 '<tr><td>Enterprise SSD</td><td>million units</td><td>Reported</td><td>3</td><td>7</td><td>6</td></tr></table>';
const today=new Date('2027-04-12T09:15Z');
function intake(html,seen=[]){
 return collectChips({now:today,reuse:['contracts','hbm'],seen,load:async url=>{
  const body=url===CHIP_INDEX?'<a class="title-link" href="/presscenter/news/20270412-20000.html"><strong>DRAM and SSD</strong></a>':
   '<link rel="canonical" href="'+url+'">"datePublished":"2027-04-12T12:30:00+08:00"<article>'+html+'</article>';
  return {url,body:Buffer.from(body),retrievedAt:today.toISOString()};
 }});
}
test('quarter columns through collection, deduplication and restore preserve missing cells and reported vs estimated ranges',async()=>{
 const {documents}=await intake(table);
 assert.equal(documents.length,5);
 assert.equal((await intake(table,documents)).documents.length,0);
 const rows=await readReleases(db(documents),()=>true,{now:+today,only:['p15inventory']});
 const views=quantitySeries(rows);
 const dram=views.find(r=>r.kind==='추정'),ssd=views.find(r=>r.kind==='보고');
 assert.equal(dram.unit,'PB');assert.equal(ssd.unit,'백만 개');
 assert.deepEqual(dram.rows.slice(-3).map(r=>[r.lo,r.hi]),[[2,2],[undefined,undefined],[4,5]]);
 assert.deepEqual(quantitySeries(supplierReports),[]);
});
test('incorrect population, duplicate quarter, forecast, time units and merged cells cannot supply quantities',async()=>{
 for(const [from,to] of [['supplier','customer'],['Q1 2027','Q4 2026'],['<td>','<td rowspan="2">'],['Basis','Price']]){
  assert.equal((await intake(table.replaceAll(from,to))).documents.length,0);
 }
 const bad=await intake(table.replace('PB','weeks').replace('Reported','Target'));
 assert.equal(bad.documents.length,0);
 assert.ok(bad.audit.some(r=>r.status==='scope-review'));
});
import {scheduledSourceGate} from '../scripts/phase15-source-gate.mjs';
import {prepareScheduledRecurring,prepareRecurring} from '../scripts/prepare-phase15-recurring.mjs';
import {ARCHIVE_KEYS} from '../src/market/phase15-private-archive-keys.mjs';
import {OFFICIAL_GAP_KEYS} from '../src/market/phase15-official-gap-keys.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
test('tracker intake permits registered series, retains specific audit and respects explicit constraints',()=>{
 const opts={now:at(day),mode:'tracker'},y=dailyUrl('yvix',day),hy=dailyUrl('hy',day);
 const g=scheduledSourceGate(undefined,opts);
 assert.equal(g.authorize(y),y);assert.equal(g.authorize(hy),hy);
 assert.throws(()=>g.authorize(y.replace('VIX','VXN')));
 assert.throws(()=>g.authorize(hy.replace('BAMLH0A0HYM2','OTHER')));
 assert.equal(g.report().find(r=>r.series)?.series,'BAMLH0A0HYM2');
 assert.ok(!JSON.stringify(g.report()).includes('OTHER'));
 const restrict={schemaVersion:1,runDay:next,rules:[]};
 assert.throws(()=>scheduledSourceGate(restrict,opts).authorize(y));
 assert.throws(()=>scheduledSourceGate(undefined,{now:opts.now}).authorize(y));
 assert.throws(()=>scheduledSourceGate(undefined,{...opts,mode:'typo'}));
});
test('tracker intake requires official evidence and guarded history without asserting a rights review',t=>{
 const now=at(day);t.mock.timers.enable({apis:['Date'],now:+now});
 const id='us2y',variant='primary',hash='a'.repeat(64);
 const keys=[...ARCHIVE_KEYS.filter(x=>x.id===id),...[...OFFICIAL_GAP_KEYS,...RECURRING_RECEIPTS]
  .filter(x=>x.id===id&&x.variant===variant)].map(k=>[k.key,1,k.series,k.variant||null,hash]);
 const sourceUrl='https://home.treasury.gov/resource-center/data-chart-center/interest-rates/pages/xml?data=daily_treasury_yield_curve&field_tdr_date_value_month=202612';
 const input={id,variant,sourceUrl,rows:[[day,'3.50']],sourcePublishedOn:null,releaseId:day,collectedAt:now.toISOString(),
  retrievedOn:next,sourceSha256:hash,sourceHashKind:'original-response-bytes',officialReportConfirmed:true,intakeMode:'tracker',
  history:{protected:true,owner_token:hash,fingerprint:hash,keys,rows:[],item_id:id,variant,window_first:day,window_last:day,row_count:0,rows_fingerprint:hash}};
 assert.deepEqual(prepareScheduledRecurring(input,'tracker'),prepareRecurring(input));
 assert.throws(()=>prepareScheduledRecurring(input));
 for(const patch of [{officialReportConfirmed:false},{sourceReview:{}},{rightsConfirmed:true},{history:{}},{sourceUrl:'https://example.com/'}])
  assert.throws(()=>prepareScheduledRecurring({...input,...patch},'tracker'));
});
