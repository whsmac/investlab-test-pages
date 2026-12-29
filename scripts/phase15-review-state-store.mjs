import {readCollectorJson} from './phase15-local-input.mjs';
import {parsePublicResearchHistory,mergePublicResearchHistory} from '../src/market/phase15-public-research-history.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
// Optional persistent private staging checkpoint. Never an account receipt.
// Requires a pre-existing private directory outside the checkout. No discovery.
import {lstat,realpath,open,mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {isAbsolute,relative,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {REVIEW_STATE_FILE,reviewReplayState,priorReviewFile} from './phase15-review-replay.mjs';
const PUBLIC_HISTORY_FILE='tracker-public-research-history.json';
const PUBLIC_LIMIT=2*1024*1024;
const lockName='.phase15-review.lock';
const error=()=>Error('private-review-checkpoint-unavailable');
const check=x=>{if(!x)throw error();};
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
// Read-only preflight; never acquire a lock or disclose the path or contents.
export async function inspectPublicHistoryCheckpoint(requested,{now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 if(requested===undefined||requested==='')return {status:'not-configured',history:null};
 try{return await readPublicCheckpoint(await privateDirectory(requested,checkout),now);}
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
export async function beginReviewStateStore(requested,{fallbackDir,now=new Date(),checkout=fileURLToPath(new URL('../',import.meta.url))}={}){
 const knownAt=Number.isFinite(+now)?now.toISOString():null;
 const fallback=feed=>knownAt===null?Promise.resolve(null):priorReviewFile(fallbackDir,feed,{knownAt});
 if(requested===undefined||requested==='')return {previousDir:fallbackDir,prior:fallback,status:'run-directory-only',save:async()=>({status:'run-directory-only'}),publicHistory:{status:'not-configured',history:null},savePublicHistory:async()=>({status:'run-directory-only',stored:false}),release:async()=>{}};
 const dir=await privateDirectory(requested,checkout);
 const lock=join(dir,lockName);let handle;
 try{handle=await open(lock,'wx',0o600);}catch{throw Error('private-review-checkpoint-locked-or-unavailable');}
 let held=true;
 async function release(){if(!held)return;held=false;try{await handle.close();}finally{await rm(lock,{force:true});}}
 try{
  const previous=await readState(join(dir,REVIEW_STATE_FILE));check(!previous||Date.parse(previous.asOf)<=+now);
  let last=previous;
  const publicHistory=await readPublicCheckpoint(dir,now);
  let publicLast=publicHistory.history;
  async function savePublicHistory(raw,{knownAt}={}){
   if(!held)return {status:'checkpoint-not-held',stored:false};
   if(publicHistory.status==='checkpoint-invalid')return {status:'checkpoint-invalid-retained',stored:false};
   if(!raw)return {status:'no-public-history',stored:false};
   try{
    const next=parsePublicResearchHistory(raw,Date.parse(knownAt));
    const merged=publicLast?mergePublicResearchHistory([publicLast,next],{knownAt}):next;
    // An unchanged history needs no disk rewrite or artificial review date.
    if(publicLast&&JSON.stringify({...publicLast,knownAt:merged.knownAt})===JSON.stringify(merged))return {status:'checkpoint-history-unchanged',references:publicLast.uniqueReferences,stored:false};
    const json=JSON.stringify(merged)+'\n';check(Buffer.byteLength(json)<=PUBLIC_LIMIT);
    const tmp=await mkdtemp(join(dir,'.phase15-public-stage-'));
    try{
     const path=join(tmp,PUBLIC_HISTORY_FILE);
     await writeFile(path,json,{mode:0o600,flag:'wx'});
     await rename(path,join(dir,PUBLIC_HISTORY_FILE));publicLast=merged;
    }finally{await rm(tmp,{recursive:true,force:true});}
    return {status:'checkpoint-history-retained',references:merged.uniqueReferences,stored:false};
   }catch{return {status:'checkpoint-history-save-failed',stored:false};}
  }
  async function save(state){
   check(held);
   if(!Object.keys(state.items??{}).length){check(!last);return {status:'no-candidates'};}
   const next=validated(state);
   check(!last||Date.parse(next.asOf)>=Date.parse(last.asOf)&&Object.entries(last.items).every(([feed,p])=>next.items[feed]&&Date.parse(next.items[feed].retrievedAt)>=Date.parse(p.retrievedAt)));
   const json=JSON.stringify(next);check(Buffer.byteLength(json)<=524288);
   const tmp=await mkdtemp(join(dir,'.phase15-stage-'));
   try{const pathname=join(tmp,REVIEW_STATE_FILE);await writeFile(pathname,json,{mode:0o600,flag:'wx'});await rename(pathname,join(dir,REVIEW_STATE_FILE));last=next;}
   finally{await rm(tmp,{recursive:true,force:true});}
   return {status:'checkpoint-retained',feeds:Object.keys(next.items).length,stored:false};
  }
  return {previousDir:previous?dir:fallbackDir,prior:feed=>previous&&Object.hasOwn(previous.items,feed)?Promise.resolve(previous.items[feed]):fallback(feed),status:previous?'checkpoint-reused':'checkpoint-initial',save,publicHistory,savePublicHistory,release};
 }catch(e){await release();throw e;}
}
