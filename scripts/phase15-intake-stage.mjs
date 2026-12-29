import {priorStatusAllowsAdvance} from './phase15-prior-candidate-policy.mjs';
// Private per-lane checkpoints. They preserve parsed candidates through an
// interrupted collection without treating the candidates as account receipts.
import {mkdir,mkdtemp,writeFile,rename,rm,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {readCollectorJson,readCollectorText} from './phase15-local-input.mjs';
import {assertPrivateRunDir,readPrivateBatchIndex,writePrivateBatchArtifacts,PRIVATE_BATCH_INDEX} from './phase15-private-batch-index.mjs';
export const INTAKE_STAGE_FOLDER='intake-stage';
const FILE='stage-index.json',LANES=Object.freeze(['daily','weekly','fsr','gpu','pairs','annual','chips','inventory','research']);
const format='P15_PRIVATE_INTAKE_STAGE_1',hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const check=x=>{if(!x)throw Error('invalid-private-intake-stage');};
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
async function digestIndex(dir){
 await readPrivateBatchIndex(dir);
 return createHash('sha256').update(await readCollectorText(join(dir,PRIVATE_BATCH_INDEX),2*1024*1024,{privateFile:true})).digest('hex');
}
async function exists(path){try{await lstat(path);return true;}catch(e){if(e.code==='ENOENT')return false;throw e;}}
async function finalDigests(dir){
 return {main:await digestIndex(dir),recovery:await exists(join(dir,'prior-recovery'))?await digestIndex(join(dir,'prior-recovery')):null};
}
async function save(path,lanes,final){
 const temp=await mkdtemp(join(path,'.stage-'));
 try{
  const p=join(temp,FILE);
  await writeFile(p,JSON.stringify({format,lanes,final,stored:false,formalOutcome:null})+'\n',{mode:0o600,flag:'wx'});
  await rename(p,join(path,FILE));
 }finally{await rm(temp,{recursive:true,force:true});}
}
export async function beginIntakeStage(dir,{sqlFor}={}){
 await assertPrivateRunDir(dir);check(typeof sqlFor==='function');
 const path=join(dir,INTAKE_STAGE_FOLDER),lanes=[];let closed=false;
 await mkdir(path,{mode:0o700});await save(path,lanes,null);
 async function record(lane,docs){
  check(!closed&&LANES[lanes.length]===lane&&lanes.every(x=>x.sha!==null)&&Array.isArray(docs));
  // Register before any write; an indexed completed lane can be recovered
  // even if the process stops before its digest is recorded.
  const entry={lane,sha:null};lanes.push(entry);await save(path,lanes,null);
  const target=join(path,lane);await mkdir(target,{mode:0o700});
  await writePrivateBatchArtifacts(target,docs,{sqlFor});
  entry.sha=await digestIndex(target);await save(path,lanes,null);
 }
 async function finalize(){
  check(!closed&&lanes.length===LANES.length&&lanes.every(x=>hash(x.sha)));
  const final=await finalDigests(dir);await save(path,lanes,final);closed=true;
  return {status:'intake-stage-finalized',lanes:lanes.length,stored:false};
 }
 return {record,finalize};
}
// No directory enumeration. Only the registered, ordered lane entries are
// eligible. Finalized runs use their normal/recovery indexes, never a second
// copy of their source-stage candidates.
export async function readIntakeStage(dir){
 await assertPrivateRunDir(dir);
 const path=join(dir,INTAKE_STAGE_FOLDER);if(!await exists(path))return {status:'legacy',lanes:[]};
 await assertPrivateRunDir(path);
 const r=await readCollectorJson(join(path,FILE),32768,{privateFile:true});
 check(exact(r,['format','lanes','final','stored','formalOutcome'])&&r.format===format&&r.stored===false&&r.formalOutcome===null&&
  Array.isArray(r.lanes)&&r.lanes.length<=LANES.length&&r.lanes.every((x,i)=>exact(x,['lane','sha'])&&x.lane===LANES[i]&&(hash(x.sha)||x.sha===null&&i===r.lanes.length-1)));
 if(r.final!==null){
  check(r.lanes.length===LANES.length&&r.lanes.every(x=>hash(x.sha))&&exact(r.final,['main','recovery'])&&hash(r.final.main)&&(r.final.recovery===null||hash(r.final.recovery)));
  const actual=await finalDigests(dir);check(actual.main===r.final.main&&actual.recovery===r.final.recovery);
  return {status:'finalized',lanes:[]};
 }
 const lanes=[];
 for(const row of r.lanes){
  const target=join(path,row.lane);
  // A registered write interrupted before its index is present has no
  // verified payload. Retain the directory and require review, not deletion.
  try{
   const sha=await digestIndex(target);check(row.sha===null||row.sha===sha);
   lanes.push({lane:row.lane,dir:target,status:'ready'});
  }catch(e){lanes.push({lane:row.lane,dir:target,status:e.code==='ENOENT'?'index-missing':'index-invalid'});}
 }
 // No normal batch index is required before finalization. A completed
 // recovery index, if present, still references older candidates and must
 // be considered rather than discarded.
 return {status:'interrupted',lanes};
}
// The pointer may advance only after finalization, or for a genuinely legacy
// run. Bind the stage marker itself, not only the final root index digests.
export async function intakeStageSeal(dir){
 const s=await readIntakeStage(dir);
 if(s.status==='legacy')return null;
 check(s.status==='finalized');
 return createHash('sha256').update(await readCollectorText(join(dir,INTAKE_STAGE_FOLDER,FILE),32768,{privateFile:true})).digest('hex');
}

// Finalize only if all previous originals were reconciled, or carried for
// exact readback. An unresolved previous run cannot safely rule out duplicate
// or conflicting coordinates. Leave the new candidates in their indexed
// stage, without publishing normal SQL, so the next run can recover them.
export async function completeIntakeCandidateStage(dir,stage,priorRecovery,{sqlFor}={}){
 check(priorRecovery&&Array.isArray(priorRecovery.documents)&&typeof priorRecovery.summary?.status==='string');
 const allowed=priorStatusAllowsAdvance(priorRecovery.summary.status);
 const documents=allowed?priorRecovery.documents:[];
 const privateBatches=await writePrivateBatchArtifacts(dir,documents,{sqlFor});
 const intakeStage=allowed?await stage.finalize():{
  status:'intake-stage-retained-for-prior-review',heldCandidates:priorRecovery.documents.length,stored:false
 };
 return {documents,privateBatches,intakeStage};
}
