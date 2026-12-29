import {readIntakeStage} from './phase15-intake-stage.mjs';
// Reuse exact private candidate payloads across interrupted runs without
// interpreting the account key checkpoint as an exact storage receipt.
import {mkdir,rm,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {validateBatchReadback,normalizeRunReadbacks} from './phase15-batch-readback-core.mjs';
import {readCollectorJson,LARGE_COLLECTOR_INPUT} from './phase15-local-input.mjs';
import {assertPrivateRunDir,readPrivateBatchIndex,readIndexedBatch,writePrivateBatchArtifacts} from './phase15-private-batch-index.mjs';
const FOLDER='prior-recovery';
const MAX_DOCUMENTS=10000,MAX_BYTES=64*1024*1024,READBACK_AGE=30*60*1000;
const coord=d=>d.payload.format==='P15_DAILY_2'?d.payload.feed+'@'+d.payload.asOf:null;
const check=x=>{if(!x)throw Error('invalid-prior-candidate');};
const budgetCheck=x=>{if(!x)throw Object.assign(Error('prior-candidate-budget-limit'),{code:'P15_BUDGET_LIMIT'});};
function outcome(status,extra={}){
 return {status,carried:0,duplicateCandidates:0,coordinateReview:0,seenKeyReadbackRequired:0,executed:false,stored:false,formalOutcome:null,...extra};
}
async function loadOriginals(dir,decode,all,batches,budget,{optional=false}={}){
 // An optional folder may be absent, but a present folder with a missing
 // index is damaged. Never interpret it as an empty successful batch.
 if(optional)try{await lstat(dir);}catch(e){if(e.code==='ENOENT')return;throw e;}
 const index=await readPrivateBatchIndex(dir),seenInDir=new Set();
 budgetCheck(index.documents+budget.docs<=MAX_DOCUMENTS);
 budget.docs+=index.documents;
 for(const b of index.batches){
  const {append,verify}=await readIndexedBatch(dir,b);
  budget.bytes+=Buffer.byteLength(append)+Buffer.byteLength(verify);
  budgetCheck(budget.bytes<=MAX_BYTES);
  const original=decode(append);
  check(original.tag===b.tag&&original.docs.length===b.size&&original.pair.verify===verify);
  const oldBatch=batches.get(original.tag);check(!oldBatch||JSON.stringify(oldBatch.docs)===JSON.stringify(original.docs));
  batches.set(original.tag,{tag:original.tag,docs:original.docs});
  for(const d of original.docs){
   check(!seenInDir.has(d.document_key));seenInDir.add(d.document_key);
   const old=all.get(d.document_key);
   // A different payload under the same key is not proven to be equivalent,
   // even if the provider's numerical identity is equal.
   check(!old||JSON.stringify(old)===JSON.stringify(d));
   all.set(d.document_key,d);
  }
 }
}
async function loadRunOriginals(dir,decode,all,batches,budget){
 const stage=await readIntakeStage(dir);
 if(stage.status==='interrupted'){
  for(const lane of stage.lanes){
   if(lane.status==='index-missing')throw Object.assign(Error('interrupted-intake-index-missing'),{code:'ENOENT'});
   check(lane.status==='ready');
   await loadOriginals(lane.dir,decode,all,batches,budget);
  }
 }else await loadOriginals(dir,decode,all,batches,budget);
 await loadOriginals(join(dir,FOLDER),decode,all,batches,budget,{optional:true});
 return {status:stage.status,stagedLanes:stage.lanes.length};
}
async function readPriorCandidates(previousDir,decode){
 const all=new Map(),batches=new Map(),budget={docs:0,bytes:0};
 const dirs=Array.isArray(previousDir)?[...new Set(previousDir)]:[previousDir];
 let interruptedRuns=0,stagedLanes=0;
 check(typeof decode==='function'&&dirs.length>0&&dirs.length<=129);
 for(const path of dirs){
  const status=await loadRunOriginals(path,decode,all,batches,budget);
  if(status.status==='interrupted'){interruptedRuns++;stagedLanes+=status.stagedLanes;}
 }
 return {all,batches,interruptedRuns,stagedLanes};
}
// Explicit private input only. Exact, uncontested readback plus a present
// account key is required to retire a local candidate from the rolling backlog.
// The claimed check time is bounded but is not a new account receipt.
async function retirement({all,batches},seen,documents,{readbackPath,now=new Date()}={}){
 const keep=new Set(),result=(status,keys=keep)=>({status,keys});
 if(!readbackPath)return result('not-supplied');
 if(!(seen instanceof Set))return result('key-checkpoint-unavailable');
 try{
  const r=await readCollectorJson(readbackPath,LARGE_COLLECTOR_INPUT,{privateFile:true});
  check(r&&Object.keys(r).length===3&&r.format==='P15_PRIOR_EXACT_READBACK_1'&&
   typeof r.checkedAt==='string'&&Number.isFinite(Date.parse(r.checkedAt))&&new Date(Date.parse(r.checkedAt)).toISOString()===r.checkedAt&&Object.hasOwn(r,'readbacks'));
  const at=Date.parse(r.checkedAt);
  if(!Number.isFinite(+now)||at>+now||+now-at>READBACK_AGE)return result('readback-time-review');
  const raw=normalizeRunReadbacks(r.readbacks),tags=new Set(),exactKeys=new Set(),blockedKeys=new Set();
  for(const v of raw){
   check(batches.has(v.batch_id)&&!tags.has(v.batch_id));tags.add(v.batch_id);
   for(const [key,item] of validateBatchReadback(batches.get(v.batch_id),v)){
    if(item.status==='exact'&&!item.coordinateConflict)exactKeys.add(key);else blockedKeys.add(key);
   }
  }
  const currentKeys=new Set(documents.map(d=>d.document_key)),coords=new Map();
  for(const d of [...all.values(),...documents]){
   const c=coord(d);if(!c)continue;
   if(!coords.has(c))coords.set(c,new Set());coords.get(c).add(d.document_key);
  }
  for(const key of exactKeys){
   const d=all.get(key),c=coord(d);
   if(seen.has(key)&&!blockedKeys.has(key)&&!currentKeys.has(key)&&(!c||coords.get(c).size===1))keep.add(key);
  }
  return result('readback-validated');
 }catch{return result('readback-invalid-or-unreadable',new Set());}
}

// Preflight only. Neither local candidates nor checkpoint keys imply exact
// database storage, even if every key is present.
export async function inspectPriorCandidateRecovery(previousDir,{seen,decode,readbackPath,now}={}){
 if(!previousDir||Array.isArray(previousDir)&&!previousDir.length)return outcome('not-configured');
 try{
  const prior=await readPriorCandidates(previousDir,decode),{all}=prior;
  const proof=await retirement(prior,seen,[],{readbackPath,now});
  const present=seen instanceof Set?[...all.keys()].filter(k=>seen.has(k)).length:null;
  return outcome('prior-candidates-available',{originalCandidates:all.size,interruptedRuns:prior.interruptedRuns,stagedLanes:prior.stagedLanes,readbackStatus:proof.status,exactReadbackRetirable:proof.keys.size,
   ...(present===null?{}:{seenKeyReadbackRequired:present,unseenCandidates:all.size-present})});
 }catch(e){return outcome(e.code==='ENOENT'?'prior-index-or-file-missing':'prior-review-required');}
}
// Diagnose registered originals individually when the combined recovery
// cannot proceed. Keep the aggregate bounded and never expose paths/keys;
// this is a local evidence check, not a recovered batch or account readback.
export async function inspectPriorRunHealth(dirs,{decode}={}){
 const list=Array.isArray(dirs)?[...new Set(dirs)]:dirs?[dirs]:[];
 if(!list.length)return {status:'not-configured',runs:0,ready:0,missing:0,invalid:0,executed:false,stored:false};
 if(list.length>129)return {status:'run-limit-review',runs:list.length,ready:0,missing:0,invalid:0,executed:false,stored:false};
 let ready=0,missing=0,invalid=0;
 // One shared budget prevents a diagnostic from repeatedly reading an
 // unbounded number of SQL files. A remaining uninspected run is explicit.
 const budget={docs:0,bytes:0};let uninspected=0;
 // A run may be internally valid while conflicting with another valid run.
 // Compare the same exact originals as combined recovery, retaining only
 // counts in the public diagnostic. Failed runs never contribute originals.
 const knownDocs=new Map(),knownBatches=new Map(),docConflicts=new Set(),batchConflicts=new Set();
 const compare=(known,conflicts,entries)=>{
  for(const [key,value] of entries){
   if(known.has(key)){if(JSON.stringify(known.get(key))!==JSON.stringify(value))conflicts.add(key);}
   else known.set(key,value);
  }
 };
 for(const path of list){
  if(budget.docs>=MAX_DOCUMENTS||budget.bytes>=MAX_BYTES){uninspected++;continue;}
  try{
   const all=new Map(),batches=new Map();
   await loadRunOriginals(path,decode,all,batches,budget);
   compare(knownDocs,docConflicts,all);
   compare(knownBatches,batchConflicts,batches);
   ready++;
  }catch(e){if(e.code==='ENOENT')missing++;else if(e.code==='P15_BUDGET_LIMIT')uninspected++;else invalid++;}
 }
 const conflicts=docConflicts.size||batchConflicts.size;
 return {status:missing||invalid||uninspected||conflicts?'run-review-required':'local-originals-ready',runs:list.length,ready,missing,invalid,uninspected,
  ...(conflicts?{crossRunDocumentConflicts:docConflicts.size,crossRunBatchConflicts:batchConflicts.size}:{}),executed:false,stored:false};
}
export async function preparePriorCandidateRecovery(previousDir,currentDir,documents,{seen,decode,sqlFor,readbackPath,now}={}){
 const result=(status,extra={})=>({documents,summary:outcome(status,extra)});
 if(!previousDir||Array.isArray(previousDir)&&!previousDir.length)return result('not-configured');
 let prior;
 try{
  await assertPrivateRunDir(currentDir);
  check(typeof sqlFor==='function'&&seen instanceof Set&&Array.isArray(documents));
  prior=await readPriorCandidates(previousDir,decode);
 }catch(e){return result(e.code==='ENOENT'?'prior-index-or-file-missing':'prior-review-required');}
 const {all}=prior,proof=await retirement(prior,seen,documents,{readbackPath,now});
 const carried=new Map([...all].filter(([key])=>!proof.keys.has(key)));
 const seenKeyReadbackRequired=[...carried.keys()].filter(key=>seen.has(key)).length;
 const proofStatus={seenKeyReadbackRequired,interruptedRuns:prior.interruptedRuns,stagedLanes:prior.stagedLanes,readbackStatus:proof.status,exactReadbackRetired:proof.keys.size};
 if(!carried.size)return result('no-unresolved-prior-candidates',proofStatus);
 const priorCoordinates=new Set([...carried.values()].map(coord).filter(Boolean));
 const remaining=[],conflictCoords=new Set();
 const priorCounts=new Map();for(const d of carried.values()){const c=coord(d);if(c){priorCounts.set(c,(priorCounts.get(c)??0)+1);if(priorCounts.get(c)>1)conflictCoords.add(c);}}
 let duplicates=0;
 for(const d of documents){
  const key=d.document_key,c=coord(d);
  if(carried.has(key)){duplicates++;continue;}
  if(c&&priorCoordinates.has(c)){
   // Retain both distinct observations; existing recovery coordinate checks
   // will hold them until actual readback, rather than normally appending either.
   carried.set(key,d);conflictCoords.add(c);continue;
  }
  remaining.push(d);
 }
 const path=join(currentDir,FOLDER);
 let created=false;
 try{
  await mkdir(path,{mode:0o700});created=true;
  await writePrivateBatchArtifacts(path,[...carried.values()],{sqlFor});
 }catch{
  // Only remove the new folder we created, never a prior private artifact.
  if(created)await rm(path,{recursive:true,force:true}).catch(()=>{});
  return result('recovery-staging-failed',{seenKeyReadbackRequired,readbackStatus:proof.status,exactReadbackRetired:0});
 }
 return {documents:remaining,summary:outcome('exact-readback-required',{
  carried:carried.size,duplicateCandidates:duplicates,coordinateReview:conflictCoords.size,
  ...proofStatus,folder:FOLDER
 })};
}
