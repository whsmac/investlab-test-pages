import test from 'node:test';
import assert from 'node:assert/strict';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview,intakeAuditSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {weeklyUrl} from '../src/market/phase15-account-weekly.mjs';
import {rateUrls} from '../src/market/phase15-account-pairs.mjs';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
const at='2026-12-31T12:00:00.000Z',end='2026-12-30';
const [low,high]=rateUrls(end,'2026-12-29');
const audit=[
 {feed:'WRESBAL',status:'checked',sourceUrl:weeklyUrl('WRESBAL','2026-12-31',true),retrievedAt:at,latest:end},
 {feed:'WTREGEN',status:'retry',httpStatus:403},
 {feed:'bounds',status:'retry',windows:[{status:'checked',latest:'2026-12-29',end,sourceUrl:low,peerSourceUrl:high,retrievedAt:at,peerRetrievedAt:at},{status:'retry',end,httpStatus:429}]},
 {feed:'ndx',status:'checked',latest:'2026-Q3',membership:'2026-12-28',sourceUrl:'https://www.filings.report/indices/nasdaq-100',retrievedAt:at},
 {feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:'https://irates.today/cds_series.json'}
];
test('B282 alternate weekly rows, exact policy range peers and quarter provenance reach correct tracker cards',()=>{
 const p=projectIntakeAudit(audit,{completedAt:at});
 const data=parseIntakeAuditPreview(p,Date.parse(at)),reader={view:()=>({data})};
 assert.equal(data.items.size,47);
 assert.match(intakeAuditSummary(reader,'bank_reserves'),/WRESBAL.*관측 2026-12-30/);
 assert.match(intakeAuditSummary(reader,'tga'),/WTREGEN.*HTTP 403/);
 assert.equal(data.items.get('fed_target_range').length,3);
 assert.match(intakeAuditSummary(reader,'fed_target_range'),/짝 원천 .*DFEDTARU.*HTTP 429/);
 assert.match(intakeAuditSummary(reader,'nasdaq100_growth_margin'),/대상 분기 2026-Q3.*구성 기준 2026-12-28/);
 assert.equal(data.items.get('fed_assets').length,0);
 assert.equal(p.items.find(x=>x.id==='bank_reserves').stored,false);
});
test('B283 generate all 47 daily draft entries without treating preparation as actual collection or storage',()=>{
 const p=prepareDailyReviewDraft({audit,completedAt:at});
 assert.equal(p.draft.items.length,47);assert.equal(p.followups.length,47);
 assert.equal(p.stored,false);assert.equal(p.notRecorded,true);assert.equal(p.formalOutcome,null);
 assert.ok(p.draft.items.every(x=>x.outcome==='not-checked'&&x.receiptKey===null&&x.sourceUrl===null));
 const row=id=>p.followups.find(r=>r.id===id);
 assert.equal(row('cdx_ig').checks[0].availability,'payment-required');
 assert.equal(row('sp500').action,'review-existing-route');assert.equal(row('algo_buying').action,'review-public-source');
 const confirmed={id:'cdx_ig',outcome:'failed',observedOn:null,sourceUrl:'https://irates.today/cds_series.json',receiptKey:null};
 const q=prepareDailyReviewDraft({audit,completedAt:at,confirmed:[confirmed]});
 assert.equal(q.followups.length,46);assert.equal(q.draft.items.find(x=>x.id==='cdx_ig').outcome,'failed');
 for(const bad of [{...confirmed,outcome:'new-observation',observedOn:'2026-12-30',receiptKey:'fake'},{...confirmed,outcome:'rights-hold'}])assert.throws(()=>prepareDailyReviewDraft({audit,completedAt:at,confirmed:[bad]}));
 assert.throws(()=>prepareDailyReviewDraft({audit,completedAt:at,reviewedAt:'2027-01-01T00:00:00.000Z'}));
});
