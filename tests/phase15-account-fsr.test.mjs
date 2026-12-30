import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {collectFsr,privateSql} from '../scripts/phase15-account-collect.mjs';
import {INDEX,reportUrls,parseEdition,reportRows,decodeReport} from '../src/market/phase15-account-fsr.mjs';
import {overviewModel,atObservation} from '../src/market/phase15-overview-model.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {readPage} from '../src/market/phase15-account-read.mjs';
// All numeric examples and future releases here are synthetic. No live account or provider.
const edition='2027-05-14',now=new Date('2027-05-15T01:00:00Z');
const link=d=>'<p><a href="/publications/files/financial-stability-report-'+d.replaceAll('-','')+'.pdf">PDF</a><a href="'+new URL(reportUrls(d)[1]).pathname+'">Data</a></p>';
const index=link(edition)+link('2026-11-13');
const [overviewUrl,tableUrl]=reportUrls(edition);
const overview=link(edition)+'This report reflects market conditions and data as of April 23, 2027.';
const series=Array.from({length:448},(_,i)=>'<tr><th>'+new Date(Date.UTC(1990,i,1)).toISOString().slice(0,10)+'</th><td>10</td></tr>').join('');
const table='<div class="figure-accessible-version" id="xfig1-4"><h5>Figure 1.4. S&amp;P 500 price-to-earnings ratio</h5><span class="tableunit">Ratio</span><table><thead><tr><th>Date</th><th>Forward Price-to-Earnings Ratio</th></tr></thead><tbody>'+series+'</tbody></table><p>expected earnings for 12 months ahead. Values are reported as of month-end, except for the value of the last month of the series, which is reported as of the data close date. The median ratio value is 10.00.</p>Source: LSEG, Institutional Brokers /publications/2027-may-financial-stability-report-asset-valuations.htm#xfig1-4</div><div class="figure-accessible-version" id="xfig1-5">';
const load=async url=>({url,retrievedAt:now.toISOString(),body:Buffer.from(({[INDEX]:index,[overviewUrl]:overview,[tableUrl]:table})[url])});
test('Board edition discovery ignores comments and unchanged historical editions, no re-upload or duplicate',async()=>{
 const first=await collectFsr({now,load});assert.equal(first.documents.length,1);
 const [doc]=first.documents;
 assert.equal(doc.payload.months.length,448);
 assert.equal(doc.payload.published,null);
 assert.match(privateSql([doc]).append,/on conflict do nothing/i);
 const calls=[];
 const next=await collectFsr({now,seen:first.documents,load:async url=>{calls.push(url);return load(url)}});
 assert.deepEqual(calls,[INDEX]);assert.equal(next.documents.length,0);
 assert.equal(next.audit[0].status,'no-new-edition');
 const auditCheck=a=>projectIntakeAudit(a,{completedAt:now.toISOString()}).items.find(x=>x.id==='sp500_forward_pe').checks[0];
 const checked=auditCheck(first.audit),unchanged=auditCheck(next.audit);
 assert.deepEqual([checked.publishedOn,checked.observation,checked.sourceUrl,checked.kind],[edition,'2027-04-23',tableUrl,'추정']);
 assert.deepEqual([unchanged.publishedOn,unchanged.observation,unchanged.sourceUrl,unchanged.candidates],[edition,null,INDEX,0]);
 assert.equal((await collectFsr({now,load,reuse:['fsr']})).audit[0].status,'phase1-reuse');
 const changed=await collectFsr({now,load:async url=>({...await load(url),body:Buffer.from(index.replace('20270514','unknown'))})});
 assert.equal(changed.audit[0].status,'retry');
 assert.equal(changed.audit[0].sourceUrl,INDEX);
 assert.equal(changed.audit[0].retrievedAt,now.toISOString());
 const wrongDefinition=await collectFsr({now,load:async url=>url===tableUrl?{...await load(url),body:Buffer.from(table.replace('Forward Price','Trailing Price'))}:load(url)});
 const failed=auditCheck(wrongDefinition.audit);
 assert.equal(wrongDefinition.documents.length,0);
 assert.deepEqual([failed.status,failed.sourceUrl,failed.retrievedAt,failed.peerSourceUrl,failed.peerRetrievedAt,failed.publishedOn,failed.observation],
  ['retry',tableUrl,now.toISOString(),overviewUrl,now.toISOString(),edition,null]);
 const unavailable=await collectFsr({now,load:async url=>{if(url===tableUrl)throw Error();return load(url)}});
 assert.equal(unavailable.audit[0].status,'retry');
 assert.equal(unavailable.audit[0].sourceUrl,tableUrl);
 assert.equal(unavailable.audit[0].retrievedAt,undefined);assert.equal(unavailable.audit[0].peerSourceUrl,overviewUrl);assert.equal(unavailable.audit[0].peerRetrievedAt,now.toISOString());
 const denied=await collectFsr({now,load:async url=>{if(url===overviewUrl)throw Object.assign(Error('denied'),{httpStatus:403});return load(url)}});
 const d=auditCheck(denied.audit);assert.deepEqual([d.sourceUrl,d.retrievedAt,d.peerSourceUrl,d.peerRetrievedAt,d.httpStatus,d.observation],[overviewUrl,null,tableUrl,now.toISOString(),403,null]);
 const both=await collectFsr({now,load:async url=>{if(url!==INDEX)throw Object.assign(Error('denied'),{httpStatus:url===overviewUrl?403:402});return load(url)}});
 assert.deepEqual(both.audit.map(r=>[r.sourceUrl,r.httpStatus]),[[overviewUrl,403],[tableUrl,402]]);assert.equal(both.documents.length,0);assert.ok(both.audit.every(r=>r.retrievedAt===undefined&&r.peerRetrievedAt===undefined));
});
test('FSR definition, coverage, data close, vintage, and table units are checked independently',()=>{
 for(const text of [table.replace('Forward Price','Trailing Price'),table.replace('month-end','mid-month'),table.replace('>Ratio<','>Percent<'),table.replace('1990-02-01','1990-03-01'),table.replace('2027-may','2027-june'),table.replace('10.00.','12.00.')])
  assert.throws(()=>parseEdition(edition,overview,text));
 assert.throws(()=>parseEdition(edition,overview.replace('April 23','May 24'),table));
 const p=parseEdition(edition,overview,table),copy=structuredClone(p);copy.months.at(-1)[1]=11;
 assert.equal(reportRows([p,copy]),null);
 assert.equal(reportRows([p,p]).rows.at(-1).date,p.close);
});
test('verified account edition restores into monthly chart without changing the daily estimate or other indicators',async()=>{
 const [doc]=(await collectFsr({now,load})).documents;
 const d={...doc,revision:1,module:'research_reference',user_id:'a'};
 const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from(){return {select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},range(){const data=this.p==='p15fsr%'?[d]:[];return {data,count:data.length}}}}};
 const list=await readReleases(client,()=>true,{now:+now});assert.equal(list.length,1);
 const id='sp500_forward_pe',item={...byId.get(id),rows:[{date:'2027-05-14',value:22}]};
 for(const [p,n] of Object.entries({'1m':2,'6m':7,'1y':13,'3y':37})){
  const m=overviewModel(item,p,[],list);
  assert.equal(m.reference,true);assert.equal(m.points.length,n);
  assert.equal(m.points.at(-1).date,'2027-04-23');assert.equal(m.points.at(-2).date,'2027-03-31');
  assert.equal(atObservation(m,'2027-04-01').row,null);
  assert.equal(item.rows[0].value,22);
 }
 for(const p of ['1d','1w'])assert.equal(overviewModel(item,p,[],list).view.latest.value,22);
 assert.equal(overviewModel({...item,id:'sox_forward_pe'},'3y',[],list).reference,false);
 await assert.rejects(decodeReport(d,+now-1));
 d.payload.months[0][1]=15;
 assert.throws(()=>privateSql([d]));
 await assert.rejects(decodeReport(d,+now));
 assert.deepEqual(await readReleases(client,()=>true,{now:+now}),[]);
});
test('FX uses separate paths and suppresses mixed-source baseline and changes even at a selected date',()=>{
 const id='usdkrw',a='Federal Reserve H.10 DEXKOUS',b='Yahoo Finance KRW=X';
 const rows=[a,a,b,b].map((source,i)=>({source,date:'2026-12-2'+(i+1),value:1300+i}));
 const item={...byId.get(id),rows},m=overviewModel(item,'1m');
 assert.equal(m.points.length,4);assert.equal(m.points[2].breakBefore,true);assert.equal(m.view.baseline,null);
 assert.equal(m.view.change,null);assert.equal(atObservation(m,rows[2].date).change,null);
 assert.equal(typeof rows[2].breakBefore,'undefined');
 assert.ok(overviewModel(item,'1d').view.change);
 assert.equal(overviewModel({...item,rows:[rows[0],{...rows[1],source:'unknown'}]},'1m').points.length,0);
});
test('one retry per transient response, no retry after cancellation or access rejection',async()=>{
 for(const code of [0,408,429,503,401,403,404]){
  let calls=0;
  await readPage(async()=>++calls===1?{error:{status:code}}:{data:[]},()=>true);
  assert.equal(calls,[0,408,429,503].includes(code)?2:1);
 }
 let live=true,calls=0;
 await assert.rejects(readPage(async()=>{live=false;calls++;return {error:{},status:503}},()=>live));
 assert.equal(calls,1);
});
