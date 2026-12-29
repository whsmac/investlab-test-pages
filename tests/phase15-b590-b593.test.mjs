import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
const history=JSON.parse(readFileSync(new URL('../docs/phase15-b589-public-research-history-20261230.json',import.meta.url)));
const knownAt='2026-12-30T03:00:00.000Z';
const expected=JSON.parse(readFileSync(new URL('../docs/phase15-b590-b593-gap-disposition-20261230.json',import.meta.url)));
const url='https://irates.today/cds_series.json';
const raw=[{feed:'cdx_ig',status:'retry',httpStatus:402,sourceUrl:url},{feed:'cdx_hy',status:'retry',httpStatus:403,sourceUrl:url},{feed:'finra',status:'retry',httpStatus:429,sourceUrl:'https://www.finra.org/rules-guidance/key-topics/margin-accounts/margin-statistics'}];
test('public reference baseline distinguishes definition, source license, payment and no confirmed unavailability',()=>{
 const p=prepareGapDisposition({knownAt:expected.preparedAt,publicHistory:history});
 assert.deepEqual(p,expected);
 assert.equal(p.items.length,47);assert.equal(p.explicitGapCount,14);assert.equal(p.confirmedUnavailableCount,0);
 assert.deepEqual(p.indicatorClassifications,{'no-recorded-exact-gap':33,'free-exact-unconfirmed':4,'basis-unverified':8,'license-limited':2});
 const row=id=>p.items.find(r=>r.id===id);
 assert.equal(row('nasdaq100_forward_pe').classification,'basis-unverified');
 assert.equal(row('nasdaq100_forward_pe').sourceConstraints[0].condition,'product-license');
 assert.equal(row('cdx_ig').sourceConstraints.length,0);
 assert.equal(row('hbm_price').classification,'free-exact-unconfirmed');
 assert.ok(row('hbm_price').sourceConstraints.some(x=>x.condition==='paid-detail'));
 assert.equal(p.sections[0].classification,'paid-detail-observed');
 assert.ok(p.sections[0].sourceConstraints[0].evidence.some(x=>x.origin==='archive-review'));
 assert.ok([...p.items,...p.sections].every(r=>r.confirmedIndicatorUnavailable===false&&r.sourceConstraints.every(x=>x.purchase===false)));
});
test('actual HTTP evidence only applies to its exact target, preserves unknown observation time',()=>{
 const parsedAudit=parseIntakeAuditPreview(projectIntakeAudit(raw,{completedAt:knownAt}),Date.parse(knownAt));
 const p=prepareGapDisposition({knownAt,parsedAudit,publicHistory:history});
 const get=id=>p.items.find(r=>r.id===id);
 assert.deepEqual(get('cdx_ig').sourceConstraints.map(x=>x.condition),['paid-detail']);
 assert.deepEqual(get('cdx_hy').sourceConstraints.map(x=>x.condition),['access-restricted']);
 assert.equal(get('cdx_ig').sourceConstraints[0].evidence[0].checkedAt,null);
 assert.deepEqual(get('margin_debt').sourceConstraints.map(x=>x.condition),['rate-limited']);
 assert.equal(get('cdx_ig').classification,'free-exact-unconfirmed');
 assert.equal(p.confirmedUnavailableCount,0);
 assert.throws(()=>prepareGapDisposition({knownAt:'2026-12-30T04:00:00.000Z',parsedAudit}));
});
test('scheduled local artifact generation includes the 47-row distinction without real collection',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-gap-'));
 try{
  const result=await writeRunReviewArtifacts(dir,{audit:raw,completedAt:knownAt,publicHistory:history});
  assert.equal(result.status,'prepared');assert.equal(result.stored,false);assert.equal(result.confirmed,0);
  const p=JSON.parse(await readFile(join(dir,'tracker-gap-disposition.json'),'utf8'));
  assert.equal(p.tracked,47);assert.equal(p.formalOutcome,null);assert.equal(p.collectionExecuted,false);
  assert.equal(p.items.find(r=>r.id==='cdx_ig').sourceConstraints[0].condition,'paid-detail');
 }finally{await rm(dir,{recursive:true,force:true});}
});
