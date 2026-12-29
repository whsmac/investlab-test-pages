import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {readScheduledPublicReviewInputs,writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
import {prepareDailyRouteCoverage} from '../src/market/phase15-daily-route-coverage.mjs';
import {prepareDailyLanePlan} from '../src/market/phase15-daily-lane-plan.mjs';
import {parseIntakeAuditPreview,dailyRouteSummary} from '../src/market/phase15-intake-audit-preview.mjs';
import {ndxValuationReport,NDX_XTB_REPORT} from '../src/market/phase15-ndx-valuation-report.mjs';
const base=JSON.parse(await readFile(new URL('../docs/phase15-b429-public-research-history-20261230.json',import.meta.url)));
const older=JSON.parse(await readFile(new URL('../docs/phase15-b423-public-research-history-20261230.json',import.meta.url)));
const knownAt='2026-12-30T22:00:00.000Z';
const historicalBaseline={knownAt:base.knownAt,path:new URL('../docs/phase15-b429-public-research-history-20261230.json',import.meta.url)};
test('scheduled input bootstraps committed references, unions private history and never treats past checks as today',async()=>{
 const r=await readScheduledPublicReviewInputs(undefined,undefined,{knownAt,baseline:historicalBaseline});
 assert.equal(r.historyStatus,'loaded-repository-baseline');assert.equal(r.baselineStatus,'loaded');
 assert.equal(r.history.uniqueReferences,75);assert.equal(r.history.knownAt,base.knownAt);
 assert.equal(prepareDailyRouteCoverage({preparedAt:knownAt,publicHistory:r.history}).items.find(x=>x.id==='nasdaq100_forward_pe').publicHistoryStatus.publicToday,0);
 const merged=await readScheduledPublicReviewInputs(undefined,undefined,{knownAt,checkpoint:{history:older},baseline:historicalBaseline});
 assert.equal(merged.baselineStatus,'merged');assert.equal(merged.history.uniqueReferences,75);
 const same=await readScheduledPublicReviewInputs(undefined,undefined,{knownAt,checkpoint:{history:base},baseline:historicalBaseline});
 assert.equal(same.baselineStatus,'already-contained');assert.deepEqual(same.history,base);
 const before=await readScheduledPublicReviewInputs(undefined,undefined,{knownAt:'2026-12-29T18:00:00.000Z'});
 assert.equal(before.baselineStatus,'not-yet-known');assert.equal(before.history,null);
});
test('invalid private input is not replaced, invalid baseline leaves existing private evidence intact',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'p15-b431-'));
 try{
  const bad=join(dir,'bad.json');await writeFile(bad,'invalid');
  const invalid=await readScheduledPublicReviewInputs(bad,undefined,{knownAt,checkpoint:{history:older}});
  assert.equal(invalid.baselineStatus,'private-input-invalid-not-merged');assert.deepEqual(invalid.history,older);
  const seedBad=await readScheduledPublicReviewInputs(undefined,undefined,{knownAt,checkpoint:{history:older},baseline:{knownAt:base.knownAt,path:bad}});
  assert.equal(seedBad.baselineStatus,'invalid-or-unreadable-prior-retained');assert.deepEqual(seedBad.history,older);
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('new NTM report is not the tracker raw series or CY margin; publication-context value has no exact observation date',()=>{
 const r=ndxValuationReport(knownAt);
 assert.equal(r,NDX_XTB_REPORT);assert.equal(r.points.at(-1).value,18.9);assert.equal(r.points.at(-1).asOf,null);
 assert.equal(ndxValuationReport('2026-12-29T18:40:00.000Z'),null);
 const refs=base.references.filter(x=>x.sourceUrl===r.source);
 assert.equal(refs.filter(x=>x.id==='nasdaq100_forward_pe').length,3);
 assert.equal(refs.find(x=>x.id==='nasdaq100_growth_margin').outcome,'different-definition');
 assert.ok(refs.every(x=>x.publicDays.length===1&&x.archiveDays.length===0));
});
test('group plan preserves both sides of mixed routes and deduplicates shared feeds without treating evidence as a run',async()=>{
 const c=prepareDailyRouteCoverage({preparedAt:knownAt,publicHistory:base}),p=prepareDailyLanePlan(c);
 assert.equal(p.items.length,47);assert.equal(p.reuseGroups.length,4);assert.equal(p.recurringGroups.length,13);assert.equal(p.accountGroups.length,26);
 assert.equal(p.items.filter(x=>x.recurringRoute&&x.accountFeeds.length).length,7);
 const h=p.recurringGroups.find(x=>x.route==='h41');assert.equal(h.lanes.length,4);assert.ok(p.accountGroups.some(x=>x.feed==='WRESBAL'&&x.ids.includes('bank_reserves')));
 assert.equal(p.collectionExecuted,false);assert.equal(p.formalOutcome,null);
 const dir=await mkdtemp(join(tmpdir(),'p15-b434-'));
 try{
  const result=await writeRunReviewArtifacts(dir,{audit:[],completedAt:knownAt,publicHistory:base});
  assert.equal(result.status,'prepared');
  const out=JSON.parse(await readFile(join(dir,'tracker-daily-lane-plan.json')));
  assert.deepEqual(out,p);
  const raw=JSON.parse(await readFile(join(dir,'tracker-daily-review-draft.json')));
  const preview=parseIntakeAuditPreview(raw,Date.parse(knownAt));
  assert.match(dailyRouteSummary({view:()=>({data:preview})},'bank_reserves'),/정기 경로 판본 대조.*별도 계정 준비 경로 WRESBAL 유지/);
 }finally{await rm(dir,{recursive:true,force:true});}
});
