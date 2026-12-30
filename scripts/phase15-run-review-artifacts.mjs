import {addRepositoryPublicHistory} from './phase15-research-baseline.mjs';
// Local-only handoff files for the already-created collector run folder.
// No new provider requests, write receipts, account updates, or ledger append.
import {recoverPublicHistory} from './phase15-public-history-recovery.mjs';
import {writePrivateArtifactOnce} from './phase15-private-pending.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
import {parsePublicResearchNotes} from '../src/market/phase15-public-research-notes.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {prepareGapDisposition} from '../src/market/phase15-gap-disposition.mjs';
import {prepareRunSourceQueue} from './phase15-run-source-queue.mjs';
import {parseIntakeAuditPreview} from '../src/market/phase15-intake-audit-preview.mjs';
import {prepareDailyPrecheck} from '../src/market/phase15-daily-precheck.mjs';
import {preparePublicReferenceComparison} from './prepare-phase15-public-reference-comparison.mjs';
import {appendIntakeRunHistory,compareIntakeRunHistory} from './phase15-intake-run-history.mjs';
import {prepareDailyReviewDraft} from './phase15-daily-review-draft.mjs';
// Optional *local* previous review file. Failure never prevents the normal
// collector or its unlinked audit handoff; no path or raw payload in stdout.
export async function readRunPublicHistory(path,{knownAt}={}){
 if(!path)return {status:'not-supplied',history:null};
 try{
  const now=Date.parse(knownAt);
  if(!Number.isFinite(now))throw Error('invalid-history-time');
  const history=parsePublicResearchHistory(await readCollectorJson(path),now);
  return {status:'loaded',history};
 }catch{return {status:'invalid-or-unreadable',history:null};}
}
// Reuse the already configured previous private run directory, only when no
// explicit history file was supplied. Never scan or select another run.
async function readPreviousRunPublicHistory(dir,{knownAt}){
 if(!dir)return {status:'not-supplied',history:null};
 try{
  const now=new Date(knownAt);
  if(!Number.isFinite(+now))throw Error('invalid-history-time');
  // The run-directory-only path uses the same validated recovery as the
  // persistent checkpoint. It never scans other folders or writes files.
  const recovered=await recoverPublicHistory({history:null},[dir],{now});
  if(recovered.status==='no-history')return {status:'previous-run-no-history',history:null};
  if(recovered.status!=='recovered'||!recovered.history)throw Error('previous-run-history-review');
  return {status:'loaded-previous-run',history:recovered.history};
 }catch{return {status:'invalid-or-unreadable',history:null};}
}
export async function readRunPublicReviewInputs(historyPath,notesPath,{knownAt,previousRunDir,checkpoint=null}={}){
 // An unresolved registered-run recovery cannot be hidden by a valid older
 // checkpoint or an explicitly supplied file. Retain the known-good subset
 // for reading, but do not merge notes/baseline into the incomplete history.
 const checkpointBlocked=checkpoint?.status==='checkpoint-invalid'||
  ['public-history-recovery-review-required','prior-invalid-retained'].includes(checkpoint?.recovery?.status);
 let prior=checkpointBlocked?{status:'invalid-or-unreadable',history:checkpoint?.history??null}:
  historyPath?await readRunPublicHistory(historyPath,{knownAt}):checkpoint?.history?
  {status:'loaded-checkpoint',history:checkpoint.history}:await readPreviousRunPublicHistory(previousRunDir,{knownAt});
 // An explicitly supplied valid file may add references, never replace the
 // accumulated checkpoint. Invalid explicit input does not erase valid prior.
 if(!checkpointBlocked&&historyPath&&checkpoint?.history){
  if(prior.history){
   try{
    const merged=mergePublicResearchHistory([checkpoint.history,prior.history],{knownAt});
    if(Buffer.byteLength(JSON.stringify(merged))>2*1024*1024)throw Error('history-export-size');
    prior={status:'loaded-with-checkpoint',history:merged};
   }catch{prior={status:'invalid-or-unreadable',history:checkpoint.history};}
  }else prior={...prior,history:checkpoint.history};
 }
 const result={history:prior.history,historyStatus:prior.status,notesStatus:'not-supplied',mergeStatus:'not-requested'};
 if(!notesPath)return result;
 let note;
 try{
  note=parsePublicResearchNotes(await readCollectorJson(notesPath),Date.parse(knownAt));
  if(note.checkedOn!==new Date(Date.parse(knownAt)+9*3600000).toISOString().slice(0,10))throw Error('not-current-day');
  result.notesStatus='loaded';
 }catch{return {...result,notesStatus:'invalid-or-wrong-day'};}
 if(prior.status==='invalid-or-unreadable')return {...result,mergeStatus:'prior-unavailable-not-merged'};
 try{
  const history=mergePublicResearchHistory(prior.history?[prior.history,note]:[note],{knownAt});
  if(Buffer.byteLength(JSON.stringify(history))>2*1024*1024)throw Error('history-export-size');
  return {...result,history,mergeStatus:prior.history?'merged':'notes-only'};
 }catch{return {...result,mergeStatus:'merge-failed-prior-retained'};}
}
// The actual scheduled entry point also consumes committed research without
// requiring an operator to configure a separate path. Explicit/private failures
// remain failures and never get replaced by this repository snapshot.
export async function readScheduledPublicReviewInputs(historyPath,notesPath,options={}){
 return addRepositoryPublicHistory(await readRunPublicReviewInputs(historyPath,notesPath,options),options);
}
export async function writeRunReviewArtifacts(dir,{audit,completedAt,publicHistory=null,intakeRunHistory=null}={}){
 const files=[],failures=[];
 let draft;
 try{draft=prepareDailyReviewDraft({audit,completedAt,publicHistory});}
 catch{return {status:'artifact-error',files,failures:[{name:'review-draft',reason:'prepare-failed'}],stored:false,formalOutcome:null};}
 async function emit(name,payload,{compact=false}={}){
  try{
   let content=JSON.stringify(payload,null,compact?undefined:2)+'\n';
   if(Buffer.byteLength(content)>2*1024*1024)content=JSON.stringify(payload)+'\n';
   if(Buffer.byteLength(content)>2*1024*1024){failures.push({name,reason:'size-limit'});return;}
   await writePrivateArtifactOnce(dir,name,content);
   files.push({name,bytes:Buffer.byteLength(content),sha256:createHash('sha256').update(content).digest('hex')});
  }catch(e){failures.push({name,reason:e.code==='EEXIST'?'already-exists':'write-failed'});}
 }
 await emit('tracker-intake-audit.json',draft.trackerAudit);
 await emit('tracker-daily-review-draft.json',draft);
 // Persist only if the validated carry includes this exact audit. A damaged
 // previous index is never replaced by a single-run file.
 if(intakeRunHistory&&files.some(f=>f.name==='tracker-intake-audit.json'))try{
  const history=appendIntakeRunHistory(intakeRunHistory,draft.trackerAudit,{knownAt:completedAt});
  await emit('tracker-intake-run-history.json',history,{compact:true});
  await emit('tracker-intake-run-comparison.json',compareIntakeRunHistory(history,completedAt));
 }catch{failures.push({name:'tracker-intake-run-history.json',reason:'prepare-failed'});}
 if(draft.publicHistory)await emit('tracker-public-research-history.json',draft.publicHistory,{compact:true});
 // Preserve the date-specific 47-row comparison with the previous recorded
 // daily ledger, alongside the run audit. Never convert it into a new ledger row.
 try{await emit('tracker-daily-precheck.json',prepareDailyPrecheck({preparedAt:completedAt,publicHistory:draft.publicHistory??null}));}
 catch{failures.push({name:'tracker-daily-precheck.json',reason:'prepare-failed'});}
 // Compare the run's KST day, not the date of the last archived history.
 if(draft.publicHistory)try{
  await emit('tracker-public-reference-comparison.json',preparePublicReferenceComparison(draft.publicHistory,{day:draft.draft.checkedOn,now:Date.parse(completedAt)}));
 }catch{failures.push({name:'tracker-public-reference-comparison.json',reason:'prepare-failed'});}
 // A failed optional queue must not discard or prevent the other handoffs.
 try{if(draft.draft.checkedOn>='2026-12-30')await emit('tracker-public-source-queue.json',prepareRunSourceQueue({trackerAudit:draft.trackerAudit,publicHistory:draft.publicHistory??null}));}
 catch{failures.push({name:'tracker-public-source-queue.json',reason:'prepare-failed'});}
 if(draft.draft.checkedOn>='2026-12-30'){
  let preview;
  try{preview=parseIntakeAuditPreview(draft,Date.parse(completedAt));}
  catch{failures.push({name:'tracker-daily-route-coverage.json',reason:'prepare-failed'});}
  if(preview){
   await emit('tracker-daily-route-coverage.json',preview.routeCoverage);
   await emit('tracker-daily-lane-plan.json',preview.lanePlan);
   try{await emit('tracker-gap-disposition.json',prepareGapDisposition({knownAt:completedAt,publicHistory:draft.publicHistory??null,parsedAudit:preview}));}
   catch{failures.push({name:'tracker-gap-disposition.json',reason:'prepare-failed'});}
  }
 }
 return {status:failures.length?'artifact-error':'prepared',files,failures,items:draft.draft.items.length,confirmed:0,stored:false,formalOutcome:null};
}
