import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {prepareRunSourceQueue} from '../scripts/phase15-run-source-queue.mjs';
import {parseIntakeAuditPreview,intakeAuditSummary,createIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
const at='2026-12-30T01:00:00.000Z',raw='https://irates.today/cds_series.json';
const data=[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:raw}];
const f=raw=>{const bytes=new TextEncoder().encode(JSON.stringify(raw));return {name:'draft.json',size:bytes.length,arrayBuffer:async()=>bytes.buffer};};
test('daily draft derives same source actions as run artifact; untouched indicators do not get unrelated checks',()=>{
 const draft=prepareDailyReviewDraft({audit:data,completedAt:at});
 const parsed=parseIntakeAuditPreview(draft,Date.parse(at)),server=prepareRunSourceQueue({trackerAudit:draft.trackerAudit});
 assert.deepEqual(parsed.sourceQueue,server);
 const reader={view:()=>({data:parsed})};
 assert.match(intakeAuditSummary(reader,'cdx_ig'),/HTTP 402.*출처 작업표.*유료 상세 제외/);
 assert.doesNotMatch(intakeAuditSummary(reader,'sp500'),/유료 상세 제외|출처 작업표/);
 assert.equal(parsed.reviewDraft.suppliedDecisions,0);
});
test('older drafts remain readable; local file clear removes derived queue and no formal decision is inferred',async()=>{
 const old='2026-12-29T01:00:00.000Z',draft=prepareDailyReviewDraft({audit:[],completedAt:old});
 assert.equal(parseIntakeAuditPreview(draft,Date.parse(at)).sourceQueue,null);
 const reader=createIntakeAuditPreview({clock:()=>Date.parse(at)});
 await reader.open(f(prepareDailyReviewDraft({audit:data,completedAt:at})));
 assert.equal(reader.view().data.sourceQueue.formalOutcome,null);
 reader.clear();assert.equal(intakeAuditSummary(reader,'cdx_ig'),null);
});
