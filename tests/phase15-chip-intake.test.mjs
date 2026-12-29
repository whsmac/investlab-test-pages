import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {collectChips,parseLta,validLta,HBM_INDEX,CHIP_INDEX,memoryArticles,tableLinks} from '../scripts/phase15-chip-intake.mjs';
import {privateSql,collect} from '../scripts/phase15-account-collect.mjs';
import {readReleases} from '../src/market/phase15-account-history.mjs';
import {reviewMap} from '../tools/phase15-b202-review.mjs';
const now=new Date('2026-12-29T06:00:00.000Z');
const header='<h2 id="hbm3e">HBM3E — all verified prints</h2><table><tr>'+['Configuration','Basis','Stage / period','$/stack','$/Gb','Reported','Label','Source'].map(x=>'<th>'+x+'</th>').join('')+'</tr>';
const row=(v,day='2026-12-27')=>'<tr>'+['36GB · 12-Hi','Contract (LTA)','Current level, Dec 2026','$'+v,'$1',day,'Reported','<a href="https://example.org/a">A</a>'].map(x=>'<td>'+x+'</td>').join('')+'</tr>';
const sheet=x=>header+x+'</table>';
const page='https://www.trendforce.com/presscenter/news/20261217-12345.html';
const pic='https://img.trendforce.com/EDM/2026/12/20261216_12345_4.jpg';
const index='<a class="title-link" href="/presscenter/news/20261217-12345.html"><strong>Server DRAM price trends</strong></a>';
const story='<link rel="canonical" href="'+page+'"><img src="'+pic+'">';
const source=html=>async url=>({url,body:Buffer.from(url===HBM_INDEX?html:url===CHIP_INDEX?index:story),retrievedAt:now.toISOString()});
test('HBM single LTA levels exclude spot, converted ranges, wrong capacity and other generations',()=>{
 const base=row(40),alt=row(98,'2026-12-26');
 const html=sheet(base+row('31–36','2026-12-25')+alt.replace('36GB','24GB')+alt.replace('Contract (LTA)','Spot (reported)'))+sheet(alt).replace('hbm3e','hbm4');
 const p=parseLta(html,'2026-12-29');assert.deepEqual(p.points.map(r=>r.value),[40]);assert.deepEqual(p.review,['2026-12-25']);
 for(const bad of [html.replace('$/stack','$/kg'),html.replace('2026-12-27','2027-01-01'),html.replace('https:','javascript:')])
  assert.throws(()=>parseLta(bad,'2026-12-29'));
 assert.equal(parseLta(sheet(base+row(99)),'2026-12-29').points.length,0);
});
test('idempotent batch, revision hold and archived conversion reuse',async()=>{
 const load=source(sheet(row(40)+row(77,'2026-10-02')));
 const {audit,documents}=await collectChips({now,load});
 assert.equal(documents.length,1);assert.equal(audit[1].editions[0].images[0],pic);
 const [{document_key:key,payload:p}]=documents;
 assert.ok(validLta(key,p));assert.equal(p.priceDate,null);
 assert.equal((await collectChips({now,load,seen:documents})).documents.length,0);
 const rev=await collectChips({now,load:source(sheet(row(41))),seen:documents});
 assert.equal(rev.documents.length,0);assert.equal(rev.audit[0].status,'revision-review');
 assert.match(privateSql(documents).append,/on conflict do nothing/);
 await collect({seen:documents,feeds:[],now,load});
 assert.throws(()=>privateSql([{document_key:key,payload:{...p,value:42}}]));
});
test('an approved report reopens through the existing owner-only release reader',async()=>{
 const {documents}=await collectChips({now,load:source(sheet(row(45)))});
 const client={auth:{getUser:async()=>({data:{user:{id:'tester'}}})},from(){
  let prefix;return {select(){return this},eq(){return this},like(k,p){prefix=p.slice(0,-1);return this},order(){return this},
  range(){return {data:documents.filter(d=>d.document_key.startsWith(prefix)).map(d=>({...d,user_id:'tester',module:'research_reference',revision:1}))}}}
 }};
 const r=await readReleases(client,()=>true,{now:+now});
 assert.equal(r.length,1);assert.equal(r[0].kind,'보고');assert.equal(r[0].priceDate,null);
});
test('a changed source cannot block another feed or substitute article metadata for values',async()=>{
 const a=await collectChips({now,load:source('invalid')});
 assert.equal(a.audit[0].status,'retry');assert.equal(a.audit[1].status,'checked');assert.equal(a.documents.length,0);
 assert.equal((await collectChips({now,reuse:['hbm','contracts'],load:()=>assert.fail()})).documents.length,0);
 assert.throws(()=>memoryArticles(index,'2026-12-16'));
 assert.throws(()=>tableLinks(story.replace(page,'other'),page));
 assert.deepEqual(tableLinks(story.replace('img.trendforce.com','example.org'),page),[]);
});
test('reconcile all 26 mismatches without changing any of 354 prior decisions',()=>{
 const l=JSON.parse(readFileSync('docs/phase15-b201-offline-evidence-20261229.json'));
 const old=JSON.stringify(l);assert.equal(reviewMap(l).length,26);assert.equal(JSON.stringify(l),old);
 l.cells.pop();assert.throws(()=>reviewMap(l));
});
test('owner restore repeats LTA definition and identity checks before admitting a reported price',async()=>{
 const {documents:[d]}=await collectChips({now,load:source(sheet(row(45)))});
 const patches=[{unit:'USD/Gb'},{kind:'관측'},{value:50},{priceDate:d.payload.published},{receipt:'x'},
  {retrievedAt:new Date(+now+1000).toISOString()},{article:'https://other.example.org/'}];
 for(const patch of [...patches,null]){
  const item={...d,user_id:'a',module:'research_reference',revision:1,payload:{...d.payload,...patch}};
  if(!patch)item.document_key=item.document_key.replace('vlsiLta','fake');
  const client={auth:{getUser:async()=>({data:{user:{id:'a'}}})},from(){return {
   select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},
   range(){return {data:this.p==='p15release%'?[item]:[]}}
  }}};
  let bad=0;
  assert.deepEqual(await readReleases(client,()=>true,{now:+now,onInvalid:()=>bad++}),[]);
  assert.equal(bad,1);
 }
});
