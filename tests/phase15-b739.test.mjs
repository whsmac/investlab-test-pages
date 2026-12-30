import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {prepareDailyReviewDraft} from '../scripts/phase15-daily-review-draft.mjs';
import {recoverPublicHistory} from '../scripts/phase15-public-history-recovery.mjs';
import {verifyCurrentReviewCompletion} from '../scripts/phase15-review-completion.mjs';
import {appendIntakeRunHistory} from '../scripts/phase15-intake-run-history.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {publicResearchHistory,samePublicResearchContent} from '../src/market/phase15-public-research-history.mjs';
const at='2026-12-30T00:00:00.000Z',now=new Date(at);
const note=preparePublicResearchNotes({completedAt:at,items:[{id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:at,origin:'archive-review'}]});
const history=publicResearchHistory([note],{knownAt:at});
const draft=prepareDailyReviewDraft({audit:[],completedAt:at,publicHistory:history});
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'p15-public-draft-recovery-'));
 t.after(()=>rm(dir,{recursive:true,force:true}));
 const put=(name,p)=>writeFile(join(dir,name),JSON.stringify(p),{mode:0o600});
 await put('tracker-daily-review-draft.json',draft);
 await put('tracker-intake-audit.json',draft.trackerAudit);
 return {dir,put};
}
test('interrupted run recovers the existing draft history only with a matching detailed audit',async t=>{
 const {dir}=await fixture(t);
 const r=await recoverPublicHistory({history:null},[dir],{now});
 assert.equal(r.status,'recovered');assert.ok(samePublicResearchContent(r.history,history));
 const repeat=await recoverPublicHistory({history:r.history},[dir],{now});
 assert.equal(repeat.status,'already-contained');
 const strict=await verifyCurrentReviewCompletion(dir,{completedAt:at,intakeHistory:appendIntakeRunHistory(null,draft.trackerAudit),publicHistory:history,publicRequired:true});
 assert.equal(strict,'current-public-history-not-retained');
});
test('a corrupt canonical history or changed detailed audit is not replaced with a draft',async t=>{
 const {dir,put}=await fixture(t);
 await put('tracker-intake-audit.json',projectIntakeAudit([{feed:'cdx_ig',status:'retry',httpStatus:429,sourceUrl:'https://irates.today/cds_series.json'}],{completedAt:at}));
 assert.equal((await recoverPublicHistory({history:null},[dir],{now})).status,'public-history-recovery-review-required');
 await put('tracker-intake-audit.json',draft.trackerAudit);
 await put('tracker-public-research-history.json',{bad:true});
 assert.equal((await recoverPublicHistory({history:null},[dir],{now})).status,'public-history-recovery-review-required');
});
