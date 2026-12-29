import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,readFile,writeFile,stat} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore,inspectTerminalRetryCheckpoint} from '../scripts/phase15-review-state-store.mjs';
import {guardedLoader,publicHttpFailure,httpIssueFields,scheduledSourceGate} from '../scripts/phase15-source-gate.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
const at='2026-12-29T19:00:00.000Z',now=new Date('2026-12-29T19:05:00.000Z');
const url=dailyUrl('hy','2026-12-29'),other=dailyUrl('comp','2026-12-29');
const record={url,status:402,observedAt:at};
const gate=()=>scheduledSourceGate(undefined,{now,mode:'tracker'});
async function dir(t){const p=await mkdtemp(join(tmpdir(),'p15-terminal-retry-'));t.after(()=>rm(p,{recursive:true,force:true}));return p;}
test('actual terminal HTTP observation persists immediately and retry keeps original time without network',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});let attempts=0;
 try{
  const s=await a.openTerminalRetry();
  const read=guardedLoader(gate(),async()=>{attempts++;throw publicHttpFailure(402);},{reuseTerminalHttpFailures:true,clock:()=>new Date(at),onTerminal:r=>s.save(r,{now})});
  await assert.rejects(read(url,100),e=>{assert.deepEqual(httpIssueFields(e),{httpStatus:402,reason:'payment-required-http',sourceUrl:url,httpObservedAt:at});return true;});
  await assert.rejects(read(url,100),e=>httpIssueFields(e).reusedHttpFailure===true);
  assert.equal(attempts,1);
  assert.equal(s.summary().count,1);
 }finally{await a.release();}
 assert.deepEqual(await inspectTerminalRetryCheckpoint(p,{now}),{status:'ready',count:1,stored:false});
 assert.equal((await stat(join(p,'terminal-http-retry.json'))).mode&0o077,0);
 const b=await beginReviewStateStore(p,{now});
 try{
  const s=await b.openTerminalRetry();assert.deepEqual(s.records,[record]);
  const read=guardedLoader(gate(),async()=>{attempts++;throw Error('unexpected network');},{reuseTerminalHttpFailures:true,priorTerminal:s.records,clock:()=>now,onTerminal:r=>s.save(r,{now})});
  await assert.rejects(read(url,100),e=>{
   const issue=httpIssueFields(e);assert.equal(issue.httpObservedAt,at);assert.equal(issue.reusedHttpFailure,true);
   const projected=projectIntakeAudit([{feed:'hy',status:'retry',...issue}],{completedAt:now.toISOString()});
   const c=projected.items.flatMap(x=>x.checks).find(x=>x.feed==='hy');assert.equal(c.sourceUrl,url);assert.equal(c.httpObservedAt,at);assert.equal(c.reusedHttpFailure,true);assert.equal(c.availability,'payment-required');assert.equal(c.retrievedAt,null);return true;
  });
  assert.equal(attempts,1);assert.equal(read.issues()[0].attempts,0);assert.equal(read.issues()[0].reused,1);assert.equal(read.issues()[0].lastObservedAt,at);
 }finally{await b.release();}
});
test('terminal replay never bypasses gate, positive response or original expiry; transient errors are not cached',async()=>{
 let attempts=0,clock=now;const fetch=async()=>{attempts++;return {url,retrievedAt:clock.toISOString(),body:Buffer.from('ok')};};
 const blocked=guardedLoader(scheduledSourceGate(undefined,{now,mode:'reviewed'}),fetch,{reuseTerminalHttpFailures:true,priorTerminal:[record],clock:()=>clock});
 await assert.rejects(blocked(url,100),/unreviewed-source/);assert.equal(attempts,0);
 const positive=guardedLoader(gate(),fetch,{reuseTerminalHttpFailures:true,priorTerminal:[record],positiveUrls:[url],clock:()=>clock});
 await positive(url,100);assert.equal(attempts,1);
 const retry=guardedLoader(gate(),fetch,{reuseTerminalHttpFailures:true,priorTerminal:[record],clock:()=>clock});
 await assert.rejects(retry(url,100),/payment-required-http/);assert.equal(attempts,1);
 clock=new Date('2026-12-29T19:16:00.000Z');await retry(url,100);assert.equal(attempts,2);
 let transient=0,retained=0;const fresh=guardedLoader(gate(),async()=>{transient++;throw publicHttpFailure(429);},{reuseTerminalHttpFailures:true,clock:()=>now,onTerminal:()=>{retained++;}});
 await assert.rejects(fresh(url,100),/rate-limited-http/);await assert.rejects(fresh(url,100),/rate-limited-http/);
 assert.equal(transient,2);assert.equal(retained,0);
});
test('parallel failures are retained separately, explicit input invalidates and malformed records are never overwritten',async t=>{
 const p=await dir(t),a=await beginReviewStateStore(p,{now});let s;
 try{
  s=await a.openTerminalRetry();
  await Promise.all([s.save(record,{now}),s.save({url:other,status:403,observedAt:at},{now})]);
  assert.equal(s.summary().count,2);
  assert.equal((await s.save({url:null,status:402,observedAt:at},{now})).status,'not-eligible');
 }finally{await a.release();}
 assert.equal((await s.save(record,{now})).status,'checkpoint-not-held');
 const b=await beginReviewStateStore(p,{now});
 try{const x=await b.openTerminalRetry({explicit:true});assert.equal(x.status,'explicit-shared-priority');assert.equal(x.records.length,0);}finally{await b.release();}
 assert.equal((await inspectTerminalRetryCheckpoint(p,{now})).count,0);
 const file=join(p,'terminal-http-retry.json'),raw=JSON.parse(await readFile(file,'utf8'));raw.records=[{...record,observedAt:'2026-12-30T00:00:00.000Z'}];await writeFile(file,JSON.stringify(raw));
 const c=await beginReviewStateStore(p,{now});
 try{assert.equal((await c.openTerminalRetry()).status,'invalid-or-unreadable');}finally{await c.release();}
 assert.deepEqual(JSON.parse(await readFile(file,'utf8')),raw);
});
test('HTTP source/date/reuse annotation survives diagnostic preview and exact-URL source queue without formal status change',async()=>{
 const {parseIntakeAuditPreview}=await import('../src/market/phase15-intake-audit-preview.mjs');
 const {prepareRunSourceQueue}=await import('../scripts/phase15-run-source-queue.mjs');
 const completedAt='2026-12-30T01:00:00.000Z',sourceUrl='https://irates.today/cds_series.json',httpObservedAt='2026-12-30T00:55:00.000Z';
 const trackerAudit=projectIntakeAudit([{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl,httpObservedAt,reusedHttpFailure:true}],{completedAt});
 const parsed=parseIntakeAuditPreview(trackerAudit,Date.parse(completedAt)),check=parsed.items.get('cdx_ig')[0];
 assert.equal(check.httpObservedAt,httpObservedAt);assert.equal(check.reusedHttpFailure,true);assert.equal(check.retrievedAt,null);
 const q=prepareRunSourceQueue({trackerAudit}),task=q.tasks.find(x=>x.sourceUrl===sourceUrl);
 assert.equal(task.action,'skip-paid-detail');assert.equal(task.targets.find(x=>x.id==='cdx_ig').collectorChecks[0].httpObservedAt,httpObservedAt);
 assert.equal(q.tracked,47);assert.equal(q.formalOutcome,null);
 const bad=structuredClone(trackerAudit);bad.items.find(x=>x.id==='cdx_ig').checks[0].httpObservedAt='2026-12-30T02:00:00.000Z';
 assert.throws(()=>parseIntakeAuditPreview(bad,Date.parse(completedAt)));
});
