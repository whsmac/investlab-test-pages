import assert from 'node:assert/strict';
import test from 'node:test';
import {collectInventory} from '../scripts/phase15-chip-intake.mjs';
import {privateSql,collect} from '../scripts/phase15-account-collect.mjs';
import {parseInventory,reportUrl,INVENTORY_INDEX} from '../src/market/phase15-account-inventory.mjs';
import {readReleases,observationGroups} from '../src/market/phase15-account-history.mjs';
const published='2026-12-28',now=new Date('2026-12-29T02:00:00Z');
const line='트렌드포스 집계로 D램 공급업체 평균 재고는 11월 기준 5~8주 수준이다.';
const header='<link rel="canonical" href="'+reportUrl(published)+'"><meta property="article:published_time" content="2026-12-28T00:00:00.000Z">';
const page=(s=line)=>header+'<li>'+s+'</li>';
const index='<link rel="canonical" href="'+INVENTORY_INDEX+'"><a href="'+reportUrl(published)+'">';
const loader=(s=line)=>async url=>({url,retrievedAt:now.toISOString(),body:Buffer.from(url===INVENTORY_INDEX?index:page(s))});
test('monthly supplier range retains both ends and no invented observation day',async()=>{
 const {documents:[d]}=await collectInventory({now,load:loader()});
 const p=d.payload;
 assert.deepEqual([p.published,p.month,p.asOf,p.low,p.high,p.kind],[published,'2026-11',null,5,8,'보고']);
 assert.ok(!('value' in p));
 for(const patch of [{high:10},{low:6},{asOf:published},{unit:'USD'},{weekly:[]},{url:'https://example.org/'}])
  assert.throws(()=>privateSql([{...d,payload:{...p,...patch}}]));
 assert.match(privateSql([d]).append,/on conflict do nothing/);
 const seen=[d];await collect({now,load:loader(),seen,feeds:[]});
 assert.equal((await collectInventory({now,load:loader(),seen})).documents.length,0);
 const revised=await collectInventory({now,load:loader(line.replace('5~8','4~6')),seen});
 assert.equal(revised.audit[0].status,'revision-review');assert.equal(revised.documents.length,0);
});
test('OEM, ambiguous time, contradictory ranges and script fragments are not supplier data',()=>{
 for(const s of [line.replace('공급업체','OEM'),line.replace('11월','전월'),line.replace('5~8주','5~8일'),line+'</li><li>'+line.replace('5~8','5~9')])
  assert.equal(parseInventory(page(s),published).fact,undefined);
 assert.equal(parseInventory(header+'<script><li>'+line+'</li></script>',published).fact,undefined);
 assert.throws(()=>parseInventory(page(line.replace('5~8','8~4')),published));
 assert.throws(()=>parseInventory(page().replace('2026-12-28T','2026-12-29T'),published));
});
test('inventory is isolated from transaction series and only validated owner records restore',async()=>{
 const {documents:[d]}=await collectInventory({now,load:loader()});
 let item={...d,user_id:'test',revision:1,module:'research_reference'};
 const c={auth:{getUser:async()=>({data:{user:{id:'test'}}})},from(){return {
  select(){return this},eq(){return this},like(_,p){this.p=p;return this},order(){return this},
  range(){const data=this.p==='p15inventory%'?[item]:[];return {data,count:data.length}}
 }}};
 const records=await readReleases(c,()=>true,{now:+now});
 assert.deepEqual(records,[d.payload]);assert.deepEqual(observationGroups(records),[]);
 item.payload={...d.payload,low:2};
 let bad=0;assert.deepEqual(await readReleases(c,()=>true,{now:+now,onInvalid:()=>bad++}),[]);assert.equal(bad,1);
 assert.equal((await collectInventory({now,load:()=>assert.fail(),reuse:['inventory']})).audit[0].status,'phase1-reuse');
 assert.equal((await collectInventory({now,load:async()=>{throw Error()}})).audit[0].status,'retry');
});
