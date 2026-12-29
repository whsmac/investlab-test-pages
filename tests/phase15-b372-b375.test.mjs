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
