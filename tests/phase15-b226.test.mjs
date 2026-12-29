import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {scheduledIntakeMode,scheduledSourceGate} from '../scripts/phase15-source-gate.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {restoreCompletion} from '../src/market/phase15-account-restore.mjs';
test('B226 CLI default tracker for registered exact series; explicit reviewed scope and invalid configuration remain guarded',()=>{
 const now=new Date('2026-12-30T00:00:00Z'),url=dailyUrl('yvix','2026-12-29');
 assert.equal(scheduledIntakeMode({}),'tracker');
 assert.equal(scheduledSourceGate(undefined,{now,mode:scheduledIntakeMode({})}).authorize(url),url);
 assert.throws(()=>scheduledSourceGate(undefined,{now,mode:scheduledIntakeMode({})}).authorize(url.replace('VIX','VXN')));
 assert.throws(()=>scheduledSourceGate(undefined,{now,mode:scheduledIntakeMode({PHASE15_INTAKE_MODE:'reviewed'})}).authorize(url));
 assert.equal(scheduledIntakeMode({PHASE15_SOURCE_GATE:'fixture',PHASE15_INTAKE_MODE:'tracker'}),'reviewed');
 assert.throws(()=>scheduledIntakeMode({PHASE15_INTAKE_MODE:''}));
 assert.throws(()=>scheduledIntakeMode({PHASE15_INTAKE_MODE:'invalid',PHASE15_SOURCE_GATE:'fixture'}));
 for(const f of ['phase15-account-collect.mjs','prepare-phase15-recurring.mjs'])
  assert.match(readFileSync('scripts/'+f,'utf8'),/scheduledIntakeMode\(process.env\)/);
});
test('B226 full restored file count never hides an incomplete update read or rejected rows',()=>{
 const v={status:'complete',openedGroups:37,openedFiles:39,selectedCount:41,unknownCount:0,duplicateCount:0},b={ok:true,rejected:0,unavailable:[]};
 assert.equal(restoreCompletion(v,b),'복원 완료');
 for(const patch of [{ok:false},{rejected:1},{unavailable:['p15obs']},{unavailable:['history']}])
  assert.equal(restoreCompletion(v,{...b,...patch}),'일부 미복원');
 for(const patch of [{status:'error'},{openedGroups:36},{openedFiles:38}])
  assert.equal(restoreCompletion({...v,...patch},b),'일부 미복원');
 assert.match(readFileSync('src/ui/phase15-market-trends.mjs','utf8'),/restoreCompletion\(v,bundle\)/);
});
