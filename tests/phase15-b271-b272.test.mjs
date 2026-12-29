import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {dailyUrl} from '../src/market/phase15-account-daily.mjs';
import {HBM_ASP_REFERENCE as H} from '../src/market/phase15-hbm-asp-reference.mjs';
import {renderTrackerSourceRoute} from '../src/ui/phase15-tracker-source-route-ui.mjs';
import {Node} from './helpers/phase15-dom-fixture.mjs';
globalThis.document={createElement:t=>new Node(t)};
const at='2026-12-30T15:00:00.000Z';
test('B271 existing collector audit becomes 47 source-specific diagnostic rows, never a receipt',()=>{
 const url=dailyUrl('yvix','2026-12-29','2026-12-28');
 const p=projectIntakeAudit([{feed:'yvix',status:'checked',sourceUrl:url,latest:'2026-12-29',retrievedAt:at,candidates:1},{feed:'memory-spot',id:'dram_price',status:'retry',httpStatus:402,reason:'payment-required-http'},{feed:'cdx-note',status:'pending-already-staged',asOf:'2026-12-29'},{feed:'gpu',status:'retry',httpStatus:403,url:'https://secret.example/?key=secret'},{feed:'crypto-fng',status:'saved-reference-review',asOf:'2026-12-29'}],{completedAt:at});
 assert.equal(p.items.length,47);assert.equal(p.stored,false);
 const row=id=>p.items.find(r=>r.id===id);
 assert.equal(row('vix').checks[0].sourceUrl,url);assert.equal(row('vix').checks[0].observation,'2026-12-29');assert.equal(row('vix').formalOutcome,null);
 assert.equal(row('dram_price').checks[0].availability,'payment-required');assert.equal(row('nand_price').checks.length,0);
 assert.equal(row('cdx_hy').checks[0].kind,'보고/환산 추정');
 assert.equal(row('gpu_price').checks[0].availability,'access-denied');assert.equal(row('gpu_price').checks[0].sourceUrl,null);
 assert.equal(row('sp500').status,'no-account-audit');assert.equal(row('sp500').otherPath,'market-indices');
 assert.ok(p.items.every(r=>r.formalOutcome===null&&r.stored===false));assert.doesNotMatch(JSON.stringify(p),/secret.example/);
});
test('B272 public HBM forecast has explicit date and estimate status, separate from actual price',()=>{
 assert.equal(H.reportAsOf,'2026-12-01');assert.equal(H.kind,'추정');assert.equal(H.value,150);
 const text=renderTrackerSourceRoute('hbm_price').textContent;
 assert.match(text,/혼합 평균판매가격 CY2027 CY2026 대비 \+150% · 추정/);
 assert.match(text,/실제 HBM4 계약단가 없음/);
});
