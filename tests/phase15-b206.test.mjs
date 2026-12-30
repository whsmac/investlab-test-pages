import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {collectInventory} from '../scripts/phase15-chip-intake.mjs';
import {privateSql,collect} from '../scripts/phase15-account-collect.mjs';
import {reportUrl,INVENTORY_INDEX} from '../src/market/phase15-account-inventory.mjs';
import {readAccountHistory,readReleases,observationGroups} from '../src/market/phase15-account-history.mjs';
import {readAccountBundle,createRestoreTask} from '../src/market/phase15-account-restore.mjs';
import {quantityReport,quantitySeries} from '../src/market/phase15-inventory-quantity.mjs';
import {supplierReports,liquidityBrief,hySettlement,hyAnnex} from '../src/market/phase15-source-brief.mjs';
import {RECURRING_RECEIPTS} from '../src/market/phase15-recurring-receipts.mjs';
import {REPO_ALTERNATIVE,REPO_SOURCE} from '../src/market/phase15-nyfed-repo-policy.mjs';
import {weeklySummaries} from '../src/market/phase15-account-weekly.mjs';
import {carry,align} from '../tools/phase15-b206-review.mjs';
import {bars} from '../src/ui/phase15-mobile-charts.mjs';
const day='2026-12-28',now=new Date('2026-12-29T01:00:00Z');
// Fabricated parser fixtures only. No industry observations.
const sample='트렌드포스 추정에 따르면 2026년 3분기 말 전 세계 서버 DRAM 공급업체 재고량은 7~9 PB였다.';
const take=(lines,seen=[])=>collectInventory({now,seen,load:async url=>{
 const html='<link rel="canonical" href="'+url+'">'+(url===INVENTORY_INDEX?'<a href="'+reportUrl(day)+'">':'<meta property="article:published_time" content="'+day+'T04:00:00Z">'+lines.map(s=>'<p>'+s+'</p>').join(''));
 return {url,body:Buffer.from(html),retrievedAt:now.toISOString()};
}});
const client=id=>({auth:{getUser:async()=>({data:{user:{id}}})}});
test('inventory quantity intake, replay suppression and account restore without a scalar substitution',async()=>{
 const {documents:[d]}=await take([sample,sample]);
 assert.match(d.document_key,/^p15inventory_qty_dram_2026Q3_e_/);
 assert.match(privateSql([d]).append,/on conflict do nothing/);
 assert.equal((await take([sample],[d])).documents.length,0);
 await collect({now,seen:[d],feeds:[],load:()=>assert.fail()});
 assert.equal(d.payload.asOf,null);
 const item={...d,user_id:'owner',revision:1,module:'research_reference'};
 const c={...client('owner'),from(){return {
  select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},
  range(){const data=this.p==='p15inventory%'?[item]:[];return {data,count:data.length}}
 }}};
 const rows=await readReleases(c,()=>true,{now:+now});
 assert.deepEqual(rows,[d.payload]);assert.deepEqual(observationGroups(rows),[]);
 assert.match(quantityReport(rows[0]).text,/추정 · 7~9 PB/);
 for(const patch of [{high:10},{product:'ssd'},{asOf:day},{unit:'주'},{value:8},{window:'quarter-start'}]){
  item.payload={...d.payload,...patch};
  assert.throws(()=>privateSql([item]));assert.deepEqual(await readReleases(c,()=>true,{now:+now}),[]);
 }
});
test('inventory pending scope, units, chronology and conflicting releases fail closed',async()=>{
 for(const s of ['주','일','달러','%','대'])assert.equal((await take([sample.replace('PB',s)])).documents.length,0);
 for(const s of [sample.replace('전 세계','국내'),sample.replace('3분기','4분기'),sample.replace('7~9','9~7'),sample.replace('공급업체','PC OEM'),'<script>'+sample+'</script>']){
  assert.deepEqual((await take([s])).documents,[]);
 }
 const revision=sample.replace('7~9','6~7');
 const d=await take([sample,revision,sample]);
 assert.deepEqual(d.documents,[]);assert.ok(d.audit.some(r=>r.status==='revision-review'));
 assert.deepEqual((await take([revision],(await take([sample])).documents)).documents,[]);
});
test('separate populations, reported vs estimate and quarterly gaps never interpolated',async()=>{
 const {documents}=await take([sample,sample.replace('3분기','1분기'),sample.replace('PB','Pb').replace('3분기','2분기'),
  sample.replace('추정에 따르면','집계로').replace('서버 DRAM','기업용 SSD')]);
 assert.equal(documents.length,4);
 const facts=documents.map(d=>d.payload);
 const series=quantitySeries(facts);assert.equal(series.length,1);
 const [{rows,unit}]=series;
 assert.deepEqual(rows.map(r=>r.lo),[7,undefined,7,undefined]);
 assert.match(bars(rows,unit),/미확인/);
 assert.equal(quantitySeries([...facts,{...facts[0],high:12}]).length,0);
 assert.equal(supplierReports[1].exclusiveUpper,10);assert.ok(!('high' in supplierReports[1]));
 assert.deepEqual(quantitySeries(supplierReports),[]);
});
test('restoration coalesces page events, clears on hide and respects persistent explicit opt-out',async()=>{
 let n=0,done;
 const task=createRestoreTask(async current=>{n++;await new Promise(r=>done=r);return current()});
 const a=task.run();assert.equal(a,task.run());await Promise.resolve();assert.equal(n,1);
 task.hide();done();assert.equal(await a,false);
 task.manual();assert.equal(task.run(),undefined);task.hide();
 const b=task.run();await Promise.resolve();done();assert.equal(await b,true);
 task.clear();task.hide();assert.equal(task.run(),undefined);task.reset();
 const c=task.run();task.hide();await c;assert.equal(n,2);
});
test('files and releases share the same authenticated account, no partial late commit',async()=>{
 const c=client('owner');
 const history=async (c,ok,owner)=>{assert.equal(owner,'owner');return ['file']};
 const extra=async (c,ok,{expectedOwner,onInvalid})=>{assert.equal(expectedOwner,'owner');onInvalid();return ['row']};
 assert.deepEqual(await readAccountBundle(c,()=>true,{history,extra}),{files:['file'],rows:['row'],ok:true,rejected:1});
 assert.equal((await readAccountBundle(c,()=>true,{history,extra:async()=>{throw Error()}})).ok,false);
 await assert.rejects(readAccountHistory(c,()=>true,'other'),/계정 이력/);
 await assert.rejects(readReleases(c,()=>true,{expectedOwner:'other'}),/계정 이력/);
 await assert.rejects(readAccountBundle(c,()=>true,{history,extra:async()=>{c.auth=client('other').auth;return []}}),/changed-account/);
 await assert.rejects(readAccountBundle(c,()=>false,{history,extra}),/cancelled/);
});
test('liquidity summary uses validated windows and only adjacent weekly averages',()=>{
 const items=new Map(['on_rrp','srf','sofr'].map(id=>{
  const r=RECURRING_RECEIPTS.filter(x=>x.id===id).at(-1);
  return [id,{id,private:true,unit:id==='sofr'?'%':'USD 백만',binding:{route:'private-research-reference-existing'},
   alternativeDefinition:REPO_ALTERNATIVE[id],rows:[{date:r.last,value:3,source:REPO_SOURCE,sourceUrl:r.url}]}];
 }));
 const rows=weeklySummaries([{symbol:'WTREGEN',rows:[['2026-12-16',10],['2026-12-23',7]]}]);
 const result=liquidityBrief(items,rows);
 assert.deepEqual(result.map(r=>r.id),['on_rrp','srf','sofr','tga']);assert.match(result.at(-1).text,/3백만 달러 감소/);
 rows[0].weekly[0].asOf='2026-12-09';items.get('on_rrp').alternativeDefinition='other';items.get('srf').private=false;
 items.get('sofr').rows[0].date='2020-01-01';
 const short=liquidityBrief(items,rows);assert.equal(short.length,1);assert.doesNotMatch(short[0].text,/전주/);
});
test('B206 retains all failed cells including both inventory and glossary criteria, no release promotion',()=>{
 const d=JSON.parse(readFileSync('docs/phase15-b206-review-20261229.json'));
 assert.deepEqual(d.review.map(({cause,remaining,decision,...c})=>{assert.ok(cause&&remaining);assert.equal(decision,'fail');return c}),carry());
 assert.equal(d.review.length,26);assert.equal(d.formalResult,null);assert.equal(d.trackerCompared,false);
 assert.equal(hySettlement.indexClose,null);assert.equal(hySettlement.version,1);assert.match(hyAnnex.name,/V2$/);
 const a=[{date:'a',value:1},{date:'b',value:2}];
 assert.equal(align(a,[{date:'a',value:2}],1).sameAtTwoDecimals,1);
});
test('explicit count units accepted, no guesses for malformed grouped numbers or HTML comments',async()=>{
 const line=sample.replace('7~9 PB였다','1,200개였다').replace('따르면','따르면,');
 assert.equal((await take([line])).documents[0].payload.low,1200);
 for(const s of [line.replace('1,200','12,00'),'<!--<p>'+line+'</p>-->'])assert.deepEqual((await take([s])).documents,[]);
});
test('a rate difference uses bp only for an earlier independently covered source date',()=>{
 const url='https://markets.newyorkfed.org/api/rates/secured/sofr/search.json?startDate=2026-12-21&endDate=2026-12-24&type=rate';
 const rows=[{value:4.1,date:'2026-12-23'},{value:4.03,date:'2026-12-24'}].map(r=>({...r,source:REPO_SOURCE,sourceUrl:url}));
 const items=new Map([['sofr',{private:true,id:'sofr',unit:'%',binding:{route:'private-research-reference-existing'},rows}]]);
 assert.match(liquidityBrief(items,[])[0].text,/2026-12-23 대비 7bp 하락/);
 rows[0].date='2026-12-18';assert.doesNotMatch(liquidityBrief(items,[])[0].text,/대비/);
});
