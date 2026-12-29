import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp,rm,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {beginReviewStateStore} from '../scripts/phase15-review-state-store.mjs';
import {writePrivateBatchArtifacts} from '../scripts/phase15-private-batch-index.mjs';
import {privateSql} from '../scripts/phase15-account-collect.mjs';
import {projectIntakeAudit} from '../scripts/phase15-intake-audit.mjs';
import {writeRunReviewArtifacts} from '../scripts/phase15-run-review-artifacts.mjs';
import {readRunJournal} from '../scripts/phase15-private-run-journal.mjs';
import {preparePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {publicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
const at='2027-01-01T00:00:00.000Z',now=new Date(at);
const raw=[{feed:'cdx_ig',status:'retry',httpStatus:429,sourceUrl:'https://irates.today/cds_series.json'}];
const history=publicResearchHistory([preparePublicResearchNotes({completedAt:at,items:[{id:'vix',sourceUrl:'https://finance.yahoo.com/quote/%5EVIX/history/',asOf:'2026-12-28',kind:'보고',outcome:'existing-reference',reason:'prior-edition',checkedAt:at,origin:'archive-review'}]})],{knownAt:at});
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'p15-current-review-'));t.after(()=>rm(dir,{recursive:true,force:true}));
 const s=await beginReviewStateStore(dir,{now});t.after(()=>s.release());
 const p=await s.makeRunDir();await writePrivateBatchArtifacts(p,[],{sqlFor:privateSql});
 return {dir,s,p};
}
const publish=(s,p,publicHistoryRequired=false)=>s.publishRun(p,{completedAt:at,priorStatus:'not-configured',requireReviewCompletion:true,publicHistoryRequired});
test('completion requires detailed current audit plus persisted matching index',async t=>{
 const {dir,s,p}=await fixture(t);
 assert.equal((await publish(s,p)).reviewCompletion,'current-intake-audit-not-retained');
 await writeRunReviewArtifacts(p,{audit:raw,completedAt:at});
 assert.equal((await publish(s,p)).reviewCompletion,'current-intake-audit-not-retained');
 assert.equal((await readRunJournal(dir)).names.length,1);
 await s.recordIntakeAudit(projectIntakeAudit(raw,{completedAt:at}));
 assert.equal((await publish(s,p)).journalStatus,'journal-cleared');
});
test('requested public history must be retained on both sides before current pointer advances',async t=>{
 const {dir,s,p}=await fixture(t);
 await writeRunReviewArtifacts(p,{audit:raw,completedAt:at,publicHistory:history});
 await s.recordIntakeAudit(projectIntakeAudit(raw,{completedAt:at}));
 assert.equal((await publish(s,p,true)).reviewCompletion,'current-public-history-not-retained');
 await s.savePublicHistory(history,{knownAt:at});
 const path=join(p,'tracker-public-research-history.json'),before=await readFile(path,'utf8');
 await writeFile(path,'damaged');
 assert.equal((await publish(s,p,true)).reviewCompletion,'current-public-history-not-retained');
 assert.equal((await readRunJournal(dir)).names.length,1);
 await writeFile(path,before);
 assert.equal((await publish(s,p,true)).journalStatus,'journal-cleared');
});
test('wrong-time and changed same-time audit do not clear registered run',async t=>{
 const {dir,s,p}=await fixture(t);
 await s.recordIntakeAudit(projectIntakeAudit(raw,{completedAt:at}));
 const path=join(p,'tracker-intake-audit.json');
 await writeFile(path,JSON.stringify(projectIntakeAudit(raw,{completedAt:'2026-12-31T23:00:00.000Z'})),{mode:0o600});
 assert.equal((await publish(s,p)).reviewCompletion,'current-intake-audit-not-retained');
 await writeFile(path,JSON.stringify(projectIntakeAudit([],{completedAt:at})));
 assert.equal((await publish(s,p)).reviewCompletion,'current-intake-audit-not-retained');
 assert.equal((await readRunJournal(dir)).names.length,1);
});
