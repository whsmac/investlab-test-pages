import test from 'node:test';
import assert from 'node:assert/strict';
import {collectCredit,creditHandoff,creditHandoffs} from '../scripts/phase15-credit-median.mjs';
import {prepareRecurring} from '../scripts/prepare-phase15-recurring.mjs';
import {CURATED_REPORT_RECEIPTS} from '../src/market/phase15-curated-report-receipts.mjs';
import {projectOfficialGap} from '../src/market/phase15-official-gap.mjs';
import {collect,privateSql,yahooReceipt} from '../scripts/phase15-account-collect.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {yahooDisplay} from '../src/market/phase15-yahoo-vix.mjs';
const now=new Date('2026-12-30T13:00:00.000Z'),anchor='2026-12-24',d1='2026-12-28',d2='2026-12-29';
function sample(ig,hy){
 const idx={};
 for(const [name,model,bp] of [['CDX.NA.HY','price',hy],['CDX.NA.IG','field',ig]]){
  const exp='2031-12-20',q={n:7,bp,price:110};
  idx[name]={n:9,'5y':{exp,...q,model},levels:{[exp]:{...q,T:4.98}}};
 }
 return {idx};
}
async function collectFixture(patch=()=>{}){
 const rows={_meta:{built:'2026-12-30T09:00:00',conventions:'Spread-Leg 1 price R=40% SOFR DTCC cap'},
  [d2]:sample(62,359),[d1]:sample(58,356.7),[anchor]:sample(56,346)};
 patch(rows);
 return collectCredit({now,load:async url=>({url,retrievedAt:now.toISOString(),
  body:Buffer.from(url.endsWith('html')?'Series through '+d2:JSON.stringify(rows))})});
}
const hash='7'.repeat(64);
function history({id,releaseId:day}){
 const keys=CURATED_REPORT_RECEIPTS.filter(r=>r.id===id).map(r=>[r.key,1,r.series,r.variant,hash]);
 return {protected:true,owner_token:hash,fingerprint:hash,keys,item_id:id,variant:'primary',
  window_first:day,window_last:day,row_count:0,rows_fingerprint:hash,rows:[]};
}
const decode=sql=>JSON.parse(Buffer.from(sql.match(/decode\('([^']+)'/)[1],'base64').toString());
function run(t){t.mock.timers.enable({apis:['Date'],now:+now});}
test('generated tracker plans pass the real private projector without precommitting, preserve source fields',async t=>{
 run(t);
 const {facts}=await collectFixture();
 assert.equal(facts.length,4);
 for(const f of facts){
  const {input,historySQL}=creditHandoff(f);
  assert.doesNotMatch(historySQL,/\b(insert\s+into|update|delete\s+from)\b/i);
  assert.ok(!Object.hasOwn(input,'rightsConfirmed'));
  const plan=prepareRecurring({...input,history:history(input)});
  assert.match(plan.insertSQL,/begin isolation level serializable/);
  assert.match(plan.verifySQL,/exact_matches/);
  const payload=decode(plan.insertSQL);
  assert.deepEqual(decode(plan.verifySQL),payload);
  assert.equal(payload.rightsCheckedOn,null);
  const doc={user_id:'fake',module:'research_reference',document_key:plan.receipt.key,revision:1,payload};
  const options={ownerId:'fake',today:now,manifest:[plan.receipt],curatedFollowups:[f.followup]};
  const view=await projectOfficialGap(f.feed,[doc],options);
  assert.equal(view.rows[0].value,+f.row[1]);assert.equal(view.rows[0].date,f.asOf);
  assert.equal(view.rows[0].kind,f.kind);assert.equal(view.rows[0].printCount,f.prints);
  assert.equal(view.rows[0].expiration,f.maturity);assert.equal(view.lastSuccessAt,null);
  await assert.rejects(projectOfficialGap(f.feed,[doc],{...options,curatedFollowups:[]}));
  await assert.rejects(projectOfficialGap(f.feed,[{...doc,payload:{...payload,prints:42}}],options));
 }
});
test('CDX mismatch holds only the bad family suffix and still emits its valid prefix',async()=>{
 const {facts,audit}=await collectFixture(r=>{r[d2].idx['CDX.NA.HY']['5y'].model='field';});
 assert.deepEqual(facts.map(x=>[x.feed,x.asOf]),[['cdx_ig',d1],['cdx_ig',d2],['cdx_hy',d1]]);
 assert.equal(audit.at(-1).blockedFrom,d2);
 assert.equal(audit.at(-1).count,1);
});
test('unconfirmed, shifted, altered, or foreign credit inputs cannot be staged',async t=>{
 run(t);
 const f=(await collectFixture()).facts[0];
 for(const patch of [{indexClose:100},{model:'price'},{version:1},{asOf:d2},{kind:'추정'},{row:[d1,'NaN']},
  {followup:{...f.followup,original:'https://other.example/'}}])assert.throws(()=>creditHandoff({...f,...patch}));
 const {input}=creditHandoff(f),h=history(input),prep=patch=>prepareRecurring({...input,history:h,...patch});
 for(const patch of [{reportFactConfirmed:false},{rows:[[d1,'41']]},{history:{...h,protected:false}},
  {history:{...h,keys:[]}},{followup:{...input.followup,sourceCheckedOn:d2}},{sourceUrl:'https://other.example/'}])
  assert.throws(()=>prep(patch));
 h.rows.push({document_key:h.keys[0][0],row:f.row});h.row_count=1;
 assert.equal(prep({}).status,'duplicate');
});
test('Yahoo verified receipt must carry identical provenance, no fresh timestamp from an old account observation',async()=>{
 const clock=new Date('2026-12-29T22:30:00Z');
 const load=async(k,e,_,s)=>({url:dailyUrl(k,e,s),retrievedAt:clock.toISOString(),body:Buffer.from(JSON.stringify({
  chart:{error:null,result:[{meta:{symbol:'^VIX',instrumentType:'INDEX',dataGranularity:'1d',exchangeTimezoneName:'America/New_York',priceHint:2},
   timestamp:[d1,d2].map(d=>Date.parse(d+'T14:30Z')/1000),indicators:{quote:[{close:[15.43,17.15]}]}}]}}))});
 const {documents}=await collect({now:clock,feeds:['yvix'],load});
 assert.equal(documents.length,1);
 const {verify}=privateSql(documents);
 assert.match(verify,/d\.payload=i\.payload/);assert.match(verify,/count\(\*\) from input\) as expected/);
 assert.doesNotMatch(verify,/payload-'/);
 const [doc]=decode(verify),receipt=yahooReceipt(doc);
 const owner='fixture',q={select(){return this;},eq(){return this;},like(){return this;},order(){return this;},
  range(){return {count:1,data:[{...doc,user_id:owner,revision:1,module:'research_reference'}]};}};
 const client={auth:{getUser:async()=>({data:{user:{id:owner}}})},from:()=>q};
 const releases=await readReleases(client,()=>true,{expectedOwner:owner,only:['p15obs'],now:+clock});
 const view=yahooDisplay({id:'vix'},releases,+clock);
 const known=t=>automaticHistory(null,releases,{},'2026-12-30',t).chunks.some(c=>c.key==='account-day-yvix');
 assert.equal(known(+clock-1),false);assert.equal(known(+clock),true);
 assert.equal(view.lastAsOf,d2);assert.equal(view.collectedAt,receipt.collectedAt);
 assert.equal(view.rows.at(-1).value,17.15);
 const again=await collect({now:clock,feeds:['yvix'],seen:documents,load:()=>assert.fail()});
 assert.equal(again.documents.length,0);
});
import {automaticHistory} from '../src/market/phase15-automatic-history.mjs';
import {scalarNumber,pointDetail} from '../src/ui/phase15-scalar-chart.mjs';
test('ten-year quote uses briefing precision in points and keeps underlying values and other scales',()=>{
 const item={id:'us10y',kind:'rate',unit:'%'},raw=Object.freeze({date:d1,value:5.0360002517700195});
 assert.equal(scalarNumber(item,raw.value),'5.036');
 assert.match(pointDetail(item,raw,raw).text,/5\.036 %/);
 assert.equal(scalarNumber(item,5.01),'5.010');
 assert.equal(scalarNumber({id:'sp500'},21.236),'21.24');
});
test('credit price model and traded spread report keep distinct chart labels',()=>{
 for(const kind of ['보고','추정']){
  const raw={date:d1,value:50,estimated:true,kind};
  const detail=pointDetail({id:kind==='보고'?'cdx_ig':'cdx_hy',unit:'bp'},raw,raw);
  assert.ok(detail.text.endsWith(kind));
  if(kind==='보고')assert.doesNotMatch(detail.text,/추정/);
 }
});
test('one failed handoff suppresses later plans for its feed only, even in reverse input order',async t=>{
 run(t);
 const {facts}=await collectFixture();
 const broken=facts.find(f=>f.asOf===d1&&f.kind==='추정');
 broken.unit='price';
 const {audit,plans}=creditHandoffs(facts.reverse());
 assert.deepEqual(audit,[{feed:broken.feed,status:'handoff-review',blockedFrom:d1}]);
 assert.deepEqual(plans.map(f=>f.asOf),[d1,d2]);
 assert.ok(plans.every(f=>f.feed!==broken.feed));
});
