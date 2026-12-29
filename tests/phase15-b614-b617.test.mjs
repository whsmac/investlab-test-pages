import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {appendIntakeRunHistory} from '../scripts/phase15-intake-run-history.mjs';
import {recoverIntakeAuditHistory} from '../scripts/phase15-intake-audit-recovery.mjs';
import {recoverPublicHistory} from '../scripts/phase15-public-history-recovery.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {publicResearchHistory,samePublicResearchContent} from '../src/market/phase15-public-research-history.mjs';
const early='2026-12-29T00:00:00.000Z',later='2026-12-30T00:00:00.000Z',now=new Date(later);
const audit=(at,rows=[])=>projectIntakeAudit(rows,{completedAt:at});
const different=[{feed:'cdx_ig',status:'retry',httpStatus:429,sourceUrl:'https://irates.today/cds_series.json'}];
async function fixture(t,history){
 const dir=await mkdtemp(join(tmpdir(),'p15-index-recovery-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 await writeFile(join(dir,'tracker-intake-audit.json'),JSON.stringify(audit(later)),{mode:0o600});
 if(history)await writeFile(join(dir,'tracker-intake-run-history.json'),JSON.stringify(history),{mode:0o600});
 return dir;
}
test('a registered run restores missing older diagnostic indexes even when its latest audit was already retained',async t=>{
 const old=appendIntakeRunHistory(null,audit(early));
 const full=appendIntakeRunHistory(old,audit(later));
 const base=appendIntakeRunHistory(null,audit(later));
 const dir=await fixture(t,full);
 const r=await recoverIntakeAuditHistory({history:base},[dir],{now});
 assert.equal(r.status,'recovered');assert.equal(r.recovered,1);assert.equal(r.duplicates,1);assert.deepEqual(r.history,full);
 const again=await recoverIntakeAuditHistory({history:r.history},[dir],{now});
 assert.equal(again.status,'already-indexed');assert.equal(again.recovered,0);
});
test('conflicting older aggregate is quarantined without replacing the checkpoint',async t=>{
 const old=appendIntakeRunHistory(null,audit(early));
 const full=appendIntakeRunHistory(appendIntakeRunHistory(null,audit(early,different)),audit(later));
 const dir=await fixture(t,full);
 const r=await recoverIntakeAuditHistory({history:old},[dir],{now});
 assert.equal(r.status,'intake-audit-recovery-review-required');assert.deepEqual(r.history,old);
});
test('aggregate that omits its own detailed audit is not accepted',async t=>{
 const old=appendIntakeRunHistory(null,audit(early));
 const dir=await fixture(t,old);
 assert.equal((await recoverIntakeAuditHistory({history:null},[dir],{now})).status,'intake-audit-recovery-review-required');
});
test('public histories with reordered JSON are contained; genuine new review events are not',async t=>{
 const note=preparePublicResearchNotes({completedAt:early,items:[{id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:early,origin:'archive-review'},{id:'cdx_ig',sourceUrl:'https://irates.today/cds_series.json',asOf:null,kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:early,origin:'archive-review'}]});
 const h=publicResearchHistory([note],{knownAt:early});
 const reordered={...h,references:h.references.slice().reverse().map(r=>Object.fromEntries(Object.entries(r).reverse()))};
 assert.equal(samePublicResearchContent(h,reordered),true);
 const laterNote=preparePublicResearchNotes({completedAt:later,items:note.items.map(r=>({...r,checkedAt:later}))});
 const more=publicResearchHistory([note,laterNote],{knownAt:later});
 assert.equal(samePublicResearchContent(h,more),false);
 const dir=await fixture(t);
 await writeFile(join(dir,'tracker-public-research-history.json'),JSON.stringify(reordered),{mode:0o600});
 const r=await recoverPublicHistory({history:h},[dir],{now});
 assert.equal(r.status,'already-contained');assert.equal(r.duplicates,1);
});
