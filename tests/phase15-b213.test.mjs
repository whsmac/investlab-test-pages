import test from 'node:test';
import assert from 'node:assert/strict';
import {collectPairs,privateSql} from '../scripts/phase15-account-collect.mjs';
import {rateBaseKey,rateWindows,rateUrls,RATE_START,decodePair,pairedSeries} from '../src/market/phase15-account-pairs.mjs';
import {overviewModel} from '../src/market/phase15-overview-model.mjs';
import {DAILY} from '../src/market/phase15-account-daily.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
import {supplierReports} from '../src/market/phase15-source-brief.mjs';
import {quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';

const now=new Date('2027-01-01T22:30:00Z'),first='2026-12-29',end='2027-01-01';
async function run(seen,alter=()=>{}){
 const urls=[];
 const result=await collectPairs({now,reuse:['spx','ndx'],seen,load:async url=>{
  urls.push(url);
  const p=new URL(url).searchParams,id=p.get('id'),lines=['observation_date,'+id];
  for(let t=Date.parse(p.get('cosd'));t<=Date.parse(p.get('coed'));t+=86400000){
   const d=new Date(t).toISOString().slice(0,10);
   lines.push(d+','+(alter(d,id)??(id==='DFEDTARL'?4:4.25)));
  }
  return {url,body:Buffer.from(lines.join('\n')),retrievedAt:now.toISOString()};
 }});
 return {...result,urls,stats:result.audit[0]};
}
test('only an exact bounds baseline unlocks the delta path, including across years',async()=>{
 assert.deepEqual(rateWindows(new Set([rateBaseKey.slice(0,-1)+'0']),end),[{start:RATE_START,end}]);
 const {documents,urls,stats}=await run([rateBaseKey]);
 assert.deepEqual(urls,rateUrls(end,first));assert.equal(stats.days,4);assert.equal(documents.length,4);
 assert.match(privateSql(documents).append,/on conflict do nothing/);
 const rows=await Promise.all(documents.map(d=>decodePair({...d,revision:1},+now)));
 assert.deepEqual(pairedSeries(rows),[]);
 assert.deepEqual(rows.at(-1).rows,[[end,4,4.25]]);
 const d=documents.at(-1);
 for(const patch of [{start:end},{url:rateUrls(end)[0]},{upperUrl:d.payload.url},{start:null},{rows:[[end,4,4.5]]}]){
  const tampered={...d,revision:1,payload:{...d.payload,...patch}};
  await assert.rejects(decodePair(tampered,+now));assert.throws(()=>privateSql([tampered]));
 }
 const repeat=await run([rateBaseKey,...documents]);
 assert.equal(repeat.stats.status,'account-base-reuse');assert.deepEqual(repeat.urls,[]);
});
test('two missing dates separated by known days are independent after a parser failure',async()=>{
 const {documents}=await run([rateBaseKey]);
 const seen=[rateBaseKey,documents[1],documents[3]],third='2026-12-31';
 const result=await run(seen,d=>d===first?'bad':undefined);
 assert.deepEqual(result.urls,[...rateUrls(first,first),...rateUrls(third,third)]);
 assert.equal(result.stats.status,'retry');assert.equal(result.documents.length,1);
 assert.equal(result.documents[0].document_key,documents[2].document_key);
 const next=await run([...seen,...result.documents]);assert.deepEqual(next.urls,rateUrls(first,first));
});
test('a lagging upper bound does not publish a partial pair or let later rows cross it',async()=>{
 const partial=await run([rateBaseKey],(d,id)=>d==='2026-12-30'&&id==='DFEDTARU'?'.':undefined);
 assert.equal(partial.stats.status,'stale-retry');assert.equal(partial.documents.length,1);
 const next=await run([rateBaseKey,...partial.documents]);assert.deepEqual(next.urls,rateUrls(end,'2026-12-30'));
 assert.equal(next.documents.length,3);
});
test('a missing paired VIX session interrupts the reference chart until actually matched',()=>{
 const entry=(d,state)=>({...DAILY.vix,feed:'vix',state,asOf:'2026-12-'+d,value:12,url:'https://example.org'});
 const chunk={key:'vix-pair',proof:'paired-unverified',rows:[{date:'2026-12-07',value:10},{date:'2026-12-08',value:11}]};
 const view=rows=>overviewModel({...byId.get('vix'),rows:[]},'1d',[chunk],rows).view;
 const s=entry('09','single'),m=entry('10','matched');
 const gap=view([m,s]);assert.equal(gap.latest.date,m.asOf);assert.equal(gap.change,null);
 assert.equal(gap.points.at(-1).breakBefore,true);
 assert.notEqual(view([m,s,entry('09','matched')]).change,null);
 assert.notEqual(view([m,s,entry('11','matched')]).change,null);
});
test('different samples are explicit and conflicting simultaneous vintages are order independent',()=>{
 const p={feed:'ndx',rows:[['2026-Q3',10,12]],membership:'2026-12-23',retrievedAt:now.toISOString(),coverage:[90,99,90,88,87]};
 const other={...p,coverage:[90,99,90,88,88]};
 assert.match(pairedSeries([p,p])[0].series,/지표별 표본 수 다름.*공시 재집계 실적/);
 for(const list of [[p,other],[other,p]])assert.deepEqual(pairedSeries(list),[]);
 assert.equal(pairedSeries([p,{...other,retrievedAt:'2026-12-25T00:00:00.000Z'}])[0].coverage[4],87);
});
test('supplier, buyer and module inventory commentary cannot manufacture an industry count',()=>{
 const oct=supplierReports.filter(r=>r.date==='2026-10-28');
 assert.equal(oct.length,2);assert.ok(oct.every(r=>r.kind==='보고'&&r.asOf===null));
 assert.deepEqual(quantitySeries(supplierReports),[]);
});
test('competing keys for the same day are flagged even when there is no missing request',async()=>{
 const {documents}=await run([rateBaseKey]);
 const key=documents[0].document_key.slice(0,-24)+'0'.repeat(24);
 const result=await run([rateBaseKey,key,...documents]);
 assert.deepEqual(result.urls,[]);assert.equal(result.stats.status,'revision-review');
 assert.deepEqual(result.stats.conflicts,[first]);
});
test('known Yahoo dates reveal gaps without substituting a Yahoo value in paired VIX',()=>{
 const entry=day=>({...DAILY.vix,feed:'vix',state:'matched',asOf:'2026-12-'+day,value:17,url:'https://example.org'});
 const chunk={key:'vix-pair',proof:'paired-unverified',rows:[{date:'2026-12-08',value:10}]};
 const view=rows=>overviewModel({...byId.get('vix'),rows:[]},'1d',[chunk],rows).view;
 const gap=view([entry('23'),entry('28')]);
 assert.equal(gap.change,null);assert.deepEqual(gap.points.map(p=>p.value),[17,17]);
 assert.notEqual(view([entry('23'),entry('24'),entry('28')]).change,null);
});
import {collect} from '../scripts/phase15-account-collect.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {yahooDisplay} from '../src/market/phase15-yahoo-vix.mjs';
test('account restore carries Yahoo VIX quotes into the primary series, only dates into comparison',async()=>{
 const clock=new Date('2026-12-29T22:30Z');
 const data={chart:{error:null,result:[{
  meta:{symbol:'^VIX',instrumentType:'INDEX',dataGranularity:'1d',exchangeTimezoneName:'America/Chicago',priceHint:2},
  timestamp:['2026-12-28',first].map(d=>Date.parse(d+'T14:30Z')/1000),
  indicators:{quote:[{close:[15.43,17.11]}],adjclose:[{adjclose:[999,999]}]}}]}};
 const {documents}=await collect({now:clock,feeds:['yvix'],load:async(k,e,_,s)=>({
  url:dailyUrl(k,e,s),retrievedAt:clock.toISOString(),body:Buffer.from(JSON.stringify(data))})});
 assert.equal(documents.length,1);
 const db={auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from:()=>({
  select(){return this},eq(){return this},order(){return this},like(){return this},
  range:()=>({count:1,data:[{...documents[0],user_id:'owner',module:'research_reference',revision:1}]})
 })};
 const restored=await readReleases(db,()=>true,{only:['p15obs'],now:+now});
 assert.equal(yahooDisplay({id:'vix'},restored,+now).rows.at(-1).value,17.11);
 const chunk={key:'vix-pair',proof:'paired-unverified',rows:[{date:'2026-12-08',value:10}]};
 const paired=['28','30'].map(d=>({...DAILY.vix,feed:'vix',state:'matched',asOf:'2026-12-'+d,value:18,url:'https://example.org'}));
 const model=rows=>overviewModel({...byId.get('vix'),rows:[]},'1d',[chunk],[...paired,...rows]).view;
 assert.equal(model(restored).change,null);
 assert.deepEqual(model(restored).points.map(p=>p.value),[18,18]);
 assert.notEqual(model([{...documents[0].payload}]).change,null);
});
