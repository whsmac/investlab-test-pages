import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyFngHandoff} from '../scripts/prepare-phase15-fng-intake.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {FNG_DEFAULT} from '../src/market/phase15-fng-policy.mjs';
const now=new Date('2026-12-30T15:00:00.000Z');
const response=(url,day,value)=>({url,retrievedAt:'2026-12-30T14:00:00.000Z',body:Buffer.from(JSON.stringify({name:'Fear and Greed Index',metadata:{error:null},data:[{value,timestamp:String(Date.parse(day)/1000),value_classification:'Extreme Fear'}]}))});
test('B265 shared disagreement with archived value or other public response persists without fabricated time or write',async()=>{
 const a=response(FNG_DEFAULT,'2026-12-29','14');
 const get=async rows=>dailyFngHandoff({now,knownThrough:'2026-12-28',authorize:u=>u,cached:u=>rows.find(r=>r.url===u)});
 const r=await get([a]);assert.equal(r.pending.status,'same-date-conflict');assert.equal(r.pending.writeInput,null);
 const p=parseReviewPreview(r.pending,'fng-source',+now);
 assert.equal(p.previousRows[0][1],'12');assert.equal(p.previousRetrievedAt,null);
 const b=response(FNG_DEFAULT,'2026-12-30','14'),c=response(FNG_DEFAULT+'?limit=1','2026-12-30','15');
 const pair=await get([b,c]);assert.equal(pair.pending.status,'same-date-conflict');
 const q=parseReviewPreview(pair.pending,'fng-source',+now);assert.equal(q.previousRows[0][1],'15');assert.equal(q.previousSource,c.url);assert.equal(q.previousRetrievedAt,c.retrievedAt);
});
