import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {prepareRunSourceQueue} from '../scripts/phase15-run-source-queue.mjs';
import {writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
const at='2026-12-30T01:00:00.000Z';
const raw='https://irates.today/cds_series.json',page='https://irates.today/credit.html',finra='https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics';
const audit=[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:raw},{feed:'cdx_hy',status:'checked',sourceUrl:page,retrievedAt:at,asOf:'2026-12-29'},{feed:'finra',status:'retry',httpStatus:403,sourceUrl:finra}];
test('collector audit links only exact URLs and matching indicator; payment, access and reference outcomes stay distinct',()=>{
 const trackerAudit=projectIntakeAudit(audit,{completedAt:at});
 const queue=prepareRunSourceQueue({trackerAudit});
 assert.equal(queue.tracked,47);assert.equal(queue.explicitGapCount,14);assert.equal(queue.formalOutcome,null);
 const get=url=>queue.tasks.find(t=>t.sourceUrl===url);
 const r=get(raw);assert.equal(r.action,'skip-paid-detail');
 assert.equal(r.targets.find(t=>t.id==='cdx_ig').collectorChecks[0].httpStatus,402);
 assert.equal(r.targets.find(t=>t.id==='cdx_hy').collectorChecks.length,0);
 assert.equal(get(page).action,'review-existing-collector-evidence-first');
 assert.equal(get(finra).action,'review-access-failure-no-bypass');
 const forged=structuredClone(trackerAudit);forged.stored=true;assert.throws(()=>prepareRunSourceQueue({trackerAudit:forged}));
});
test('one unavailable output does not prevent other independent local handoffs, and existing file is untouched',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-partial-artifacts-'));
 try{
  const name='tracker-intake-audit.json';await writeFile(join(dir,name),'existing',{mode:0o600});
  const result=await writeRunReviewArtifacts(dir,{audit,completedAt:at});
  assert.equal(result.status,'artifact-error');assert.deepEqual(result.failures,[{name,reason:'already-exists'}]);
  assert.equal(await readFile(join(dir,name),'utf8'),'existing');
  assert.ok(result.files.some(f=>f.name==='tracker-daily-review-draft.json'));
  const queue=JSON.parse(await readFile(join(dir,'tracker-public-source-queue.json')));
  assert.equal(queue.format,'P15_RUN_PUBLIC_SOURCE_QUEUE_1');assert.equal(queue.collectionExecuted,false);assert.equal(queue.stored,false);
  assert.equal(queue.tasks.find(t=>t.sourceUrl===raw).action,'skip-paid-detail');
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('source task retains distinct source periods, zero-comparison counts and explicit paired source without transferring HTTP failure',()=>{
 const peerAt='2026-12-30T00:55:00.000Z';
 const rows=[
  ...['2026-12-28','2026-12-29','2026-12-29'].map(sourceThrough=>({feed:'cdx_ig',status:'checked',sourceUrl:page,retrievedAt:at,sourceThrough,overlapCount:0,differenceCount:0})),
  {feed:'cdx_ig',status:'retry',sourceUrl:page,httpStatus:403,peerSourceUrl:raw,peerRetrievedAt:peerAt,observation:'2026-12-29'},
  {feed:'cdx_ig',status:'retry',sourceUrl:page,peerSourceUrl:raw} // no verified time; not a paired response
 ];
 const q=prepareRunSourceQueue({trackerAudit:projectIntakeAudit(rows,{completedAt:at})});
 const primary=q.tasks.find(t=>t.sourceUrl===page),paired=q.tasks.find(t=>t.sourceUrl===raw);
 const direct=primary.targets.find(t=>t.id==='cdx_ig').collectorChecks;
 assert.deepEqual(direct.filter(r=>r.status==='checked').map(r=>[r.sourceThrough,r.overlapCount,r.differenceCount]),[['2026-12-28',0,0],['2026-12-29',0,0]]);
 assert.equal(primary.action,'review-access-failure-no-bypass');
 const checks=paired.targets.find(t=>t.id==='cdx_ig').collectorChecks;
 assert.equal(checks.length,1);assert.deepEqual([checks[0].role,checks[0].retrievedAt,checks[0].httpStatus,checks[0].observation,checks[0].kind],['paired-source',peerAt,null,null,null]);
 assert.equal(checks[0].pairedCheckSourceUrl,page);
 assert.equal(paired.action,'review-existing-collector-evidence-first');
 assert.equal(paired.targets.find(t=>t.id==='cdx_hy').collectorChecks.length,0);
 assert.equal(q.stored,false);assert.equal(q.formalOutcome,null);
});

test('FSR fixed figure task matches only its exact audited document, not a different edition or overview',()=>{
 const figure='https://www.federalreserve.gov/publications/2026-november-financial-stability-report-accessibility-tables.htm#xfig1-4',url=figure.split('#')[0];
 const rows=[
  {feed:'fsr',status:'retry',edition:'2026-11-13',sourceUrl:url,httpStatus:403},
  {feed:'fsr',status:'checked',edition:'2026-05-08',sourceUrl:url.replace('november','may'),latest:'2026-04-23',retrievedAt:at},
  {feed:'fsr',status:'checked',edition:'2026-11-13',sourceUrl:url.replace('accessibility-tables','overview'),retrievedAt:at}
 ];
 const q=prepareRunSourceQueue({trackerAudit:projectIntakeAudit(rows,{completedAt:at})});
 const task=q.tasks.find(t=>t.sourceUrl===figure),checks=task.targets.find(t=>t.id==='sp500_forward_pe').collectorChecks;
 assert.equal(checks.length,1);
 assert.deepEqual([checks[0].collectorSourceUrl,checks[0].sourceMatch,checks[0].publishedOn,checks[0].observation,checks[0].httpStatus],[url,'known-document-fragment','2026-11-13',null,403]);
 assert.equal(task.action,'review-access-failure-no-bypass');
 assert.equal(q.formalOutcome,null);
});
