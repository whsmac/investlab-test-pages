import test from 'node:test';
import assert from 'node:assert/strict';
import {dailyFngHandoff} from '../scripts/prepare-phase15-fng-intake.mjs';
import {FNG_DEFAULT} from '../src/market/phase15-fng-policy.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {intakeRunRecord} from '../scripts/phase15-intake-run-history.mjs';
const at='2026-12-30T02:00:00.000Z',retrievedAt='2026-12-30T01:59:00.000Z',now=new Date(at);
test('invalid shared FNG responses remain source-specific review diagnostics through daily handoff and cumulative index',async()=>{
 const calls=[];
 const {audit,pending}=await dailyFngHandoff({now,knownThrough:'2026-12-29',cached:async url=>{calls.push(url);return {url,retrievedAt,body:Buffer.from('not-json')};},authorize:url=>url===FNG_DEFAULT?url:null});
 assert.equal(pending,null);assert.equal(audit.status,'shared-response-review');assert.deepEqual(calls,[FNG_DEFAULT,FNG_DEFAULT+'?limit=1']);
 const p=projectIntakeAudit([audit],{completedAt:at});
 const parsed=parseIntakeAuditPreview(p,+now),rows=parsed.items.get('fear_greed').filter(r=>r.role==='source-status');
 assert.deepEqual(rows.map(r=>[r.sourceUrl,r.reason,r.retrievedAt,r.observation,r.httpStatus]),[[FNG_DEFAULT,'shared-response-invalid',retrievedAt,null,null],[FNG_DEFAULT+'?limit=1','source-gate-mismatch',retrievedAt,null,null]]);
 assert.equal(parsed.items.size,47);assert.equal(p.stored,false);
 const draft=prepareDailyReviewDraft({audit:[audit],completedAt:at});
 assert.equal(draft.draft.items.find(r=>r.id==='fear_greed').outcome,'not-checked');
 assert.doesNotThrow(()=>parseIntakeAuditPreview(draft,+now));
 assert.equal(intakeRunRecord(p).items.find(r=>r.id==='fear_greed').checks,3);
 const broken=structuredClone(p);broken.items.find(r=>r.id==='fear_greed').checks.find(r=>r.role==='source-status').observation='2026-12-30';
 assert.throws(()=>parseIntakeAuditPreview(broken,+now));
 const wrong=structuredClone(p);wrong.items.find(r=>r.id==='fear_greed').checks.find(r=>r.role==='source-status').status='candidate-ready';
 assert.throws(()=>parseIntakeAuditPreview(wrong,+now));
});
test('same-date shared FNG conflict retains both source coordinates but no conflicting market values in cumulative diagnostics',async()=>{
 const day='2026-12-30',otherAt='2026-12-30T01:58:00.000Z';
 const {audit,pending}=await dailyFngHandoff({now,knownThrough:'2026-12-29',authorize:u=>u,cached:async url=>({url,retrievedAt:url===FNG_DEFAULT?retrievedAt:otherAt,body:Buffer.from(JSON.stringify({name:'Fear and Greed Index',metadata:{error:null},data:[{value:url===FNG_DEFAULT?'14':'15',timestamp:String(Date.parse(day)/1000),value_classification:'Extreme Fear'}]}))})});
 assert.equal(audit.status,'same-date-conflict');assert.equal(pending.writeInput,null);
 const p=projectIntakeAudit([audit],{completedAt:at}),parsed=parseIntakeAuditPreview(p,+now);
 const rows=parsed.items.get('fear_greed').filter(r=>r.role==='source-status');
 assert.deepEqual(rows.map(r=>[r.sourceUrl,r.sourceThrough,r.retrievedAt,r.status,r.observation]),[[FNG_DEFAULT,day,retrievedAt,'shared-response-conflict',null],[FNG_DEFAULT+'?limit=1',day,otherAt,'shared-response-conflict',null]]);
 assert.ok(rows.every(r=>!Object.hasOwn(r,'rows')&&!Object.hasOwn(r,'value')));
 assert.equal(intakeRunRecord(p).items.find(r=>r.id==='fear_greed').checks,3);
 const wrong=structuredClone(p);wrong.items.find(r=>r.id==='fear_greed').checks.find(r=>r.role==='source-status').sourceUrl='https://fred.stlouisfed.org/series/VIXCLS';
 assert.throws(()=>parseIntakeAuditPreview(wrong,+now));
});
test('one valid and one invalid shared FNG response retains valid coordinate only, without acceptance or another request',async()=>{
 const day='2026-12-30',otherAt='2026-12-30T01:58:00.000Z';
 for(const valid of [FNG_DEFAULT,FNG_DEFAULT+'?limit=1']){
  const calls=[];
  const {audit,pending}=await dailyFngHandoff({now,knownThrough:'2026-12-29',authorize:u=>u,cached:async url=>{
   calls.push(url);
   return {url,retrievedAt:url===valid?retrievedAt:otherAt,body:Buffer.from(url===valid?JSON.stringify({name:'Fear and Greed Index',metadata:{error:null},data:[{value:'14',timestamp:String(Date.parse(day)/1000),value_classification:'Extreme Fear'}]}):'not-json')};
  }});
  assert.deepEqual(calls,[FNG_DEFAULT,FNG_DEFAULT+'?limit=1']);
  assert.equal(pending,null);assert.equal(audit.stored,false);assert.equal(audit.status,'shared-response-review');
  assert.deepEqual(audit.checkedSources,[{source:valid,asOf:day,retrievedAt}]);
  const p=projectIntakeAudit([audit],{completedAt:at}),parsed=parseIntakeAuditPreview(p,+now);
  const rows=parsed.items.get('fear_greed').filter(r=>r.role==='source-status');
  assert.equal(rows.length,2);
  const held=rows.find(r=>r.status==='shared-response-checked-withheld');
  assert.deepEqual([held.sourceUrl,held.sourceThrough,held.retrievedAt,held.reason,held.observation,held.kind],[valid,day,retrievedAt,'paired-source-review',null,'보고']);
  const failed=rows.find(r=>r.status==='shared-response-review');
  assert.notEqual(failed.sourceUrl,valid);assert.equal(failed.retrievedAt,otherAt);
  assert.ok(rows.every(r=>!Object.hasOwn(r,'rows')&&!Object.hasOwn(r,'value')));
  const draft=prepareDailyReviewDraft({audit:[audit],completedAt:at});
  assert.equal(draft.draft.items.find(r=>r.id==='fear_greed').outcome,'not-checked');
  assert.equal(intakeRunRecord(p).items.find(r=>r.id==='fear_greed').checks,3);
  const broken=structuredClone(p);broken.items.find(r=>r.id==='fear_greed').checks.find(r=>r.status==='shared-response-checked-withheld').sourceThrough=null;
  assert.throws(()=>parseIntakeAuditPreview(broken,+now));
 }
});
