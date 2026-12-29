import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {createIntakeAuditPreview,parseIntakeAuditPreview,dailyDraftSummary,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {extendB285} from '../tools/phase15-b285-evidence-map.mjs';
import {buildReviewHandoff} from '../tools/phase15-hansuk-handoff.mjs';
const at='2026-12-31T12:00:00.000Z';
const audit=[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:'https://irates.today/cds_series.json'}];
const confirmed=[{id:'cdx_ig',outcome:'failed',observedOn:null,sourceUrl:'https://irates.today/cds_series.json',receiptKey:null}];
const file=p=>{const b=new TextEncoder().encode(JSON.stringify(p));return {name:'draft.json',size:b.length,arrayBuffer:async()=>b.buffer};};
test('B284 new and B283 legacy drafts preview separately without changing daily ledger or accepting malformed review',async()=>{
 const p=prepareDailyReviewDraft({audit,completedAt:at,confirmed});
 const reader=createIntakeAuditPreview({clock:()=>Date.parse(at)});
 await reader.open(file(p));const d=reader.view().data;
 assert.equal(d.items.size,47);assert.equal(d.reviewDraft.followups.size,46);
 assert.equal(d.reviewDraft.decisions.get('cdx_ig').supplied,true);
 assert.match(dailyDraftSummary(reader,'cdx_ig'),/미기록 점검 초안.*실제 점검 판정 아님/);
 assert.match(intakeAuditSummary(reader,'cdx_ig'),/HTTP 402/);
 assert.match(dailyDraftSummary(reader,'sp500'),/기존 수집 경로 검토/);
 assert.match(dailyDraftSummary(reader,'algo_buying'),/공개 출처 확인/);
 const legacy=structuredClone(p);delete legacy.trackerAudit;delete legacy.confirmedIds;
 assert.equal(parseIntakeAuditPreview(legacy,Date.parse(at)).reviewDraft.followups.size,46);
 for(const patch of [{notRecorded:false},{suppliedDecisions:0},{confirmedIds:['vix']},{auditCompletedAt:'2026-12-30T12:00:00.000Z'},{followups:p.followups.slice(1)}]){
  assert.throws(()=>parseIntakeAuditPreview({...p,...patch},Date.parse(at)));
 }
 const changed=structuredClone(p);changed.draft.items.find(x=>x.id==='cdx_ig').outcome='new-observation';
 assert.throws(()=>parseIntakeAuditPreview(changed,Date.parse(at)));
 await reader.open(file(changed));assert.equal(reader.view().status,'error');assert.equal(reader.view().data,null);
 await reader.open(file(p));reader.clear();assert.equal(reader.view().data,null);
});
const read=f=>JSON.parse(readFileSync(new URL('../docs/'+f,import.meta.url),'utf8'));
test('B285 existing 61 coordinates only, latest handoff retains 354 formal decisions',()=>{
 const prior=read('phase15-b276-evidence-overlay-20261229.json'),next=extendB285(prior);
 assert.equal(next.rows.flatMap(r=>r.refs).length,76);
 assert.deepEqual(next.rows.map(r=>[r.key,r.formalDecision,r.workGroup,r.originalCause,r.next]),prior.rows.map(r=>[r.key,r.formalDecision,r.workGroup,r.originalCause,r.next]));
 assert.deepEqual(next,read('phase15-b285-evidence-overlay-20261229.json'));
 const handoff=buildReviewHandoff(read('phase15-b192-live-acceptance-20261229.json'),next);
 assert.deepEqual(handoff,read('phase15-b285-hansuk-review-handoff-20261229.json'));
 assert.equal(handoff.baseline.slots,354);assert.equal(handoff.actualSha,null);assert.equal(handoff.formalResult,null);
});
