// A small write-ahead handoff for the *local* rolling review checkpoint.
// No network/account activity, formal result, or raw provider access.
import {createHash} from 'node:crypto';
import {mkdtemp,writeFile,rename,rm,lstat} from 'node:fs/promises';
import {join} from 'node:path';
import {assertPrivateRunDir} from './phase15-private-batch-index.mjs';
import {readCollectorJson} from './phase15-local-input.mjs';
const FILE='review-checkpoint-handoff.json',FORMAT='P15_REVIEW_CHECKPOINT_HANDOFF_1',LIMIT=540000;
const canonical=x=>Array.isArray(x)?x.map(canonical):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canonical(x))).digest('hex');
const exact=(x,keys)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).length===keys.length&&keys.every(k=>Object.hasOwn(x,k));
const validHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const check=x=>{if(!x)throw Error('invalid-review-checkpoint-handoff');};
export const reviewTransitionAllowed=(previous,next)=>!previous||Date.parse(next.asOf)>=Date.parse(previous.asOf)&&Object.entries(previous.items).every(([feed,p])=>next.items[feed]&&Date.parse(next.items[feed].retrievedAt)>=Date.parse(p.retrievedAt));
export async function writeReviewCheckpointHandoff(dir,previous,next){
 await assertPrivateRunDir(dir);check(reviewTransitionAllowed(previous,next));
 const payload={format:FORMAT,base:hash(previous),nextHash:hash(next),next,stored:false,formalOutcome:null};
 const json=JSON.stringify(payload);check(Buffer.byteLength(json)<=LIMIT);
 const tmp=await mkdtemp(join(dir,'.review-handoff-'));
 try{const path=join(tmp,FILE);await writeFile(path,json,{mode:0o600,flag:'wx'});await rename(path,join(dir,FILE));}
 finally{await rm(tmp,{recursive:true,force:true});}
}
export async function clearReviewCheckpointHandoff(dir){
 // Remove only the transient marker, never candidate/rolling state files.
 try{await rm(join(dir,FILE),{force:true});return true;}catch{return false;}
}
// Cleanup in journal order, stopping on the first failure. The remaining
// markers must form a contiguous suffix anchored by the committed checkpoint.
// Parallel deletes can leave a gap if interrupted, making a valid recovery
// indistinguishable from an unlinked or damaged marker chain.
export async function clearReviewCheckpointHandoffPrefix(dirs,{remove=clearReviewCheckpointHandoff}={}){
 let cleared=0;
 for(const dir of dirs){
  try{if(!await remove(dir))break;}catch{break;}
  cleared++;
 }
 return {cleared,pending:dirs.length-cleared};
}
async function readMarker(dir,now,validate){
 // A missing registered directory remains SQL recovery's responsibility.
 try{
  await assertPrivateRunDir(dir);
  const raw=await readCollectorJson(join(dir,FILE),LIMIT,{privateFile:true});
  check(exact(raw,['format','base','nextHash','next','stored','formalOutcome'])&&raw.format===FORMAT&&validHash(raw.base)&&validHash(raw.nextHash)&&raw.stored===false&&raw.formalOutcome===null);
  const next=validate(raw.next);check(hash(next)===raw.nextHash&&Date.parse(next.asOf)<=+now&&Buffer.byteLength(JSON.stringify(next))<=524288);
  return {...raw,next,dir};
 }catch(e){if(e.code==='ENOENT')return null;throw e;}
}
// Read only registered journal children in creation order. Do not discover
// arbitrary files, or change an invalid checkpoint / unrelated explicit input.
export async function planReviewCheckpointHandoffs(dirs,previous,{now,validate,explicit=false}={}){
 const out=(status,extra={})=>({status,ready:0,applied:0,invalid:0,state:previous,markers:[],...extra});
 if(explicit){
  // Even a matching explicit pointer is not permission to discard a
  // registered handoff. Inspect only presence, never adopt its contents.
  for(const dir of dirs){
   try{await assertPrivateRunDir(dir);await lstat(join(dir,FILE));return out('explicit-handoff-review-required');}
   catch(e){if(e.code!=='ENOENT')return out('explicit-handoff-review-required');}
  }
  return out('explicit-previous-priority');
 }
 let state=previous,ready=0,applied=0,markers=[];
 try{
  const entries=[];
  for(const dir of dirs){const r=await readMarker(dir,now,validate);if(r)entries.push(r);}
  // Recovery may have committed several registered handoffs in one write
  // before a crash during marker cleanup. The current checkpoint anchors an
  // exact hash-linked prefix, not just the first marker. Only discard an
  // earlier marker if every link up to that anchor is independently valid.
  const currentHash=hash(state);
  const anchor=entries.findIndex(r=>r.nextHash===currentHash);
  let start=0;
  if(anchor>=0){
   for(let i=1;i<=anchor;i++){
    const a=entries[i-1],b=entries[i];
    if(b.base!==a.nextHash||!reviewTransitionAllowed(a.next,b.next))return out('handoff-review-required',{invalid:1});
   }
   applied=anchor+1;start=applied;markers.push(...entries.slice(0,start).map(r=>r.dir));
  }
  for(const r of entries.slice(start)){
   const current=hash(state);
   if(r.nextHash===current){applied++;markers.push(r.dir);continue;}
   if(r.base!==current||!reviewTransitionAllowed(state,r.next))return out('handoff-review-required',{invalid:1});
   state=r.next;ready++;markers.push(r.dir);
  }
  return out(ready?'handoff-ready':applied?'handoff-already-applied':'no-handoff',{state,markers,ready,applied});
 }catch{return out('handoff-review-required',{invalid:1});}
}
export const reviewHandoffSummary=({status,ready,applied,invalid})=>({status,ready,applied,invalid,stored:false});
