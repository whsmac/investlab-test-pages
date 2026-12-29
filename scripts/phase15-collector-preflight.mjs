import {inspectPendingArchive} from './phase15-pending-archive.mjs';
import {inspectPriorCandidateRecovery,inspectPriorRunHealth} from './phase15-prior-candidate-recovery.mjs';
// Local configuration inspection only. Never opens a network connection,
// starts the collector, acquires a lock, or exports private input contents.
import {readCollectorJson,LARGE_COLLECTOR_INPUT,needsBenchmarkInput} from './phase15-local-input.mjs';
import {validateMarketBenchmarkReport} from '../src/market/market-index-validation.mjs';
import {inspectReviewFallback} from './phase15-review-replay.mjs';
import {scheduledSourceGate,scheduledIntakeMode} from './phase15-source-gate.mjs';
import {inspectPreviousPrivateBatches} from './phase15-private-batch-index.mjs';
import {sharedResponseLoader} from './phase15-shared-response.mjs';
import {readScheduledPublicReviewInputs} from './phase15-run-review-artifacts.mjs';
import {inspectReviewStateStore,inspectReviewCheckpointHandoff,inspectPublicHistoryCheckpoint,inspectIntakeHistoryCheckpoint,inspectRetryCheckpoint,inspectLaneRetryCheckpoint,inspectTerminalRetryCheckpoint,inspectPreviousRunSelection} from './phase15-review-state-store.mjs';
export async function inspectCollectorInputs(env,{now=new Date(),checkSeen,checkReuse,decodeBatch,benchmarkDefault=new URL('../data/market-index-benchmarks.json',import.meta.url)}={}){
 const inputs={};let seenKeys;
 const selection=await inspectPreviousRunSelection(env.PHASE15_REVIEW_STATE_DIR,{fallbackDir:env.PHASE15_REVIEW_PENDING_DIR,now});
 const previousRunDir=selection.dir;
 inputs.previousRun={status:selection.status,...(selection.pointerStatus?{pointerStatus:selection.pointerStatus}:{}),journalStatus:selection.journalStatus,pendingRunCount:selection.pendingRunCount,recoveryRunCount:selection.recoveryDirs.length};
 const check=async(name,fn)=>{
  try{inputs[name]=await fn();}catch{inputs[name]={status:'invalid-or-unreadable'};}
 };
 await check('seen',async()=>env.PHASE15_SEEN?
  {status:'valid',keyCount:(seenKeys=new Set(checkSeen(await readCollectorJson(env.PHASE15_SEEN,LARGE_COLLECTOR_INPUT)))).size}:
  {status:'required-not-supplied'});
 await check('reuse',async()=>({status:'valid',feedCount:new Set(checkReuse(env.PHASE15_REUSED)).size}));
 await check('sourceGate',async()=>{
  const mode=scheduledIntakeMode(env);
  const manifest=env.PHASE15_SOURCE_GATE===undefined?undefined:await readCollectorJson(env.PHASE15_SOURCE_GATE);
  scheduledSourceGate(manifest,{now,mode});
  return {status:manifest!==undefined?'reviewed-manifest':mode==='reviewed'?'reviewed-empty':'tracker-default',mode};
 });
 await check('sharedResponses',async()=>{
  if(!env.PHASE15_SHARED_RESPONSES)return {status:'not-supplied'};
  const report=sharedResponseLoader(await readCollectorJson(env.PHASE15_SHARED_RESPONSES,LARGE_COLLECTOR_INPUT),
   ()=>{throw Error('preflight-network-disabled');},now).report();
  return {status:report.ignored||report.conflictingOrInvalid?'partial-review':'valid',
   ignored:report.ignored,conflictingOrInvalid:report.conflictingOrInvalid};
 });
 await check('pendingArchive',()=>inspectPendingArchive(selection.recoveryDirs));
 await check('priorBatches',async()=>inspectPreviousPrivateBatches(previousRunDir,{decode:decodeBatch,seen:seenKeys}));
 await check('priorRecovery',async()=>inspectPriorCandidateRecovery(selection.recoveryDirs,{decode:decodeBatch,seen:seenKeys,readbackPath:env.PHASE15_PRIOR_READBACKS,now}));
 if(selection.recoveryDirs.length>1&&['prior-index-or-file-missing','prior-review-required'].includes(inputs.priorRecovery.status)){
  await check('priorRunHealth',()=>inspectPriorRunHealth(selection.recoveryDirs,{decode:decodeBatch}));
 }
 await check('terminalRetry',()=>env.PHASE15_SHARED_RESPONSES?{status:'explicit-shared-priority',count:0,stored:false}:inspectTerminalRetryCheckpoint(env.PHASE15_REVIEW_STATE_DIR,{now}));
 await check('laneRetry',()=>env.PHASE15_SHARED_RESPONSES?{status:'explicit-shared-priority',count:0,lanes:0,stored:false}:inspectLaneRetryCheckpoint(env.PHASE15_REVIEW_STATE_DIR,{now}));
 await check('retryResponses',async()=>inspectRetryCheckpoint(env.PHASE15_REVIEW_STATE_DIR,{fallbackDir:previousRunDir,now,explicit:!!env.PHASE15_SHARED_RESPONSES}));
 await check('publicHistory',async()=>{const checkpoint=await inspectPublicHistoryCheckpoint(env.PHASE15_REVIEW_STATE_DIR,{now,recoveryDirs:selection.recoveryDirs});const r=await readScheduledPublicReviewInputs(env.PHASE15_PUBLIC_RESEARCH_HISTORY,env.PHASE15_PUBLIC_RESEARCH_NOTES,{knownAt:now.toISOString(),previousRunDir:previousRunDir,checkpoint});return {status:r.historyStatus,notesStatus:r.notesStatus,mergeStatus:r.mergeStatus,...(r.baselineStatus!=='not-yet-known'?{baselineStatus:r.baselineStatus}:{}),...(checkpoint.status!=='not-configured'?{checkpointStatus:checkpoint.status}:{}),...(checkpoint.recovery?{recovery:checkpoint.recovery}:{})};});
 await check('intakeHistory',async()=>inspectIntakeHistoryCheckpoint(env.PHASE15_REVIEW_STATE_DIR,{fallbackDir:previousRunDir,recoveryDirs:selection.recoveryDirs,now}));
 await check('reviewHandoff',()=>inspectReviewCheckpointHandoff(env.PHASE15_REVIEW_STATE_DIR,{fallbackDir:env.PHASE15_REVIEW_PENDING_DIR,now}));
 await check('reviewStore',async()=>await inspectReviewStateStore(env.PHASE15_REVIEW_STATE_DIR,{now}));
 await check('pendingFallback',async()=>inspectReviewFallback(previousRunDir,{knownAt:now.toISOString()}));
 await check('benchmarks',async()=>{
  const reuse=checkReuse(env.PHASE15_REUSED);
  if(!needsBenchmarkInput(reuse))return {status:'all-relevant-feeds-reused'};
  try{
   const pair=validateMarketBenchmarkReport(await readCollectorJson(env.PHASE15_BENCHMARKS||benchmarkDefault),{today:now});
   return {status:'valid',seriesCount:pair.size,rowCount:[...pair.values()].reduce((n,rows)=>n+rows.length,0)};
  }catch(e){return {status:e.code==='ENOENT'&&!env.PHASE15_BENCHMARKS?'default-not-supplied':'invalid-or-stale'};}
 });
 return {format:'P15_COLLECTOR_PREPARE_STATUS_1',readOnly:true,executed:false,stored:false,formalResult:null,inputs};
}
