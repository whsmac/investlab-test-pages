import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {createIntakeAuditPreview,intakeAuditSummary,parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
const at='2026-12-29T12:00:00.000Z';
const p=projectIntakeAudit([{feed:'cdx-note',status:'pending-stage',asOf:'2026-12-28'},{feed:'gpu',status:'retry',httpStatus:402}],{completedAt:at});
const file=(obj,hold=Promise.resolve())=>{const b=new TextEncoder().encode(JSON.stringify(obj));return {name:'audit.json',size:b.length,arrayBuffer:async()=>{await hold;return b.buffer;}};};
test('B274 read-only diagnostic preview has all 47 rows, source-specific status and no acceptance state',async()=>{
 const r=createIntakeAuditPreview({clock:()=>Date.parse(at)});
 await r.open(file({trackerAudit:p}));
 assert.equal(r.view().data.items.size,47);
 assert.match(intakeAuditSummary(r,'gpu_price'),/HTTP 402 결제 요구.*계정 저장 확인 아님/);
 assert.match(intakeAuditSummary(r,'cdx_hy'),/보고\/환산 추정.*관측 2026-12-28/);
 assert.match(intakeAuditSummary(r,'sp500'),/근거 없음/);
 const invalid=structuredClone(p);invalid.items[0].formalOutcome='new-observation';assert.throws(()=>parseIntakeAuditPreview(invalid,Date.parse(at)));
 await r.open(file(invalid));assert.equal(r.view().status,'error');assert.equal(r.view().data,null);
 let release;const hold=new Promise(r=>release=r);const pending=r.open(file(p,hold));r.clear();release();await pending;assert.equal(r.view().status,'idle');
});
