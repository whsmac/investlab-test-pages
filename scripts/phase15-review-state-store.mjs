import {priorStatusAllowsAdvance} from './phase15-prior-candidate-policy.mjs';
import {verifyCurrentReviewCompletion} from './phase15-review-completion.mjs';
import {recoverPublicHistory,publicHistoryRecoverySummary} from './phase15-public-history-recovery.mjs';
import {recoverIntakeAuditHistory,intakeAuditRecoverySummary} from './phase15-intake-audit-recovery.mjs';
import {preservePendingArchive} from './phase15-pending-archive.mjs';
import {writeReviewCheckpointHandoff,clearReviewCheckpointHandoff,clearReviewCheckpointHandoffPrefix,planReviewCheckpointHandoffs,reviewHandoffSummary,reviewTransitionAllowed} from './phase15-review-checkpoint-handoff.mjs';
import {openTerminalRetry,inspectTerminalRetry} from './phase15-terminal-retry.mjs';
import {openLaneRetry,inspectLaneRetry} from './phase15-lane-retry.mjs';
import {readRunJournal,writeRunJournal,journalRunName,recoveryDirectories} from './phase15-private-run-journal.mjs';
import {selectPrivateRun,publishPrivateRunPointer} from './phase15-private-run-pointer.mjs';
import {tmpdir} from 'node:os';
import {selectRetryResponses,replaceRetryResponses} from './phase15-retry-response.mjs';
import {parseIntakeRunHistory,appendIntakeRunHistory,compareIntakeRunHistory} from './phase15-intake-run-history.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory,samePublicResearchContent} from '../src/market/phase15-public-research-history.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
// Optional persistent private staging checkpoint. Never an account receipt.
// Requires a pre-existing private directory outside the checkout. No discovery.
import {lstat,realpath,open,mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {isAbsolute,relative,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {REVIEW_STATE_FILE,reviewReplayState,priorReviewFile} from './phase15-review-replay.mjs';
const INTAKE_HISTORY_FILE='tracker-intake-run-history.json';
const PUBLIC_HISTORY_FILE='tracker-public-research-history.json';
const PUBLIC_LIMIT=2*1024*1024;
const lockName='.phase15-review.lock';
const error=()=>Error('private-review-checkpoint-unavailable');
const check=x=>{if(!x)throw error();};
const handoffBlocks=status=>['handoff-review-required','handoff-save-failed','handoff-cleanup-review-required','explicit-handoff-review-required'].includes(status);
function validated(raw){
 check(raw&&raw.format==='P15_REVIEW_REPLAY_STATE_1'&&raw.stored===false&&typeof raw.asOf==='string'&&Number.isFinite(Date.parse(raw.asOf))&&new Date(raw.asOf).toISOString()===raw.asOf&&raw.items&&typeof raw.items==='object'&&!Array.isArray(raw.items));
 const normalized=reviewReplayState(raw.items,new Date(raw.asOf));
 const keys=Object.keys(raw.items);
 check(keys.length>0&&keys.length===Object.keys(normalized.items).length&&keys.every(k=>raw.items[k].reviewIdentity===normalized.items[k].reviewIdentity));
 // A digest alone does not validate the source, units, periods or reported values.
 for(const [feed,p] of Object.entries(normalized.items))parseReviewPreview(p,feed,Date.parse(raw.asOf));
 return normalized;
}
async function readState(path){
 try{return validated(await readCollectorJson(path,524288,{privateFile:true}));}
 catch(e){if(e.code==='ENOENT')return null;throw error();}
}
async function writeCheckpoint(dir,state){
 const json=JSON.stringify(state);check(Buffer.byteLength(json)<=524288);
 const tmp=await mkdtemp(join(dir,'.phase15-stage-'));
 try{const pathname=join(tmp,REVIEW_STATE_FILE);await writeFile(pathname,json,{mode:0o600,flag:'wx'});await rename(pathname,join(dir,REVIEW_STATE_FILE));}
 finally{await rm(tmp,{recursive:true,force:true});}
}
async function privateDirectory(requested,checkout){
 check(typeof requested==='string'&&isAbsolute(requested));
 let dir,root,stat;
 try{stat=await lstat(requested);dir=await realpath(requested);root=await realpath(checkout);}catch{throw error();}
 const rel=relative(root,dir);
 check(stat.isDirectory()&&!stat.isSymbolicLink()&&(stat.mode&0o077)===0&&(typeof process.getuid!=='function'||stat.uid===process.getuid())&&rel&&(rel==='..'||rel.startsWith('..'+sep)||isAbsolute(rel)));
 return dir;
}
async function readPublicCheckpoint(dir,now){
 try{
  const history=parsePublicResearchHistory(await readCollectorJson(join(dir,PUBLIC_HISTORY_FILE),PUBLIC_LIMIT,{privateFile:true}),+now);
  return {status:'checkpoint-loaded',history};
 }catch(e){return {status:e.code==='ENOENT'?'checkpoint-empty':'checkpoint-invalid',history:null};}
}
async function readIntakeCheckpoint(dir,now){
 try{
  const history=parseIntakeRunHistory(await readCollectorJson(join(dir,INTAKE_HISTORY_FILE),PUBLIC_LIMIT,{privateFile:true}),+now);
  return {status:'checkpoint-loaded',history};
 }catch(e){return {status:e.code==='ENOENT'?'checkpoint-empty':'checkpoint-invalid',history:null};}
}
async function readIntakeFallback(dir,now){
 if(!dir)return {status:'not-configured',history:null};
 try{
  const d=await lstat(dir);
  check(d.isDirectory()&&!d.isSymbolicLink()&&(d.mode&0o077)===0&&(typeof process.getuid!=='function'||d.uid===process.getuid()));
  const x=await readIntakeCheckpoint(dir,now);
  return {...x,status:x.status==='checkpoint-loaded'?'previous-run-loaded':x.status};
 }catch{return {status:'checkpoint-invalid',history:null};}
}
async function selectIntakeHistory(dir,fallbackDir,now){
 if(!dir)return readIntakeFallback(fallbackDir,now);
 const p=await readIntakeCheckpoint(dir,now);
 return p.status==='checkpoint-empty'&&fallbackDir?readIntakeFallback(fallbackDir,now):p;
}
export async function inspectIntakeHistoryCheckpoint(requested,{fallbackDir,recoveryDirs,now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 try{
  const d=requested?await privateDirectory(requested,checkout):null;
  const x=await selectIntakeHistory(d,fallbackDir,now);
  const r=await recoverIntakeAuditHistory(x,recoveryDirs??(fallbackDir?[fallbackDir]:[]),{now});
  return {status:x.status,runs:r.history?.runs.length??0,latestCompletedAt:r.history?.runs.at(-1)?.completedAt??null,...(r.status!=='not-configured'?{recovery:intakeAuditRecoverySummary(r)}:{}),stored:false};
 }catch{return {status:'checkpoint-invalid',runs:0,latestCompletedAt:null,stored:false};}
}
function currentIntakeRecord(audit,prior,knownAt){
 try{
  const current=appendIntakeRunHistory(prior,audit,{knownAt});
  check(Buffer.byteLength(JSON.stringify(current)+'\n')<=PUBLIC_LIMIT);
  return {history:current,comparison:compareIntakeRunHistory(current,audit.completedAt)};
 }catch{return {history:null,comparison:null};}
}
// Read-only preflight; never acquire a lock or disclose the path or contents.
export async function inspectPublicHistoryCheckpoint(requested,{recoveryDirs=[],now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 if(requested===undefined||requested==='')return {status:'not-configured',history:null};
 try{const p=await readPublicCheckpoint(await privateDirectory(requested,checkout),now);const r=await recoverPublicHistory(p,recoveryDirs,{now});return {...p,history:r.history,...(r.status==='not-configured'?{}:{recovery:publicHistoryRecoverySummary(r)}),...(r.recovered?{status:'checkpoint-recovered'}:{})};}
 catch{return {status:'checkpoint-invalid',history:null};}
}
// Advisory only: the actual runner still acquires the exclusive lock and
// validates the snapshot again. Never remove a lock or disclose its contents.
export async function inspectReviewStateStore(requested,{now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 const result=(status,extra={})=>({format:'P15_REVIEW_STATE_STATUS_1',status,readOnly:true,executed:false,stored:false,...extra});
 if(requested===undefined||requested==='')return result('run-directory-only');
 let dir;
 try{dir=await privateDirectory(requested,checkout);}catch{return result('invalid-directory');}
 try{await lstat(join(dir,lockName));return result('locked');}catch(e){if(e.code!=='ENOENT')return result('directory-unavailable');}
 try{
  const previous=await readState(join(dir,REVIEW_STATE_FILE));
  check(Number.isFinite(+now)&&(!previous||Date.parse(previous.asOf)<=+now));
  return previous?result('checkpoint-reused',{feeds:Object.keys(previous.items).length,asOf:previous.asOf}):result('checkpoint-initial');
 }catch{return result('checkpoint-invalid');}
}
export async function inspectReviewCheckpointHandoff(requested,{fallbackDir,now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 if(!requested)return {status:'not-configured',ready:0,applied:0,invalid:0,stored:false};
 try{
  const dir=await privateDirectory(requested,checkout),previous=await readState(join(dir,REVIEW_STATE_FILE)),journal=await readRunJournal(dir);
  check(journal.status!=='journal-invalid-or-unreadable'&&(!previous||Date.parse(previous.asOf)<=+now));
  return reviewHandoffSummary(await planReviewCheckpointHandoffs(journal.names.map(n=>join(dir,n)),previous,{now,validate:validated,explicit:!!fallbackDir}));
 }catch{return {status:'handoff-review-required',ready:0,applied:0,invalid:1,stored:false};}
}
// No locks or file writes in preflight. The real run rechecks under lock.
export async function inspectRetryCheckpoint(requested,{fallbackDir,now=new Date(),explicit=false,checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 if(explicit)return {status:'explicit-shared-priority',count:0};
 try{
  const dir=requested?await privateDirectory(requested,checkout):null;
  const {input,...status}=await selectRetryResponses(dir,fallbackDir,{now,explicit});
  return status;
 }catch{return {status:'invalid-or-unreadable',count:0};}
}
export async function inspectTerminalRetryCheckpoint(requested,{now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 try{return await inspectTerminalRetry(requested?await privateDirectory(requested,checkout):null,{now});}
 catch{return {status:'invalid-or-unreadable',count:0,stored:false};}
}
export async function inspectLaneRetryCheckpoint(requested,{now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 try{return await inspectLaneRetry(requested?await privateDirectory(requested,checkout):null,{now});}
 catch{return {status:'invalid-or-unreadable',count:0,lanes:0,stored:false};}
}
// Read-only resolution for the preflight; caller must not expose the path.
export async function inspectPreviousRunSelection(requested,{fallbackDir,now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 try{
  const dir=requested?await privateDirectory(requested,checkout):null;
  const selection=await selectPrivateRun(dir,fallbackDir,{now}),journal=await readRunJournal(dir);
  return {...selection,journalStatus:journal.status,pendingRunCount:journal.names.length,recoveryDirs:recoveryDirectories(dir,selection.dir,journal)};
 }
 catch{return {status:'pointer-invalid-or-unreadable',...(fallbackDir?{dir:fallbackDir}:{}),canAdvance:false,journalStatus:'journal-invalid-or-unreadable',pendingRunCount:0,recoveryDirs:fallbackDir?[fallbackDir]:[]};}
}
// Initialize the empty stage before advertising a run in the journal.
async function makeInitializedRun(parent,initialize){
 const p=await mkdtemp(join(parent,'il-daily-'));
 try{if(initialize!==undefined){check(typeof initialize==='function');await initialize(p);}return p;}
 catch(e){await rm(p,{recursive:true,force:true}).catch(()=>{});throw e;}
}
export async function beginReviewStateStore(requested,{fallbackDir,now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 const knownAt=Number.isFinite(+now)?now.toISOString():null;
 const fallback=feed=>knownAt===null?Promise.resolve(null):priorReviewFile(fallbackDir,feed,{knownAt});
 if(requested===undefined||requested===''){
  const initial=await selectIntakeHistory(null,fallbackDir,now);
  const auditRecovery=await recoverIntakeAuditHistory(initial,fallbackDir?[fallbackDir]:[],{now});
  const recordIntakeAudit=async(audit,{knownAt=audit?.completedAt}={})=>{
   if(initial.status==='checkpoint-invalid'||auditRecovery.status==='intake-audit-recovery-review-required')return {status:'prior-invalid-retained',history:null,comparison:null,stored:false};
   const x=currentIntakeRecord(audit,auditRecovery.history,knownAt);
   return {...x,status:x.history?'run-directory-only':'history-append-failed',stored:false};
  };
  return {intakeAuditRecovery:intakeAuditRecoverySummary(auditRecovery),openTerminalRetry:options=>openTerminalRetry(null,{now,...options}),openLaneRetry:options=>openLaneRetry(null,{now,...options}),previousRecoveryDirs:fallbackDir?[fallbackDir]:[],journalStatus:'not-configured',pendingRunCount:0,previousRunDir:fallbackDir,previousRunStatus:fallbackDir?'explicit-previous-run':'not-configured',makeRunDir:initialize=>makeInitializedRun(tmpdir(),initialize),publishRun:async()=>({status:'run-directory-only',stored:false}),previousDir:fallbackDir,prior:fallback,status:'run-directory-only',save:async()=>({status:'run-directory-only'}),publicHistory:{status:'not-configured',history:null},savePublicHistory:async()=>({status:'run-directory-only',stored:false}),recordIntakeAudit,readRetry:options=>selectRetryResponses(null,fallbackDir,{now,...options}),saveRetry:async()=>({status:'run-directory-only',count:0}),release:async()=>{}};
 }
 const dir=await privateDirectory(requested,checkout);
 const lock=join(dir,lockName);let handle;
 try{handle=await open(lock,'wx',0o600);}catch{throw Error('private-review-checkpoint-locked-or-unavailable');}
 let held=true;
 async function release(){if(!held)return;held=false;try{await handle.close();}finally{await rm(lock,{force:true});}}
 try{
  const selection=await selectPrivateRun(dir,fallbackDir,{now});
  fallbackDir=selection.dir;
  const journal=await readRunJournal(dir);
  check(journal.status!=='journal-invalid-or-unreadable');
  let pending=[...journal.names];
  const previousRecoveryDirs=recoveryDirectories(dir,selection.dir,journal);
  const createdRuns=new Set();
  async function makeRunDir(initialize){
   check(held&&createdRuns.size===0);const p=await makeInitializedRun(dir,initialize);
   try{
    const next=[...pending,journalRunName(dir,p)];
    await writeRunJournal(dir,next);pending=next;createdRuns.add(p);return p;
   }catch(e){await rm(p,{recursive:true,force:true}).catch(()=>{});throw e;}
  }
  async function publishRun(p,options){
   if(!held||!createdRuns.has(p))return {status:'checkpoint-not-held-or-run-unknown',stored:false};
   if(handoffBlocks(reviewHandoff.status))return {status:'review-handoff-pointer-retained',journalStatus:'journal-pending',pendingRunCount:pending.length,stored:false};
   if(publicRecovery.status==='public-history-recovery-review-required'||publicRecovery.status==='prior-invalid-retained'||publicRecovery.recovered&&!publicPersisted)return {status:'public-history-pointer-retained',journalStatus:'journal-pending',pendingRunCount:pending.length,stored:false};
   if(auditRecovery.status==='intake-audit-recovery-review-required'||auditRecovery.status==='prior-invalid-retained'||auditRecovery.recovered&&!intakePersisted)return {status:'intake-audit-history-pointer-retained',journalStatus:'journal-pending',pendingRunCount:pending.length,stored:false};
   if(options?.requireReviewCompletion){
    const intake=await readIntakeCheckpoint(dir,new Date(options.completedAt)),pub=await readPublicCheckpoint(dir,new Date(options.completedAt));
    const reviewCompletion=await verifyCurrentReviewCompletion(p,{completedAt:options.completedAt,intakeHistory:intake.history,publicHistory:pub.history,publicExpected:options.publicHistoryExpected,publicRequired:options.publicHistoryRequired});
    if(reviewCompletion!=='current-review-retained')return {status:'current-review-pointer-retained',reviewCompletion,journalStatus:'journal-pending',pendingRunCount:pending.length,stored:false};
   }
   // An ineligible pointer cannot clear registrations. The original review
   // files are still reachable through the journal; copying the growing
   // archive now would only amplify disk usage and later recovery budgets.
   // Reconcile and archive them once a pointer is actually eligible.
   if(!selection.canAdvance||!priorStatusAllowsAdvance(options?.priorStatus))return {
    status:!selection.canAdvance?'previous-pointer-retained':'prior-review-pointer-retained',
    pendingArchive:{status:'deferred-pointer-blocked',stored:false,formalOutcome:null},
    journalStatus:'journal-pending',pendingRunCount:pending.length,stored:false
   };
   const pendingArchive=await preservePendingArchive(previousRecoveryDirs,p);
   if(pendingArchive.status==='pending-archive-review-required')return {status:'pending-archive-pointer-retained',pendingArchive,journalStatus:'journal-pending',pendingRunCount:pending.length,stored:false};
   const result={...await publishPrivateRunPointer(dir,p,{...options,previous:selection}),pendingArchive};
   // Clear registrations only after a successful pointer advance. The new
   // pointer contains carried originals. Any interrupted clear is conservative.
   if(result.status==='pointer-retained'){
    try{await writeRunJournal(dir,[]);pending=[];return {...result,journalStatus:'journal-cleared',pendingRunCount:0};}
    catch{return {...result,journalStatus:'journal-clear-failed',pendingRunCount:pending.length};}
   }
   return {...result,journalStatus:'journal-pending',pendingRunCount:pending.length};
  }
  let previous=await readState(join(dir,REVIEW_STATE_FILE));check(!previous||Date.parse(previous.asOf)<=+now);
  const handoff=await planReviewCheckpointHandoffs(journal.names.map(n=>join(dir,n)),previous,{now,validate:validated,explicit:selection.status==='explicit-previous-run'});
  let reviewHandoff=reviewHandoffSummary(handoff);
  if(handoff.ready){
   try{await writeCheckpoint(dir,handoff.state);previous=handoff.state;reviewHandoff.status='handoff-restored';}
   catch{reviewHandoff.status='handoff-save-failed';}
  }
  if(['handoff-restored','handoff-already-applied'].includes(reviewHandoff.status)){
   const {pending:cleanupPending}=await clearReviewCheckpointHandoffPrefix(handoff.markers);
   if(cleanupPending){reviewHandoff.cleanupPending=cleanupPending;reviewHandoff.status='handoff-cleanup-review-required';}
  }
  let last=previous;
  const publicInitial=await readPublicCheckpoint(dir,now);
  const publicRecovery=await recoverPublicHistory(publicInitial,previousRecoveryDirs,{now});
  const publicHistory={...publicInitial,history:publicRecovery.history,recovery:publicHistoryRecoverySummary(publicRecovery),...(publicRecovery.recovered?{status:'checkpoint-recovered'}:{})};
  let publicLast=publicHistory.history,publicPersisted=publicInitial.status==='checkpoint-loaded'&&!publicRecovery.recovered;
  const intakeInitial=await selectIntakeHistory(dir,fallbackDir,now);
  const auditRecovery=await recoverIntakeAuditHistory(intakeInitial,previousRecoveryDirs,{now});
  let intakeLast=auditRecovery.history,intakePersisted=intakeInitial.status==='checkpoint-loaded'&&!auditRecovery.recovered;
  async function recordIntakeAudit(audit,{knownAt=audit?.completedAt,persist=true}={}){
   if(!held)return {status:'checkpoint-not-held',history:null,comparison:null,stored:false};
   if(intakeInitial.status==='checkpoint-invalid'||auditRecovery.status==='intake-audit-recovery-review-required')return {status:'prior-invalid-retained',history:null,comparison:null,stored:false};
   const x=currentIntakeRecord(audit,intakeLast,knownAt);
   if(!x.history)return {...x,status:'history-append-failed',stored:false};
   if(!persist)return {...x,status:'checkpoint-history-prepared',stored:false};
   try{
    if(intakeLast&&JSON.stringify(intakeLast)===JSON.stringify(x.history)&&intakePersisted)return {...x,status:'checkpoint-history-unchanged',stored:false};
    const temp=await mkdtemp(join(dir,'.phase15-intake-stage-'));
    try{
     const path=join(temp,INTAKE_HISTORY_FILE);
     await writeFile(path,JSON.stringify(x.history)+'\n',{mode:0o600,flag:'wx'});
     await rename(path,join(dir,INTAKE_HISTORY_FILE));intakeLast=x.history;intakePersisted=true;
    }finally{await rm(temp,{recursive:true,force:true});}
    return {...x,status:'checkpoint-history-retained',stored:false};
   }catch{return {...x,status:'checkpoint-history-save-failed',stored:false};}
  }
  async function savePublicHistory(raw,{knownAt}={}){
   if(!held)return {status:'checkpoint-not-held',stored:false};
   if(publicHistory.status==='checkpoint-invalid'||publicRecovery.status==='public-history-recovery-review-required')return {status:'checkpoint-invalid-retained',stored:false};
   if(!raw)return {status:'no-public-history',stored:false};
   try{
    const next=parsePublicResearchHistory(raw,Date.parse(knownAt));
    const merged=publicLast?mergePublicResearchHistory([publicLast,next],{knownAt}):next;
    // An unchanged history needs no disk rewrite or artificial review date.
    if(publicPersisted&&publicLast&&samePublicResearchContent(publicLast,merged))return {status:'checkpoint-history-unchanged',references:publicLast.uniqueReferences,stored:false};
    const json=JSON.stringify(merged)+'\n';check(Buffer.byteLength(json)<=PUBLIC_LIMIT);
    const tmp=await mkdtemp(join(dir,'.phase15-public-stage-'));
    try{
     const path=join(tmp,PUBLIC_HISTORY_FILE);
     await writeFile(path,json,{mode:0o600,flag:'wx'});
     await rename(path,join(dir,PUBLIC_HISTORY_FILE));publicLast=merged;publicPersisted=true;
    }finally{await rm(tmp,{recursive:true,force:true});}
    return {status:'checkpoint-history-retained',references:merged.uniqueReferences,stored:false};
   }catch{return {status:'checkpoint-history-save-failed',stored:false};}
  }
  async function saveRetry(audit,peek,options={}){
   if(!held)return {status:'checkpoint-not-held',count:0};
   try{return await replaceRetryResponses(dir,audit,peek,options);}
   catch{return {status:'checkpoint-retry-save-failed',count:0};}
  }
  async function save(state,{runDir}={}){
   check(held);
   if(handoffBlocks(reviewHandoff.status))return {status:'checkpoint-handoff-review-required',stored:false};
   if(!Object.keys(state.items??{}).length){check(!last);return {status:'no-candidates'};}
   const next=validated(state);
   check(reviewTransitionAllowed(last,next)&&Buffer.byteLength(JSON.stringify(next))<=524288);
   if(runDir!==undefined){
    check(createdRuns.has(runDir));
    await writeReviewCheckpointHandoff(runDir,last,next);
   }
   await writeCheckpoint(dir,next);last=next;
   if(runDir!==undefined&&!await clearReviewCheckpointHandoff(runDir)){reviewHandoff.status='handoff-cleanup-review-required';reviewHandoff.cleanupPending=1;}
   return {status:'checkpoint-retained',feeds:Object.keys(next.items).length,stored:false};
  }
  let terminalRetryOpened=false;
  async function openLockedTerminalRetry(options){
   if(!held||terminalRetryOpened)return {status:'checkpoint-not-held-or-already-opened',count:0,records:[],save:async()=>({status:'checkpoint-not-held-or-already-opened',count:0}),summary:()=>({status:'checkpoint-not-held-or-already-opened',count:0})};
   terminalRetryOpened=true;
   const r=await openTerminalRetry(dir,{now,...options});
   return {...r,save:(...args)=>held?r.save(...args):Promise.resolve({status:'checkpoint-not-held',count:0})};
  }
  let laneRetryOpened=false;
  async function openLockedLaneRetry(options){
   if(!held||laneRetryOpened)return {status:'checkpoint-not-held-or-already-opened',count:0,save:async()=>({status:'checkpoint-not-held-or-already-opened',count:0})};
   laneRetryOpened=true;
   const r=await openLaneRetry(dir,{now,...options});
   return {...r,save:(...args)=>held?r.save(...args):Promise.resolve({status:'checkpoint-not-held',count:0})};
  }
  return {reviewHandoff,publicHistoryRecovery:publicHistoryRecoverySummary(publicRecovery),intakeAuditRecovery:intakeAuditRecoverySummary(auditRecovery),openTerminalRetry:openLockedTerminalRetry,openLaneRetry:openLockedLaneRetry,previousRecoveryDirs,journalStatus:journal.status,pendingRunCount:journal.names.length,previousRunDir:fallbackDir,previousRunStatus:selection.status,makeRunDir,publishRun,previousDir:previous?dir:fallbackDir,prior:feed=>previous&&Object.hasOwn(previous.items,feed)?Promise.resolve(previous.items[feed]):fallback(feed),status:previous?'checkpoint-reused':'checkpoint-initial',save,publicHistory,savePublicHistory,recordIntakeAudit,readRetry:options=>held?selectRetryResponses(dir,fallbackDir,{now,...options}):Promise.resolve({status:'checkpoint-not-held',count:0}),saveRetry,release};
 }catch(e){await release();throw e;}
}
