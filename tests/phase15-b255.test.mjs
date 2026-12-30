import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {prepareFngIntake,prepareSharedFngIntake,dailyFngHandoff} from '../scripts/prepare-phase15-fng-intake.mjs';
import {trackerRoute} from '../scripts/phase15-tracker-routes.mjs';
import {FNG_DEFAULT} from '../src/market/phase15-fng-policy.mjs';
const now=new Date('2026-12-30T11:00:00Z');
function response(date,value='14'){
 const body=Buffer.from(JSON.stringify({name:'Fear and Greed Index',metadata:{error:null},data:[{value,timestamp:String(Date.parse(date)/1000),value_classification:'Extreme Fear'}]}));
 return {schemaVersion:1,url:FNG_DEFAULT,status:200,free:true,retrievedAt:'2026-12-30T10:00:00.000Z',bodyBase64:body.toString('base64'),sha256:createHash('sha256').update(body).digest('hex')};
}
test('B255 saved public row is reused, no fabricated time or write payload',()=>{
 const p=prepareFngIntake(null,{now});assert.equal(p.status,'saved-reference-review');assert.equal(p.rows[0][1],'12');assert.equal(p.writeInput,null);assert.ok(p.historyQuery.includes('2026-12-29'));
});
test('B255 exact already-retrieved body yields existing writer input and actual provenance',()=>{
 const p=prepareFngIntake(response('2026-12-30'),{now,knownThrough:'2026-12-29'});
 assert.equal(p.status,'candidate-ready');assert.equal(p.writeInput.retrievedOn,'2026-12-30');assert.equal(p.writeInput.sourceHashKind,'original-response-bytes');assert.equal(p.stored,false);
 assert.equal(prepareFngIntake(response('2026-12-30'),{now}).status,'gap-review');
 assert.equal(prepareFngIntake(response('2026-12-29'),{now}).status,'same-date-conflict');
 assert.equal(prepareFngIntake(response('2026-12-29','12'),{now,knownThrough:'2026-12-29'}).writeInput,null);
 assert.throws(()=>prepareFngIntake({...response('2026-12-30'),sha256:'a'.repeat(64)},{now}));
 assert.equal(trackerRoute(new URL(FNG_DEFAULT)),true);assert.equal(trackerRoute(new URL(FNG_DEFAULT+'?limit=1')),true);assert.equal(trackerRoute(new URL(FNG_DEFAULT+'?limit=2')),false);
});
test('B255 shared pipeline reuses original current body, rejects same-day conflicts, no network fallback',async()=>{
 const bundle=responses=>({schemaVersion:1,windowStart:'2026-12-30T00:00:00.000Z',responses:responses.map(r=>({...r,via:'tracker'}))});
 const r=response('2026-12-30'),same={...r,url:FNG_DEFAULT+'?limit=1'};
 const reused=await prepareSharedFngIntake(bundle([r,same]),{now,knownThrough:'2026-12-29'});
 assert.equal(reused.status,'candidate-ready');assert.equal(reused.sharedReuse,true);assert.equal(reused.sourceCount,2);
 const conflict=await prepareSharedFngIntake(bundle([r,{...response('2026-12-30','15'),url:same.url}]),{now,knownThrough:'2026-12-29'});
 assert.equal(conflict.status,'same-date-conflict');assert.equal(conflict.writeInput,null);
 assert.equal((await prepareSharedFngIntake(bundle([]),{now})).status,'saved-reference-review');
});

import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
test('failed shared FNG parsing retains exact response coordinate but rejects alternate URL attribution',async()=>{
 const retrievedAt='2026-12-30T10:00:00.000Z';
 const run=async actual=>dailyFngHandoff({now,knownThrough:'2026-12-29',authorize:u=>u,
  cached:u=>u===FNG_DEFAULT?{url:actual,retrievedAt,body:Buffer.from('bad')}:null});
 for(const [url,time] of [[FNG_DEFAULT,retrievedAt],[FNG_DEFAULT+'?limit=1',null]]){
  const {audit,pending}=await run(url);assert.equal(pending,null);
  const checks=projectIntakeAudit([audit],{completedAt:now.toISOString()}).items.find(r=>r.id==='fear_greed').checks;
  const issue=checks.find(r=>r.reason==='shared-response-invalid');
  assert.equal(issue.sourceUrl,FNG_DEFAULT);assert.equal(issue.retrievedAt,time);
  assert.equal(issue.observation,null);assert.equal(issue.stored,false);
 }
});
