import {pendingArchiveSeal} from './phase15-pending-archive.mjs';
import {priorStatusAllowsAdvance} from './phase15-prior-candidate-policy.mjs';
import {intakeStageSeal} from './phase15-intake-stage.mjs';
// Local run-directory pointer, not an account receipt. Only generated child
// directories of an existing private checkpoint are eligible for auto handoff.
import {lstat,mkdtemp,writeFile,rename,rm,realpath} from 'node:fs/promises';
import {join,basename,dirname} from 'node:path';
import {createHash} from 'node:crypto';
import {readCollectorJson,readCollectorText} from './phase15-local-input.mjs';
import {assertPrivateRunDir,readPrivateBatchIndex,PRIVATE_BATCH_INDEX} from './phase15-private-batch-index.mjs';
const FILE='latest-private-run.json',RECOVERY='prior-recovery';
const check=x=>{if(!x)throw Error('invalid-private-run-pointer');};
const utc=x=>typeof x==='string'&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString()===x;
const name=x=>typeof x==='string'&&/^il-daily-[a-zA-Z0-9]{6}$/.test(x);
const hash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const digest=x=>createHash('sha256').update(x).digest('hex');
async function indexDigest(dir){
 await readPrivateBatchIndex(dir);
 return digest(await readCollectorText(join(dir,PRIVATE_BATCH_INDEX),2*1024*1024,{privateFile:true}));
}
async function snapshot(dir){
 await assertPrivateRunDir(dir);
 const main=await indexDigest(dir),recovery=join(dir,RECOVERY);
 let exists=true;
 try{await lstat(recovery);}catch(e){if(e.code==='ENOENT')exists=false;else throw e;}
 return {main,recovery:exists?await indexDigest(recovery):null,stage:await intakeStageSeal(dir),pendingArchive:await pendingArchiveSeal(dir)};
}
export async function readPrivateRunPointer(stateDir,{now=new Date()}={}){
 if(!stateDir)return {status:'not-configured'};
 try{
  await assertPrivateRunDir(stateDir);
  let raw;
  try{raw=await readCollectorJson(join(stateDir,FILE),16384,{privateFile:true});}
  catch(e){if(e.code==='ENOENT')return {status:'pointer-empty'};throw e;}
  const v1=raw?.format==='P15_PRIVATE_RUN_POINTER_1'&&Object.keys(raw).length===7,
   v2=raw?.format==='P15_PRIVATE_RUN_POINTER_2'&&Object.keys(raw).length===8&&(raw.stage===null||hash(raw.stage));
  const v3=raw?.format==='P15_PRIVATE_RUN_POINTER_3'&&Object.keys(raw).length===9&&(raw.stage===null||hash(raw.stage))&&hash(raw.pendingArchive);
  check((v1||v2||v3)&&name(raw.directory)&&utc(raw.completedAt)&&
   Date.parse(raw.completedAt)<=+now&&hash(raw.main)&& (raw.recovery===null||hash(raw.recovery))&&raw.stored===false&&raw.formalOutcome===null);
  const dir=join(stateDir,raw.directory),actual=await snapshot(dir);
  check(actual.main===raw.main&&actual.recovery===raw.recovery&&(!(v2||v3)||actual.stage===raw.stage)&&(!v3||actual.pendingArchive===raw.pendingArchive));
  return {status:'pointer-ready',dir,completedAt:raw.completedAt};
 }catch{return {status:'pointer-invalid-or-unreadable'};}
}
// Explicit operator choice is binding, even when unreadable. If this points
// somewhere other than the saved run, preserve the saved pointer separately.
export async function selectPrivateRun(stateDir,explicit,{now=new Date()}={}){
 const previous=await readPrivateRunPointer(stateDir,{now});
 if(explicit){
  let same=false;
  try{same=previous.status==='pointer-ready'&&await realpath(explicit)===await realpath(previous.dir);}catch{}
  return {status:'explicit-previous-run',dir:explicit,pointerStatus:previous.status,...(same?{completedAt:previous.completedAt}:{}),canAdvance:previous.status==='pointer-empty'||same};
 }
 return {...previous,canAdvance:previous.status==='pointer-empty'||previous.status==='pointer-ready'};
}
export async function publishPrivateRunPointer(stateDir,dir,{completedAt,previous,priorStatus}={}){
 if(!stateDir)return {status:'run-directory-only',stored:false};
 if(!previous?.canAdvance)return {status:'previous-pointer-retained',stored:false};
 if(!priorStatusAllowsAdvance(priorStatus))return {status:'prior-review-pointer-retained',stored:false};
 try{
  await assertPrivateRunDir(stateDir);
  check(dirname(dir)===stateDir&&name(basename(dir))&&utc(completedAt)&&(!previous.completedAt||completedAt>=previous.completedAt));
  const x=await snapshot(dir);
  const {pendingArchive,...base}=x;
  const payload={format:pendingArchive?'P15_PRIVATE_RUN_POINTER_3':'P15_PRIVATE_RUN_POINTER_2',directory:basename(dir),completedAt,...base,...(pendingArchive?{pendingArchive}:{}),stored:false,formalOutcome:null};
  const temp=await mkdtemp(join(stateDir,'.phase15-run-pointer-'));
  try{
   const file=join(temp,FILE);await writeFile(file,JSON.stringify(payload)+'\n',{mode:0o600,flag:'wx'});
   await rename(file,join(stateDir,FILE));
  }finally{await rm(temp,{recursive:true,force:true});}
  return {status:'pointer-retained',stored:false};
 }catch{return {status:'pointer-save-failed',stored:false};}
}
