import {readCollectorJson} from './phase15-local-input.mjs';
import {parseReviewPreview} from '../src/market/phase15-review-preview.mjs';
// Optional persistent private staging checkpoint. Never an account receipt.
// Requires a pre-existing private directory outside the checkout. No discovery.
import {lstat,realpath,open,mkdtemp,writeFile,rename,rm} from 'node:fs/promises';
import {isAbsolute,relative,join,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {REVIEW_STATE_FILE,reviewReplayState,priorReviewFile} from './phase15-review-replay.mjs';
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
 if(requested===undefined||requested==='')return {previousDir:fallbackDir,prior:fallback,status:'run-directory-only',save:async()=>({status:'run-directory-only'}),release:async()=>{}};
 const dir=await privateDirectory(requested,checkout);
 const lock=join(dir,lockName);let handle;
 try{handle=await open(lock,'wx',0o600);}catch{throw Error('private-review-checkpoint-locked-or-unavailable');}
 let held=true;
 async function release(){if(!held)return;held=false;try{await handle.close();}finally{await rm(lock,{force:true});}}
 try{
  const previous=await readState(join(dir,REVIEW_STATE_FILE));check(!previous||Date.parse(previous.asOf)<=+now);
  let last=previous;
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
  return {previousDir:previous?dir:fallbackDir,prior:feed=>previous&&Object.hasOwn(previous.items,feed)?Promise.resolve(previous.items[feed]):fallback(feed),status:previous?'checkpoint-reused':'checkpoint-initial',save,release};
 }catch(e){await release();throw e;}
}
