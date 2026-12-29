import test from 'node:test';
import assert from 'node:assert/strict';
import {collect,privateSql,parseFeed,yahooReceipt} from '../scripts/phase15-account-collect.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {dailyUrl,validRecord} from '../src/market/phase15-account-daily.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {validYahooReceipt} from '../src/market/phase15-yahoo-receipts.mjs';
import {yahooDisplay} from '../src/market/phase15-yahoo-vix.mjs';
import {dailyReviewWorklist,prepareDailyRun} from '../src/market/phase15-daily-review.mjs';
import {projectUpdateLedger} from '../src/market/phase15-update-ledger.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
const now=new Date('2026-12-29T22:30:00Z'),date='2026-12-29',base='2026-12-28';
const raw=byId.get('vix');
const chart=(dates=[base,date],close=[15.430000305175781,17.11])=>({chart:{error:null,result:[{
 meta:{symbol:'^VIX',instrumentType:'INDEX',dataGranularity:'1d',exchangeTimezoneName:'America/Chicago',priceHint:2},
 timestamp:dates.map(d=>Date.parse(d+'T14:30Z')/1000),indicators:{quote:[{close}],adjclose:[{adjclose:[999,999]}]}}]}});
const bytes=x=>Buffer.from(JSON.stringify(x));
async function run({data=chart(),calls=[],...params}={}){
 return collect({now,feeds:['yvix'],load:async(k,end,_,start)=>{
  calls.push([k,start,end]);
  if(k==='vixfred')throw Error('late');
  const body=k==='vix'?Buffer.from('DATE,OPEN,HIGH,LOW,CLOSE\n12/28/2026,15,16,14,15.43\n12/29/2026,16,18,15,17.12\n'):bytes(data);
  return {url:dailyUrl(k,end,start),body,retrievedAt:(params.now||now).toISOString()};
 },...params});
}
const restore=async docs=>{
 const c={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(){return {
  select(){return this},eq(){return this},order(){return this},like(_,p){this.p=p;return this},
  range(){const data=this.p==='p15obs%'?docs.map(d=>({...d,user_id:'owner',module:'research_reference',revision:1})):[];
   return {count:data.length,data};}
 }}};
 return readReleases(c,()=>true,{now:+now+86400000});
};
test('Yahoo close is separate from Cboe and available despite delayed FRED. No intraday, repeat or phase-one download',async()=>{
 const calls=[];
 for(const options of [{reuse:['yvix']},{now:new Date('2026-12-29T21:59:59Z')}]){
  assert.equal((await run({calls,...options})).documents.length,0);
 }
 assert.deepEqual(calls,[]);
 const {documents,audit}=await run({calls,feeds:['yvix','vix']});
 const y=documents.filter(d=>d.payload.feed==='yvix');
 assert.equal(y.length,1);assert.equal(y[0].payload.value,17.11);
 assert.deepEqual(audit.find(r=>r.feed==='yvix').peers[0].different,[date]);
 const projected=parseIntakeAuditPreview(projectIntakeAudit(audit,{completedAt:now.toISOString()}),+now).items.get('vix');
 const peer=projected.find(r=>r.status==='peer-differences'),missing=projected.find(r=>r.status==='peer-no-overlap');
 assert.equal(peer.sourceUrl,dailyUrl('vix',date));assert.equal(peer.retrievedAt,now.toISOString());assert.equal(peer.sourceThrough,date);
 assert.equal(peer.peerSourceUrl,dailyUrl('yvix',date,base));assert.equal(peer.observation,null);
 assert.equal(missing.sourceUrl,null);assert.equal(missing.retrievedAt,null);
 assert.equal(documents.find(d=>d.payload.feed==='vix'&&d.payload.asOf===date).payload.state,'single');
 assert.equal((await run({seen:y,calls})).documents.length,0);
 assert.deepEqual(calls.filter(c=>c[0]==='yvix'),[['yvix',base,date]]);
 assert.match(privateSql(y).append,/on conflict do nothing/);
 const next=await run({seen:y,now:new Date(+now+86400000),calls,data:chart([date,'2026-12-30'],[17.11,18])});
 assert.deepEqual(calls.at(-1),['yvix',date,'2026-12-30']);
 assert.deepEqual(next.documents.map(d=>d.payload.asOf),['2026-12-30']);
});
test('wrong ticker, frequency, field, precision, weekday, time or identity excluded',async()=>{
 for(const patch of [{symbol:'^VXN'},{instrumentType:'FUTURE'},{dataGranularity:'1m'},{exchangeTimezoneName:'Asia/Tokyo'}]){
  const a=chart();Object.assign(a.chart.result[0].meta,patch);
  await assert.rejects(parseFeed('yvix',bytes(a),date));
 }
 for(const x of [chart([base,base]),chart(['2026-12-27',date]),chart(undefined,[15.43,null]),chart(undefined,[15.43,10.123]),chart(undefined,[15.43])])
  await assert.rejects(parseFeed('yvix',bytes(x),date));
 const {documents:[d]}=await run();
 for(const patch of [{url:'https://example.org'},{retrievedAt:'2026-12-29T21:30:00.000Z'},{start:date},{series:'Cboe'}])
  assert.equal(validRecord(d.document_key,{...d.payload,...patch}),false);
 assert.deepEqual(await restore([{...d,payload:{...d.payload,value:9}}]),[]);
});
test('only readback data can advance the quote. Conflicting day excluded and logout restores the dated report',async()=>{
 const {documents:[d]}=await run();
 assert.equal(yahooDisplay(raw,[d.payload],+now).lastAsOf,base);
 const item=yahooDisplay(raw,await restore([d]),+now);
 assert.equal(item.lastAsOf,date);assert.equal(item.private,true);
 assert.equal(overviewModel(item,'1d').view.baseline,base);
 const ledger=x=>projectUpdateLedger(new Map([['vix',x]]),{knownAt:now.toISOString()}).find(r=>r.id==='vix');
 assert.equal(ledger(item).asOf,date);assert.equal(ledger(item).lastSuccessAt,null);
 assert.equal(ledger({...item}).asOf,null);
 const {documents:[other]}=await run({data:chart(undefined,[15.43,17.14])});
 const conflict=yahooDisplay(raw,await restore([d,other]),+now);
 assert.equal(conflict.lastAsOf,base);assert.match(conflict.detail,/정정/);
 assert.equal(yahooDisplay(raw,[],+now).lastAsOf,base);
 const pair={key:'vix-pair',proof:'paired-unverified',rows:[1,2,3,4].map(i=>({date:'2026-12-0'+i,value:10+i}))};
 assert.equal(overviewModel(item,'1m',[pair]).reference,true);
 assert.equal(overviewModel(item,'1d',[pair]).view.latest.value,17.11);
});
test('dated account receipts support 47 logged outcomes without publishing prices or inventing success; current hold retains no observation',async()=>{
 const {documents:[d]}=await run();
 const receipt=yahooReceipt(d);
 assert.ok(validYahooReceipt(receipt));assert.ok(!('value' in receipt));
 const items=dailyReviewWorklist().map(({id})=>({id,outcome:'not-checked',observedOn:null,sourceUrl:null,receiptKey:null}));
 const v=items.find(i=>i.id==='vix');
 const draft={checkedOn:'2026-12-30',completedAt:'2026-12-29T22:31:00Z',items};
 Object.assign(v,{outcome:'new-observation',observedOn:date,sourceUrl:receipt.url,receiptKey:receipt.key});
 assert.equal(prepareDailyRun(draft,{manifest:[receipt]}).items.length,47);
 assert.throws(()=>prepareDailyRun(draft));
 assert.throws(()=>prepareDailyRun(draft,{manifest:[{...receipt,receipt:'bad'}]}));
 Object.assign(v,{outcome:'rights-hold',observedOn:null,receiptKey:null});
 assert.equal(prepareDailyRun(draft).items.find(i=>i.id==='vix').outcome,'rights-hold');
 assert.throws(()=>prepareDailyRun({...draft,items:items.map(i=>i.id==='vix'?{...i,observedOn:date}:i)}));
});
import {groupedChecks,stamp,cdxCheck} from '../tools/phase15-b208-review.mjs';
import {sentimentStatus} from '../scripts/phase15-source-timing.mjs';
import {hyAnnex,supplierReports} from '../src/market/phase15-source-brief.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
test('same maturity cannot identify a CDX version, close or local fixing time',()=>{
 const ny='America/New_York',ldn='Europe/London',valuation='2026-12-24';
 const a={family:'CDX.NA.HY',series:47,version:2,red:hyAnnex.red,maturity:'2031-12-20',tenor:'5Y',valuation,
  source:'fixture',field:'index-close',unit:'price',side:'mid',zone:ny,instant:stamp(valuation,ny),value:100};
 assert.equal(a.instant,'2026-12-24T22:00:00.000Z');
 assert.equal(stamp(valuation,ldn),'2026-12-24T17:00:00.000Z');
 assert.equal(stamp('2027-03-18',ny),'2027-03-18T21:00:00.000Z');
 assert.equal(stamp('2027-03-18',ldn),'2027-03-18T17:00:00.000Z');
 assert.equal(cdxCheck(a,a).equal,true);assert.equal(cdxCheck(a,a).formalResult,null);
 for(const patch of [{version:1},{field:'clearing'},{side:'ask'},{zone:ldn,instant:stamp(valuation,ldn)},
  {unit:'bp'},{instant:'2026-12-24T22:30:00.000Z'},{red:null},{source:null},{family:'CDX.NA.IG'}])
  assert.equal(cdxCheck(a,{...a,...patch}).equal,null);
});
test('grouped tracker requests preserve all cell coordinates, qualitative reports stay out of quantity graphs',()=>{
 const groups=groupedChecks();
 assert.equal(groups.filter(g=>g.requiresFreshTracker).length,19);
 assert.deepEqual(groups.filter(g=>!g.requiresFreshTracker).map(g=>g.itemId),['bank_reserves','tga']);
 assert.equal(groups.reduce((n,g)=>n+Object.keys(g.checks).length,0),26);
 assert.deepEqual(quantitySeries(supplierReports),[]);
});
test('component clocks and duplicate tail observations do not identify a new fear index close',()=>{
 const asOf='2026-12-29T01:00:00Z';
 const data={dates:[base,date],asOf,values:[50,50],indicators:{
  market_volatility_vix:{dates:[base,base],asOf:Date.parse(base+'T21:15:01Z'),values:[17,17]},
  junk_bond_demand:{dates:[base,date],values:[1,1],asOf:Date.parse(asOf)}
 }};
 const r=sentimentStatus(JSON.stringify(data),[{date:base,value:50}],asOf);
 assert.ok(r.components[0].repeated&&r.components[1].ahead&&!r.finalCloseConfirmed);
});
