import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,symlink,chmod,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseCreditNote,chooseCreditNote} from '../scripts/phase15-credit-note-review.mjs';
import {planReviewReplay,reviewReplayState,priorReviewFile,inspectReviewFallback,REVIEW_STATE_FILE} from '../scripts/phase15-review-replay.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
const day='2026-12-29',at='2026-12-30T15:00:00.000Z',later='2026-12-30T16:00:00.000Z',last='2026-12-30T17:00:00.000Z',end='2026-12-30T18:00:00.000Z';
const note=(ig,retrievedAt)=>chooseCreditNote(parseCreditNote('Series through '+day+' 596 trading days Morning note · data through '+day+' CDX.NA.IG five-year closed at '+ig+' basis points. CDX.NA.HY five-year priced at 105.95, with the equivalent spread at 347.0 basis points. Every number in this note appears in the tables below.',{retrievedAt,finalThrough:day})).pending;
function conflict(){const a=planReviewReplay('cdx-note',note(56.2,at));return planReviewReplay('cdx-note',note(57.2,later),a.carry).carry;}
test('same quote but a changed typed comparison retains conflict and is not staged twice',()=>{
 const prior=conflict(),p={...note(57.2,last),uncovered:['cdx_hy'],mismatch:['cdx_ig'],status:'revision-review'};
 const next=planReviewReplay('cdx-note',p,prior);
 assert.ok(next.pending);assert.equal(next.audit.status,'same-date-conflict');
 const parsed=parseReviewPreview(next.carry,'cdx-note',Date.parse(last));
 assert.deepEqual(parsed.previousReports,prior.previousReports);
 assert.deepEqual(parsed.mismatch,['cdx_ig']);assert.deepEqual(parsed.uncovered,['cdx_hy']);
 const again=planReviewReplay('cdx-note',{...p,retrievedAt:end},next.carry);
 assert.equal(again.pending,null);assert.deepEqual(again.carry,next.carry);
});
test('previous distinct quote reappears with different comparison: no duplicate coordinate or resolved conflict',()=>{
 const prior=conflict(),p={...note(56.2,last),uncovered:['cdx_hy'],mismatch:['cdx_ig'],status:'revision-review'};
 const next=planReviewReplay('cdx-note',p,prior),parsed=parseReviewPreview(next.carry,'cdx-note',Date.parse(last));
 assert.equal(parsed.rows[0].value,56.2);
 assert.deepEqual(parsed.previousReports.map(r=>[r.retrievedAt,r.rows[0].value]),[[later,57.2]]);
 assert.equal(parsed.status,'revision-review');
 assert.equal(planReviewReplay('cdx-note',{...p,retrievedAt:end},next.carry).pending,null);
});
test('scheduled fallback ignores symlink or non-private candidates, valid independent checkpoint remains usable',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-private-restore-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const carry=conflict(),state=reviewReplayState({'cdx-note':carry},new Date(last));
 const target=join(dir,'external.json'),delta=join(dir,'cdx-note-pending.json'),checkpoint=join(dir,REVIEW_STATE_FILE);
 await writeFile(target,JSON.stringify(carry),{mode:0o600});await symlink(target,delta);
 assert.equal(await priorReviewFile(dir,'cdx-note',{knownAt:end}),null);
 await writeFile(checkpoint,JSON.stringify(state),{mode:0o600});
 assert.deepEqual(await priorReviewFile(dir,'cdx-note',{knownAt:end}),carry);
 await chmod(checkpoint,0o644);
 assert.equal(await priorReviewFile(dir,'cdx-note',{knownAt:end}),null);
 await chmod(checkpoint,0o600);await chmod(dir,0o755);
 assert.equal(await priorReviewFile(dir,'cdx-note',{knownAt:end}),null);
 assert.equal((await inspectReviewFallback(dir,{knownAt:end})).status,'invalid-or-unreadable');
});

import {PUBLIC_RESEARCH_BASELINES} from '../scripts/phase15-research-baseline.mjs';
import {readScheduledPublicReviewInputs} from '../scripts/phase15-run-review-artifacts.mjs';
import {publicResearchReportDate} from '../src/market/phase15-public-research-notes.mjs';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
import {preparePublicSourceQueue} from '../src/market/phase15-public-source-queue.mjs';
test('existing IG archived settlement date and HY search-only lead are separate, never dealer observations',async()=>{
 const {knownAt}=PUBLIC_RESEARCH_BASELINES[19];
 const h=(await readScheduledPublicReviewInputs(undefined,undefined,{knownAt})).history;
 assert.equal(h.uniqueReferences,111);
 const rows=h.references.filter(r=>r.sourceUrl.includes('/cdsclear/essentials/pricing-data'));
 const ig=rows.find(r=>r.id==='cdx_ig');
 assert.deepEqual([ig.asOf,ig.outcome,publicResearchReportDate(ig)],['2026-12-24','different-definition','2026-12-28']);
 const hy=rows.find(r=>r.id==='cdx_hy'&&r.asOf===null);
 assert.deepEqual([hy.asOf,hy.outcome,hy.reason,publicResearchReportDate(hy)],[null,'no-public-value','summary-only',null]);
 const q=preparePublicSourceQueue({knownAt,publicHistory:h});assert.equal(q.uniqueSourceTasks,94);
 const g=prepareGapDisposition({knownAt,publicHistory:h});
 assert.deepEqual([g.tracked,g.explicitGapCount,g.sourceOnlyConstraints,g.confirmedUnavailableCount],[47,14,10,0]);
});
