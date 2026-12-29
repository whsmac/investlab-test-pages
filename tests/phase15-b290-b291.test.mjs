import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {parseIntakeAuditPreview,intakeAuditSummary,createIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
const at='2026-12-30T12:00:00.000Z';
test('B290 large existing runner audit stays previewable with transparent omission counts and other lanes retained',async()=>{
 const audit=[...Array.from({length:250},()=>({feed:'yvix',status:'existing'})),
  {feed:'yvix',status:'retry',httpStatus:429,reason:'rate-limited'},
  ...Array.from({length:250},()=>({feed:'contracts',status:'archive-reuse'})),
  {feed:'ndx',status:'checked',latest:'2026-Q3'}];
 const p=projectIntakeAudit(audit,{completedAt:at});
 assert.equal(p.items.length,47);assert.equal(p.sections.length,3);
 assert.ok([...p.items,...p.sections].reduce((n,r)=>n+r.checks.length,0)<=240);
 const vix=p.items.find(x=>x.id==='vix');assert.equal(vix.checks.length+vix.omittedChecks,251);
 assert.ok(vix.checks.some(x=>x.httpStatus===429));
 const draft=prepareDailyReviewDraft({audit,completedAt:at});
 const bytes=Buffer.from(JSON.stringify(draft,null,2));
 assert.ok(bytes.length<=2*1024*1024);
 const reader=createIntakeAuditPreview({clock:()=>Date.parse(at)});
 await reader.open({name:'draft.json',size:bytes.length,arrayBuffer:async()=>bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength)});
 assert.equal(reader.view().status,'ready');
 assert.match(intakeAuditSummary(reader,'vix'),/HTTP 429.*추가 \d+건 원본 진단 참조/);
 assert.match(intakeAuditSummary(reader,'nasdaq100_growth_margin'),/2026-Q3/);
 assert.equal(reader.view().data.reviewDraft.decisions.get('vix').outcome,'not-checked');
});
test('B291 explicit candidate counts and reason codes survive preview without asserting actual storage; old input remains compatible',()=>{
 const p=projectIntakeAudit([{feed:'cdx_ig',status:'retry',httpStatus:403,reason:'source-or-definition',candidates:0},{feed:'hbm',status:'check-sku',candidates:2}],{completedAt:at});
 const data=parseIntakeAuditPreview(p,Date.parse(at)),reader={view:()=>({data})};
 assert.match(intakeAuditSummary(reader,'cdx_ig'),/HTTP 403.*사유 source-or-definition.*준비 후보 0건.*계정 저장 확인 아님/);
 assert.match(intakeAuditSummary(reader,'hbm_price'),/준비 후보 2건.*계정 저장 확인 아님/);
 const old=structuredClone(p);
 for(const r of old.items){delete r.omittedChecks;for(const c of r.checks){delete c.reason;delete c.candidates;}}
 assert.doesNotThrow(()=>parseIntakeAuditPreview(old,Date.parse(at)));
 const bad=structuredClone(p);bad.items.find(x=>x.id==='cdx_ig').checks[0].candidates=-1;
 assert.throws(()=>parseIntakeAuditPreview(bad,Date.parse(at)));
 assert.equal(p.formalOutcome,null);
});
