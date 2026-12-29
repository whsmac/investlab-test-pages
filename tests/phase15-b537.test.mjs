import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
test('explicit combined report and estimate labels are not replaced by generic feed default',()=>{
 const completedAt='2026-12-30T12:00:00.000Z';
 const raw=projectIntakeAudit([
  {feed:'finra',status:'checked',kind:'보고/추정'},
  {feed:'cdx_ig',status:'checked',kind:'보고/환산 추정'}
 ],{completedAt});
 const view=parseIntakeAuditPreview(raw,Date.parse(completedAt));
 assert.equal(view.items.get('margin_debt').find(c=>c.feed==='finra').kind,'보고/추정');
 assert.equal(view.items.get('cdx_ig').find(c=>c.feed==='cdx_ig').kind,'보고/환산 추정');
 assert.equal(view.items.size,47);
});
