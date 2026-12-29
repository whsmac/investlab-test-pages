import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyFngHandoff} from '../scripts/prepare-phase15-fng-intake.mjs';
import {sharedResponseLoader} from '../scripts/phase15-shared-response.mjs';
import {planReviewReplay,reviewReplayState} from '../scripts/phase15-review-replay.mjs';
import {createReviewPreview,parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
import {FNG_DEFAULT} from '../src/market/phase15-fng-policy.mjs';
import {createHash} from 'node:crypto';
const now=new Date('2026-12-30T12:00:00.000Z');
function response(v='14',at='2026-12-30T11:00:00.000Z'){
 const body=Buffer.from(JSON.stringify({name:'Fear and Greed Index',metadata:{error:null},data:[{value:v,timestamp:String(Date.parse('2026-12-30')/1000),value_classification:'Extreme Fear'}]}));
 return {url:FNG_DEFAULT,status:200,free:true,via:'tracker',retrievedAt:at,bodyBase64:body.toString('base64'),sha256:createHash('sha256').update(body).digest('hex')};
}
const make=r=>sharedResponseLoader({schemaVersion:1,windowStart:'2026-12-30T00:00:00.000Z',responses:r},async()=>{throw Error('unexpected network');},now);
test('B260 existing runner can reuse shared FNG; missing or separately handled never fetch',async()=>{
 const shared=make([response()]);
 const get=(options={})=>dailyFngHandoff({now,knownThrough:'2026-12-29',cached:shared.cached,authorize:url=>url,...options});
 assert.equal((await get({reuse:['crypto-fng']})).pending,null);
 assert.equal((await get({cached:make([]).cached})).pending,null);
 assert.equal((await get({authorize:()=>{throw Error('held');}})).pending,null);
 const r=await get();assert.equal(r.pending.status,'candidate-ready');assert.equal(r.pending.writeInput.sourceUrl,FNG_DEFAULT);assert.equal(r.pending.stored,false);
 assert.equal(parseReviewPreview(r.pending,'fng-source',+now).rows[0][1],'14');
 const next=await get({cached:make([response('14','2026-12-30T11:30:00.000Z')]).cached});
 const first=planReviewReplay('fng-source',r.pending);
 assert.equal(planReviewReplay('fng-source',next.pending,first.carry).pending,null);
 const changed=await get({cached:make([response('15','2026-12-30T11:30:00.000Z')]).cached});
 const conflict=planReviewReplay('fng-source',changed.pending,first.carry);
 assert.equal(conflict.pending.writeInput,null);assert.equal(conflict.carry.status,'same-date-conflict');
 const state=reviewReplayState({'fng-source':conflict.carry},now),b=new TextEncoder().encode(JSON.stringify(state));
 const reader=createReviewPreview({clock:()=>+now});
 await reader.open('fng-source',{name:'review-replay-state.json',size:b.length,arrayBuffer:async()=>b.buffer});
 assert.equal(reader.view('fng-source').data.previousRows[0][1],'14');
 assert.equal(planReviewReplay('fng-source',changed.pending,conflict.carry).pending,null);
});
