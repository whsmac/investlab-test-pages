import test from 'node:test';
import assert from 'node:assert/strict';
import {collectGpu,privateSql,collect,collectWeekly} from '../scripts/phase15-account-collect.mjs';
import {gpuUrl,decodeGpu,gpuMonths,dueMonths} from '../src/market/phase15-account-gpu.mjs';
import {overviewModel,atObservation} from '../src/market/phase15-overview-model.mjs';
import {byId} from '../src/market/phase15-registry.mjs';
const month='2026-12',url=gpuUrl(month);
const now=new Date('2026-12-29T05:00:00Z'),next=new Date('2027-01-01T04:00:00Z');
function fixture(through='2026-12-29T03:00:00.000Z',summary='2,000'){
 const p={'@type':'Product',name:'NVIDIA H100 PCIe 80GB',dateModified:through,offers:{'@type':'AggregateOffer',
  priceCurrency:'USD',validFrom:month+'-01',validThrough:through,lowPrice:'1000.40',highPrice:'2999.60'}};
 return '<link href="'+url+'"><script type="application/ld+json">'+JSON.stringify(p)+'</script><p>based on eBay listings.</p><h2>Price Insights for December 2026</h2><p>In December 2026, the NVIDIA H100 PCIe had a lowest average price of $'+summary+', ranging from $1,000 on the best day down to $3,000 on the most expensive day. This price is the average of the three lowest-priced listings each day.</p>';
}
const loader=(t,html)=>async href=>{
 if(href!==url)throw Error('fixture missing');
 return {url,body:Buffer.from(html),retrievedAt:t.toISOString()};
};
const replay=(t,html,seen=[])=>collectGpu({now:t,load:loader(t,html),seen});
test('GPU monthly automation records changed summaries only, distinguishes closed months and retries gaps',async()=>{
 const first=await replay(now,fixture()),[partial]=first.documents;
 assert.equal(first.audit[0].partial,true);
 const a=await replay(now,fixture('2026-12-29T04:00:00.000Z'),[partial]);assert.equal(a.documents.length,0);
 const b=await replay(now,fixture(undefined,'2,100'),[partial]);assert.equal(b.documents.length,1);
 assert.equal((await replay(next,fixture(),[partial])).audit[0].status,'stale-retry');
 const closed=await replay(next,fixture('2026-12-31T23:59:59.000Z'),[partial]);
 assert.equal(closed.documents.length,1);assert.equal(closed.audit[1].status,'retry');
 assert.equal(closed.audit[0].partial,false);
 const keys=[...first.documents,...closed.documents].map(d=>d.document_key);
 assert.deepEqual(dueMonths('2027-03-14',keys),['2027-01','2027-02','2027-03']);
 assert.equal((await collect({now,seen:keys,feeds:[]})).documents.length,0);
 assert.equal((await collectWeekly({now,seen:keys,reuse:['WRESBAL','WTREGEN']})).documents.length,0);
 const saved=await decodeGpu({...partial,revision:1},+now);
 assert.equal(saved.kind,'추정');assert.equal(saved.published,null);assert.match(saved.series,/부분월/);
 assert.match(privateSql([partial,...closed.documents]).verify,/verified/);
 partial.payload.summaryUsd++;
 assert.throws(()=>privateSql([partial]));await assert.rejects(decodeGpu({...partial,revision:1},+now));
});
test('reject product, currency, range, future coverage or methodology changes',async()=>{
 const html=fixture();
 for(const variant of [html.replace('80GB','40GB'),html.replace('USD','CNY'),html.replace('1000.40','1200.40'),html.replace('eBay','retail'),html.replace('three','two'),fixture('2026-12-31T23:59:59.000Z')]){
  const r=await replay(now,variant);assert.equal(r.documents.length,0);assert.equal(r.audit[0].status,'retry');
 }
});
test('December partial history cannot contaminate completed months or imply actual deals or returns',async()=>{
 const partial=(await replay(now,fixture())).documents[0].payload;
 const done=(await replay(next,fixture('2026-12-31T23:59:59.000Z'))).documents[0].payload;
 const months=['2026-10','2026-11'].map(month=>({...done,month,url:gpuUrl(month),status:'ended-month'}));
 const item={...byId.get('gpu_price'),rows:[{date:'2026-12-25',value:5}]};
 const model=(p,gpu)=>overviewModel(item,p,[{key:'gpu-month',proof:'exact-receipt',months}],[{id:item.id,gpu}]);
 for(const p of ['1d','1w'])assert.equal(model(p,done).view.latest.value,5);
 const before=model('3y',partial);assert.equal(before.points.length,2);assert.equal(before.view.latest.date,'2026-11-30');
 const after=model('3y',done);assert.equal(after.points.length,3);assert.equal(after.view.change,null);
 assert.equal(atObservation(after,'2026-12-29').row,null);
 assert.equal(gpuMonths(months,[done,{...done,summaryUsd:2001}]).length,2);
});
