import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {topics,compareIndices,contractCharts,pcRelease,inventoryReports} from '../src/market/phase15-mobile.mjs';
import {INDICATORS,SECTIONS} from '../src/market/phase15-registry.mjs';
import {bars,trajectory,safe} from '../src/ui/phase15-mobile-charts.mjs';
import {reviewMap} from '../tools/phase15-b202-review.mjs';
import {collectChips,CHIP_INDEX} from '../scripts/phase15-chip-intake.mjs';
import {collect,privateSql} from '../scripts/phase15-account-collect.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';

test('B205 every topic has its original indicator exactly once, 26 discrepancies stay open',()=>{
 const ids=topics.flatMap(t=>t.ids);
 assert.equal(ids.length,47);assert.equal(SECTIONS.length,12);
 assert.deepEqual(ids.sort(),INDICATORS.filter(x=>x.tracker).map(x=>x.id).sort());
 const read=name=>JSON.parse(readFileSync('docs/phase15-'+name+'-20261229.json'));
 const previous=read('b201-offline-evidence'),review=read('b204-review');
 assert.deepEqual(reviewMap(previous),review.review);
 assert.equal(previous.cells.length,354);assert.equal(review.formalResult,null);
});
function model(vals){
 const points=vals.map((value,i)=>({value,date:'2026-01-0'+(i+1)}));
 return {points,view:{baseline:points[0].date,latest:points.at(-1),change:{unit:'%'}}};
}
test('Briefing compares common dates and distinguishes rebound from period return',()=>{
 const a=model([100,80,110]),b=model([100,95,100]);
 const result=compareIndices(a,b);assert.equal(result.lines[0].low,'2026-01-02');
 assert.equal(result.lines[0].rebound,37.5);assert.ok(Math.abs(result.spread-10)<1e-8);
 assert.doesNotMatch(trajectory(result.lines,{low:true}),/NaN|Infinity/);
 b.points.splice(1,1);assert.equal(compareIndices(a,b).lines[0].min,100);
 assert.equal(compareIndices(a,model([100,90])),null);
 a.points[1].breakBefore=true;assert.equal(compareIndices(a,b),null);
 assert.equal(compareIndices(model([0,1]),model([1,1])),null);
 assert.equal(compareIndices(undefined,b),null);
 assert.doesNotMatch(safe('<b>"&'),/[<">]/);
});
test('SSD has no NAND fill or invented quarterly values, and a directional report has no bar height',()=>{
 const facts=[{target:'2026-Q2',id:'ssd_nand',label:'NAND 전체',values:[1,2],kind:'reported-range',sourceDate:'2026-09-12'}];
 const ssd={status:'ready',rows:[{quarter:'2026-Q2',direction:'up',precision:'direction-only'},{quarter:'2026-Q3',precision:'nearly',reportedChangePct:9}]};
 const {nand,enterprise,server}=contractCharts({ssd,facts});
 assert.equal(server.length,0);assert.equal(nand[1].lo,1);
 assert.equal(enterprise[1].lo,undefined);assert.equal(enterprise[1].direction,'상승');
 assert.equal(enterprise[2].near,9);assert.equal(enterprise[3].near,undefined);
 assert.doesNotMatch(bars(enterprise),/NaN|undefined|1~2/);
 assert.doesNotMatch(bars([{lo:-5,hi:0,kind:'전망',quarter:'2027-Q1'}]),/height="-/);
});
test('Inventory weeks preserve coverage windows and exclude monetary inventory',()=>{
 assert.equal(pcRelease.asOf,null);assert.equal(pcRelease.unit,'주');
 assert.match(bars(pcRelease.rows,'주'),/4분기 초/);
 const base={id:'inventory',format:'P15_INVENTORY_1',asOf:null,unit:'주',published:'2026-01-01',month:'2025-12',low:1,high:2};
 const rows=inventoryReports([base,{...base,unit:'USD'},{...base,format:'other'}]);
 assert.equal(rows.length,1);assert.match(rows[0].text,/2025-12 보고/);
});
const now=new Date('2027-01-12T12:00:00Z'),path='/presscenter/news/20270112-20001.html';
const index='<a class="title-link" href="'+path+'"><strong>SSD and DRAM</strong></a>';
const line='Enterprise SSD prices are expected to rise by 3–6% QoQ in 1Q27.';
function run(s=line,seen=[]){
 return collectChips({now,seen,reuse:['hbm'],load:async url=>({url,retrievedAt:now.toISOString(),
  body:Buffer.from(url===CHIP_INDEX?index:'<link rel="canonical" href="'+url+'">"datePublished": "2027-01-12T10:00:00+08:00"<article><p>'+s+'</p></article>')})});
}
test('New text editions only, ambiguity and duplicate keys cannot replace a stored quarter',async()=>{
 const {documents}=await run();assert.equal(documents.length,1);
 const [d]=documents;assert.equal(d.payload.kind,'전망');assert.equal(d.payload.asOf,null);
 assert.match(privateSql(documents).append,/on conflict do nothing/);
 await collect({now,seen:documents,feeds:[],load:()=>assert.fail()});
 assert.equal((await run(line,documents)).documents.length,0);
 const revised=await run(line.replace('3–6','4–7'),documents);
 assert.equal(revised.documents.length,0);assert.equal(revised.audit[1].status,'revision-review');
 for(const change of ['NAND','client SSD','SSD shipments','PC DRAM'])assert.equal((await run(line.replace('Enterprise SSD',change))).documents.length,0);
 for(const s of [line.replace('QoQ','YoY'),line.replace('3–6','3'),line+' '+line.replace('3–6','1–3')])assert.equal((await run(s)).documents.length,0);
 const {documents:[reported]}=await run('Server DRAM contract prices rose by 1–4% quarter-over-quarter in 4Q26.');
 assert.equal(reported.payload.kind,'보고');
 assert.throws(()=>privateSql([{...d,payload:{...d.payload,hi:7}}]));
});
test('Explicit falling contract-price ranges are signed, ordered and kept separate from qualitative guidance',async()=>{
 for(const verb of ['are expected to fall','will decline','are expected to decrease']){
  const {documents:[d]}=await run(`Enterprise SSD contract prices ${verb} by 3–6% QoQ in 1Q27.`);
  assert.deepEqual([d.payload.lo,d.payload.hi,d.payload.kind],[-6,-3,'전망']);
  assert.equal((await run(`Enterprise SSD contract prices ${verb} by 3–6% QoQ in 1Q27.`,[d])).documents.length,0);
 }
 const {documents:[d]}=await run('Server DRAM contract prices declined by 1–4% quarter-over-quarter in 4Q26.');
 assert.deepEqual([d.payload.lo,d.payload.hi,d.payload.kind],[-4,-1,'보고']);
 for(const s of ['Enterprise SSD contract prices will remain stable in 1Q27.','NAND prices are expected to fall by 3–6% QoQ in 1Q27.','Enterprise SSD prices will fall by 6–3% QoQ in 1Q27.','Enterprise SSD prices will fall by 3–6% YoY in 1Q27.'])assert.equal((await run(s)).documents.length,0);
});
test('Restored contract ranges are checked with the same scope, date and identity as collected ranges',async()=>{
 const {documents:[doc]}=await run();
 const restore=p=>readReleases({auth:{getUser:async()=>({data:{user:{id:'owner'}}})},from(){
  return {select(){return this},eq(){return this},like(k,p){this.prefix=p.slice(0,-1);return this},order(){return this},
   range(){const data=doc.document_key.startsWith(this.prefix)?[{...doc,user_id:'owner',module:'research_reference',revision:1,payload:p}]:[];return {data,count:data.length}}}
 }},()=>true,{now:+now});
 assert.deepEqual(await restore(doc.payload),[doc.payload]);
 for(const diff of [{unit:'USD'},{lo:4},{asOf:'2027-01-01'},{kind:'보고'},{published:'2027-01-11'},{product:'NAND'},{retrievedAt:new Date(+now+1).toISOString()}])
  assert.deepEqual(await restore({...doc.payload,...diff}),[]);
});

import {compareDisplay} from '../tools/phase15-b205-review.mjs';
test('B205 two-decimal overlap does not consume an unmatched latest date or hide isolated differences',()=>{
 const x=model([1,2,3,4]),y=model([1.0001,2.01,3.2]);
 const r=compareDisplay(x.points,y.points);
 assert.equal(r.common,3);assert.equal(r.sameAtTwoDecimals,1);
 assert.deepEqual(r.aboveOneHundredth,['2026-01-03']);assert.equal(r.last,'2026-01-03');
 assert.throws(()=>compareDisplay([...x.points,...x.points],y.points));
});


test('market summary keeps the rate context but no duplicate Treasury chart in any period',async()=>{
 const {brief}=await import('../src/ui/phase15-mobile.mjs');
 const {TRACKER_LAYOUT}=await import('../src/market/phase15-tracker-layout.mjs');
 const pair=compareIndices(model([100,115,110]),model([100,110,105]));
 const rate={view:{baseline:'2026-01-01',latest:{date:'2026-01-03',value:5.064},change:{value:12.8,unit:'bp'}}};
 const news=[{date:'2026-01-03',to:'close',title:'기술주 약세',desc:'마감 보도'}];
 for(const p of ['1d','1w','1m','6m','1y','3y']){const html=brief(pair,rate,p,'home',news);
  assert.doesNotMatch(html,/mb-rate|미 국채 10년물<strong>|data-page="id:us10y"/);
  assert.match(html,/동일 비교일 미 국채 10년물 금리/);assert.match(html,/\+12.8 bp/);
  assert.equal((html.match(/<svg /g)||[]).length,1);assert.match(html,/<details class="tracker-details summary-evidence">/);assert.match(html,/기간 최고·최저 종가/);assert.match(html,/110.00/);
 }
 assert.match(brief(pair,rate,'1m','market',news),/data-page="id:us10y"/);
 assert.equal(TRACKER_LAYOUT.find(x=>x.key==='indices').ids.filter(id=>id==='us10y').length,1);
});
