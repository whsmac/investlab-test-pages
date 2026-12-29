// Reuse exact private candidate payloads across interrupted runs without
// interpreting the account key checkpoint as an exact storage receipt.
import {mkdir,rm,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {assertPrivateRunDir,readPrivateBatchIndex,readIndexedBatch,writePrivateBatchArtifacts} from './phase15-private-batch-index.mjs';
const FOLDER='prior-recovery';
const MAX_DOCUMENTS=10000,MAX_BYTES=64*1024*1024;
const coord=d=>d.payload.format==='P15_DAILY_2'?d.payload.feed+'@'+d.payload.asOf:null;
const check=x=>{if(!x)throw Error('invalid-prior-candidate');};
function outcome(status,extra={}){
 return {status,carried:0,duplicateCandidates:0,coordinateReview:0,seenKeyReadbackRequired:0,executed:false,stored:false,formalOutcome:null,...extra};
}
async function loadOriginals(dir,decode,all,budget,{optional=false}={}){
 // An optional folder may be absent, but a present folder with a missing
 // index is damaged. Never interpret it as an empty successful batch.
 if(optional)try{await lstat(dir);}catch(e){if(e.code==='ENOENT')return;throw e;}
 const index=await readPrivateBatchIndex(dir),seenInDir=new Set();
 check(index.documents+budget.docs<=MAX_DOCUMENTS);
 budget.docs+=index.documents;
 for(const b of index.batches){
  const {append,verify}=await readIndexedBatch(dir,b);
  budget.bytes+=Buffer.byteLength(append)+Buffer.byteLength(verify);
  check(budget.bytes<=MAX_BYTES);
  const original=decode(append);
  check(original.tag===b.tag&&original.docs.length===b.size&&original.pair.verify===verify);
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
async function readPriorCandidates(previousDir,decode){
 const all=new Map(),budget={docs:0,bytes:0};
 await assertPrivateRunDir(previousDir);check(typeof decode==='function');
 await loadOriginals(previousDir,decode,all,budget);
 await loadOriginals(join(previousDir,FOLDER),decode,all,budget,{optional:true});
 return all;
}
// Preflight only. Neither local candidates nor checkpoint keys imply exact
// database storage, even if every key is present.
export async function inspectPriorCandidateRecovery(previousDir,{seen,decode}={}){
 if(!previousDir)return outcome('not-configured');
 try{
  const all=await readPriorCandidates(previousDir,decode);
  const present=seen instanceof Set?[...all.keys()].filter(k=>seen.has(k)).length:null;
  return outcome('prior-candidates-available',{originalCandidates:all.size,
   ...(present===null?{}:{seenKeyReadbackRequired:present,unseenCandidates:all.size-present})});
 }catch(e){return outcome(e.code==='ENOENT'?'prior-index-or-file-missing':'prior-review-required');}
}
export async function preparePriorCandidateRecovery(previousDir,currentDir,documents,{seen,decode,sqlFor}={}){
 const result=(status,extra={})=>({documents,summary:outcome(status,extra)});
 if(!previousDir)return result('not-configured');
 let all;
 try{
  await assertPrivateRunDir(currentDir);
  check(typeof sqlFor==='function'&&seen instanceof Set&&Array.isArray(documents));
  all=await readPriorCandidates(previousDir,decode);
 }catch(e){return result(e.code==='ENOENT'?'prior-index-or-file-missing':'prior-review-required');}
 const carried=new Map([...all].filter(([key])=>!seen.has(key)));
 const seenKeyReadbackRequired=all.size-carried.size;
 if(!carried.size)return result('no-unseen-prior-candidates',{seenKeyReadbackRequired});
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
  return result('recovery-staging-failed',{seenKeyReadbackRequired});
 }
 return {documents:remaining,summary:outcome('exact-readback-required',{
  carried:carried.size,duplicateCandidates:duplicates,coordinateReview:conflictCoords.size,
  seenKeyReadbackRequired,folder:FOLDER
 })};
}
